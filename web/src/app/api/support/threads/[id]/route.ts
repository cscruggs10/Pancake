import { agentOk, fail, json } from "@/lib/http";
import { agentThread } from "@/lib/support";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!agentOk(request)) return fail("That token is not the support agent.", 401);
  const { id } = await context.params;
  const data = await agentThread(id);
  if (!data) return fail("Thread not found.", 404);
  return json({
    thread: {
      id: data.thread.id,
      familyId: data.thread.familyId,
      user: { id: data.thread.user.id, name: data.thread.user.name },
      messages: data.thread.messages.map((row) => ({
        id: row.id,
        sender: row.sender,
        body: row.body,
        gameId: row.gameId,
        playId: row.playId,
        clipId: row.clipId,
        createdAt: row.createdAt.toISOString(),
      })),
    },
    context: data.context,
  });
}
