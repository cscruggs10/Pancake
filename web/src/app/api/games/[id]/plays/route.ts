import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { syncPlays } from "@/lib/plays";
import { toClip, toGame } from "@/lib/serializers";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const plays = Array.isArray(body?.plays) ? body.plays : body ? [body] : [];
  if (!plays.length) return fail("Nothing to save.");
  try {
    const game = await syncPlays(user, id, plays);
    if (!game) return fail("Game not found.", 404);
    return json({ game: await toGame(game), clips: await Promise.all(game.clips.map((clip) => toClip(clip))) });
  } catch (error) {
    const status = (error as { status?: number }).status || 400;
    return fail(error instanceof Error ? error.message : "Could not save plays.", status);
  }
}
