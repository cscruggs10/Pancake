import { youtubeId } from "./constants";
import { prisma } from "./db";
import { enqueue } from "./jobs";

/** The stored box on this film was wrong. The readings are good, so later copies and re-indexes keep this box. */
export const PINNED_BOARDS: Record<string, { x: number; y: number; w: number; h: number; teamSide: "left" | "right" }> = {
  "8GxNHOuVPRs": { x: 750, y: 935, w: 420, h: 70, teamSide: "left" },
};

export function videoIdOf(game: { youtubeId?: string | null; sourceUrl?: string | null }) {
  return game.youtubeId || (game.sourceUrl ? youtubeId(game.sourceUrl) : null);
}

export function boxForVideo(
  id: string | null,
  donor: { x: number; y: number; w: number; h: number; teamSide: string },
) {
  if (id && PINNED_BOARDS[id]) return PINNED_BOARDS[id];
  return { x: donor.x, y: donor.y, w: donor.w, h: donor.h, teamSide: donor.teamSide === "right" ? "right" as const : "left" as const };
}

export async function queuePlaysForGame(gameId: string, familyId: string) {
  const waiting = await prisma.clip.findMany({
    where: { gameId, deletedAt: null, status: { in: ["logged", "queued", "failed", "not_found"] } },
    select: { id: true },
  });
  let queued = 0;
  for (const clip of waiting) {
    const pending = await prisma.job.count({
      where: { clipId: clip.id, type: "resolve_clip", status: { in: ["queued", "running"] } },
    });
    if (pending) continue;
    await prisma.clip.update({ where: { id: clip.id }, data: { status: "queued", error: null } });
    await enqueue({ type: "resolve_clip", familyId, gameId, clipId: clip.id, payload: { clipId: clip.id } });
    queued += 1;
  }
  return queued;
}

/** Keep a known-good box on every copy of that video. Does not touch score readings. */
export async function fixPinnedBoxes() {
  const fixed = [];
  for (const [id, box] of Object.entries(PINNED_BOARDS)) {
    const games = await prisma.game.findMany({
      where: { OR: [{ youtubeId: id }, { sourceUrl: { contains: `v=${id}` } }, { sourceUrl: { contains: `youtu.be/${id}` } }] },
      select: { id: true, youtubeId: true, _count: { select: { samples: true } } },
    });
    for (const game of games) {
      await prisma.game.update({
        where: { id: game.id },
        data: {
          youtubeId: id,
          teamSide: box.teamSide,
          scoreboardX: box.x,
          scoreboardY: box.y,
          scoreboardW: box.w,
          scoreboardH: box.h,
          scoreboardAuto: false,
        },
      });
      fixed.push({ gameId: game.id, youtubeId: id, box, teamSide: box.teamSide, samplesKept: game._count.samples });
    }
  }
  return fixed;
}

export async function reuseScoreboard(gameId: string) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { _count: { select: { samples: true } } },
  });
  if (!game || game._count.samples > 0) return null;
  const id = videoIdOf(game);
  if (!id) return null;
  const donors = await prisma.game.findMany({
    where: {
      NOT: { id: gameId },
      samples: { some: {} },
      OR: [
        { youtubeId: id },
        { sourceUrl: { contains: `v=${id}` } },
        { sourceUrl: { contains: `youtu.be/${id}` } },
        { sourceUrl: { contains: `/shorts/${id}` } },
      ],
    },
    include: { _count: { select: { samples: true } }, samples: { orderBy: { t: "asc" } } },
  });
  const donor = donors.sort((a, b) => b._count.samples - a._count.samples)[0];
  if (!donor || donor._count.samples === 0) return null;
  const box = boxForVideo(id, {
    x: donor.scoreboardX ?? 0,
    y: donor.scoreboardY ?? 0,
    w: donor.scoreboardW ?? 0,
    h: donor.scoreboardH ?? 0,
    teamSide: donor.teamSide,
  });
  await prisma.scoreSample.createMany({
    data: donor.samples.map((row) => ({
      gameId,
      t: row.t,
      setNumber: row.setNumber,
      leftScore: row.leftScore,
      rightScore: row.rightScore,
      rawText: row.rawText,
    })),
  });
  await prisma.job.updateMany({
    where: { gameId, type: "index_scoreboard", status: "queued" },
    data: { status: "cancelled", finishedAt: new Date() },
  });
  await prisma.game.update({
    where: { id: gameId },
    data: {
      youtubeId: id,
      teamSide: box.teamSide,
      scoreboardX: box.x,
      scoreboardY: box.y,
      scoreboardW: box.w,
      scoreboardH: box.h,
      scoreboardAuto: false,
      status: "ready",
      statusDetail: null,
      error: null,
    },
  });
  const playsQueued = await queuePlaysForGame(gameId, game.familyId);
  return { gameId, youtubeId: id, samples: donor.samples.length, box, teamSide: box.teamSide, playsQueued };
}

export async function reuseStuckScoreboards() {
  const fixedBoxes = await fixPinnedBoxes();
  const games = await prisma.game.findMany({
    where: { status: { in: ["submitted", "retrieving", "preparing", "ready", "failed"] } },
    select: { id: true, status: true, statusDetail: true, youtubeId: true, sourceUrl: true, _count: { select: { samples: true } } },
  });
  const reused = [];
  for (const game of games) {
    const stuck = game._count.samples === 0 && (game.statusDetail === "awaiting_scoreboard" || game.status !== "logging");
    if (!stuck || !videoIdOf(game)) continue;
    const result = await reuseScoreboard(game.id);
    if (result) reused.push(result);
  }
  return { fixedBoxes, reused };
}

/** A later re-index must not replace a large good index for a pinned film. */
export function keepPinnedReadings(youtubeId: string | null, sampleCount: number) {
  return Boolean(youtubeId && PINNED_BOARDS[youtubeId] && sampleCount >= 1000);
}
