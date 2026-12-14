import ClipReview from "@/components/ClipReview";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toClip } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ClipPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const clip = await prisma.clip.findFirst({
    where: { id, familyId: user.familyId, deletedAt: null },
    include: { outputs: { orderBy: { createdAt: "asc" } } },
  });
  if (!clip) notFound();
  return <ClipReview clip={await toClip(clip)} />;
}
