import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { setSession } from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return fail("Email or password doesn't match.", 401);
  }
  await setSession(user.id, user.familyId);
  return json({ id: user.id, name: user.name });
}
