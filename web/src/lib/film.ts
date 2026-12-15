/** A game can be clipped from a worker-local source link or a legacy server file. */
export function hasFilm(game: { videoKey?: string | null; sourceUrl?: string | null }) {
  return Boolean(game.videoKey || game.sourceUrl);
}

/** New plays queue a clip only after the scoreboard pass has finished. */
export function clipsCanQueue(game: { status: string; videoKey?: string | null; sourceUrl?: string | null }) {
  return game.status === "ready" && hasFilm(game);
}

/** Full-game object, never a clip cut or a preview frame. */
export function isFullGameKey(key: string | null | undefined) {
  if (!key) return false;
  return key.endsWith("/original.mp4") && !key.includes("/clips/");
}
