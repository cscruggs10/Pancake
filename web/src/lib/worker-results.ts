import type { Job, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { snapOffset } from "./constants";
import { enqueue } from "./jobs";
import { previewSetFromResult } from "./preview-frames";
import { purgeIdleYoutubeOriginals } from "./purge-originals";
import { PINNED_BOARDS, boxForVideo, keepPinnedReadings, queuePlaysForGame, reuseScoreboard, videoIdOf } from "./scoreboard-reuse";

type Scoreboard = { x: number; y: number; w: number; h: number; confidence?: number };

export async function applyComplete(job: Job, result: Record<string, unknown>) {
  const fresh = await prisma.job.findUnique({ where: { id: job.id } });
  if (!fresh || fresh.status === "cancelled") return;
  if (job.type === "ingest") await finishIngest(job, result);
  else if (job.type === "index_scoreboard") await finishIndex(job, result);
  else if (job.type === "process_plays" || job.type === "resolve_clip") await finishClips(job, result);
  else if (job.type === "render_clip") await finishRender(job, result);
  else if (job.type === "render_vertical") await finishOutput(job, result);
  else if (job.type === "export_mov") await finishOutput(job, result);
  else if (job.type === "render_edit") await finishEdit(job, result);
  else if (job.type === "release_game") {
    /* The worker already deleted its local copy. The server file, if any, is purged below. */
  }   else if (job.type === "preview_frames") await finishPreviewFrames(job, result);
  else if (job.type === "clip_poster") await finishPoster(job, result);
  else if (job.type === "clip_preview") await finishClipPreview(job, result);
  else throw new Error(`Unknown job ${job.type}`);
  await prisma.job.update({
    where: { id: job.id },
    data: { status: "done", progress: 100, message: "Done", finishedAt: new Date(), error: null },
  });
  await purgeIdleYoutubeOriginals().catch((error) => {
    console.error("purge originals", error);
  });
}

async function finishIngest(job: Job, result: Record<string, unknown>) {
  const box = result.scoreboard as Scoreboard | null;
  const confident = Boolean(box && (box.confidence ?? 0) >= 0.55);
  const local = result.videoLocal === true;
  const videoKey = !local && typeof result.videoKey === "string" && result.videoKey.length > 0 ? result.videoKey : null;
  const previewKey = typeof result.previewKey === "string" ? result.previewKey : "";
  const previews = previewSetFromResult(result, job.familyId, job.gameId!, previewKey);
  await prisma.game.update({
    where: { id: job.gameId! },
    data: {
      videoKey,
      previewKey: previewKey || previews.keys[previews.index] || previews.keys[0] || null,
      previewFrames: previews.keys.length ? ({ keys: previews.keys, index: previews.index } as Prisma.InputJsonValue) : undefined,
      durationSec: Number(result.durationSec),
      width: Number(result.width),
      height: Number(result.height),
      fps: Number(result.fps),
      youtubeId: (result.youtubeId as string | null) ?? undefined,
      status: "preparing",
      statusDetail: confident ? "Reading the scoreboard" : "awaiting_scoreboard",
      error: null,
      ...(confident && box
        ? {
            scoreboardX: box.x,
            scoreboardY: box.y,
            scoreboardW: box.w,
            scoreboardH: box.h,
            scoreboardAuto: true,
          }
        : {}),
    },
  });
  const reused = await reuseScoreboard(job.gameId!).catch((error) => {
    console.error("reuse scoreboard", error);
    return null;
  });
  if (reused) return;
  if (confident && box) {
    const game = await prisma.game.findUnique({ where: { id: job.gameId! } });
    const pinned = boxForVideo(videoIdOf(game || {}), { ...box, teamSide: game?.teamSide || "left" });
    await enqueue({
      type: "index_scoreboard",
      familyId: job.familyId,
      gameId: job.gameId,
      payload: { box: { x: pinned.x, y: pinned.y, w: pinned.w, h: pinned.h } },
    });
  }
}

async function finishPreviewFrames(job: Job, result: Record<string, unknown>) {
  const previewKey = typeof result.previewKey === "string" ? result.previewKey : null;
  const previews = previewSetFromResult(result, job.familyId, job.gameId!, previewKey);
  if (!previews.keys.length) return;
  await prisma.game.update({
    where: { id: job.gameId! },
    data: {
      previewKey: previewKey || previews.keys[previews.index],
      previewFrames: { keys: previews.keys, index: previews.index } as Prisma.InputJsonValue,
    },
  });
}

async function finishIndex(job: Job, result: Record<string, unknown>) {
  const game = await prisma.game.findUnique({ where: { id: job.gameId! }, include: { _count: { select: { samples: true } } } });
  if (game && keepPinnedReadings(videoIdOf(game), game._count.samples)) {
    const pin = boxForVideo(videoIdOf(game), { x: game.scoreboardX ?? 0, y: game.scoreboardY ?? 0, w: game.scoreboardW ?? 0, h: game.scoreboardH ?? 0, teamSide: game.teamSide });
    await prisma.game.update({
      where: { id: game.id },
      data: { scoreboardX: pin.x, scoreboardY: pin.y, scoreboardW: pin.w, scoreboardH: pin.h, teamSide: pin.teamSide, status: "ready", statusDetail: null, error: null },
    });
    await queuePlaysForGame(game.id, game.familyId);
    return;
  }
  const samples = (result.samples as Array<Record<string, unknown>>) || [];
  await prisma.scoreSample.deleteMany({ where: { gameId: job.gameId! } });
  if (samples.length) {
    await prisma.scoreSample.createMany({
      data: samples.map((row) => ({
        gameId: job.gameId!,
        t: Number(row.t),
        setNumber: row.setNumber == null ? null : Number(row.setNumber),
        leftScore: row.leftScore == null ? null : Number(row.leftScore),
        rightScore: row.rightScore == null ? null : Number(row.rightScore),
        rawText: row.rawText ? String(row.rawText) : null,
      })),
    });
  }
  const pinId = game ? videoIdOf(game) : null;
  const pin = pinId ? PINNED_BOARDS[pinId] : undefined;
  await prisma.game.update({
    where: { id: job.gameId! },
    data: {
      status: "ready",
      statusDetail: null,
      error: null,
      ...(pin ? { scoreboardX: pin.x, scoreboardY: pin.y, scoreboardW: pin.w, scoreboardH: pin.h, teamSide: pin.teamSide, scoreboardAuto: false } : {}),
    },
  });
  const waiting = await prisma.clip.count({
    where: { gameId: job.gameId!, deletedAt: null, status: { in: ["logged", "queued", "failed", "not_found"] } },
  });
  if (waiting) {
    await enqueue({ type: "process_plays", familyId: job.familyId, gameId: job.gameId, payload: {} });
  }
}

async function finishClips(job: Job, result: Record<string, unknown>) {
  const clips = (result.clips as Array<Record<string, unknown>>) || [];
  for (const row of clips) {
    const clip = await prisma.clip.findFirst({ where: { id: String(row.clipId), familyId: job.familyId } });
    if (!clip || clip.deletedAt) continue;
    await prisma.clip.update({
      where: { id: clip.id },
      data: {
        status: String(row.status || "failed"),
        matchKind: (row.matchKind as string | null) ?? null,
        matchNote: (row.matchNote as string | null) ?? null,
        matchedFor: row.matchedFor == null ? null : Number(row.matchedFor),
        matchedAgainst: row.matchedAgainst == null ? null : Number(row.matchedAgainst),
        matchedSet: row.matchedSet == null ? null : Number(row.matchedSet),
        scoreAt: row.scoreAt == null ? null : Number(row.scoreAt),
        actionAt: row.actionAt == null ? null : Number(row.actionAt),
        startSec: row.startSec == null ? null : Number(row.startSec),
        endSec: row.endSec == null ? null : Number(row.endSec),
        contextStart: row.contextStart == null ? null : Number(row.contextStart),
        contextEnd: row.contextEnd == null ? null : Number(row.contextEnd),
        rawKey: (row.rawKey as string | null) ?? null,
        thumbKey: (row.thumbKey as string | null) ?? null,
        ...(typeof row.posterKey === "string" ? { posterKey: row.posterKey } : {}),
        error: (row.error as string | null) ?? null,
        ...stageFields(clip.stage, row),
      },
    });
  }
}

function stageFields(current: string, row: Record<string, unknown>) {
  const locked = ["approved", "editing", "ready_to_post", "posted", "rejected"].includes(current);
  const moment = Number(row.scoreAt ?? row.actionAt ?? row.startSec ?? 0);
  const startSec = Number(row.startSec ?? moment);
  const endSec = Number(row.endSec ?? moment);
  const nextStage = row.status === "ready" ? "raw" : row.status === "suggested" ? "suggested" : current;
  return {
    stage: locked ? current : nextStage,
    foundStart: startSec,
    foundEnd: endSec,
    startOffset: snapOffset(startSec - moment),
    endOffset: snapOffset(endSec - moment),
  };
}

async function finishPoster(job: Job, result: Record<string, unknown>) {
  if (!job.clipId || typeof result.posterKey !== "string") return;
  const clip = await prisma.clip.findFirst({ where: { id: job.clipId, deletedAt: null } });
  if (!clip) return;
  await prisma.clip.update({
    where: { id: clip.id },
    data: {
      posterKey: result.posterKey,
      thumbKey: typeof result.thumbKey === "string" ? result.thumbKey : result.posterKey,
    },
  });
}

async function finishClipPreview(job: Job, result: Record<string, unknown>) {
  if (!job.clipId || typeof result.previewKey !== "string") return;
  await prisma.clip.update({
    where: { id: job.clipId },
    data: {
      previewKey: result.previewKey,
      previewStartSec: result.previewStartSec == null ? null : Number(result.previewStartSec),
    },
  });
}

async function finishRender(job: Job, result: Record<string, unknown>) {
  const clip = await prisma.clip.findUnique({ where: { id: job.clipId! } });
  const locked = clip && ["approved", "editing", "ready_to_post", "posted", "rejected"].includes(clip.stage);
  await prisma.clip.update({
    where: { id: job.clipId! },
    data: {
      status: "ready",
      stage: clip && locked ? clip.stage : "raw",
      rawKey: String(result.rawKey),
      thumbKey: typeof result.thumbKey === "string" ? result.thumbKey : null,
      ...(typeof result.posterKey === "string" ? { posterKey: result.posterKey } : {}),
      startSec: Number(result.startSec),
      endSec: Number(result.endSec),
      error: null,
    },
  });
}

function editIdOf(job: Job, result?: Record<string, unknown>) {
  const payload = (job.payload || {}) as { editId?: unknown };
  const id = result?.editId ?? payload.editId;
  return typeof id === "string" && id ? id : null;
}

async function finishEdit(job: Job, result: Record<string, unknown>) {
  const editId = editIdOf(job, result);
  const videoKey = typeof result.videoKey === "string" ? result.videoKey : typeof result.storageKey === "string" ? result.storageKey : "";
  if (editId && videoKey) {
    await prisma.clipEdit.update({
      where: { id: editId },
      data: {
        status: "ready",
        progress: 100,
        videoKey,
        posterKey: typeof result.posterKey === "string" ? result.posterKey : null,
        width: result.width == null ? undefined : Number(result.width),
        height: result.height == null ? undefined : Number(result.height),
        durationSec: result.durationSec == null ? undefined : Number(result.durationSec),
        error: null,
      },
    });
    return;
  }
  if (job.outputId && videoKey) {
    await prisma.output.update({
      where: { id: job.outputId },
      data: {
        status: "ready",
        progress: 100,
        storageKey: videoKey,
        width: result.width == null ? undefined : Number(result.width),
        height: result.height == null ? undefined : Number(result.height),
        error: null,
      },
    });
  }
}

async function finishOutput(job: Job, result: Record<string, unknown>) {
  if (!job.outputId) return;
  await prisma.output.update({
    where: { id: job.outputId },
    data: {
      status: "ready",
      progress: 100,
      storageKey: String(result.storageKey),
      width: result.width == null ? undefined : Number(result.width),
      height: result.height == null ? undefined : Number(result.height),
      error: null,
    },
  });
}

export async function applyFailure(job: Job, error: string) {
  const message = error.slice(0, 4000);
  await prisma.job.update({
    where: { id: job.id },
    data: { status: "failed", error: message, finishedAt: new Date() },
  });
  if (job.type === "ingest" || job.type === "index_scoreboard") {
    await prisma.game.update({
      where: { id: job.gameId! },
      data: { status: "failed", error: message, statusDetail: null },
    });
  }
  if (job.type === "process_plays" && job.gameId) {
    await prisma.clip.updateMany({
      where: { gameId: job.gameId, deletedAt: null, status: { in: ["queued", "finding"] } },
      data: { status: "failed", error: message },
    });
  } else if (job.clipId && (job.type === "resolve_clip" || job.type === "render_clip")) {
    await prisma.clip.update({ where: { id: job.clipId }, data: { status: "failed", error: message } }).catch(() => undefined);
  }
  if (job.type === "render_edit") {
    const editId = editIdOf(job);
    if (editId) {
      await prisma.clipEdit.update({ where: { id: editId }, data: { status: "failed", error: message } }).catch(() => undefined);
    }
  }
  if (job.outputId) {
    await prisma.output.update({ where: { id: job.outputId }, data: { status: "failed", error: message } });
  }
}
