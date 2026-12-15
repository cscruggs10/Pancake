"use client";

import type { GameChip } from "@/lib/game-filter";
import type { ClipDTO, EditDTO } from "@/lib/types";
import { ClipLists } from "./ClipLists";
import { ClipTabs } from "./ClipTabs";
import { EditsScreen } from "./EditsScreen";
import { GameChips } from "./GameChips";

type Row = ClipDTO & { playerName?: string };

export function ClipsBrowser({
  games,
  clips,
  edits,
  tab,
  urlGame,
  selected,
}: {
  games: GameChip[];
  clips: Row[];
  edits: EditDTO[];
  tab: "raw" | "approved" | "edits";
  urlGame: string | null;
  selected: string;
}) {
  const gameId = selected === "all" ? null : selected;
  const visibleClips = gameId ? clips.filter((clip) => clip.gameId === gameId) : clips;
  return (
    <main className="page">
      <h1>Clips</h1>
      <GameChips games={games} tab={tab} selected={selected} urlGame={urlGame} />
      <ClipTabs tab={tab} game={selected} />
      {tab === "edits" ? (
        <EditsScreen edits={edits} gameId={gameId} games={games} grouped={selected === "all"} embedded />
      ) : (
        <ClipLists clips={visibleClips} tab={tab} games={games} grouped={selected === "all"} embedded />
      )}
    </main>
  );
}
