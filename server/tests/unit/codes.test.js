import { test } from "node:test";
import assert from "node:assert/strict";

import { generateControlCode, hashControlCode, verifyControlCode } from "../../src/services/codes.js";

test("generateControlCode produces an 8-character code from the safe alphabet", () => {
  const code = generateControlCode();
  assert.equal(code.length, 8);
  assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]+$/);
});

test("two generated codes are not the same (extremely unlikely to collide)", () => {
  const a = generateControlCode();
  const b = generateControlCode();
  assert.notEqual(a, b);
});

test("the correct code verifies against its own hash", () => {
  const code = generateControlCode();
  const { hash, salt } = hashControlCode(code);
  assert.equal(verifyControlCode(code, hash, salt), true);
});

test("a wrong code does not verify", () => {
  const { hash, salt } = hashControlCode("ABCD2345");
  assert.equal(verifyControlCode("WRONGCOD", hash, salt), false);
});

test("the stored hash never equals the plain code (it actually hashes)", () => {
  const code = "ABCD2345";
  const { hash } = hashControlCode(code);
  assert.notEqual(hash, code);
});

test("hashing the same code twice gives different hashes (random salt)", () => {
  const code = "ABCD2345";
  const first = hashControlCode(code);
  const second = hashControlCode(code);
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.hash, second.hash);
  // but both still verify against the same code
  assert.equal(verifyControlCode(code, first.hash, first.salt), true);
  assert.equal(verifyControlCode(code, second.hash, second.salt), true);
});
