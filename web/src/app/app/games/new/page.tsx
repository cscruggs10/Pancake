import GameForm from "@/components/GameForm";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toPlayer } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export default async function NewGamePage({ searchParams }: { searchParams: Promise<{ player?: string }> }) {
  const user = await requireUser();
  const { player } = await searchParams;
  const players = await prisma.player.findMany({
    where: { familyId: user.familyId },
    include: { _count: { select: { games: true } } },
    orderBy: { name: "asc" },
  });
  return (
    <main className="page">
      <h1>New game</h1>
      <p className="sub">You don't need the video yet. Log points during the match, then paste the link after.</p>
      {players.length === 0 ? <a className="btn btn-primary" href="/app/players/new">Add a player first</a> : <GameForm players={players.map(toPlayer)} playerId={player} />}
    </main>
  );
}
