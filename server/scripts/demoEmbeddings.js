/**
 * Демонстрационный скрипт для защиты: показывает не итоговый балл, а то, из
 * чего он на самом деле складывается -- реальные числовые векторы (эмбеддинги)
 * модели и сам расчёт косинусного сходства по ним, построчно, на экране.
 *
 * Запуск (два текста в кавычках):
 *   npm run demo:embeddings -- "Потерял чёрную флешку" "Found a black USB stick"
 *
 * Без аргументов использует встроенный пример (одна и та же вещь, два языка,
 * без единого общего слова).
 */
import { embedText, cosineSimilarity } from "../src/services/embeddings.js";
import { EMBEDDING_MODEL } from "../src/config/matching.js";

const DEFAULT_A = "Потерял чёрную флешку возле кассы в столовой.";
const DEFAULT_B = "Found a small black USB stick near the checkout at the cafeteria.";

const [textA, textB] = process.argv.slice(2).length === 2 ? process.argv.slice(2) : [DEFAULT_A, DEFAULT_B];

function preview(vector, n = 8) {
  return Array.from(vector.slice(0, n)).map((x) => x.toFixed(4)).join(", ");
}

function sharedWords(a, b) {
  const tok = (t) => new Set((t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => w.length > 2));
  const setA = tok(a);
  const setB = tok(b);
  return [...setA].filter((w) => setB.has(w));
}

async function run() {
  console.log(`Модель: ${EMBEDDING_MODEL}`);
  console.log(`Текст A: "${textA}"`);
  console.log(`Текст B: "${textB}"`);
  console.log();

  const common = sharedWords(textA, textB);
  console.log(`Общих слов (>2 букв) между A и B: ${common.length ? common.join(", ") : "НЕТ ни одного"}`);
  console.log("-> значит, поиск по ключевым словам здесь в принципе не может дать совпадение.");
  console.log();

  console.log("Считаю эмбеддинги (реальный проход через модель, не кэш демо-данных)...");
  const vecA = await embedText(textA);
  const vecB = await embedText(textB);

  console.log();
  console.log(`Размерность вектора: ${vecA.length} чисел`);
  console.log(`Вектор A (первые 8 из ${vecA.length}): [${preview(vecA)}, ...]`);
  console.log(`Вектор B (первые 8 из ${vecB.length}): [${preview(vecB)}, ...]`);

  const sim = cosineSimilarity(vecA, vecB);
  console.log();
  console.log(`Косинусное сходство (скалярное произведение нормированных векторов): ${sim.toFixed(4)}`);
  console.log(
    sim > 0.5
      ? "-> модель считает тексты похожими по смыслу, несмотря на отсутствие общих слов."
      : "-> модель НЕ считает тексты похожими."
  );
}

run();
