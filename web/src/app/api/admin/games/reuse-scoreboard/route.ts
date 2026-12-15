import { agentOk, fail, json } from "@/lib/http";
import { reuseScoreboard, reuseStuckScoreboards } from "@/lib/scoreboard-reuse";

export async function POST(request: Request) {
  if (!agentOk(request)) return fail("That token is not the support agent.", 401);
  const body = await request.json().catch(() => ({}));
  if (body?.gameId) {
    const reused = await reuseScoreboard(String(body.gameId));
    return json({ reused: reused ? [reused] : [], fixedBoxes: [] });
  }
  return json(await reuseStuckScoreboards());
}
