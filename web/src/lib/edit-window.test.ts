import assert from "node:assert/strict";
import test from "node:test";
import { clampEditRange, editRangeError, editWindow } from "./edit-window";

test("an edit can move 10 seconds outside the original clip and no further", () => {
  const window = editWindow({ startSec: 40, endSec: 48 }, 120);
  assert.equal(window.minStart, 30);
  assert.equal(window.maxEnd, 58);
  assert.equal(editRangeError(30, 58, window), null);
  assert.match(editRangeError(29, 48, window) || "", /10 seconds/);
  assert.match(editRangeError(40, 59, window) || "", /10 seconds/);
  const inside = clampEditRange(44, 46, window);
  assert.deepEqual(inside, { startSec: 44, endSec: 46 });
});

test("the pad stops at the start of the film", () => {
  const window = editWindow({ startSec: 4, endSec: 9 }, 30);
  assert.equal(window.minStart, 0);
  assert.equal(editRangeError(0, 12, window), null);
});
