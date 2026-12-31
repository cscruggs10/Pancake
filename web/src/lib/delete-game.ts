import { prisma } from "./db";
import { enqueue } from "./jobs";
import { readPreviewSet } from "./preview-frames";
import { removeKey } from "./storage";

export { DELETE_GAME_CONFIRM } from "./delete-game-copy";

export type DeleteGameCounts = {
  games: number;
  clips: number;
  edits: number;
  jobsCancelled: number;
  files: number;
  supportMessages: number;
};

export async function deleteGame(gameId: string, familyId?: string): Promise<DeleteGameCounts | null> {
  const game = await prisma.game.findFirst({
    where: familyId ? { id: gameId, familyId } : { id: gameId },
    include: {
      clips: { include: { outputs: true, edits: true } },
    },
  });
  if (!game) return null;

  const keys = new Set<string>();
  const remember = (key: string | null | undefined) => {
    if (key) keys.add(key);
  };
  remember(game.videoKey);
  remember(game.previewKey);
  for (const key of readPreviewSet(game.previewFrames, game.previewKey).keys) remember(key);
  for (const clip of game.clips) {
    remember(clip.rawKey);
    remember(clip.thumbKey);
    remember(clip.posterKey);
    remember(clip.previewKey);
    remember(clip.editKey);
    for (const output of clip.outputs) remember(output.storageKey);
    for (const edit of clip.edits) {
      remember(edit.videoKey);
      remember(edit.posterKey);
    }
  }

  const cancelled = await prisma.job.updateMany({
    where: { gameId: game.id, status: { in: ["queued", "running"] } },
    data: { status: "cancelled", finishedAt: new Date() },
  });
  for (const key of keys) await removeKey(key);

  const clipIds = game.clips.map((clip) => clip.id);
  const support = await prisma.supportMessage.updateMany({
    where: {
      familyId: game.familyId,
      OR: [{ gameId: game.id }, { clipId: { in: clipIds } }, { playId: { in: clipIds } }],
    },
    data: { gameId: null, clipId: null, playId: null },
  });

  const edits = game.clips.reduce((sum, clip) => sum + clip.edits.length, 0);
  await prisma.game.delete({ where: { id: game.id } });
  await enqueue({
    type: "release_game",
    familyId: game.familyId,
    gameId: null,
    payload: { gameId: game.id },
  });

  return {
    games: 1,
    clips: game.clips.length,
    edits,
    jobsCancelled: cancelled.count,
    files: keys.size,
    supportMessages: support.count,
  };
}
