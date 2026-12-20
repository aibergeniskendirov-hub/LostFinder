import { test } from "node:test";
import assert from "node:assert/strict";

import { cosineSimilarity, vectorToBuffer, bufferToVector } from "../../src/services/embeddings.js";

test("cosineSimilarity of a vector with itself is 1", () => {
  const v = new Float32Array([0.6, 0.8, 0]); // already unit-length
  const score = cosineSimilarity(v, v);
  assert.ok(Math.abs(score - 1) < 1e-6, `expected ~1, got ${score}`);
});

test("cosineSimilarity of orthogonal unit vectors is 0", () => {
  const a = new Float32Array([1, 0]);
  const b = new Float32Array([0, 1]);
  assert.ok(Math.abs(cosineSimilarity(a, b)) < 1e-6);
});

test("cosineSimilarity of opposite vectors is -1", () => {
  const a = new Float32Array([1, 0]);
  const b = new Float32Array([-1, 0]);
  assert.ok(Math.abs(cosineSimilarity(a, b) + 1) < 1e-6);
});

test("vectorToBuffer / bufferToVector round-trips without losing precision", () => {
  const original = Float32Array.from([0.123456, -0.987654, 0, 1, -1, 3.14159]);
  const buffer = vectorToBuffer(original);
  assert.ok(Buffer.isBuffer(buffer));
  const restored = bufferToVector(buffer);
  assert.equal(restored.length, original.length);
  for (let i = 0; i < original.length; i++) {
    assert.equal(restored[i], original[i], `mismatch at index ${i}`);
  }
});
