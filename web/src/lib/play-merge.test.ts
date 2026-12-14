import assert from "node:assert/strict";
import test from "node:test";
import { mergePlays } from "./play-merge";
import type { PlayInput } from "./types";

function play(partial: Partial<PlayInput> & Pick<PlayInput, "clientId">): PlayInput {
  return {
    setNumber: 1,
    scoreFor: 1,
    scoreAgainst: 0,
    actionLabel: "kill",
    note: null,
    wallClock: "2026-12-14T18:00:00.000Z",
    updatedAt: "2026-12-14T18:00:00.000Z",
    ...partial,
  };
}

test("local pending edit beats an older server row", () => {
  const server = [play({ clientId: "a", scoreFor: 5, updatedAt: "2026-12-14T18:00:00.000Z" })];
  const local = [play({ clientId: "a", scoreFor: 6, updatedAt: "2026-12-14T18:00:05.000Z", pending: true })];
  const merged = mergePlays(server, local);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].scoreFor, 6);
});

test("server wins when it is newer, and deletes disappear", () => {
  const server = [play({ clientId: "a", scoreFor: 8, updatedAt: "2026-12-14T18:01:00.000Z" })];
  const local = [
    play({ clientId: "a", scoreFor: 1, updatedAt: "2026-12-14T18:00:00.000Z", pending: true }),
    play({ clientId: "b", deleted: true, pending: true, wallClock: "2026-12-14T18:02:00.000Z" }),
  ];
  const merged = mergePlays(server, local);
  assert.deepEqual(merged.map((row) => row.clientId), ["a"]);
  assert.equal(merged[0].scoreFor, 8);
});

test("offline-only plays stay in the list", () => {
  const merged = mergePlays([], [play({ clientId: "c", pending: true, wallClock: "2026-12-14T18:03:00.000Z" })]);
  assert.equal(merged[0].clientId, "c");
});
