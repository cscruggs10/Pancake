import { requireApiUser } from "@/lib/auth";
import { listEdits } from "@/lib/edits";
import { fail, json } from "@/lib/http";

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  return json({ edits: await listEdits(user.familyId) });
}
