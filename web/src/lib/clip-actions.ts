import { readFile } from "fs/promises";
import type { User } from "@prisma/client";
import { providerEnabled, PROVIDERS, windowFromOffsets, type ProviderId } from "./constants";
import { upscaleAllowed } from "./upscale";
import { prisma } from "./db";
import { enqueue } from "./jobs";
import { postToProvider, uploadYouTubeShort } from "./posting";
import { removeClip } from "./plays";
import { isS3, localPath } from "./storage";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";

async function ownClip(user: User, id: string) {
  return prisma.clip.findFirst({
    where: { id, familyId: user.familyId, deletedAt: null },
    include: { game: true, outputs: true },
  });
}

export async function nudgeClip(user: User, id: string, startOffset: number, endOffset: number) {
  const clip = await ownClip(user, id);
  if (!clip) return null;
  const moment = clip.scoreAt ?? clip.actionAt ?? clip.foundStart ?? clip.startSec ?? 0;
  const duration = clip.game.durationSec ?? Math.max(moment + 120, 1);
  const window = windowFromOffsets(moment, startOffset, endOffset, duration);
  await prisma.job.updateMany({
    where: { clipId: clip.id, type: "render_clip", status: "queued" },
    data: { status: "cancelled", finishedAt: new Date() },
  });
  await prisma.clip.update({
    where: { id: clip.id },
    data: {
      startOffset: window.startOffset,
      endOffset: window.endOffset,
      startSec: window.startSec,
      endSec: window.endSec,
      status: "rendering",
      stage: "raw",
      error: null,
    },
  });
  await enqueue({
    type: "render_clip",
    familyId: user.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    payload: { startSec: window.startSec, endSec: window.endSec },
  });
  return window;
}

export async function reviewClip(user: User, id: string, decision: "approved" | "rejected") {
  const clip = await ownClip(user, id);
  if (!clip || clip.status !== "ready") return null;
  await prisma.clip.update({
    where: { id },
    data: { reviewStatus: decision, stage: decision === "approved" ? "approved" : "rejected" },
  });
  return decision;
}

export async function markReadyToPost(user: User, id: string) {
  const clip = await ownClip(user, id);
  if (!clip || clip.stage !== "approved") return null;
  await prisma.clip.update({ where: { id }, data: { stage: "ready_to_post" } });
  return true;
}

export async function saveEdit(
  user: User,
  id: string,
  edit: { aspect: "vertical" | "wide"; scoreStrip: boolean; framing: string; caption: string },
) {
  const clip = await ownClip(user, id);
  if (!clip || !["approved", "editing", "ready_to_post"].includes(clip.stage) || clip.startSec == null || clip.endSec == null) return null;
  const output = await prisma.output.create({
    data: { clipId: clip.id, familyId: user.familyId, kind: edit.aspect === "wide" ? "edit_wide" : "edit_vertical", status: "queued" },
  });
  await prisma.clip.update({
    where: { id },
    data: {
      stage: "editing",
      editAspect: edit.aspect,
      editScoreStrip: edit.scoreStrip,
      editFraming: edit.framing,
      editCaption: edit.caption.slice(0, 80),
    },
  });
  const box = clip.game.scoreboardX == null ? null : { x: clip.game.scoreboardX, y: clip.game.scoreboardY, w: clip.game.scoreboardW, h: clip.game.scoreboardH };
  await enqueue({
    type: "render_edit",
    familyId: user.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    outputId: output.id,
    payload: {
      startSec: clip.startSec,
      endSec: clip.endSec,
      aspect: edit.aspect,
      scoreStrip: edit.scoreStrip,
      framing: edit.framing,
      caption: edit.caption.slice(0, 80),
      scoreboard: box,
      width: clip.game.width || 1920,
    },
  });
  return output;
}

export async function markPosted(user: User, id: string) {
  const clip = await ownClip(user, id);
  if (!clip || !["ready_to_post", "approved"].includes(clip.stage)) return null;
  await prisma.clip.update({ where: { id }, data: { stage: "posted" } });
  return true;
}

export async function acceptSuggestion(user: User, id: string) {
  const clip = await ownClip(user, id);
  if (!clip || clip.status !== "suggested" || clip.startSec == null || clip.endSec == null) return null;
  const scoreFor = clip.matchedFor ?? clip.scoreFor;
  const scoreAgainst = clip.matchedAgainst ?? clip.scoreAgainst;
  if (clip.rawKey) {
    await prisma.clip.update({
      where: { id },
      data: { status: "ready", stage: "raw", scoreFor, scoreAgainst, matchKind: "exact", matchNote: null, error: null },
    });
    return true;
  }
  await prisma.clip.update({ where: { id }, data: { status: "rendering", scoreFor, scoreAgainst, error: null } });
  await enqueue({
    type: "render_clip",
    familyId: user.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    payload: { startSec: clip.startSec, endSec: clip.endSec },
  });
  return true;
}

