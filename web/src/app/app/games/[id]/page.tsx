import GameDesk from "@/components/GameDesk";
import { requireUser } from "@/lib/auth";
import { ownGame } from "@/lib/plays";
import { toClip, toGame } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const game = await ownGame(user.familyId, id);
  if (!game) notFound();
  return <GameDesk game={await toGame(game)} clips={await Promise.all(game.clips.map((clip) => toClip(clip)))} />;
}
