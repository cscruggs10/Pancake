import type { Prisma, User } from "@prisma/client";
import { phoneFileName } from "./constants";
import { prisma } from "./db";
import { clampEditRange, editRangeError, editWindow } from "./edit-window";
import { enqueue } from "./jobs";
import { toActivity } from "./clip-activity";
import { removeKey, signedGet } from "./storage";
import type { EditDTO } from "./types";

const editInclude = {
  activities: { include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" as const } },
  clip: { include: { game: { include: { player: true } } } },
} satisfies Prisma.ClipEditInclude;

type EditRow = Prisma.ClipEditGetPayload<{ include: typeof editInclude }>;

export async function toEdit(edit: EditRow): Promise<EditDTO> {
  const source = edit.clip;
  const name = phoneFileName(source).replace(/\.mp4$/, edit.aspect === "vertical" ? " vertical.mp4" : " wide.mp4");
  const posterKey = edit.posterKey || source.posterKey || source.thumbKey;
  return {
    id: edit.id,
    clipId: edit.clipId,
    gameId: source.gameId,
    status: edit.status,
    progress: edit.progress,
    error: edit.error,
    aspect: edit.aspect === "wide" ? "wide" : "vertical",
    framing: edit.framing,
    title: edit.title,
    startSec: edit.startSec,
    endSec: edit.endSec,
    durationSec: edit.durationSec ?? Math.max(0.4, edit.endSec - edit.startSec),
    videoUrl: edit.videoKey ? await signedGet(edit.videoKey) : null,
    posterUrl: posterKey ? await signedGet(posterKey) : null,
    sourcePosterUrl: source.posterKey ? await signedGet(source.posterKey) : source.thumbKey ? await signedGet(source.thumbKey) : null,
    downloadUrl: edit.videoKey ? `${await signedGet(edit.videoKey, 1200, "1")}&name=${encodeURIComponent(name)}` : null,
    downloadName: name,
    createdAt: edit.createdAt.toISOString(),
    activities: edit.activities.map((activity) => toActivity(activity)),
    source: {
      setNumber: source.setNumber,
      scoreFor: source.scoreFor,
      scoreAgainst: source.scoreAgainst,
      actionLabel: source.actionLabel,
      note: source.note,
      playerName: source.game.player.name,
    },
  };
}

export async function listEdits(familyId: string, clipId?: string) {
  const rows = await prisma.clipEdit.findMany({
    where: { familyId, deletedAt: null, ...(clipId ? { clipId } : {}) },
    include: editInclude,
    orderBy: { createdAt: "desc" },
  });
  return Promise.all(rows.map((row) => toEdit(row)));
}

export async function ownEdit(familyId: string, id: string) {
  return prisma.clipEdit.findFirst({
    where: { id, familyId, deletedAt: null },
    include: editInclude,
  });
}

export async function createClipEdit(
  user: User,
  clipId: string,
  input: { startSec: number; endSec: number; aspect: string; framing: string; title: string },
): Promise<{ editId: string } | { error: string } | null> {
  const clip = await prisma.clip.findFirst({
    where: { id: clipId, familyId: user.familyId, deletedAt: null },
    include: { game: true },
  });
  if (!clip || clip.reviewStatus !== "approved") return null;
  if (clip.startSec == null || clip.endSec == null) return { error: "This clip has no timing yet." };
  const window = editWindow({ startSec: clip.startSec, endSec: clip.endSec }, clip.game.durationSec);
  const error = editRangeError(input.startSec, input.endSec, window);
  if (error) return { error };
  const range = clampEditRange(input.startSec, input.endSec, window);
  const aspect = input.aspect === "wide" ? "wide" : "vertical";
  const framing = ["left", "center", "right"].includes(input.framing) ? input.framing : "center";
  const title = input.title.trim().slice(0, 80) || null;
  const edit = await prisma.clipEdit.create({
    data: {
      familyId: user.familyId,
      clipId: clip.id,
      status: "queued",
      aspect,
      framing,
      title,
      startSec: range.startSec,
      endSec: range.endSec,
      options: {},
    },
  });
  const scoreboard =
    clip.game.scoreboardX == null
      ? null
      : { x: clip.game.scoreboardX, y: clip.game.scoreboardY, w: clip.game.scoreboardW, h: clip.game.scoreboardH };
  await enqueue({
    type: "render_edit",
    familyId: user.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    payload: {
      editId: edit.id,
      startSec: range.startSec,
      endSec: range.endSec,
      aspect,
      framing,
      title,
      scoreStrip: aspect === "vertical",
      scoreboard,
      width: clip.game.width || 1920,
    },
  });
  return { editId: edit.id };
}

export async function removeEdit(user: User, id: string) {
  const edit = await prisma.clipEdit.findFirst({ where: { id, familyId: user.familyId, deletedAt: null } });
  if (!edit) return false;
  const jobs = await prisma.job.findMany({
    where: { clipId: edit.clipId, type: "render_edit", status: { in: ["queued", "running"] } },
  });
  for (const job of jobs) {
    const payload = job.payload as { editId?: string };
    if (payload?.editId === edit.id) {
      await prisma.job.update({ where: { id: job.id }, data: { status: "cancelled", finishedAt: new Date() } });
    }
  }
  await removeKey(edit.videoKey);
  await removeKey(edit.posterKey);
  await prisma.clipEdit.update({
    where: { id: edit.id },
    data: { deletedAt: new Date(), videoKey: null, posterKey: null, status: "cancelled" },
  });
  return true;
}
