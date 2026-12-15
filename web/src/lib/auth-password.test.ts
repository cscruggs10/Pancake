import assert from "node:assert/strict";
import test from "node:test";
import { checkPassword, hashPassword, lockReason, MAX_FAILS, nextLock, passwordOk } from "./auth-password";

test("passwords need 8 characters and compare only as a hash", async () => {
  assert.equal(passwordOk("short"), false);
  assert.equal(passwordOk("long-enough"), true);
  const hash = await hashPassword("long-enough");
  assert.notEqual(hash, "long-enough");
  assert.equal(await checkPassword("long-enough", hash), true);
  assert.equal(await checkPassword("wrong-password", hash), false);
});

test("five failed logins lock the account for 15 minutes", () => {
  const now = new Date("2026-12-15T01:00:00.000Z");
  const open = nextLock(MAX_FAILS - 2, now);
  assert.equal(open.lockedUntil, null);
  const locked = nextLock(MAX_FAILS - 1, now);
  assert.match(lockReason({ lockedUntil: locked.lockedUntil, now }) || "", /Wait/);
  assert.match(lockReason({ lockedUntil: locked.lockedUntil, now: new Date(now.getTime() + 1000) }) || "", /Wait/);
  assert.equal(lockReason({ lockedUntil: locked.lockedUntil, now: new Date(now.getTime() + 16 * 60 * 1000) }), null);
});
