import type { User } from "@prisma/client";
import { ACTION_IDS } from "./constants";
import { prisma } from "./db";
import { clipsCanQueue } from "./film";
import { enqueue } from "./jobs";
import { removeKey } from "./storage";
import type { PlayInput } from "./types";

export function parsePlay(input: Partial<PlayInput>) {
  const clientId = String(input.clientId || "");
  if (!clientId || clientId.length > 80) throw new Error("That play is missing an id.");
  const setNumber = Number(input.setNumber);
  const scoreFor = Number(input.scoreFor);
  const scoreAgainst = Number(input.scoreAgainst);
  if (!Number.isInteger(setNumber) || setNumber < 1 || setNumber > 9) throw new Error("Pick a set from 1 to 9.");
  if (!Number.isInteger(scoreFor) || scoreFor < 0 || scoreFor > 99) throw new Error("Our score looks off.");
  if (!Number.isInteger(scoreAgainst) || scoreAgainst < 0 || scoreAgainst > 99) throw new Error("Their score looks off.");
  const action = input.actionLabel ? String(input.actionLabel).toLowerCase() : null;
  if (action && !ACTION_IDS.includes(action)) throw new Error("Unknown action.");
  const wallClock = new Date(String(input.wallClock || ""));
  const updatedAt = new Date(String(input.updatedAt || ""));
  if (Number.isNaN(wallClock.getTime()) || Number.isNaN(updatedAt.getTime())) throw new Error("That play is missing a time.");
  return {
    clientId,
    setNumber,
    scoreFor,
    scoreAgainst,
    actionLabel: action,
    note: input.note ? String(input.note).slice(0, 200) : null,
    wallClock,
    updatedAt,
    deleted: Boolean(input.deleted),
  };
}

export async function ownGame(familyId: string, id: string) {
  return prisma.game.findFirst({
    where: { id, familyId },
    include: {
      player: true,
      clips: {
        where: { deletedAt: null },
        include: { outputs: { orderBy: { createdAt: "asc" } } },
        orderBy: { wallClock: "asc" },
      },
    },
  });
}

async function cancelClipJobs(clipId: string) {
  await prisma.job.updateMany({
    where: { clipId, status: { in: ["queued", "running"] } },
    data: { status: "cancelled", finishedAt: new Date() },
  });
}

async function wipeClipFiles(clipId: string) {
  const clip = await prisma.clip.findUnique({ where: { id: clipId }, include: { outputs: true } });
  if (!clip) return;
  await cancelClipJobs(clipId);
  await removeKey(clip.rawKey);
  await removeKey(clip.thumbKey);
  await removeKey(clip.posterKey);
  await removeKey(clip.previewKey);
  await removeKey(clip.editKey);
  for (const output of clip.outputs) await removeKey(output.storageKey);
  if (clip.outputs.length) await prisma.output.deleteMany({ where: { clipId } });
}

export async function removeClip(clipId: string) {
  const clip = await prisma.clip.findUnique({ where: { id: clipId } });
  if (!clip || clip.deletedAt) return;
  await wipeClipFiles(clipId);
  await prisma.clip.update({
    where: { id: clipId },
    data: { deletedAt: new Date(), status: "cancelled" },
  });
}

export async function syncPlays(user: User, gameId: string, incoming: Partial<PlayInput>[]) {
  const game = await prisma.game.findFirst({ where: { id: gameId, familyId: user.familyId } });
  if (!game) {
    const error = new Error("Game not found");
    (error as Error & { status?: number }).status = 404;
    throw error;
  }
  if (game.status === "finished") {
    throw new Error("This game is finished. Reopen it to add another play.");
  }
  for (const raw of incoming) {
    const play = parsePlay(raw);
    const existing = await prisma.clip.findUnique({ where: { clientId: play.clientId } });
    if (existing && existing.familyId !== user.familyId) continue;
    if (play.deleted) {
      if (existing && existing.familyId === user.familyId && !existing.deletedAt) await removeClip(existing.id);
      continue;
    }
    if (existing && existing.updatedAt > play.updatedAt) continue;
    const playChanged =
      existing &&
      (existing.setNumber !== play.setNumber ||
        existing.scoreFor !== play.scoreFor ||
        existing.scoreAgainst !== play.scoreAgainst ||
        existing.actionLabel !== play.actionLabel);
    const videoReady = clipsCanQueue(game);
    if (existing && playChanged && existing.familyId === user.familyId) await wipeClipFiles(existing.id);
    if (!existing) {
      const created = await prisma.clip.create({
        data: {
          clientId: play.clientId,
          gameId: game.id,
          familyId: user.familyId,
          playerId: game.playerId,
          setNumber: play.setNumber,
          scoreFor: play.scoreFor,
          scoreAgainst: play.scoreAgainst,
          actionLabel: play.actionLabel,
          note: play.note,
          wallClock: play.wallClock,
          status: videoReady ? "queued" : "logged",
          updatedAt: play.updatedAt,
        },
      });
      if (videoReady) {
        await enqueue({
          type: "resolve_clip",
          familyId: user.familyId,
          gameId: game.id,
          clipId: created.id,
          payload: { clipId: created.id },
        });
      }
      continue;
    }
    const requeue = Boolean(playChanged && videoReady);
    await prisma.clip.update({
      where: { id: existing.id },
      data: {
        setNumber: play.setNumber,
        scoreFor: play.scoreFor,
        scoreAgainst: play.scoreAgainst,
        actionLabel: play.actionLabel,
        note: play.note,
        wallClock: play.wallClock,
        updatedAt: play.updatedAt,
        ...(requeue
          ? {
              status: "queued",
              reviewStatus: "pending",
              rawKey: null,
              thumbKey: null,
              posterKey: null,
              editKey: null,
              matchKind: null,
              matchNote: null,
              error: null,
            }
          : {}),
      },
    });
    if (requeue) {
      await enqueue({
        type: "resolve_clip",
        familyId: user.familyId,
        gameId: game.id,
        clipId: existing.id,
        payload: { clipId: existing.id },
      });
    }
  }
  return ownGame(user.familyId, gameId);
}
