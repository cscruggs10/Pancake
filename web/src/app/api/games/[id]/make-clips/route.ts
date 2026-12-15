import { Readable } from "stream";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { youtubeId } from "@/lib/constants";
import { enqueue } from "@/lib/jobs";
import { fail, json } from "@/lib/http";
import { ownGame } from "@/lib/plays";
import { putStream } from "@/lib/storage";
import { toClip, toGame } from "@/lib/serializers";

export const runtime = "nodejs";

async function resetForNewVideo(gameId: string) {
  await prisma.scoreSample.deleteMany({ where: { gameId } });
  await prisma.clip.updateMany({
    where: { gameId, deletedAt: null },
    data: {
      status: "logged",
      reviewStatus: "pending",
      rawKey: null,
      thumbKey: null,
      posterKey: null,
      matchKind: null,
      matchNote: null,
      matchedFor: null,
      matchedAgainst: null,
      matchedSet: null,
      scoreAt: null,
      actionAt: null,
      startSec: null,
      endSec: null,
      error: null,
    },
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await ownGame(user.familyId, id);
  if (!existing) return fail("Game not found.", 404);
  const contentType = request.headers.get("content-type") || "";
  let url = "";
  let uploaded = false;
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    url = String(form.get("url") || "").trim();
    if (file instanceof File && file.size > 0) {
      const key = `${user.familyId}/${existing.id}/original.mp4`;
      await resetForNewVideo(existing.id);
      await putStream(key, Readable.fromWeb(file.stream() as never));
      await prisma.game.update({
        where: { id: existing.id },
        data: {
          sourceType: "upload",
          sourceUrl: null,
          youtubeId: null,
          videoKey: key,
          status: "submitted",
          statusDetail: "Submitted",
          error: null,
        },
      });
      await enqueue({ type: "ingest", familyId: user.familyId, gameId: existing.id, payload: { sourceType: "upload" } });
      uploaded = true;
    }
  } else {
    const body = await request.json().catch(() => ({}));
    url = String(body?.url || "").trim();
  }
  if (!uploaded && url) {
    const idFromUrl = youtubeId(url);
    if (!idFromUrl) return fail("Paste a full YouTube link, like https://www.youtube.com/watch?v=…");
    const duplicate = await prisma.game.findFirst({
      where: { familyId: user.familyId, youtubeId: idFromUrl, NOT: { id: existing.id } },
    });
    if (duplicate) return fail("That video is already attached to another game in your family.", 409);
    await resetForNewVideo(existing.id);
    await prisma.game.update({
      where: { id: existing.id },
      data: {
        sourceType: "youtube",
        sourceUrl: url,
        youtubeId: idFromUrl,
        videoKey: null,
        status: "submitted",
        statusDetail: "Submitted",
        error: null,
      },
    });
    await enqueue({
      type: "ingest",
      familyId: user.familyId,
      gameId: existing.id,
      payload: { sourceType: "youtube", sourceUrl: url, youtubeId: idFromUrl },
    });
  } else if (!uploaded && existing.status === "ready") {
    await prisma.clip.updateMany({
      where: { gameId: existing.id, deletedAt: null, status: { in: ["logged", "failed"] } },
      data: { status: "queued", error: null },
    });
    await enqueue({ type: "process_plays", familyId: user.familyId, gameId: existing.id, payload: {} });
  } else if (!uploaded) {
    return fail("Paste a YouTube link or choose a video file.");
  }
  const game = await ownGame(user.familyId, id);
  return json({ game: await toGame(game!), clips: await Promise.all(game!.clips.map((clip) => toClip(clip))) });
}
