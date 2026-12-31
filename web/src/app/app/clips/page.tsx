import { ClipsBrowser } from "@/components/ClipsBrowser";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listEdits } from "@/lib/edits";
import { clipBucket, gameChipLabel, type GameChip } from "@/lib/game-filter";
import { attachClipWork } from "@/lib/clip-work";
import { toClip } from "@/lib/serializers";
import { resolveClipScope } from "@/lib/tournaments";

export const dynamic = "force-dynamic";

export default async function ClipsPage({ searchParams }: { searchParams: Promise<{ tab?: string; game?: string; tournament?: string }> }) {
  const user = await requireUser();
  const { tab: tabParam, game, tournament } = await searchParams;
  const tab = tabParam === "approved" || tabParam === "edits" ? tabParam : "raw";
  const [tournamentRows, gameRows, clips, edits] = await Promise.all([
    prisma.tournament.findMany({ where: { familyId: user.familyId }, orderBy: { createdAt: "desc" } }),
    prisma.game.findMany({ where: { familyId: user.familyId }, orderBy: { createdAt: "desc" } }),
    prisma.clip.findMany({
      where: { familyId: user.familyId, deletedAt: null },
      include: { outputs: true, game: { include: { player: true } }, activities: { where: { editId: null }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" } } },
      orderBy: { wallClock: "desc" },
    }),
    listEdits(user.familyId),
  ]);
  const chips: GameChip[] = gameRows.map((row) => ({ id: row.id, label: gameChipLabel(row), tournamentId: row.tournamentId, raw: 0, approved: 0, edits: 0 }));
  for (const clip of clips) {
    const chip = chips.find((item) => item.id === clip.gameId);
    const bucket = clipBucket(clip);
    if (chip && bucket) chip[bucket] += 1;
  }
  for (const edit of edits) {
    const chip = chips.find((item) => item.id === edit.gameId);
    if (chip) chip.edits += 1;
  }
  const scope = resolveClipScope(tournamentRows, gameRows, tournament, game);
  const rows = await attachClipWork(await Promise.all(clips.map(async (clip) => ({ ...(await toClip(clip)), playerName: clip.game.player.name }))));
  return (
    <ClipsBrowser
      tournaments={tournamentRows.map((row) => ({ id: row.id, name: row.name }))}
      games={chips}
      clips={rows}
      edits={edits}
      tab={tab}
      urlGame={game ?? null}
      urlTournament={tournament ?? null}
      selectedTournament={scope.tournament}
      selectedGame={scope.game}
    />
  );
}
