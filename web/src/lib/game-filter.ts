export const CLIPS_GAME_KEY = "pancake.clipsGame";

export type GameChip = {
  id: string;
  label: string;
  tournamentId: string | null;
  raw: number;
  approved: number;
  edits: number;
};

export function gameChipLabel(game: { teamName?: string | null; opponent?: string | null; title?: string | null; gameDate?: Date | string | null }) {
  const title = game.title?.trim();
  const match = title || `${game.teamName?.trim() || "Us"} vs ${game.opponent?.trim() || "Opponent"}`;
  const date = gameDateLabel(game.gameDate);
  return date ? `${match} · ${date}` : match;
}

export function gameDateLabel(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function clipBucket(clip: { stage: string }): "raw" | "approved" | null {
  if (clip.stage === "rejected") return null;
  if (["approved", "editing", "ready_to_post", "posted"].includes(clip.stage)) return "approved";
  return "raw";
}

export function clipsHref(tab: "raw" | "approved" | "edits", game: string | null, tournament?: string | null) {
  const params = new URLSearchParams();
  if (tab !== "raw") params.set("tab", tab);
  if (tournament) params.set("tournament", tournament);
  if (game) params.set("game", game);
  const query = params.toString();
  return query ? `/app/clips?${query}` : "/app/clips";
}

export function selectedGame(requested: string | null | undefined, games: { id: string }[]) {
  if (requested === "all") return "all";
  if (requested && games.some((game) => game.id === requested)) return requested;
  return games[0]?.id ?? "all";
}

export function countLine(counts: { raw: number; approved: number; edits: number }) {
  const edits = counts.edits === 1 ? "1 edit" : `${counts.edits} edits`;
  return `${counts.raw} raw · ${counts.approved} approved · ${edits}`;
}
