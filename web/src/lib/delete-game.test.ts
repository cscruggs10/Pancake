import assert from "node:assert/strict";
import test from "node:test";
import { DELETE_GAME_CONFIRM } from "./delete-game-copy";

test("the delete-game confirm says approved clips are removed", () => {
  assert.match(DELETE_GAME_CONFIRM, /approved clips/);
  assert.match(DELETE_GAME_CONFIRM, /cannot be undone/);
});
