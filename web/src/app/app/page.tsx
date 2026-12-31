import { GamesHome } from "@/components/GamesHome";
import { Tutorial } from "@/components/Tutorial";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function GamesPage() {
  const user = await requireUser();
  const [tournaments, games] = await Promise.all([
    prisma.tournament.findMany({ where: { familyId: user.familyId }, orderBy: { createdAt: "desc" } }),
    prisma.game.findMany({ where: { familyId: user.familyId }, include: { player: true }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <main className="page">
      <Tutorial mode="gate" />
      <h1>Games</h1>
      <p className="sub">Start the game before the video exists. Log points while you watch.</p>
      <a className="btn btn-court btn-block" href="/app/games/new">Create game</a>
      <GamesHome
        tournaments={tournaments.map((row) => ({
          id: row.id,
          name: row.name,
          startsOn: row.startsOn ? row.startsOn.toISOString().slice(0, 10) : null,
          endsOn: row.endsOn ? row.endsOn.toISOString().slice(0, 10) : null,
          location: row.location,
          createdAt: row.createdAt.toISOString(),
        }))}
        games={games.map((game) => ({
          id: game.id,
          tournamentId: game.tournamentId,
          teamName: game.teamName,
          opponent: game.opponent,
          gameDate: game.gameDate ? game.gameDate.toISOString().slice(0, 10) : null,
          createdAt: game.createdAt.toISOString(),
          playerName: game.player.name,
          status: game.status,
        }))}
      />
    </main>
  );
}
