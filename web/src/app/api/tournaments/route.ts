import { requireApiUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fail, json } from "@/lib/http";
import { optionalDate, optionalText, tournamentName } from "@/lib/tournaments";

function toTournament(row: { id: string; name: string; startsOn: Date | null; endsOn: Date | null; location: string | null; createdAt: Date }) {
  return {
    id: row.id,
    name: row.name,
    startsOn: row.startsOn ? row.startsOn.toISOString().slice(0, 10) : null,
    endsOn: row.endsOn ? row.endsOn.toISOString().slice(0, 10) : null,
    location: row.location,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const rows = await prisma.tournament.findMany({ where: { familyId: user.familyId }, orderBy: { createdAt: "desc" } });
  return json({ tournaments: rows.map(toTournament) });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  const name = tournamentName(body?.name);
  if (!name) return fail("Add a tournament name.");
  const row = await prisma.tournament.create({
    data: {
      familyId: user.familyId,
      name,
      startsOn: optionalDate(body?.startsOn),
      endsOn: optionalDate(body?.endsOn),
      location: optionalText(body?.location),
    },
  });
  return json({ tournament: toTournament(row) }, 201);
}
