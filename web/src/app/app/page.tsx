import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const user = await requireUser();
  const players = await prisma.player.findMany({
    where: { familyId: user.familyId },
    include: { _count: { select: { games: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <main className="page">
      <h1>Your players</h1>
      <p className="sub">Hi {user.name}. Each family only sees its own film.</p>
      <a className="btn btn-primary btn-block" href="/app/players/new">Add a player</a>
      <section className="card">
        {players.length === 0 ? <p className="note">No players yet. Add the one you film.</p> : null}
        {players.map((player) => (
          <a className="row-link" href={`/app/players/${player.id}`} key={player.id}>
            <span className="jersey">#{player.jerseyNumber}</span>
            <span style={{ flex: 1 }}>
              <b>{player.name}</b>
              <span className="note" style={{ display: "block" }}>{player.position} · {player.uniformColor} · {player._count.games} games</span>
            </span>
          </a>
        ))}
      </section>
    </main>
  );
}
