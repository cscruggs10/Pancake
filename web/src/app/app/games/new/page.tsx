import { CreateGameForm } from "@/components/CreateGameForm";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toPlayer } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export default async function NewGamePage() {
  const user = await requireUser();
  const [players, tournaments] = await Promise.all([
    prisma.player.findMany({
      where: { familyId: user.familyId },
      include: { _count: { select: { games: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.tournament.findMany({ where: { familyId: user.familyId }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <main className="page">
      <h1>Create game</h1>
      <p className="sub">No video yet. You'll log the points first.</p>
      <CreateGameForm
        players={players.map(toPlayer)}
        tournaments={tournaments.map((row) => ({
          id: row.id,
          name: row.name,
          startsOn: row.startsOn ? row.startsOn.toISOString().slice(0, 10) : null,
          endsOn: row.endsOn ? row.endsOn.toISOString().slice(0, 10) : null,
          location: row.location,
          createdAt: row.createdAt.toISOString(),
        }))}
      />
    </main>
  );
}
