import assert from "node:assert/strict";
import test from "node:test";
import { clipBucket, clipsHref, countLine, gameChipLabel, selectedGame } from "./game-filter";

test("a game chip names the match and the date", () => {
  assert.equal(
    gameChipLabel({ teamName: "MVA", opponent: "Arkansas Elite", gameDate: "2026-12-13T00:00:00.000Z" }),
    "MVA vs Arkansas Elite · Dec 13",
  );
  assert.equal(gameChipLabel({ title: "Finals", teamName: "MVA", opponent: "Arkansas Elite" }), "Finals");
  assert.equal(countLine({ raw: 3, approved: 5, edits: 2 }), "3 raw · 5 approved · 2 edits");
});

test("the clip tabs keep the same game", () => {
  assert.equal(clipsHref("raw", "g1"), "/app/clips?game=g1");
  assert.equal(clipsHref("approved", "g1"), "/app/clips?tab=approved&game=g1");
  assert.equal(clipsHref("edits", "all"), "/app/clips?tab=edits&game=all");
  assert.equal(selectedGame(null, [{ id: "new" }, { id: "old" }]), "new");
  assert.equal(selectedGame("all", [{ id: "new" }]), "all");
  assert.equal(selectedGame("missing", [{ id: "new" }]), "new");
  assert.equal(clipBucket({ stage: "logged" }), "raw");
  assert.equal(clipBucket({ stage: "posted" }), "approved");
  assert.equal(clipBucket({ stage: "ready_to_post" }), "approved");
  assert.equal(clipBucket({ stage: "rejected" }), null);
});
