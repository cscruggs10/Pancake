import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { markThreadRead } from "@/lib/support";

export async function POST() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  await markThreadRead(user);
  return json({ ok: true });
}
