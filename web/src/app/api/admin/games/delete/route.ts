import { deleteGame } from "@/lib/delete-game";
import { agentOk, fail, json } from "@/lib/http";

export async function POST(request: Request) {
  if (!agentOk(request)) return fail("That token is not the support agent.", 401);
  const body = await request.json().catch(() => null);
  const gameId = String(body?.gameId || "").trim();
  if (!gameId) return fail("Add a game id.");
  const counts = await deleteGame(gameId);
  if (!counts) return fail("Game not found.", 404);
  return json({ ok: true, deleted: counts });
}
