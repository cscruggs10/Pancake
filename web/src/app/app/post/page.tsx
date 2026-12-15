import { PostPanel } from "@/components/PostPanel";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ownEdit, toEdit } from "@/lib/edits";
import { toClip } from "@/lib/serializers";
import type { ClipDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PostPage({ searchParams }: { searchParams: Promise<{ clip?: string; version?: string; edit?: string }> }) {
  const user = await requireUser();
  const { clip: clipId, version, edit: editId } = await searchParams;
  if (editId) {
    const row = await ownEdit(user.familyId, editId);
    if (!row) return <PostPanel clip={null} version="raw" />;
    const edit = await toEdit(row);
    const clip = {
      id: edit.id,
      rawUrl: edit.videoUrl,
      editUrl: null,
      posterUrl: edit.posterUrl,
      thumbUrl: edit.sourcePosterUrl,
      downloadName: edit.downloadName,
      actionLabel: edit.source.actionLabel,
      setNumber: edit.source.setNumber,
      scoreFor: edit.source.scoreFor,
      scoreAgainst: edit.source.scoreAgainst,
      stage: "approved",
    } as ClipDTO;
    return <PostPanel clip={clip} version="raw" recordPath={`/api/edits/${edit.id}`} />;
  }
  const clip = clipId
    ? await prisma.clip.findFirst({ where: { id: clipId, familyId: user.familyId, deletedAt: null }, include: { outputs: true } })
    : await prisma.clip.findFirst({
        where: { familyId: user.familyId, deletedAt: null, stage: { in: ["ready_to_post", "posted", "approved"] } },
        include: { outputs: true },
        orderBy: { updatedAt: "desc" },
      });
  return <PostPanel clip={clip ? await toClip(clip) : null} version={version === "edit" ? "edit" : "raw"} />;
}
