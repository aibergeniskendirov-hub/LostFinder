# Session 1 — research before writing the embedding code

Tool: Claude Code (Claude Sonnet 5). Before implementing the matching feature, the agent was
asked to verify the embedding library and model choice against current documentation rather than
rely on training-data memory, per the original prompt's explicit instruction ("проверь
совместимость модели и актуальный синтаксис по официальной документации перед реализацией").

**What the agent did:** spawned a research pass to check (1) the current canonical npm package
name for Transformers.js, (2) the exact current API for computing a normalized sentence
embedding, and (3) a concrete multilingual, Transformers.js-compatible model with published ONNX
weights suitable for Russian + English.

**Result reported back (verbatim, trimmed):**

> **1. Package name and version:** Current package: `@huggingface/transformers`, latest version
> **4.3.2**. The GitHub README says: "To install via NPM ... run: `npm i @huggingface/transformers`".
>
> **2. Current syntax for feature-extraction with pooling and normalize:**
> ```js
> import { pipeline } from '@huggingface/transformers';
> const extractor = await pipeline('feature-extraction', 'onnx-community/all-MiniLM-L6-v2-ONNX');
> const output = await extractor('This is a simple test.', { pooling: 'mean', normalize: true });
> ```
>
> **3. Recommended model: `Xenova/paraphrase-multilingual-MiniLM-L12-v2`** — ONNX files in the
> `onnx/` folder include a **118 MB quantized** variant (`model_quantized.onnx`), which fits the
> MVP budget and needs no `query:`/`passage:` prefixes, unlike e5. Base model:
> `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`.
>
> **4. Node.js configuration:** The package's `exports` map has a `node` entry
> (`./dist/transformers.node.mjs`); dependencies include `onnxruntime-node`, so the CPU path is
> the default — no GPU or backend selection needed.

**Why this mattered:** the package had in fact been renamed from an earlier `@xenova/transformers`
name the agent might otherwise have used from memory; using the wrong package name would have
failed at `npm install` or, worse, silently resolved to a stale/abandoned package. This is the
one research step in the whole build that was explicitly asked for before any code was written,
and it is the reason `server/src/services/embeddings.js` imports `@huggingface/transformers` and
not an older name.
