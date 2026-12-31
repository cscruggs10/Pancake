import { requireApiUser } from "@/lib/auth";
import { retryClip } from "@/lib/clip-work";
import { fail, json } from "@/lib/http";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const result = await retryClip(user.familyId, id);
  if ("error" in result) return fail(result.error || "Could not try again.", result.status || 400);
  return json(result);
}
