import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { setSession } from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = String(body?.name || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  const familyName = String(body?.familyName || "").trim();
  const inviteCode = String(body?.inviteCode || "").trim().toUpperCase();
  if (name.length < 2) return fail("Add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email doesn't look right.");
  if (password.length < 8) return fail("Use at least 8 characters for the password.");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return fail("An account with that email already exists. Log in instead.", 409);
  const passwordHash = await bcrypt.hash(password, 10);
  let familyId: string;
  let role = "owner";
  if (inviteCode) {
    const invite = await prisma.invite.findUnique({ where: { code: inviteCode } });
    if (!invite || invite.expiresAt < new Date()) return fail("That invite code is expired or unknown.");
    familyId = invite.familyId;
    role = "member";
  } else {
    const family = await prisma.family.create({ data: { name: familyName || `${name}'s family` } });
    familyId = family.id;
  }
  const user = await prisma.user.create({ data: { name, email, passwordHash, familyId, role } });
  await setSession(user.id, user.familyId);
  return json({ id: user.id, name: user.name });
}
