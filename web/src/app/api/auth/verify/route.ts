import { prisma } from "@/lib/db";
import { codeFailure, emailCodesEnabled, GENERIC_CODE, hashCode, hashesMatch, MAX_ATTEMPTS } from "@/lib/auth-codes";
import { fail, json } from "@/lib/http";
import { setSession } from "@/lib/session";

export async function POST(request: Request) {
  if (!emailCodesEnabled()) return fail("Email codes are turned off.", 410);
  const body = await request.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const code = String(body?.code || "").replace(/\D/g, "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || code.length !== 6) return fail(GENERIC_CODE, 401);

  const row = await prisma.loginCode.findFirst({ where: { email }, orderBy: { createdAt: "desc" } });
  if (!row) return fail(GENERIC_CODE, 401);
  const blocked = codeFailure(row);
  if (blocked) return fail(blocked, 401);

  const invite = row.inviteCode ? await prisma.invite.findUnique({ where: { code: row.inviteCode } }) : null;
  if (row.inviteCode && (!invite || invite.expiresAt < new Date())) return fail("That invite link is expired.", 401);

  const secret = process.env.SESSION_SECRET || "dev-session";
  if (!hashesMatch(row.codeHash, hashCode(code, secret))) {
    const updated = await prisma.loginCode.update({
      where: { id: row.id },
      data: { attempts: { increment: 1 } },
    });
    if (updated.attempts >= MAX_ATTEMPTS) {
      await prisma.loginCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    }
    return fail(GENERIC_CODE, 401);
  }

  const claimed = await prisma.loginCode.updateMany({
    where: { id: row.id, usedAt: null, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return fail(GENERIC_CODE, 401);

  let user = await prisma.user.findUnique({ where: { email } });
  if (invite) {
    if (!user) {
      user = await prisma.user.create({ data: { name: "", email, familyId: invite.familyId, role: "member" } });
    } else if (user.familyId !== invite.familyId) {
      user = await prisma.user.update({ where: { id: user.id }, data: { familyId: invite.familyId, role: "member" } });
    }
  } else if (!user && row.purpose === "signup") {
    const family = await prisma.family.create({ data: { name: "" } });
    user = await prisma.user.create({ data: { name: "", email, familyId: family.id, role: "owner" } });
  }
  if (!user) return fail(GENERIC_CODE, 401);
  await setSession(user.id, user.familyId);
  return json({ id: user.id, name: user.name, needsName: user.name.length === 0 });
}
