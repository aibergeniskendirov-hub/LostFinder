import { pipeline, env } from "@huggingface/transformers";
import { IMAGE_EMBEDDING_MODEL } from "../config/matching.js";

env.allowLocalModels = true;

let extractorPromise = null;
let modelReady = false;
let modelLoadError = null;

/**
 * Та же ленивая однократная загрузка, что и в services/embeddings.js, но для
 * модели сравнения фотографий (CLIP) -- загружается отдельно и независимо,
 * чтобы сбой/задержка в загрузке модели для фото не ломала текстовый поиск.
 */
function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = pipeline("image-feature-extraction", IMAGE_EMBEDDING_MODEL, {
      dtype: "q8",
    })
      .then((extractor) => {
        modelReady = true;
        return extractor;
      })
      .catch((err) => {
        modelLoadError = err;
        extractorPromise = null;
        throw err;
      });
  }
  return extractorPromise;
}

getExtractor().catch(() => {
  /* ошибка уже сохранена в modelLoadError */
});

export function getImageModelStatus() {
  if (modelReady) return { status: "ready" };
  if (modelLoadError) return { status: "error", message: modelLoadError.message };
  return { status: "loading" };
}

function normalize(float32) {
  let normSq = 0;
  for (let i = 0; i < float32.length; i++) normSq += float32[i] * float32[i];
  const norm = Math.sqrt(normSq) || 1;
  const out = new Float32Array(float32.length);
  for (let i = 0; i < float32.length; i++) out[i] = float32[i] / norm;
  return out;
}

/**
 * Возвращает нормализованный вектор эмбеддинга фотографии (Float32Array).
 * CLIP не нормализует выход сам по себе (в отличие от текстовой модели),
 * поэтому нормализуем вручную -- так переиспользуется тот же
 * cosineSimilarity (простое скалярное произведение), что и для текста.
 *
 * @param {string} absoluteFilePath
 * @returns {Promise<Float32Array>}
 */
export async function embedImageFile(absoluteFilePath) {
  const extractor = await getExtractor();
  const output = await extractor(absoluteFilePath);
  const raw = Float32Array.from(output.data ?? output);
  return normalize(raw);
}
