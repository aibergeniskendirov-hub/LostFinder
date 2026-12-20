import { test } from "node:test";
import assert from "node:assert/strict";

import { validateListingInput } from "../../src/services/validateListing.js";

const VALID = {
  type: "lost",
  title: "Чёрный рюкзак",
  description: "Потерян в библиотеке",
  category: "bags",
  location: "Библиотека",
  eventDate: "2026-01-01",
};

test("a fully valid listing has no errors", () => {
  assert.deepEqual(validateListingInput(VALID), []);
});

test("rejects an empty title", () => {
  const errors = validateListingInput({ ...VALID, title: "" });
  assert.ok(errors.some((e) => e.includes("Название")));
});

test("rejects a future event date", () => {
  const errors = validateListingInput({ ...VALID, eventDate: "2099-01-01" });
  assert.ok(errors.some((e) => e.includes("будущем")));
});

test("rejects an invalid category", () => {
  const errors = validateListingInput({ ...VALID, category: "spaceship" });
  assert.ok(errors.some((e) => e.includes("категория")));
});

test("rejects an invalid type", () => {
  const errors = validateListingInput({ ...VALID, type: "borrowed" });
  assert.ok(errors.length > 0);
});

test("rejects a title over the length limit", () => {
  const errors = validateListingInput({ ...VALID, title: "a".repeat(200) });
  assert.ok(errors.some((e) => e.includes("Название")));
});

test("rejects a malformed date string", () => {
  const errors = validateListingInput({ ...VALID, eventDate: "01/01/2026" });
  assert.ok(errors.some((e) => e.includes("Дата")));
});

test("an empty contactEmail is fine (it is optional)", () => {
  assert.deepEqual(validateListingInput({ ...VALID, contactEmail: "" }), []);
});

test("a valid contactEmail is accepted", () => {
  assert.deepEqual(validateListingInput({ ...VALID, contactEmail: "student@example.com" }), []);
});

test("rejects a malformed contactEmail", () => {
  const errors = validateListingInput({ ...VALID, contactEmail: "not-an-email" });
  assert.ok(errors.some((e) => e.includes("Email")));
});
