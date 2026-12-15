import type { User } from "@prisma/client";
import { activityKind, activityPlatform, actorFirstName, type ActivityKind } from "./activity";
import { prisma } from "./db";
import type { ClipActivityDTO } from "./types";

const activityInclude = { user: { select: { name: true } } } as const;

export function toActivity(row: { id: string; kind: string; platform: string | null; createdAt: Date; user: { name: string } }): ClipActivityDTO {
  return {
    id: row.id,
    kind: row.kind,
    platform: row.platform,
    actorName: actorFirstName(row.user.name),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function recordClipActivity(user: User, clipId: string, kind: ActivityKind, platform?: string | null) {
  const clip = await prisma.clip.findFirst({
    where: { id: clipId, familyId: user.familyId, deletedAt: null },
    select: { id: true },
  });
  if (!clip || !activityKind(kind)) return null;
  const row = await prisma.clipActivity.create({
    data: {
      familyId: user.familyId,
      clipId: clip.id,
      userId: user.id,
      kind,
      platform: kind === "posted" ? activityPlatform(platform) : null,
    },
    include: activityInclude,
  });
  return toActivity(row);
}

export async function recordEditActivity(user: User, editId: string, kind: ActivityKind, platform?: string | null) {
  const edit = await prisma.clipEdit.findFirst({
    where: { id: editId, familyId: user.familyId, deletedAt: null },
    select: { id: true, clipId: true },
  });
  if (!edit || !activityKind(kind)) return null;
  const row = await prisma.clipActivity.create({
    data: {
      familyId: user.familyId,
      clipId: edit.clipId,
      editId: edit.id,
      userId: user.id,
      kind,
      platform: kind === "posted" ? activityPlatform(platform) : null,
    },
    include: activityInclude,
  });
  return toActivity(row);
}
