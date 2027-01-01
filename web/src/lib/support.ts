import type { User } from "@prisma/client";
import { prisma } from "./db";
import { enqueue } from "./jobs";
import { windowFromOffsets } from "./constants";
import { FALLBACK_REPLY, postSignedWebhook, shouldSendFallback, type WebhookBody } from "./support-contract";

async function ownIds(familyId: string, ids: { gameId?: string | null; playId?: string | null; clipId?: string | null }) {
  const gameId = ids.gameId || null;
  const playId = ids.playId || null;
  const clipId = ids.clipId || playId;
  if (gameId) {
    const game = await prisma.game.findFirst({ where: { id: gameId, familyId } });
    if (!game) return null;
  }
  if (clipId) {
    const clip = await prisma.clip.findFirst({ where: { id: clipId, familyId, deletedAt: null } });
    if (!clip) return null;
  }
  return { gameId, playId: playId || clipId, clipId };
}

export async function expandContext(familyId: string, ids: { gameId?: string | null; playId?: string | null; clipId?: string | null }) {
  const clipId = ids.clipId || ids.playId || null;
  const clip = clipId
    ? await prisma.clip.findFirst({ where: { id: clipId, familyId, deletedAt: null } })
    : null;
  const gameId = ids.gameId || clip?.gameId || null;
  const game = gameId ? await prisma.game.findFirst({ where: { id: gameId, familyId } }) : null;
  const jobs = game
    ? await prisma.job.findMany({
        where: { familyId, gameId: game.id, error: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 5,
      })
    : [];
  return {
    game: game
      ? {
          id: game.id,
          teamName: game.teamName,
          opponent: game.opponent,
          gameDate: game.gameDate?.toISOString() ?? null,
          sourceUrl: game.sourceUrl,
          status: game.status,
          error: game.error,
        }
      : null,
    play: clip
      ? {
          id: clip.id,
          setNumber: clip.setNumber,
          scoreFor: clip.scoreFor,
          scoreAgainst: clip.scoreAgainst,
          actionLabel: clip.actionLabel,
          wallClock: clip.wallClock.toISOString(),
          note: clip.note,
        }
      : null,
    clip: clip
      ? {
          id: clip.id,
          status: clip.status,
          stage: clip.stage,
          startOffset: clip.startOffset,
          endOffset: clip.endOffset,
          startSec: clip.startSec,
          endSec: clip.endSec,
          error: clip.error,
          matchNote: clip.matchNote,
        }
      : null,
    recentJobErrors: jobs.map((job) => ({
      id: job.id,
      type: job.type,
      error: job.error,
      createdAt: job.createdAt.toISOString(),
    })),
  };
}

async function notifyOperator(threadId: string, messageId: string, user: User, context: WebhookBody["context"]) {
  const url = process.env.SUPPORT_WEBHOOK_URL;
  const secret = process.env.SUPPORT_WEBHOOK_SECRET;
  if (!url || !secret) return { ok: false, skipped: true };
  const message = await prisma.supportMessage.findFirst({ where: { id: messageId, familyId: user.familyId } });
  if (!message) return { ok: false, skipped: true };
  const payload: WebhookBody = {
    thread_id: threadId,
    message: { id: message.id, body: message.body, created_at: message.createdAt.toISOString(), sender: "user" },
    user: { id: user.id, name: user.name },
    context,
  };
  const result = await postSignedWebhook(url, secret, payload);
  if (!result.ok) console.error("support webhook failed", result.status, result.attempts);
  return result;
}

/** Chat send must return even when the operator webhook is down. */
export function notifyOperatorSoon(threadId: string, messageId: string, user: User, context: WebhookBody["context"]) {
  void notifyOperator(threadId, messageId, user, context).catch((error) => {
    console.error("support webhook", error);
  });
}

export async function threadForUser(user: User) {
  const thread = await prisma.supportThread.findFirst({
    where: { familyId: user.familyId, userId: user.id, status: "open" },
    orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!thread) return { thread: null, messages: [], unread: 0 };
  await maybeFallback(thread.id, user.familyId);
  const messages = await prisma.supportMessage.findMany({ where: { threadId: thread.id, familyId: user.familyId }, orderBy: { createdAt: "asc" } });
  const unread = messages.filter((row) => row.sender === "pancake" && !row.readByUser).length;
  return { thread, messages, unread };
}

async function maybeFallback(threadId: string, familyId: string) {
  const messages = await prisma.supportMessage.findMany({ where: { threadId, familyId }, orderBy: { createdAt: "asc" } });
  const notes = messages.map((row) => ({ id: row.id, sender: row.sender as "user" | "pancake", body: row.body, createdAt: row.createdAt.toISOString() }));
  if (!shouldSendFallback(notes)) return;
  await prisma.supportMessage.create({
    data: { threadId, familyId, sender: "pancake", body: FALLBACK_REPLY, readByAgent: true, readByUser: false },
  });
}

export async function postUserMessage(
  user: User,
  input: { body: string; gameId?: string | null; playId?: string | null; clipId?: string | null },
) {
  const text = input.body.trim();
  if (!text) throw new Error("Write a message first.");
  const ids = await ownIds(user.familyId, input);
  if (!ids) return null;
  let thread = await prisma.supportThread.findFirst({
    where: { familyId: user.familyId, userId: user.id, status: "open" },
    orderBy: { updatedAt: "desc" },
  });
  if (!thread) {
    thread = await prisma.supportThread.create({ data: { familyId: user.familyId, userId: user.id } });
  }
  const message = await prisma.supportMessage.create({
    data: {
      threadId: thread.id,
      familyId: user.familyId,
      sender: "user",
      body: text.slice(0, 2000),
      gameId: ids.gameId,
      playId: ids.playId,
      clipId: ids.clipId,
      readByUser: true,
      readByAgent: false,
    },
  });
  await prisma.supportThread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
  const context = await expandContext(user.familyId, ids);
  notifyOperatorSoon(thread.id, message.id, user, context);
  return { threadId: thread.id, messageId: message.id };
}

export async function markThreadRead(user: User) {
  const thread = await prisma.supportThread.findFirst({ where: { familyId: user.familyId, userId: user.id, status: "open" } });
  if (!thread) return;
  await prisma.supportMessage.updateMany({
    where: { threadId: thread.id, familyId: user.familyId, sender: "pancake", readByUser: false },
    data: { readByUser: true },
  });
}

export async function agentThread(threadId: string) {
  const thread = await prisma.supportThread.findUnique({ where: { id: threadId }, include: { user: true, messages: { orderBy: { createdAt: "asc" } } } });
  if (!thread) return null;
  const latest = [...thread.messages].reverse().find((row) => row.gameId || row.clipId || row.playId) || thread.messages.at(-1);
  const context = await expandContext(thread.familyId, { gameId: latest?.gameId, playId: latest?.playId, clipId: latest?.clipId });
  return { thread, context };
}

export async function agentReply(threadId: string, body: string) {
  const thread = await prisma.supportThread.findUnique({ where: { id: threadId } });
  if (!thread) return null;
  const message = await prisma.supportMessage.create({
    data: { threadId, familyId: thread.familyId, sender: "pancake", body: body.trim().slice(0, 2000), readByAgent: true, readByUser: false },
  });
  await prisma.supportThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } });
  return message;
}

