import { prisma } from "./db";
import { editWindow } from "./edit-window";
import { enqueue } from "./jobs";

/** Queue a padded preview cut. The full game stays on the worker, not on this server. */
export async function queueClipPreview(clipId: string, familyId: string) {
  const clip = await prisma.clip.findFirst({
    where: { id: clipId, familyId, deletedAt: null },
    include: { game: true },
  });
  if (!clip || clip.reviewStatus !== "approved" || clip.previewKey || clip.startSec == null || clip.endSec == null) return;
  const active = await prisma.job.findFirst({
    where: { clipId: clip.id, type: "clip_preview", status: { in: ["queued", "running"] } },
  });
  if (active) return;
  const window = editWindow({ startSec: clip.startSec, endSec: clip.endSec }, clip.game.durationSec);
  await enqueue({
    type: "clip_preview",
    familyId: clip.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    payload: { startSec: window.minStart, endSec: window.maxEnd },
  });
}
