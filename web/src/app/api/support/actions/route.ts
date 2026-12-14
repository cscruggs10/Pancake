import { agentOk, fail, json } from "@/lib/http";
import { markNotFound, requeueGame, rerunClip } from "@/lib/support";

export async function POST(request: Request) {
  if (!agentOk(request)) return fail("That token is not the support agent.", 401);
  const body = await request.json().catch(() => null);
  const action = String(body?.action || "");
  if (action === "rerun_clip") {
    const result = await rerunClip({
      clipId: String(body.clipId || ""),
      startOffset: body.startOffset == null ? undefined : Number(body.startOffset),
      endOffset: body.endOffset == null ? undefined : Number(body.endOffset),
      scoreFor: body.scoreFor == null ? undefined : Number(body.scoreFor),
      scoreAgainst: body.scoreAgainst == null ? undefined : Number(body.scoreAgainst),
      setNumber: body.setNumber == null ? undefined : Number(body.setNumber),
    });
    if (!result) return fail("Clip not found.", 404);
    return json(result);
  }
  if (action === "mark_not_found") {
    const result = await markNotFound(String(body.clipId || ""));
    if (!result) return fail("Clip not found.", 404);
    return json(result);
  }
  if (action === "requeue_game") {
    const result = await requeueGame(String(body.gameId || ""));
    if (!result) return fail("Game not found.", 404);
    return json(result);
  }
  return fail("Unknown action.", 400);
}
