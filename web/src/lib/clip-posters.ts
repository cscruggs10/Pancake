import { prisma } from "./db";
import { enqueue } from "./jobs";

/** Queue a poster grab for every clip that has a file and no poster yet. */
export async function queueMissingPosters() {
  const clips = await prisma.clip.findMany({
    where: { deletedAt: null, rawKey: { not: null }, posterKey: null },
    select: { id: true, familyId: true, gameId: true },
  });
  const queued: string[] = [];
  for (const clip of clips) {
    const pending = await prisma.job.count({
      where: { clipId: clip.id, type: "clip_poster", status: { in: ["queued", "running"] } },
    });
    if (pending) continue;
    await enqueue({
      type: "clip_poster",
      familyId: clip.familyId,
      gameId: clip.gameId,
      clipId: clip.id,
      payload: {},
    });
    queued.push(clip.id);
  }
  return queued;
}
