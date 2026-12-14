import { agentOk, fail, json } from "@/lib/http";
import { agentReply } from "@/lib/support";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!agentOk(request)) return fail("That token is not the support agent.", 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const text = String(body?.body || "").trim();
  if (!text) return fail("Write a reply first.", 400);
  const message = await agentReply(id, text);
  if (!message) return fail("Thread not found.", 404);
  return json({ id: message.id, createdAt: message.createdAt.toISOString() });
}
