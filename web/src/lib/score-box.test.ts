import assert from "node:assert/strict";
import test from "node:test";
import { clampBox, resizeBox } from "./score-box";

test("corner handles resize and stay inside the frame", () => {
  const start = { x: 100, y: 80, w: 200, h: 60 };
  const bigger = resizeBox(start, "se", 40, 20, 1280, 720);
  assert.deepEqual(bigger, { x: 100, y: 80, w: 240, h: 80 });
  const smaller = resizeBox(start, "nw", 30, 10, 1280, 720);
  assert.deepEqual(smaller, { x: 130, y: 90, w: 170, h: 50 });
  const clamped = resizeBox(start, "e", 5000, 0, 1280, 720);
  assert.equal(clamped.x + clamped.w, 1280);
  assert.ok(clamped.w >= 48);
});

test("a handle cannot shrink the box below the minimum", () => {
  const start = { x: 100, y: 80, w: 200, h: 60 };
  const shrunk = resizeBox(start, "w", 190, 0, 1280, 720);
  assert.equal(shrunk.w, 48);
  assert.equal(shrunk.x, 252);
  const flat = resizeBox(start, "n", 0, 80, 1280, 720);
  assert.equal(flat.h, 28);
});

test("dragging moves the box and clamps to the frame", () => {
  const moved = resizeBox({ x: 10, y: 10, w: 80, h: 40 }, "move", -40, -40, 1280, 720);
  assert.deepEqual(moved, { x: 0, y: 0, w: 80, h: 40 });
  assert.deepEqual(clampBox({ x: -5, y: 5, w: 10, h: 10 }, 320, 180).w, 48);
});
