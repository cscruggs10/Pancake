import { GameScreen } from "@/components/GameScreen";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { attachClipWork } from "@/lib/clip-work";
import { ownGame } from "@/lib/plays";
import { toClip, toGame } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function GamePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ add?: string; set?: string; us?: string; them?: string; action?: string; note?: string; edit?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const game = await ownGame(user.familyId, id);
  if (!game) notFound();
  const seed = query.add === "1"
    ? { setNumber: Number(query.set) || 1, scoreFor: Number(query.us) || 0, scoreAgainst: Number(query.them) || 0, actionLabel: query.action || null, note: query.note || null }
    : null;
  const tournaments = await prisma.tournament.findMany({ where: { familyId: user.familyId }, orderBy: { createdAt: "desc" } });
  return <GameScreen initialGame={await toGame(game)} initialClips={await attachClipWork(await Promise.all(game.clips.map((clip) => toClip(clip))))} initialSeed={seed} initialEditClientId={query.edit || null} tournaments={tournaments.map((row) => ({ id: row.id, name: row.name, startsOn: row.startsOn ? row.startsOn.toISOString().slice(0, 10) : null, endsOn: row.endsOn ? row.endsOn.toISOString().slice(0, 10) : null, location: row.location, createdAt: row.createdAt.toISOString() }))} />;
}
