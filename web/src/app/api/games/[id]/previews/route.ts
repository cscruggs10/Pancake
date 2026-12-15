import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
import { ownGame } from "@/lib/plays";
import { readPreviewSet } from "@/lib/preview-frames";
import { toGame } from "@/lib/serializers";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await ownGame(user.familyId, id);
  if (!existing) return fail("Game not found.", 404);
  const frames = readPreviewSet(existing.previewFrames, existing.previewKey);
  if (frames.keys.length < 2) {
    const pending = await prisma.job.count({
      where: { gameId: id, type: "preview_frames", status: { in: ["queued", "running"] } },
    });
    if (!pending) {
      await enqueue({ type: "preview_frames", familyId: user.familyId, gameId: id, payload: {} });
    }
  }
  return json({ game: await toGame(existing) });
}
