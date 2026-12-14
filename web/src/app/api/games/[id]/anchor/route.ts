import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { enqueue } from "@/lib/jobs";
import { fail, json } from "@/lib/http";
import { ownGame } from "@/lib/plays";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const game = await ownGame(user.familyId, id);
  if (!game) return fail("Game not found.", 404);
  const body = await request.json().catch(() => null);
  const clip = game.clips.find((row) => row.clientId === String(body?.clientId || "") || row.id === String(body?.clientId || ""));
  const videoSec = Number(body?.videoSec);
  if (!clip) return fail("Pick the play you can see.");
  if (!Number.isFinite(videoSec) || videoSec < 0 || (game.durationSec && videoSec > game.durationSec)) {
    return fail("That time isn't in the video.");
  }
  await prisma.clip.updateMany({ where: { gameId: id }, data: { isAnchor: false } });
  await prisma.clip.update({ where: { id: clip.id }, data: { isAnchor: true, anchorVideoSec: videoSec } });
  await prisma.clip.updateMany({
    where: { gameId: id, deletedAt: null, status: { in: ["failed", "logged"] } },
    data: { status: "queued", error: null },
  });
  await enqueue({ type: "process_plays", familyId: user.familyId, gameId: id, payload: {} });
  return json({ ok: true });
}
