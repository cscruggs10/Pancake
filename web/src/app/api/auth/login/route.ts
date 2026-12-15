import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/auth-codes";
import { checkPassword, IP_MAX, IP_WINDOW_MS, lockReason, MISMATCH, nextLock, passwordOk, TOO_SHORT } from "@/lib/auth-password";
import { fail, json } from "@/lib/http";
import { setSession } from "@/lib/session";

function normalizeEmail(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) return fail(MISMATCH, 401);

  const ip = clientIp(request);
  const since = new Date(Date.now() - IP_WINDOW_MS);
  const recent = await prisma.loginAttempt.count({ where: { ip, createdAt: { gt: since } } });
  if (recent >= IP_MAX) return fail("Too many tries. Wait a few minutes.", 429);
  await prisma.loginAttempt.create({ data: { email, ip } });

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await checkPassword(password, null);
    return fail(MISMATCH, 401);
  }
  const locked = lockReason(user);
  if (locked) return fail(locked, 429);
  if (!user.passwordHash) {
    return json({ needsPassword: true, hasName: user.name.length > 0 });
  }
  const matches = await checkPassword(password, user.passwordHash);
  if (!matches) {
    await prisma.user.update({ where: { id: user.id }, data: nextLock(user.failedLogins) });
    return fail(MISMATCH, 401);
  }
  if (!passwordOk(password)) return fail(TOO_SHORT);
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await setSession(user.id, user.familyId);
  return json({ id: user.id, name: user.name, needsName: user.name.length === 0 });
}
