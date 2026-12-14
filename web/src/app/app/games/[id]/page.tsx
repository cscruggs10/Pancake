import { GameScreen } from "@/components/GameScreen";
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
  return <GameScreen initialGame={await toGame(game)} initialClips={await Promise.all(game.clips.map((clip) => toClip(clip)))} />;
}
