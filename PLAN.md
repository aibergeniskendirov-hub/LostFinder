# PLAN — LostFinder

**Note on how this file was written:** the build itself went straight from the spec below into
implementation with Claude Code, without a separate planning document written first. This file
reconstructs that plan after the fact, from the actual spec and the architecture that was built,
rather than pretending it existed on day one. Going forward (checkpoint → code freeze), new
features should be added to this file *before* being built, not after.

## Problem and user

Students and staff at Narxoz University lose and find things (cards, keys, bags, phones,
clothing) around campus with no shared place to report either side. Lost-and-found currently
happens informally (group chats, word of mouth). The user is any student or staff member who has
lost something, or found something and wants to return it.

## The AI feature

**Semantic matching between "lost" and "found" listings.** When someone opens their listing and
clicks "Find matches", the server:

1. embeds the listing's title + description (and every active listing of the opposite type) with
   a local, multilingual sentence-embedding model (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`,
   via Transformers.js — no external API, runs on CPU);
2. ranks candidates by cosine similarity, with small additive bonuses for matching category,
   matching location, and close event dates (weights in `server/src/config/matching.js`);
3. returns up to 5 candidates above a score threshold, each with the reasons it matched, plus a
   disclaimer that the match does not confirm ownership.

**How we measure it:** `server/scripts/evaluate.js` runs two retrieval methods — the semantic
embeddings above, and a naive keyword-overlap baseline — against 10 hand-labelled lost/found
pairs (in Russian, English, and mixed-language) seeded by `server/scripts/seed.js`, and reports
Recall@5 for each. Measured result: semantic 100% (20/20), keyword overlap 80% (16/20). The
evaluation set is intentionally small and synthetic; see `REFLECTION.md` for the honest limits of
that number.

## Agentic tool

**Claude Code** (Claude Sonnet 5), used as the primary and only agentic coding tool for this
project — it planned the module layout, wrote essentially all of the server and client code,
ran `npm install`/`npm audit`, tested the running server with `curl`, and pushed to GitHub.
No paid API was used for the product itself (the embedding model runs locally); Claude Code
itself is a paid tool, already available to the student outside this course.

## MVP (by the checkpoint)

- Create a lost/found listing (with or without a photo), with client- and server-side validation.
- A feed with filters (type, category, location, status).
- The semantic match search described above, working end to end.
- Close a listing with a one-time secret code (no account system).
- Demo data + the evaluation script above, runnable from a clean clone.

All of the MVP above was in fact working by 12 November (ahead of the 16 November checkpoint
date on the course calendar), per the commit history.

## Stretch goals (not required, not all attempted)

- A second, better evaluation set (more than 10 pairs; a confusable "same item twice" case).
- Server-side automated tests (added after the MVP; see `tests/`).
- Pagination / search-as-you-type on the feed for larger demo datasets.

## Data and external APIs

No external API and no real personal data: all listings, photos and locations in the seeded demo
data are invented (`server/scripts/seedData.js`), consistent with the course's synthetic-data
convention in every lab this term. The only "external" dependency is downloading the open-weight
embedding model once, from Hugging Face, the first time the server runs.

## Who does what

Recorded in `agent-logs/` and in individual commit authorship, per student.
