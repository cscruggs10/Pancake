import { prisma } from "@/lib/db";
import { fail, json, workerOk } from "@/lib/http";
import { signedGet } from "@/lib/storage";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!workerOk(request)) return fail("Worker token rejected.", 401);
  const { id } = await context.params;
  const game = await prisma.game.findUnique({
    where: { id },
    include: {
      samples: { orderBy: { t: "asc" } },
      clips: { where: { deletedAt: null }, orderBy: { wallClock: "asc" } },
    },
  });
  if (!game) return fail("Game not found.", 404);
  return json({
    game: {
      id: game.id,
      teamSide: game.teamSide,
      durationSec: game.durationSec,
      width: game.width,
      height: game.height,
      sourceUrl: game.sourceUrl,
      sourceType: game.sourceType,
      videoUrl: game.videoKey ? await signedGet(game.videoKey, 6 * 3600) : null,
      scoreboard:
        game.scoreboardX == null
          ? null
          : { x: game.scoreboardX, y: game.scoreboardY, w: game.scoreboardW, h: game.scoreboardH },
    },
    samples: game.samples.map((row) => ({
      t: row.t,
      setNumber: row.setNumber,
      leftScore: row.leftScore,
      rightScore: row.rightScore,
      rawText: row.rawText,
    })),
    clips: game.clips.map((clip) => ({
      id: clip.id,
      setNumber: clip.setNumber,
      scoreFor: clip.scoreFor,
      scoreAgainst: clip.scoreAgainst,
      status: clip.status,
      wallClock: clip.wallClock.toISOString(),
      isAnchor: clip.isAnchor,
      anchorVideoSec: clip.anchorVideoSec,
      deletedAt: clip.deletedAt,
    })),
  });
}
