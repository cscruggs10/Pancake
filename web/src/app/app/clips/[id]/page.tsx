import { ApprovedActions } from "@/components/ClipLists";
import { RawReview } from "@/components/RawReview";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listEdits } from "@/lib/edits";
import { attachClipWork } from "@/lib/clip-work";
import { toClip } from "@/lib/serializers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ClipPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const clip = await prisma.clip.findFirst({
    where: { id, familyId: user.familyId, deletedAt: null },
    include: { outputs: true, activities: { where: { editId: null }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
  });
  if (!clip) notFound();
  const [dto] = await attachClipWork([await toClip(clip)]);
  if (["approved", "editing", "ready_to_post", "posted"].includes(clip.stage)) {
    return <ApprovedActions clip={dto} edits={await listEdits(user.familyId, clip.id)} />;
  }
  return <RawReview clip={dto} />;
}
