import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { optionalDate, optionalText, tournamentName } from "@/lib/tournaments";

async function own(familyId: string, id: string) {
  return prisma.tournament.findFirst({ where: { id, familyId } });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await own(user.familyId, id);
  if (!existing) return fail("Tournament not found.", 404);
  const body = await request.json().catch(() => null);
  const name = body?.name === undefined ? existing.name : tournamentName(body.name);
  if (!name) return fail("Add a tournament name.");
  const row = await prisma.tournament.update({
    where: { id },
    data: {
      name,
      startsOn: body?.startsOn === undefined ? existing.startsOn : optionalDate(body.startsOn),
      endsOn: body?.endsOn === undefined ? existing.endsOn : optionalDate(body.endsOn),
      location: body?.location === undefined ? existing.location : optionalText(body.location),
    },
  });
  return json({
    tournament: {
      id: row.id,
      name: row.name,
      startsOn: row.startsOn ? row.startsOn.toISOString().slice(0, 10) : null,
      endsOn: row.endsOn ? row.endsOn.toISOString().slice(0, 10) : null,
      location: row.location,
      createdAt: row.createdAt.toISOString(),
    },
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await own(user.familyId, id);
  if (!existing) return fail("Tournament not found.", 404);
  await prisma.game.updateMany({ where: { tournamentId: id, familyId: user.familyId }, data: { tournamentId: null } });
  await prisma.tournament.delete({ where: { id } });
  return json({ ok: true });
}
