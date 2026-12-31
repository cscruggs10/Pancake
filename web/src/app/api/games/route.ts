import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { toGame } from "@/lib/serializers";

export async function GET() {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const games = await prisma.game.findMany({
    where: { familyId: user.familyId },
    include: { player: true },
    orderBy: { createdAt: "desc" },
  });
  return json({ games: await Promise.all(games.map((game) => toGame(game))) });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const body = await request.json().catch(() => null);
  const player = await prisma.player.findFirst({
    where: { id: String(body?.playerId || ""), familyId: user.familyId },
  });
  if (!player) return fail("Pick a player.", 404);
  const teamName = String(body?.teamName || "").trim();
  const opponent = String(body?.opponent || "").trim();
  if (!teamName) return fail("Add your team name.");
  if (!opponent) return fail("Add the opponent.");
  const jerseyNumber = Number(body?.jerseyNumber ?? player.jerseyNumber);
  const uniformColor = String(body?.uniformColor || player.uniformColor).trim();
  if (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 99) return fail("Jersey number should be 0–99.");
  if (!uniformColor) return fail("Add the uniform color for this game.");
  const teamSide = body?.teamSide === "right" ? "right" : "left";
  const gameDate = body?.gameDate ? new Date(String(body.gameDate)) : null;
  const tournamentId = String(body?.tournamentId || "").trim();
  const tournament = tournamentId
    ? await prisma.tournament.findFirst({ where: { id: tournamentId, familyId: user.familyId } })
    : null;
  if (tournamentId && !tournament) return fail("That tournament isn't in this family.", 404);
  const game = await prisma.game.create({
    data: {
      familyId: user.familyId,
      tournamentId: tournament?.id ?? null,
      playerId: player.id,
      teamName,
      opponent,
      gameDate: gameDate && !Number.isNaN(gameDate.getTime()) ? gameDate : null,
      jerseyNumber,
      uniformColor,
      teamSide,
      status: "logging",
    },
    include: { player: true },
  });
  return json({ game: await toGame(game) }, 201);
}
