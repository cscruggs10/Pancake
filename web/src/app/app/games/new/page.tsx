import { CreateGameForm } from "@/components/CreateGameForm";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toPlayer } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export default async function NewGamePage() {
  const user = await requireUser();
  const players = await prisma.player.findMany({
    where: { familyId: user.familyId },
    include: { _count: { select: { games: true } } },
    orderBy: { name: "asc" },
  });
  return (
    <main className="page">
      <h1>Create game</h1>
      <p className="sub">No video yet. You'll log the points first.</p>
      <CreateGameForm players={players.map(toPlayer)} />
    </main>
  );
}
