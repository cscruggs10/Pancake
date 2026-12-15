import assert from "node:assert/strict";
import test from "node:test";
import { activityBadges, activityKind, activityPhrase, activityPlatform, actorFirstName } from "./activity";

test("activity badges stay compact and keep the platform", () => {
  assert.deepEqual(
    activityBadges([
      { kind: "saved", platform: null },
      { kind: "saved", platform: null },
      { kind: "posted", platform: "instagram" },
      { kind: "posted", platform: "tiktok" },
      { kind: "downloaded", platform: null },
    ]),
    ["Saved", "Posted to IG", "Posted to TikTok", "Downloaded"],
  );
  assert.equal(activityPhrase({ kind: "posted", platform: "instagram" }), "Posted to Instagram");
  assert.equal(activityPhrase({ kind: "saved", platform: null }), "Saved to phone");
  assert.equal(activityKind("shared"), "shared");
  assert.equal(activityKind("nope"), null);
  assert.equal(activityPlatform("instagram"), "instagram");
  assert.equal(activityPlatform("myspace"), null);
  assert.equal(actorFirstName("Corey Scruggs"), "Corey");
});
