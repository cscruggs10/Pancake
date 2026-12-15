import assert from "node:assert/strict";
import test from "node:test";
import { previewSetFromResult, readPreviewSet } from "./preview-frames";

test("a worker result keeps only this game's frames and the chosen index", () => {
  const set = previewSetFromResult(
    { previewKeys: ["fam/game/frames/0.jpg", "fam/game/frames/1.jpg", "../nope.jpg", "other/game/frames/2.jpg"], previewIndex: 1 },
    "fam",
    "game",
    "fam/game/preview.jpg",
  );
  assert.deepEqual(set, { keys: ["fam/game/frames/0.jpg", "fam/game/frames/1.jpg"], index: 1 });
});

test("an older game with one preview still has a frame to show", () => {
  assert.deepEqual(readPreviewSet(null, "fam/game/preview.jpg"), { keys: ["fam/game/preview.jpg"], index: 0 });
});
