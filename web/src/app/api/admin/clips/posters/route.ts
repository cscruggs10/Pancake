import { queueMissingPosters } from "@/lib/clip-posters";
import { agentOk, fail, json } from "@/lib/http";

export async function POST(request: Request) {
  if (!agentOk(request)) return fail("That token is not the support agent.", 401);
  const queued = await queueMissingPosters();
  return json({ queued: queued.length, clipIds: queued });
}
