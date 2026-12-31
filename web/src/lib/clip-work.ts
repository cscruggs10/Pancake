import type { ClipDTO, WorkDTO } from "./types";
import { prisma } from "./db";
import { RETRY_COOLDOWN_MS, isStale } from "./job-health";
import { enqueue, reclaimStaleJobs } from "./jobs";

const CLIP_JOBS = ["resolve_clip", "render_clip", "process_plays"];

function toWork(job: { id: string; status: string; progress: number; message: string | null; createdAt: Date; updatedAt: Date }): WorkDTO {
  return {
    jobId: job.id,
    status: job.status,
    progress: job.progress,
    message: job.message,
    createdAt: job.createdAt.toISOString(),
    heartbeatAt: job.updatedAt.toISOString(),
  };
}

export async function attachClipWork<T extends ClipDTO>(clips: T[]): Promise<T[]> {
  if (!clips.length) return clips;
  await reclaimStaleJobs();
  const clipIds = clips.map((clip) => clip.id);
  const gameIds = [...new Set(clips.map((clip) => clip.gameId))];
  const jobs = await prisma.job.findMany({
    where: {
      status: { in: ["queued", "running", "failed"] },
      OR: [
        { clipId: { in: clipIds }, type: { in: CLIP_JOBS } },
        { gameId: { in: gameIds }, type: "process_plays", clipId: null },
      ],
    },
    orderBy: { createdAt: "desc" },
  });
  return clips.map((clip) => {
    const own = jobs.find((job) => job.clipId === clip.id && job.status !== "failed")
      || jobs.find((job) => job.clipId === clip.id);
    const gameJob = jobs.find((job) => job.gameId === clip.gameId && job.type === "process_plays" && job.status !== "failed");
    const processing = ["logged", "queued", "finding", "rendering"].includes(clip.status);
    const job = processing ? own || gameJob : clip.status === "failed" ? own : null;
    return { ...clip, work: job ? toWork(job) : null };
  });
}

export async function retryClip(familyId: string, clipId: string) {
  const clip = await prisma.clip.findFirst({ where: { id: clipId, familyId, deletedAt: null } });
  if (!clip) return { error: "Clip not found.", status: 404 as const };
  await reclaimStaleJobs();

  const active = await prisma.job.findMany({
    where: {
      familyId,
      status: { in: ["queued", "running"] },
      OR: [{ clipId }, { gameId: clip.gameId, type: "process_plays" }],
    },
    orderBy: { createdAt: "desc" },
  });
  const current = active.find((job) => job.clipId === clipId) || active.find((job) => job.type === "process_plays");
  if (current?.status === "running" && !isStale(current.updatedAt)) return { ok: true as const, already: true };
  if (current?.status === "queued" && Date.now() - current.updatedAt.getTime() < RETRY_COOLDOWN_MS) {
    return { ok: true as const, already: true };
  }
  if (current?.status === "running" && isStale(current.updatedAt)) {
    await prisma.job.updateMany({
      where: { id: current.id, status: "running" },
      data: { status: "queued", claimedBy: null, claimedAt: null, message: "Waiting in line again" },
    });
    await prisma.clip.update({ where: { id: clip.id }, data: { status: "queued", error: null } });
    return { ok: true as const, requeued: true };
  }

  const recent = await prisma.job.findFirst({
    where: {
      familyId,
      clipId,
      type: "resolve_clip",
      createdAt: { gt: new Date(Date.now() - RETRY_COOLDOWN_MS) },
    },
  });
  if (recent && (recent.status === "queued" || recent.status === "running")) return { ok: true as const, already: true };

  if (current?.status === "queued") {
    await prisma.job.update({ where: { id: current.id }, data: { updatedAt: new Date(), message: "Waiting in line again" } });
    return { ok: true as const, already: true };
  }

  await prisma.clip.update({ where: { id: clip.id }, data: { status: "queued", error: null } });
  await enqueue({ type: "resolve_clip", familyId, gameId: clip.gameId, clipId: clip.id, payload: { clipId: clip.id } });
  return { ok: true as const, queued: true };
}
