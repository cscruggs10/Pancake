import assert from "node:assert/strict";
import test from "node:test";
import { clipsCanQueue, hasFilm, isFullGameKey } from "./film";

test("a YouTube game is ready to clip without a server copy of the full video", () => {
  assert.equal(hasFilm({ videoKey: null, sourceUrl: "https://www.youtube.com/watch?v=abc" }), true);
  assert.equal(clipsCanQueue({ status: "ready", videoKey: null, sourceUrl: "https://www.youtube.com/watch?v=abc" }), true);
  assert.equal(clipsCanQueue({ status: "preparing", videoKey: null, sourceUrl: "https://www.youtube.com/watch?v=abc" }), false);
  assert.equal(clipsCanQueue({ status: "finished", videoKey: null, sourceUrl: "https://www.youtube.com/watch?v=abc" }), false);
});

test("full-game cleanup only matches original.mp4, not clips or previews", () => {
  assert.equal(isFullGameKey("fam/game/original.mp4"), true);
  assert.equal(isFullGameKey("fam/game/clips/clip/raw.mp4"), false);
  assert.equal(isFullGameKey("fam/game/preview.jpg"), false);
  assert.equal(isFullGameKey(null), false);
});
