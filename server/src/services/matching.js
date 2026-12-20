import path from "node:path";
import { embedText, cosineSimilarity } from "./embeddings.js";
import { embedImageFile, getImageModelStatus } from "./imageEmbeddings.js";
import { getCachedEmbedding, saveEmbedding } from "../db/embeddingsRepo.js";
import { getCachedImageEmbedding, saveImageEmbedding } from "../db/imageEmbeddingsRepo.js";
import { listActiveCandidates } from "../db/listingsRepo.js";
import { UPLOAD_DIR } from "../config/index.js";
import {
  WEIGHTS,
  MATCH_THRESHOLD,
  TOP_K,
  DATE_PROXIMITY_WINDOW_DAYS,
  PHOTO_MATCH_REASON_THRESHOLD,
} from "../config/matching.js";

const OPPOSITE_TYPE = { lost: "found", found: "lost" };

function listingText(listing) {
  return `${listing.title}. ${listing.description}`;
}

async function getOrComputeEmbedding(listing) {
  const cached = getCachedEmbedding(listing.id);
  if (cached) return cached;
  const vector = await embedText(listingText(listing));
  saveEmbedding(listing.id, vector);
  return vector;
}

/**
 * То же самое, но для фото. Возвращает null, если у объявления нет фото или
 * если модель сравнения фото сейчас недоступна/ещё грузится -- в этом случае
 * фото просто не участвует в балле (а не ломает весь поиск совпадений).
 */
async function getOrComputeImageEmbedding(listing) {
  if (!listing.photoFilename) return null;
  const cached = getCachedImageEmbedding(listing.id);
  if (cached) return cached;
  if (getImageModelStatus().status !== "ready") return null;
  try {
    const vector = await embedImageFile(path.join(UPLOAD_DIR, listing.photoFilename));
    saveImageEmbedding(listing.id, vector);
    return vector;
  } catch {
    return null;
  }
}

function dateProximityScore(dateA, dateB) {
  const a = new Date(dateA);
  const b = new Date(dateB);
  const diffDays = Math.abs((a - b) / (1000 * 60 * 60 * 24));
  if (diffDays >= DATE_PROXIMITY_WINDOW_DAYS) return 0;
  return 1 - diffDays / DATE_PROXIMITY_WINDOW_DAYS;
}

/**
 * Находит до TOP_K вероятных совпадений для объявления, среди активных
 * объявлений противоположного типа.
 *
 * @returns {Promise<{matches: Array, candidatesConsidered: number}>}
 */
export async function findMatches(listing) {
  const oppositeType = OPPOSITE_TYPE[listing.type];
  const candidates = listActiveCandidates(oppositeType, listing.id);

  const queryVector = await getOrComputeEmbedding(listing);
  const queryImageVector = await getOrComputeImageEmbedding(listing);

  const scored = [];
  for (const candidate of candidates) {
    const candidateVector = await getOrComputeEmbedding(candidate);
    const semantic = cosineSimilarity(queryVector, candidateVector);

    const categoryMatch = candidate.category === listing.category;
    const locationMatch =
      candidate.location.trim().toLowerCase() === listing.location.trim().toLowerCase();
    const dateScore = dateProximityScore(listing.eventDate, candidate.eventDate);

    // Фото участвует в балле, только если оно есть у ОБЕИХ сторон и модель
    // сравнения фото доступна -- иначе фото-бонус просто 0, формула для
    // объявлений без фото не меняется.
    let photoSimilarity = null;
    if (queryImageVector) {
      const candidateImageVector = await getOrComputeImageEmbedding(candidate);
      if (candidateImageVector) {
        photoSimilarity = cosineSimilarity(queryImageVector, candidateImageVector);
      }
    }

    const score =
      WEIGHTS.semantic * semantic +
      WEIGHTS.category * (categoryMatch ? 1 : 0) +
      WEIGHTS.location * (locationMatch ? 1 : 0) +
      WEIGHTS.date * dateScore +
      WEIGHTS.photo * (photoSimilarity ?? 0);

    const reasons = [];
    if (photoSimilarity !== null && photoSimilarity >= PHOTO_MATCH_REASON_THRESHOLD) {
      reasons.push("похожее фото");
    }
    if (categoryMatch) reasons.push("совпала категория");
    if (locationMatch) reasons.push("совпало место");
    if (dateScore > 0) reasons.push("близкие даты");
    if (reasons.length === 0) reasons.push("совпадение найдено только по смыслу описания");

    scored.push({
      listing: candidate,
      score,
      semanticSimilarity: semantic,
      photoSimilarity,
      reasons,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const matches = scored.filter((m) => m.score >= MATCH_THRESHOLD).slice(0, TOP_K);

  return { matches, candidatesConsidered: candidates.length };
}

export { getOrComputeEmbedding, listingText };
