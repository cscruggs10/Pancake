import { PancakeBot } from "@/components/PancakeBot";
import { Tutorial } from "@/components/Tutorial";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function GamesPage() {
  const user = await requireUser();
  const games = await prisma.game.findMany({
    where: { familyId: user.familyId },
    include: { player: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <main className="page">
      <Tutorial mode="gate" />
      <h1>Games</h1>
      <p className="sub">Start the game before the video exists. Log points while you watch.</p>
      <a className="btn btn-court btn-block" href="/app/games/new">Create game</a>
      <section className="card">
        {games.length === 0 ? <><PancakeBot mood="idle" /><p className="note">No games yet. Create one and log the first point.</p></> : null}
        {games.map((game) => (
          <a className="row-link" key={game.id} href={`/app/games/${game.id}`}>
            <span>
              <b>{game.teamName || "Us"} vs {game.opponent || "Opponent"}</b>
              <span className="note" style={{ display: "block" }}>{game.player.name} · {game.status}</span>
            </span>
          </a>
        ))}
      </section>
    </main>
  );
}
