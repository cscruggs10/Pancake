import type { Clip, Game, Output, Player } from "@prisma/client";
import { toActivity } from "./clip-activity";
import { clipStatusLabel, phoneFileName, safeName, statusLabel } from "./constants";
import { hasFilm } from "./film";
import { readPreviewSet } from "./preview-frames";
import { signedGet } from "./storage";
import type { ClipDTO, GameDTO, OutputDTO, PlayerDTO } from "./types";

type ClipWithOutputs = Clip & {
  outputs: Output[];
  activities?: { id: string; kind: string; platform: string | null; createdAt: Date; user: { name: string } }[];
};

export async function toOutput(output: Output): Promise<OutputDTO> {
  return {
    id: output.id,
    kind: output.kind,
    status: output.status,
    progress: output.progress,
    error: output.error,
    url: output.storageKey && output.status === "ready" ? await signedGet(output.storageKey) : null,
    width: output.width,
    height: output.height,
    keyframes: (output.keyframes as OutputDTO["keyframes"]) ?? null,
  };
}

export async function toClip(clip: ClipWithOutputs): Promise<ClipDTO> {
  const action = clip.actionLabel || "play";
  return {
    id: clip.id,
    clientId: clip.clientId,
    gameId: clip.gameId,
    setNumber: clip.setNumber,
    scoreFor: clip.scoreFor,
    scoreAgainst: clip.scoreAgainst,
    actionLabel: clip.actionLabel,
    note: clip.note,
    wallClock: clip.wallClock.toISOString(),
    updatedAt: clip.updatedAt.toISOString(),
    isAnchor: clip.isAnchor,
    anchorVideoSec: clip.anchorVideoSec,
    status: clip.status,
    statusLabel: clipStatusLabel(clip.status),
    error: clip.error,
    matchKind: clip.matchKind,
    matchNote: clip.matchNote,
    matchedFor: clip.matchedFor,
    matchedAgainst: clip.matchedAgainst,
    matchedSet: clip.matchedSet,
    scoreAt: clip.scoreAt,
    actionAt: clip.actionAt,
    startSec: clip.startSec,
    endSec: clip.endSec,
    contextStart: clip.contextStart,
    contextEnd: clip.contextEnd,
    reviewStatus: clip.reviewStatus,
    stage: clip.stage,
    startOffset: clip.startOffset,
    endOffset: clip.endOffset,
    editAspect: clip.editAspect,
    editScoreStrip: clip.editScoreStrip,
    editFraming: clip.editFraming,
    editCaption: clip.editCaption,
    editUrl: clip.editKey ? await signedGet(clip.editKey) : null,
    rawUrl: clip.rawKey ? await signedGet(clip.rawKey) : null,
    thumbUrl: clip.thumbKey ? await signedGet(clip.thumbKey) : null,
    posterUrl: clip.posterKey ? await signedGet(clip.posterKey) : clip.thumbKey ? await signedGet(clip.thumbKey) : null,
    previewUrl: clip.previewKey ? await signedGet(clip.previewKey) : null,
    previewStartSec: clip.previewStartSec,
    downloadUrl: clip.rawKey ? `${await signedGet(clip.rawKey, undefined, "1")}&name=${encodeURIComponent(phoneFileName(clip))}` : null,
    downloadName: `pancake-set${clip.setNumber}-${clip.scoreFor}-${clip.scoreAgainst}-${safeName(action)}.mp4`,
    outputs: await Promise.all(clip.outputs.map((output) => toOutput(output))),
    activities: (clip.activities || []).map((activity) => toActivity(activity)),
    work: null,
  };
}

export async function toGame(game: Game & { player: Player }): Promise<GameDTO> {
  const scoreboard =
    game.scoreboardX != null && game.scoreboardY != null && game.scoreboardW != null && game.scoreboardH != null
      ? { x: game.scoreboardX, y: game.scoreboardY, w: game.scoreboardW, h: game.scoreboardH }
      : null;
  return {
    id: game.id,
    tournamentId: game.tournamentId,
    playerId: game.playerId,
    teamName: game.teamName,
    opponent: game.opponent,
    gameDate: game.gameDate ? game.gameDate.toISOString().slice(0, 10) : null,
    title: game.title,
    jerseyNumber: game.jerseyNumber,
    uniformColor: game.uniformColor,
    teamSide: game.teamSide === "right" ? "right" : "left",
    status: game.status,
    statusLabel: statusLabel(game.status),
    statusDetail: game.statusDetail,
    error: game.error,
    hasVideo: hasFilm(game),
    durationSec: game.durationSec,
    width: game.width,
    height: game.height,
    ...(await previewFields(game)),
    videoUrl: game.videoKey ? await signedGet(game.videoKey, 3600) : null,
    scoreboard,
    awaitingScoreboard: game.statusDetail === "awaiting_scoreboard",
    playerName: game.player.name,
    position: game.player.position,
  };
}

async function previewFields(game: Game) {
  const set = readPreviewSet(game.previewFrames, game.previewKey);
  const urls = await Promise.all(set.keys.map((key) => signedGet(key)));
  const previewUrl = game.previewKey ? await signedGet(game.previewKey) : urls[set.index] || urls[0] || null;
  return { previewUrl, previewUrls: urls.length ? urls : previewUrl ? [previewUrl] : [], previewIndex: set.index };
}

export function toPlayer(player: Player & { _count?: { games: number } }): PlayerDTO {
  return {
    id: player.id,
    name: player.name,
    jerseyNumber: player.jerseyNumber,
    uniformColor: player.uniformColor,
    position: player.position,
    instagramUrl: player.instagramUrl,
    tiktokUrl: player.tiktokUrl,
    facebookUrl: player.facebookUrl,
    xUrl: player.xUrl,
    youtubeUrl: player.youtubeUrl,
    gameCount: player._count?.games ?? 0,
  };
}
