import { ClipLists } from "@/components/ClipLists";
import { EditsScreen } from "@/components/EditsScreen";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listEdits } from "@/lib/edits";
import { toClip } from "@/lib/serializers";

export const dynamic = "force-dynamic";

export default async function ClipsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab } = await searchParams;
  if (tab === "edits") return <EditsScreen edits={await listEdits(user.familyId)} />;
  const clips = await prisma.clip.findMany({
    where: { familyId: user.familyId, deletedAt: null },
    include: { outputs: true, game: { include: { player: true } }, activities: { where: { editId: null }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
    orderBy: { wallClock: "desc" },
  });
  const rows = await Promise.all(clips.map(async (clip) => ({ ...(await toClip(clip)), playerName: clip.game.player.name })));
  return <ClipLists clips={rows} tab={tab === "approved" ? "approved" : "raw"} />;
}
