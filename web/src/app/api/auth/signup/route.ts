import { prisma } from "@/lib/db";
import { familyNameFromFirst, firstName } from "@/lib/names";
import { hashPassword, passwordOk, TOO_SHORT } from "@/lib/auth-password";
import { fail, json } from "@/lib/http";
import { setSession } from "@/lib/session";

function normalizeEmail(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || "");
  const name = firstName(body?.name);
  const inviteCode = String(body?.inviteCode || "").trim().toUpperCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email doesn't look right.");
  if (!passwordOk(password)) return fail(TOO_SHORT);

  const invite = inviteCode ? await prisma.invite.findUnique({ where: { code: inviteCode } }) : null;
  if (inviteCode && (!invite || invite.expiresAt < new Date())) return fail("That invite link is expired.");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.passwordHash) return fail("That email already has an account. Log in.");

  const chosenName = name || existing?.name || "";
  if (chosenName.length < 1) return fail("Add your first name.");
  const passwordHash = await hashPassword(password);

  let user = existing;
  if (user) {
    const moving = invite && user.familyId !== invite.familyId;
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        name: chosenName,
        failedLogins: 0,
        lockedUntil: null,
        ...(moving ? { familyId: invite.familyId, role: "member" } : {}),
      },
    });
  } else if (invite) {
    user = await prisma.user.create({
      data: { name: chosenName, email, passwordHash, familyId: invite.familyId, role: "member" },
    });
  } else {
    const family = await prisma.family.create({ data: { name: familyNameFromFirst(chosenName) } });
    user = await prisma.user.create({
      data: { name: chosenName, email, passwordHash, familyId: family.id, role: "owner" },
    });
  }

  await setSession(user.id, user.familyId);
  return json({ id: user.id, name: user.name });
}
