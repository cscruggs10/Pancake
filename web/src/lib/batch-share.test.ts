import assert from "node:assert/strict";
import test from "node:test";
import { shareFileName, splitShareBatches, stitchPrompt } from "./batch-share";

const clips = [
  { setNumber: 2, scoreFor: 22, scoreAgainst: 17, actionLabel: "kill" },
  { setNumber: 1, scoreFor: 12, scoreAgainst: 10, actionLabel: "dig" },
];

test("share names keep order, set, and score", () => {
  assert.equal(shareFileName(clips[0], 0), "01 Set 2 22-17 Kill.mp4");
  assert.equal(shareFileName(clips[1], 1), "02 Set 1 12-10 Dig.mp4");
});

test("the stitch prompt lists clips in order and stays short", () => {
  const prompt = stitchPrompt(clips);
  assert.equal(
    prompt,
    "Stitch these volleyball clips into one highlight reel in this order: 1) Set 2, 22-17, Kill; 2) Set 1, 12-10, Dig.",
  );
  assert.ok(prompt.length < 280);
});

test("a batch splits when the phone rejects the next file", () => {
  const files = [{ size: 10 }, { size: 10 }, { size: 10 }];
  const batches = splitShareBatches(files, (batch) => batch.length <= 2, 10, 1000);
  assert.deepEqual(batches.map((batch) => batch.length), [2, 1]);
});

test("a batch splits on the file-count and size caps", () => {
  const files = [{ size: 40 }, { size: 40 }, { size: 40 }];
  const bySize = splitShareBatches(files, () => true, 10, 80);
  assert.deepEqual(bySize.map((batch) => batch.length), [2, 1]);
  const byCount = splitShareBatches(files, () => true, 2, 1000);
  assert.deepEqual(byCount.map((batch) => batch.length), [2, 1]);
});
