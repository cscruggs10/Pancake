import { PostPanel } from "@/components/PostPanel";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toClip } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export default async function PostPage({ searchParams }: { searchParams: Promise<{ clip?: string; version?: string }> }) {
  const user = await requireUser();
  const { clip: clipId, version } = await searchParams;
  const clip = clipId
    ? await prisma.clip.findFirst({ where: { id: clipId, familyId: user.familyId, deletedAt: null }, include: { outputs: true } })
    : await prisma.clip.findFirst({
        where: { familyId: user.familyId, deletedAt: null, stage: { in: ["ready_to_post", "posted", "approved"] } },
        include: { outputs: true },
        orderBy: { updatedAt: "desc" },
      });
  return <PostPanel clip={clip ? await toClip(clip) : null} version={version === "edit" ? "edit" : "raw"} />;
}
