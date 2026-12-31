import assert from "node:assert/strict";
import test from "node:test";
import { groupGames, resolveClipScope, tournamentName, TOURNAMENT_DELETE_COPY } from "./tournaments";

test("a tournament needs a name, and deleting one keeps the games", () => {
  assert.equal(tournamentName("  Mighty Mississippi  "), "Mighty Mississippi");
  assert.equal(tournamentName("   "), null);
  assert.match(TOURNAMENT_DELETE_COPY, /No tournament/);
});

test("games group under the newest tournament, with undated games after dated ones", () => {
  const grouped = groupGames(
    [
      { id: "old", name: "Spring", createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "new", name: "Mighty Mississippi", createdAt: "2026-12-30T00:00:00.000Z" },
    ],
    [
      { id: "a", tournamentId: "new", gameDate: "2026-12-13", createdAt: "2026-12-01T00:00:00.000Z" },
      { id: "b", tournamentId: "new", gameDate: null, createdAt: "2026-12-20T00:00:00.000Z" },
      { id: "c", tournamentId: null, gameDate: "2026-11-01", createdAt: "2026-11-01T00:00:00.000Z" },
    ],
  );
  assert.deepEqual(grouped.groups.map((group) => group.name), ["Mighty Mississippi", "Spring"]);
  assert.deepEqual(grouped.groups[0].games.map((game) => game.id), ["a", "b"]);
  assert.deepEqual(grouped.loose.map((game) => game.id), ["c"]);
});

test("a game link opens its tournament, and a tournament can show every game", () => {
  const tournaments = [{ id: "t1" }];
  const games = [
    { id: "g1", tournamentId: "t1" },
    { id: "g2", tournamentId: null },
  ];
  assert.deepEqual(resolveClipScope(tournaments, games, null, "g1"), { tournament: "t1", game: "g1" });
  assert.deepEqual(resolveClipScope(tournaments, games, "t1", "all"), { tournament: "t1", game: "all" });
  assert.deepEqual(resolveClipScope(tournaments, games, null, null), { tournament: "t1", game: "all" });
  assert.deepEqual(resolveClipScope(tournaments, games, "none", null), { tournament: "none", game: "all" });
});
