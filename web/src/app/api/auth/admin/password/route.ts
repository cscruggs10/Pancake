import { prisma } from "@/lib/db";
import { hashPassword, passwordOk, TOO_SHORT } from "@/lib/auth-password";
import { agentOk, fail, json } from "@/lib/http";

export async function POST(request: Request) {
  if (!agentOk(request)) return fail("Not allowed.", 401);
  const body = await request.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email doesn't look right.");
  if (!passwordOk(password)) return fail(TOO_SHORT);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return fail("No account with that email.", 404);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null },
  });
  return json({ ok: true, email });
}
