import assert from "node:assert/strict";
import test from "node:test";
import { snapOffset, windowFromOffsets } from "./constants";

test("offsets snap to 5 seconds inside two minutes", () => {
  assert.equal(snapOffset(3), 5);
  assert.equal(snapOffset(-3), -5);
  assert.equal(snapOffset(121), 120);
  assert.equal(snapOffset(-130), -120);
});

test("window stays inside the video and keeps end after start", () => {
  const window = windowFromOffsets(6, -10, 5, 24);
  assert.equal(window.startOffset, -10);
  assert.equal(window.endOffset, 5);
  assert.equal(window.startSec, 0);
  assert.ok(window.endSec > window.startSec);
  assert.ok(window.endSec <= 24);
});
