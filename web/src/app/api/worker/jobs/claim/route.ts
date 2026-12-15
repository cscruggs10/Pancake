import { prisma } from "@/lib/db";
import { fail, json, workerOk } from "@/lib/http";
import { claimNext } from "@/lib/jobs";
import { signedGet } from "@/lib/storage";

export async function POST(request: Request) {
  if (!workerOk(request)) return fail("Worker token rejected.", 401);
  const body = await request.json().catch(() => ({}));
  const workerId = String(body?.workerId || "worker").slice(0, 80);
  const job = await claimNext(workerId);
  if (!job) return json({ job: null });
  const game = job.gameId ? await prisma.game.findUnique({ where: { id: job.gameId } }) : null;
  const payload = { ...(job.payload as Record<string, unknown>) };
  let videoUrl: string | null = null;
  if (game?.videoKey) videoUrl = await signedGet(game.videoKey, 6 * 3600);
  if (job.type === "clip_poster" && job.clipId) {
    const clip = await prisma.clip.findUnique({ where: { id: job.clipId } });
    if (clip?.rawKey && !clip.deletedAt) payload.clipUrl = await signedGet(clip.rawKey, 6 * 3600);
  }
  if (job.type === "export_mov" && typeof payload.sourceKey === "string") {
    payload.sourceUrl = await signedGet(payload.sourceKey, 6 * 3600);
  } else if (game?.sourceUrl && typeof payload.sourceUrl !== "string") {
    payload.sourceUrl = game.sourceUrl;
  }
  return json({
    job: {
      id: job.id,
      type: job.type,
      familyId: job.familyId,
      gameId: job.gameId,
      clipId: job.clipId,
      outputId: job.outputId,
      payload,
      videoUrl,
      sourceUrl: job.type === "export_mov" ? null : game?.sourceUrl ?? null,
      sourceType: game?.sourceType ?? null,
    },
  });
}
