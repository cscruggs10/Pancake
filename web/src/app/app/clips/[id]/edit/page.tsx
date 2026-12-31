import { EditorForm } from "@/components/EditorForm";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { queueClipPreview } from "@/lib/clip-preview";
import { toClip } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const clip = await prisma.clip.findFirst({
    where: { id, familyId: user.familyId, deletedAt: null },
    include: { outputs: true },
  });
  if (!clip || clip.reviewStatus !== "approved") notFound();
  await queueClipPreview(clip.id, user.familyId);
  const game = await prisma.game.findFirst({ where: { id: clip.gameId, familyId: user.familyId }, select: { durationSec: true } });
  return <EditorForm clip={await toClip(clip)} durationSec={game?.durationSec ?? null} />;
}
