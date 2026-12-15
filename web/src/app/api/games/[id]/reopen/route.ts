import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hasFilm } from "@/lib/film";
import { fail, json } from "@/lib/http";
import { ownGame } from "@/lib/plays";
import { toClip, toGame } from "@/lib/serializers";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await ownGame(user.familyId, id);
  if (!existing) return fail("Game not found.", 404);
  if (!hasFilm(existing)) return fail("Add the video link again before reopening this game.");
  if (existing.status === "finished") {
    await prisma.game.update({
      where: { id },
      data: { status: "ready", statusDetail: null, error: null },
    });
  }
  const game = await ownGame(user.familyId, id);
  return json({ game: await toGame(game!), clips: await Promise.all(game!.clips.map((clip) => toClip(clip))) });
}
