import { requireApiUser } from "@/lib/auth";
import { createClipEdit } from "@/lib/edits";
import { fail, json } from "@/lib/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const created = await createClipEdit(user, id, {
    startSec: Number(body?.startSec),
    endSec: Number(body?.endSec),
    aspect: String(body?.aspect || "vertical"),
    framing: String(body?.framing || "center"),
    title: String(body?.title || ""),
  });
  if (!created) return fail("Approve the clip before making an edit.", 400);
  if ("error" in created) return fail(created.error, 400);
  return json(created);
}
