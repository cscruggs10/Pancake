import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { familyNameFromFirst, firstName } from "@/lib/names";
import { fail, json } from "@/lib/http";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  const name = firstName(body?.name);
  if (!name) return fail("Add your first name.");
  const family = await prisma.family.findUnique({ where: { id: user.familyId } });
  await prisma.user.update({ where: { id: user.id }, data: { name } });
  let familyName = family?.name || "";
  if (family && !family.name && user.role === "owner") {
    familyName = familyNameFromFirst(name);
    await prisma.family.update({ where: { id: family.id }, data: { name: familyName } });
  }
  return json({ name, familyName });
}
