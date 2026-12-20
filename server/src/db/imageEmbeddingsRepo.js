import db from "./index.js";
import { vectorToBuffer, bufferToVector } from "../services/embeddings.js";
import { IMAGE_MODEL_VERSION } from "../config/matching.js";

const getStmt = db.prepare(
  `SELECT vector FROM image_embeddings WHERE listing_id = ? AND model_version = ?`
);
const upsertStmt = db.prepare(`
  INSERT INTO image_embeddings (listing_id, model_version, vector)
  VALUES (@listingId, @modelVersion, @vector)
  ON CONFLICT (listing_id, model_version) DO UPDATE SET vector = excluded.vector, computed_at = datetime('now')
`);

/** Возвращает закэшированный вектор фото для текущей версии модели, или null. */
export function getCachedImageEmbedding(listingId) {
  const row = getStmt.get(listingId, IMAGE_MODEL_VERSION);
  return row ? bufferToVector(row.vector) : null;
}

export function saveImageEmbedding(listingId, vector) {
  upsertStmt.run({
    listingId,
    modelVersion: IMAGE_MODEL_VERSION,
    vector: vectorToBuffer(vector),
  });
}
