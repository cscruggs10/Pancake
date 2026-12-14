import PlayerForm from "@/components/PlayerForm";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toPlayer } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const player = await prisma.player.findFirst({
    where: { id, familyId: user.familyId },
    include: { _count: { select: { games: true } }, games: { orderBy: { createdAt: "desc" } } },
  });
  if (!player) notFound();
  return (
    <main className="page">
      <h1>{player.name}</h1>
      <p className="sub">#{player.jerseyNumber} · {player.position} · {player.uniformColor}</p>
      <a className="btn btn-primary btn-block" href={`/app/games/new?player=${player.id}`}>New game</a>
      <section className="card">
        <h2>Games</h2>
        {player.games.length === 0 ? <p className="note">Start a game before the first serve. You can log plays before the video exists.</p> : null}
        {player.games.map((game) => (
          <a className="row-link" key={game.id} href={`/app/games/${game.id}`}>
            <span>
              <b>{game.opponent || "Game"}</b>
              <span className="note" style={{ display: "block" }}>#{game.jerseyNumber} {game.uniformColor} · {game.status}</span>
            </span>
          </a>
        ))}
      </section>
      <details className="card">
        <summary><b>Edit profile and social links</b></summary>
        <PlayerForm player={toPlayer(player)} />
      </details>
    </main>
  );
}