export async function cancelClip(user: User, id: string) {
  const clip = await ownClip(user, id);
  if (!clip) return false;
  await removeClip(clip.id);
  return true;
}

export async function queueVertical(
  user: User,
  id: string,
  keyframes: { t: number; x: number; preset?: string }[],
  upscale: boolean,
) {
  const clip = await ownClip(user, id);
  if (!clip || clip.reviewStatus !== "approved" || clip.startSec == null || clip.endSec == null) return null;
  if (upscale) {
    const family = await prisma.family.findUnique({ where: { id: user.familyId } });
    if (!upscaleAllowed(family?.plan)) {
      const error = new Error("HD upscale is not included on this plan.");
      (error as Error & { status?: number }).status = 403;
      throw error;
    }
  }
  const kind = upscale ? "vertical_hd" : "vertical";
  const running = clip.outputs.find((output) => output.kind === kind && (output.status === "queued" || output.status === "running"));
  if (running) return running;
  const output = await prisma.output.create({
    data: {
      clipId: clip.id,
      familyId: user.familyId,
      kind,
      status: "queued",
      keyframes,
    },
  });
  const box =
    clip.game.scoreboardX != null
      ? { x: clip.game.scoreboardX, y: clip.game.scoreboardY, w: clip.game.scoreboardW, h: clip.game.scoreboardH }
      : null;
  await enqueue({
    type: "render_vertical",
    familyId: user.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    outputId: output.id,
    payload: {
      startSec: clip.startSec,
      endSec: clip.endSec,
      keyframes,
      scoreboard: box,
      upscale,
    },
  });
  return output;
}

export async function queueMov(user: User, id: string, source: string) {
  const clip = await ownClip(user, id);
  if (!clip) return null;
  const sourceKey =
    source === "raw"
      ? clip.rawKey
      : clip.outputs.find((output) => (output.id === source || output.storageKey === source) && output.status === "ready")?.storageKey;
  if (!sourceKey) return null;
  const output = await prisma.output.create({
    data: { clipId: clip.id, familyId: user.familyId, kind: "drive_mov", status: "queued" },
  });
  await enqueue({
    type: "export_mov",
    familyId: user.familyId,
    gameId: clip.gameId,
    clipId: clip.id,
    outputId: output.id,
    payload: { sourceKey: sourceKey },
  });
  return output;
}

export async function savePostSelection(
  user: User,
  id: string,
  targets: { targetKey: string; providers: string[] }[],
) {
  const clip = await ownClip(user, id);
  if (!clip || clip.reviewStatus !== "approved") return null;
  for (const target of targets) {
    for (const provider of PROVIDERS) {
      const selected = target.providers.includes(provider.id);
      await prisma.clipPost.upsert({
        where: { clipId_targetKey_provider: { clipId: clip.id, targetKey: target.targetKey, provider: provider.id } },
        create: {
          familyId: user.familyId,
          clipId: clip.id,
          targetKey: target.targetKey,
          provider: provider.id,
          selected,
          status: selected ? "selected" : "skipped",
        },
        update: { selected, status: selected ? "selected" : "skipped" },
      });
    }
  }
  return prisma.clipPost.findMany({ where: { clipId: clip.id } });
}

async function readBytes(key: string) {
  if (!isS3()) return readFile(localPath(key));
  const client = new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    },
  });
  const object = await client.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  const bytes = await object.Body?.transformToByteArray();
  if (!bytes) throw new Error("Empty video");
  return Buffer.from(bytes);
}

export async function publishClip(user: User, id: string) {
  const clip = await ownClip(user, id);
  if (!clip) return null;
  const selected = await prisma.clipPost.findMany({ where: { clipId: clip.id, selected: true } });
  const results = [];
  for (const post of selected) {
    const provider = post.provider as ProviderId;
    const account = await prisma.socialAccount.findUnique({
      where: { userId_provider: { userId: user.id, provider } },
    });
    try {
      if (provider === "youtube" && providerEnabled("youtube") && account?.accessToken) {
        const key = post.targetKey === "raw" ? clip.rawKey : clip.outputs.find((output) => output.id === post.targetKey)?.storageKey;
        if (!key) throw new Error("That video is not ready yet.");
        const bytes = await readBytes(key);
        const url = await uploadYouTubeShort(account.accessToken, bytes, `Set ${clip.setNumber} ${clip.scoreFor}-${clip.scoreAgainst}`);
        await prisma.clipPost.update({ where: { id: post.id }, data: { status: "posted", detail: url } });
        results.push({ provider, status: "posted" as const, detail: url });
      } else {
        const manual = await postToProvider(provider, `Set ${clip.setNumber}`);
        await prisma.clipPost.update({ where: { id: post.id }, data: { status: manual.status, detail: manual.detail } });
        results.push(manual);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Post failed";
      await prisma.clipPost.update({ where: { id: post.id }, data: { status: "failed", detail } });
      results.push({ provider, status: "failed" as const, detail });
    }
  }
  return results;
}
