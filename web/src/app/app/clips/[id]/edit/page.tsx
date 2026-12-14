import VerticalEditor from "@/components/VerticalEditor";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toClip } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function EditClipPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const clip = await prisma.clip.findFirst({
    where: { id, familyId: user.familyId, deletedAt: null },
    include: { outputs: true, game: true },
  });
  if (!clip || clip.reviewStatus !== "approved") notFound();
  return <VerticalEditor clip={await toClip(clip)} videoWidth={clip.game.width || 1920} />;
}
