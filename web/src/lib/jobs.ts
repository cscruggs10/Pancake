import type { Job, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { GAVE_UP_COPY, MAX_ATTEMPTS, STALE_MS, reclaimDecision } from "./job-health";

export async function enqueue(input: {
  type: string;
  familyId: string;
  gameId?: string | null;
  clipId?: string | null;
  outputId?: string | null;
  payload?: Record<string, unknown>;
}) {
  return prisma.job.create({
    data: {
      type: input.type,
      familyId: input.familyId,
      gameId: input.gameId ?? null,
      clipId: input.clipId ?? null,
      outputId: input.outputId ?? null,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function reclaimStaleJobs(now = new Date()) {
  const stale = new Date(now.getTime() - STALE_MS);
  const stuck = await prisma.job.findMany({
    where: { status: "running", updatedAt: { lt: stale } },
    orderBy: { updatedAt: "asc" },
    take: 20,
  });
  let requeued = 0;
  let failed = 0;
  for (const job of stuck) {
    if (reclaimDecision(job.attempts, MAX_ATTEMPTS) === "fail") {
      const { applyFailure } = await import("./worker-results");
      await applyFailure(job, GAVE_UP_COPY);
      failed += 1;
      continue;
    }
    const moved = await prisma.job.updateMany({
      where: { id: job.id, status: "running", updatedAt: { lt: stale } },
      data: {
        status: "queued",
        claimedBy: null,
        claimedAt: null,
        message: "Waiting in line again",
      },
    });
    if (moved.count === 1) requeued += 1;
  }
  return { requeued, failed };
}

export async function claimNext(workerId: string) {
  await reclaimStaleJobs();
  for (let attempt = 0; attempt < 5; attempt++) {
    const next = await prisma.job.findFirst({
      where: { status: "queued" },
      orderBy: { createdAt: "asc" },
    });
    if (!next) return null;
    const won = await prisma.job.updateMany({
      where: { id: next.id, status: "queued" },
      data: {
        status: "running",
        claimedBy: workerId,
        claimedAt: new Date(),
        attempts: { increment: 1 },
      },
    });
    if (won.count === 1) return prisma.job.findUnique({ where: { id: next.id } });
  }
  return null;
}

export function jobIsActive(job: Pick<Job, "status"> | null) {
  return job?.status === "running";
}
