import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  const name = String(body?.name || "").trim();
  if (name.length < 2 || name.length > 60) return fail("Add a family name.");
  await prisma.family.update({ where: { id: user.familyId }, data: { name } });
  return json({ name });
}
