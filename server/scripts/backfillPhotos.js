/**
 * Разовый скрипт: подбирает по одному свободно лицензированному фото
 * (Wikimedia Commons) под каждую демо-пару/дистрактор и проставляет его
 * в поле photo_filename у соответствующих объявлений. Не трогает
 * объявления, созданные вручную через UI (у них уже есть/нет своё фото).
 *
 * Запуск: npm run backfill-photos (из server/)
 */
import path from "node:path";
import fs from "node:fs/promises";
import db from "../src/db/index.js";
import { persistValidatedPhoto } from "../src/middleware/upload.js";

const USER_AGENT = "LostFinderStudentProject/1.0 (https://github.com/aibergeniskendirov-hub/LostFinder)";

// seedPairId -> поисковый запрос в Wikimedia Commons
const PHOTO_QUERIES = {
  "pair-1": "smartphone cracked screen",
  "pair-2": "usb-c charger white",
  "pair-3": "student id card",
  "pair-4": "blue notebook gradebook",
  "pair-5": "car keys leather keychain",
  "pair-6": "house keys keychain",
  "pair-7": "black backpack laptop",
  "pair-8": "grey duffel bag gym",
  "pair-9": "black winter jacket hood",
  "pair-10": "grey knitted scarf hat",
  "distractor-1": "white smartphone blue case",
  "distractor-2": "wireless earbuds case",
  "distractor-3": "id card plastic",
  "distractor-4": "passport document",
  "distractor-5": "bicycle lock key",
  "distractor-6": "single door key",
  "distractor-7": "grey backpack",
  "distractor-8": "brown handbag",
  "distractor-9": "blue scarf",
  "distractor-10": "blue sports jacket",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function findImageUrl(query, attempt = 1) {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo" +
    "&generator=search&gsrnamespace=6&gsrlimit=8&iiprop=url|mime" +
    "&iiurlwidth=800&gsrsearch=" +
    encodeURIComponent(`${query} filetype:bitmap`);

  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Wikimedia search failed (${res.status}) for "${query}"`);
  const data = await res.json();

  if (data.error) {
    if (data.error.code === "cirrussearch-too-busy-error" && attempt <= 4) {
      await sleep(3000 * attempt);
      return findImageUrl(query, attempt + 1);
    }
    throw new Error(`Wikimedia API error for "${query}": ${data.error.info}`);
  }

  const pages = Object.values(data.query?.pages ?? {});
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    if (info.mime === "image/jpeg" || info.mime === "image/png") {
      return info.thumburl || info.url;
    }
  }
  return null;
}

async function downloadImage(url) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${url}`);
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function run() {
  const updateStmt = db.prepare(
    `UPDATE listings SET photo_filename = ? WHERE seed_pair_id = ? AND photo_filename IS NULL`
  );

  let updated = 0;
  for (const [seedPairId, query] of Object.entries(PHOTO_QUERIES)) {
    try {
      const imageUrl = await findImageUrl(query);
      if (!imageUrl) {
        console.warn(`Нет подходящего изображения для "${query}" (${seedPairId}), пропускаю.`);
        continue;
      }
      const buffer = await downloadImage(imageUrl);
      const filename = await persistValidatedPhoto({ buffer });
      const info = updateStmt.run(filename, seedPairId);
      updated += info.changes;
      console.log(`${seedPairId}: ${query} -> ${filename} (обновлено объявлений: ${info.changes})`);
    } catch (err) {
      console.error(`${seedPairId}: ошибка — ${err.message}`);
    }
    await sleep(1500);
  }

  console.log(`Готово. Всего обновлено объявлений: ${updated}.`);
}

run();
