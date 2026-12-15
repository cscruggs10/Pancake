import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { hasFilm } from "@/lib/film";
import { enqueue } from "@/lib/jobs";
import { fail, json } from "@/lib/http";
import { ownGame } from "@/lib/plays";
import { toGame } from "@/lib/serializers";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const game = await ownGame(user.familyId, id);
  if (!game) return fail("Game not found.", 404);
  const body = await request.json().catch(() => null);
  const x = Math.round(Number(body?.x));
  const y = Math.round(Number(body?.y));
  const w = Math.round(Number(body?.w));
  const h = Math.round(Number(body?.h));
  const width = game.width || 1920;
  const height = game.height || 1080;
  if (![x, y, w, h].every((value) => Number.isFinite(value))) return fail("Draw a box around the scoreboard.");
  if (w < 20 || h < 16 || x < 0 || y < 0 || x + w > width + 8 || y + h > height + 8) {
    return fail("That box doesn't sit on the frame.");
  }
  const teamSide = body?.teamSide === "right" ? "right" : "left";
  await prisma.game.update({
    where: { id },
    data: {
      scoreboardX: x,
      scoreboardY: y,
      scoreboardW: w,
      scoreboardH: h,
      scoreboardAuto: false,
      teamSide,
      ...(hasFilm(game) ? { status: "preparing", statusDetail: "Reading the scoreboard", error: null } : {}),
    },
  });
  if (hasFilm(game)) {
    await prisma.job.updateMany({
      where: { gameId: id, type: "index_scoreboard", status: "queued" },
      data: { status: "cancelled" },
    });
    await enqueue({
      type: "index_scoreboard",
      familyId: user.familyId,
      gameId: id,
      payload: { box: { x, y, w, h } },
    });
  }
  const fresh = await ownGame(user.familyId, id);
  return json({ game: await toGame(fresh!) });
}
