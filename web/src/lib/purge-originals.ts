import { prisma } from "./db";
import { isFullGameKey } from "./film";
import { removeKey } from "./storage";

const BUSY = ["queued", "running"] as const;
const NEEDS_VIDEO = ["ingest", "index_scoreboard", "process_plays", "resolve_clip", "render_clip", "render_vertical", "render_edit", "clip_preview", "preview_frames"];

/**
 * Drop leftover full-game files for YouTube games that nothing is processing.
 * Games with a queued or running job keep their file so an in-flight worker can finish.
 * Clip cuts and preview frames are never deleted.
 */
export async function purgeIdleYoutubeOriginals() {
  const games = await prisma.game.findMany({
    where: { sourceType: "youtube", sourceUrl: { not: null }, videoKey: { not: null } },
    select: { id: true, videoKey: true },
  });
  const removed: string[] = [];
  for (const game of games) {
    if (!isFullGameKey(game.videoKey)) continue;
    const active = await prisma.job.count({
      where: { gameId: game.id, status: { in: [...BUSY] }, type: { in: NEEDS_VIDEO } },
    });
    if (active > 0) continue;
    await removeKey(game.videoKey);
    await prisma.game.update({ where: { id: game.id }, data: { videoKey: null } });
    removed.push(game.id);
  }
  return removed;
}