export async function rerunClip(input: { clipId: string; startOffset?: number; endOffset?: number; scoreFor?: number; scoreAgainst?: number; setNumber?: number }) {
  const clip = await prisma.clip.findFirst({ where: { id: input.clipId, deletedAt: null }, include: { game: true } });
  if (!clip) return null;
  const scoreChanged = input.scoreFor != null || input.scoreAgainst != null || input.setNumber != null;
  if (input.startOffset != null || input.endOffset != null) {
    const moment = clip.scoreAt ?? clip.actionAt ?? clip.startSec ?? 0;
    const duration = clip.game.durationSec ?? Math.max(moment + 120, 1);
    const window = windowFromOffsets(moment, input.startOffset ?? clip.startOffset, input.endOffset ?? clip.endOffset, duration);
    await prisma.clip.update({
      where: { id: clip.id },
      data: {
        setNumber: input.setNumber ?? clip.setNumber,
        scoreFor: input.scoreFor ?? clip.scoreFor,
        scoreAgainst: input.scoreAgainst ?? clip.scoreAgainst,
        startOffset: window.startOffset,
        endOffset: window.endOffset,
        startSec: window.startSec,
        endSec: window.endSec,
        status: scoreChanged ? "queued" : "rendering",
        stage: "raw",
        error: null,
      },
    });
    await enqueue({
      type: scoreChanged ? "resolve_clip" : "render_clip",
      familyId: clip.familyId,
      gameId: clip.gameId,
      clipId: clip.id,
      payload: scoreChanged ? { clipId: clip.id } : { startSec: window.startSec, endSec: window.endSec },
    });
    return { ok: true, mode: scoreChanged ? "resolve" : "render" };
  }
  await prisma.clip.update({
    where: { id: clip.id },
    data: {
      setNumber: input.setNumber ?? clip.setNumber,
      scoreFor: input.scoreFor ?? clip.scoreFor,
      scoreAgainst: input.scoreAgainst ?? clip.scoreAgainst,
      status: "queued",
      error: null,
    },
  });
  await enqueue({ type: "resolve_clip", familyId: clip.familyId, gameId: clip.gameId, clipId: clip.id, payload: { clipId: clip.id } });
  return { ok: true, mode: "resolve" };
}

export async function markNotFound(clipId: string) {
  const clip = await prisma.clip.findFirst({ where: { id: clipId, deletedAt: null } });
  if (!clip) return null;
  await prisma.job.updateMany({
    where: { clipId, status: { in: ["queued", "running"] } },
    data: { status: "cancelled", finishedAt: new Date() },
  });
  await prisma.clip.update({
    where: { id: clipId },
    data: { status: "not_found", matchNote: "Marked not found", error: null },
  });
  return { ok: true };
}

export async function requeueGame(gameId: string) {
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return null;
  if (game.videoKey || game.sourceUrl) {
    if (game.status === "ready" || game.durationSec) {
      await prisma.game.update({ where: { id: gameId }, data: { status: "preparing", error: null, statusDetail: "Pancake is looking again" } });
      await enqueue({ type: "process_plays", familyId: game.familyId, gameId, payload: {} });
      return { ok: true, mode: "process_plays" };
    }
    await prisma.game.update({ where: { id: gameId }, data: { status: "submitted", error: null, statusDetail: "Pancake is getting the video again" } });
    await enqueue({
      type: "ingest",
      familyId: game.familyId,
      gameId,
      payload: { sourceType: game.sourceType || "youtube", sourceUrl: game.sourceUrl, youtubeId: game.youtubeId },
    });
    return { ok: true, mode: "ingest" };
  }
  await prisma.game.update({ where: { id: gameId }, data: { status: "submitted", error: null, statusDetail: "Pancake is getting the video again" } });
  await enqueue({ type: "ingest", familyId: game.familyId, gameId, payload: { sourceType: game.sourceType || "youtube" } });
  return { ok: true, mode: "ingest" };
}
