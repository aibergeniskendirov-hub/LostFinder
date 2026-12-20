import { test } from "node:test";
import assert from "node:assert/strict";

// Этот тест должен проверять "нет кредов -> не отправляем, не падаем" именно
// в тестовом окружении -- независимо от того, что лежит в локальном
// server/.env у разработчика (там могут быть настоящие Gmail-креды для
// ручной проверки письма, см. README). dotenv по умолчанию не перезаписывает
// уже существующие переменные окружения, поэтому если выставить их в пустую
// строку до того, как config/index.js первый раз импортируется (через
// динамический import ниже), -- настоящие значения из .env сюда не попадут.
process.env.GMAIL_USER = "";
process.env.GMAIL_APP_PASSWORD = "";

const { sendMatchNotification } = await import("../../src/services/notifications.js");

test("without Gmail credentials configured, sending resolves to false and does not throw", async () => {
  const sent = await sendMatchNotification({
    to: "owner@example.com",
    ownListing: { id: 1, title: "Потерян рюкзак", type: "lost" },
    matchedListing: { id: 2, title: "Найден рюкзак", type: "found" },
    score: 0.87,
  });
  assert.equal(sent, false);
});
