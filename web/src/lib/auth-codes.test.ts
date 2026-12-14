import assert from "node:assert/strict";
import test from "node:test";
import { codeFailure, generateCode, hashCode, hashesMatch, MAX_ATTEMPTS, rateLimitReason } from "./auth-codes";

test("codes are 6 digits and only the hash is comparable", () => {
  const code = generateCode();
  assert.match(code, /^\d{6}$/);
  const hash = hashCode(code, "secret");
  assert.notEqual(hash, code);
  assert.equal(hashesMatch(hash, hashCode(code, "secret")), true);
  assert.equal(hashesMatch(hash, hashCode("000000", "secret")), false);
});

test("a code expires after 10 minutes and cannot be reused", () => {
  const issued = new Date("2026-12-14T20:00:00.000Z");
  const fresh = codeFailure({ expiresAt: new Date(issued.getTime() + 10 * 60 * 1000), usedAt: null, attempts: 0, now: new Date(issued.getTime() + 9 * 60 * 1000) });
  const expired = codeFailure({ expiresAt: new Date(issued.getTime() + 10 * 60 * 1000), usedAt: null, attempts: 0, now: new Date(issued.getTime() + 10 * 60 * 1000) });
  const used = codeFailure({ expiresAt: new Date(issued.getTime() + 10 * 60 * 1000), usedAt: issued, attempts: 0, now: issued });
  assert.equal(fresh, null);
  assert.match(expired || "", /doesn't match/);
  assert.match(used || "", /doesn't match/);
});

test("five wrong tries lock the code", () => {
  const expiresAt = new Date(Date.now() + 60_000);
  assert.equal(codeFailure({ expiresAt, usedAt: null, attempts: MAX_ATTEMPTS - 1 }), null);
  assert.match(codeFailure({ expiresAt, usedAt: null, attempts: MAX_ATTEMPTS }) || "", /new one/);
});

test("sends are limited to one a minute and five an hour", () => {
  assert.equal(rateLimitReason({ emailLastMinute: 0, emailLastHour: 0, ipLastMinute: 0, ipLastHour: 0 }), null);
  assert.match(rateLimitReason({ emailLastMinute: 1, emailLastHour: 1, ipLastMinute: 0, ipLastHour: 0 }) || "", /Wait/);
  assert.match(rateLimitReason({ emailLastMinute: 0, emailLastHour: 5, ipLastMinute: 0, ipLastHour: 0 }) || "", /Wait/);
  assert.match(rateLimitReason({ emailLastMinute: 0, emailLastHour: 1, ipLastMinute: 1, ipLastHour: 1 }) || "", /Wait/);
});
