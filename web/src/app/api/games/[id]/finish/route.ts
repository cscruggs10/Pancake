import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
import { ownGame } from "@/lib/plays";
import { purgeIdleYoutubeOriginals } from "@/lib/purge-originals";
import { toClip, toGame } from "@/lib/serializers";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await ownGame(user.familyId, id);
  if (!existing) return fail("Game not found.", 404);
  if (existing.status !== "finished") {
    await prisma.game.update({
      where: { id },
      data: { status: "finished", statusDetail: null, error: null },
    });
  }
  const pending = await prisma.job.count({
    where: { gameId: id, type: "release_game", status: { in: ["queued", "running"] } },
  });
  if (!pending) {
    await enqueue({
      type: "release_game",
      familyId: user.familyId,
      gameId: id,
      payload: { gameId: id },
    });
  }
  await purgeIdleYoutubeOriginals().catch(() => undefined);
  const game = await ownGame(user.familyId, id);
  return json({ game: await toGame(game!), clips: await Promise.all(game!.clips.map((clip) => toClip(clip))) });
}
