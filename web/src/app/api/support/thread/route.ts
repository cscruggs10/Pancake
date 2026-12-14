import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { postUserMessage, threadForUser } from "@/lib/support";

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const data = await threadForUser(user);
  return json({
    threadId: data.thread?.id ?? null,
    unread: data.unread,
    messages: data.messages.map((row) => ({
      id: row.id,
      sender: row.sender,
      body: row.body,
      gameId: row.gameId,
      playId: row.playId,
      clipId: row.clipId,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  try {
    const saved = await postUserMessage(user, {
      body: String(body?.body || ""),
      gameId: body?.gameId ? String(body.gameId) : null,
      playId: body?.playId ? String(body.playId) : null,
      clipId: body?.clipId ? String(body.clipId) : null,
    });
    if (!saved) return fail("That game or clip is not in your family.", 404);
    return json(saved);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not send that.", 400);
  }
}
