import assert from "node:assert/strict";
import test from "node:test";
import { boxForVideo, keepPinnedReadings, videoIdOf } from "./scoreboard-reuse";

test("a known film keeps the corrected scoreboard box", () => {
  const box = boxForVideo("8GxNHOuVPRs", { x: 691, y: 670, w: 538, h: 97, teamSide: "right" });
  assert.deepEqual(box, { x: 750, y: 935, w: 420, h: 70, teamSide: "left" });
  assert.equal(keepPinnedReadings("8GxNHOuVPRs", 3551), true);
  assert.equal(keepPinnedReadings("8GxNHOuVPRs", 3), false);
});

test("other videos use the donor box, and youtube ids ignore link extras", () => {
  const box = boxForVideo("abc", { x: 1, y: 2, w: 3, h: 4, teamSide: "right" });
  assert.equal(box.x, 1);
  assert.equal(videoIdOf({ youtubeId: null, sourceUrl: "https://www.youtube.com/watch?v=8GxNHOuVPRs&t=12" }), "8GxNHOuVPRs");
});
