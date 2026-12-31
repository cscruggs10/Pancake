export function tournamentName(value: unknown) {
  const name = String(value || "").trim().slice(0, 80);
  return name || null;
}

export function optionalDate(value: unknown) {
  if (value == null || value === "") return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function optionalText(value: unknown, max = 80) {
  const text = String(value || "").trim().slice(0, max);
  return text || null;
}

/** Deleting a tournament keeps its games and clears their tournament. */
export const TOURNAMENT_DELETE_COPY = "Delete this tournament? Its games stay, under No tournament.";

export function groupGames<T extends { tournamentId: string | null; gameDate: string | null; createdAt: string }>(
  tournaments: { id: string; name: string; createdAt: string }[],
  games: T[],
) {
  const newest = [...tournaments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const byDate = (rows: T[]) =>
    [...rows].sort((a, b) => {
      const left = a.gameDate || "";
      const right = b.gameDate || "";
      if (left !== right) {
        if (!left) return 1;
        if (!right) return -1;
        return right.localeCompare(left);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  return {
    groups: newest.map((tournament) => ({
      id: tournament.id,
      name: tournament.name,
      games: byDate(games.filter((game) => game.tournamentId === tournament.id)),
    })),
    loose: byDate(games.filter((game) => !game.tournamentId)),
  };
}

export function resolveClipScope(
  tournaments: { id: string }[],
  games: { id: string; tournamentId: string | null }[],
  requestedTournament: string | null | undefined,
  requestedGame: string | null | undefined,
) {
  const game = requestedGame && requestedGame !== "all" ? games.find((row) => row.id === requestedGame) : null;
  let tournament = "all";
  if (requestedTournament === "none" || requestedTournament === "all") tournament = requestedTournament;
  else if (requestedTournament && tournaments.some((row) => row.id === requestedTournament)) tournament = requestedTournament;
  else if (game) tournament = game.tournamentId || "none";
  else if (tournaments[0]) tournament = tournaments[0].id;
  else if (games.some((row) => !row.tournamentId)) tournament = "none";

  const inTournament = games.filter((row) => {
    if (tournament === "all") return true;
    if (tournament === "none") return !row.tournamentId;
    return row.tournamentId === tournament;
  });
  if (game && inTournament.some((row) => row.id === game.id)) return { tournament, game: game.id };
  return { tournament, game: "all" };
}
