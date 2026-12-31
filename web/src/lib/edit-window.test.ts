import assert from "node:assert/strict";
import test from "node:test";
import { clampEditRange, editRangeError, editWindow, nudgeTime, previewTime } from "./edit-window";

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

test("nudges stay inside the padded window and map onto the preview file", () => {
  const window = editWindow({ startSec: 40, endSec: 48 }, 120);
  assert.equal(nudgeTime(40, -1, window.minStart, 47.6), 39);
  assert.equal(nudgeTime(30, -1, window.minStart, 47.6), 30);
  assert.equal(nudgeTime(48, 0.1, 40.4, window.maxEnd), 48.1);
  assert.equal(previewTime(30, 30), 0);
  assert.equal(previewTime(41.5, 30), 11.5);
});

test("the pad stops at the start of the film", () => {
  const window = editWindow({ startSec: 4, endSec: 9 }, 30);
  assert.equal(window.minStart, 0);
  assert.equal(editRangeError(0, 12, window), null);
});
