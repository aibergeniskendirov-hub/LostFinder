// Integration tests against the real Express app, started on a random port, with its own
// throwaway SQLite file and uploads folder (set via env *before* importing app.js, so
// src/config/index.js and src/db/index.js pick them up instead of the real dev database).
//
// Deliberately NOT covered here: POST /api/listings/:id/match. That route lazily downloads a
// ~118 MB embedding model on first use (server/src/services/embeddings.js), which is too slow
// and network-dependent for a fast test/CI run. The AI feature itself is evaluated separately
// and reproducibly by `node scripts/evaluate.js` (see README.md and agent-logs/04-*.md), which
// is the right place to measure it; these tests only cover the parts of the API that do not need
// the model.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lostfinder-test-"));
process.env.DB_PATH = path.join(tmpDir, "test.sqlite");
process.env.UPLOAD_DIR = path.join(tmpDir, "uploads");
process.env.CLIENT_ORIGIN = "http://localhost:5173";

const { default: app } = await import("../../src/app.js");

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function validListingForm() {
  const form = new FormData();
  form.set("type", "lost");
  form.set("title", "Тестовый зонт");
  form.set("description", "Забыт в аудитории 204");
  form.set("category", "other");
  form.set("location", "Аудитория 204");
  form.set("eventDate", "2026-01-15");
  return form;
}

test("GET /api/health responds ok", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test("GET /api/meta lists the six fixed categories", async () => {
  const res = await fetch(`${baseUrl}/api/meta`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.categories.length, 6);
  assert.ok(body.categories.some((c) => c.value === "bags"));
});

test("POST /api/listings creates a listing and returns a one-time control code", async () => {
  const res = await fetch(`${baseUrl}/api/listings`, { method: "POST", body: validListingForm() });
  const body = await res.json();
  assert.equal(res.status, 201);
  assert.equal(body.listing.status, "active");
  assert.equal(body.listing.type, "lost");
  assert.equal(typeof body.controlCode, "string");
  assert.equal(body.controlCode.length, 8);
});

test("POST /api/listings rejects a future event date", async () => {
  const form = validListingForm();
  form.set("eventDate", "2099-01-01");
  const res = await fetch(`${baseUrl}/api/listings`, { method: "POST", body: form });
  assert.equal(res.status, 400);
});

test("POST /api/listings rejects an empty title", async () => {
  const form = validListingForm();
  form.set("title", "");
  const res = await fetch(`${baseUrl}/api/listings`, { method: "POST", body: form });
  assert.equal(res.status, 400);
});

test("a listing's control code is never returned again by GET", async () => {
  const createRes = await fetch(`${baseUrl}/api/listings`, { method: "POST", body: validListingForm() });
  const { listing } = await createRes.json();
  const getRes = await fetch(`${baseUrl}/api/listings/${listing.id}`);
  const body = await getRes.json();
  assert.equal(body.listing.controlCode, undefined);
  assert.equal(JSON.stringify(body).includes("controlCode"), false);
});

test("closing with the wrong code is rejected, with the right code it succeeds", async () => {
  const createRes = await fetch(`${baseUrl}/api/listings`, { method: "POST", body: validListingForm() });
  const { listing, controlCode } = await createRes.json();

  const wrong = await fetch(`${baseUrl}/api/listings/${listing.id}/close`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "WRONGCOD" }),
  });
  assert.equal(wrong.status, 403);

  const right = await fetch(`${baseUrl}/api/listings/${listing.id}/close`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: controlCode }),
  });
  assert.equal(right.status, 200);
  const body = await right.json();
  assert.equal(body.listing.status, "returned");
});

test("GET /api/listings filters by type and category", async () => {
  const lost = await fetch(`${baseUrl}/api/listings?type=lost`);
  const lostBody = await lost.json();
  assert.ok(lostBody.listings.every((l) => l.type === "lost"));

  const bags = await fetch(`${baseUrl}/api/listings?category=bags`);
  const bagsBody = await bags.json();
  assert.ok(bagsBody.listings.every((l) => l.category === "bags"));
});

test("an invalid category filter is rejected, not silently ignored", async () => {
  const res = await fetch(`${baseUrl}/api/listings?category=spaceship`);
  assert.equal(res.status, 400);
});
