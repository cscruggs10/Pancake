import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { deleteGame } from "@/lib/delete-game";
import { attachClipWork } from "@/lib/clip-work";
import { ownGame } from "@/lib/plays";
import { toClip, toGame } from "@/lib/serializers";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const game = await ownGame(user.familyId, id);
  if (!game) return fail("Game not found.", 404);
  return json({ game: await toGame(game), clips: await attachClipWork(await Promise.all(game.clips.map((clip) => toClip(clip)))) });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const counts = await deleteGame(id, user.familyId);
  if (!counts) return fail("Game not found.", 404);
  return json({ ok: true, deleted: counts });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!user) return fail("Sign in first.", 401);
  const { id } = await context.params;
  const existing = await prisma.game.findFirst({ where: { id, familyId: user.familyId } });
  if (!existing) return fail("Game not found.", 404);
  const body = await request.json().catch(() => null);
  const jerseyNumber = body?.jerseyNumber == null ? existing.jerseyNumber : Number(body.jerseyNumber);
  const uniformColor = body?.uniformColor == null ? existing.uniformColor : String(body.uniformColor).trim();
  if (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 99) return fail("Jersey number should be 0–99.");
  if (!uniformColor) return fail("Add the uniform color for this game.");
  const gameDate = body?.gameDate === undefined ? existing.gameDate : body.gameDate ? new Date(String(body.gameDate)) : null;
  let tournamentId = existing.tournamentId;
  if (body?.tournamentId !== undefined) {
    const requested = String(body.tournamentId || "").trim();
    if (!requested) tournamentId = null;
    else {
      const tournament = await prisma.tournament.findFirst({ where: { id: requested, familyId: user.familyId } });
      if (!tournament) return fail("That tournament isn't in this family.", 404);
      tournamentId = tournament.id;
    }
  }
  const updated = await prisma.game.update({
    where: { id },
    data: {
      tournamentId,
      opponent: body?.opponent === undefined ? existing.opponent : String(body.opponent || "").trim() || null,
      gameDate: gameDate && !Number.isNaN(gameDate.getTime()) ? gameDate : null,
      jerseyNumber,
      uniformColor,
      teamSide: body?.teamSide === "right" ? "right" : body?.teamSide === "left" ? "left" : existing.teamSide,
    },
    include: { player: true },
  });
  return json({ game: await toGame(updated) });
}
