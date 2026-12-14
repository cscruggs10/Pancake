import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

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

export async function claimNext(workerId: string) {
  const stale = new Date(Date.now() - 10 * 60 * 1000);
  await prisma.job.updateMany({
    where: { status: "running", updatedAt: { lt: stale } },
    data: { status: "queued", claimedBy: null, claimedAt: null },
  });
  for (let attempt = 0; attempt < 5; attempt++) {
    const next = await prisma.job.findFirst({
      where: { status: "queued" },
      orderBy: { createdAt: "asc" },
    });
    if (!next) return null;
    const won = await prisma.job.updateMany({
      where: { id: next.id, status: "queued" },
      data: { status: "running", claimedBy: workerId, claimedAt: new Date() },
    });
    if (won.count === 1) return prisma.job.findUnique({ where: { id: next.id } });
  }
  return null;
}
