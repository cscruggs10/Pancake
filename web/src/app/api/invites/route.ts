import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";

function code() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return [...bytes].map((value) => alphabet[value % alphabet.length]).join("");
}

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const invites = await prisma.invite.findMany({
    where: { familyId: user.familyId, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  const family = await prisma.family.findUnique({ where: { id: user.familyId } });
  return json({ familyName: family?.name, invites: invites.map((invite) => ({ code: invite.code, expiresAt: invite.expiresAt })) });
}

export async function POST() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const invite = await prisma.invite.create({
    data: {
      familyId: user.familyId,
      code: code(),
      expiresAt: new Date(Date.now() + 14 * 24 * 3600 * 1000),
    },
  });
  return json({ code: invite.code, expiresAt: invite.expiresAt }, 201);
}
