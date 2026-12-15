"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { CLIPS_GAME_KEY, clipsHref, countLine, type GameChip } from "@/lib/game-filter";

export function GameChips({ games, tab, selected, urlGame }: { games: GameChip[]; tab: "raw" | "approved" | "edits"; selected: string; urlGame: string | null }) {
  const router = useRouter();
  const totals = games.reduce(
    (sum, game) => ({ raw: sum.raw + game.raw, approved: sum.approved + game.approved, edits: sum.edits + game.edits }),
    { raw: 0, approved: 0, edits: 0 },
  );

  useEffect(() => {
    if (urlGame) {
      localStorage.setItem(CLIPS_GAME_KEY, selected);
      return;
    }
    const stored = localStorage.getItem(CLIPS_GAME_KEY);
    if (!stored || stored === selected) return;
    if (stored !== "all" && !games.some((game) => game.id === stored)) return;
    router.replace(clipsHref(tab, stored));
  }, [games, router, selected, tab, urlGame]);

  function choose(id: string) {
    localStorage.setItem(CLIPS_GAME_KEY, id);
    router.push(clipsHref(tab, id));
  }

  if (!games.length) return null;
  return (
    <div className="game-chips" role="tablist" aria-label="Games">
      {games.map((game) => (
        <button key={game.id} type="button" className={selected === game.id ? "game-chip on" : "game-chip"} onClick={() => choose(game.id)}>
          <b>{game.label}</b>
          <span>{countLine(game)}</span>
        </button>
      ))}
      <button type="button" className={selected === "all" ? "game-chip on" : "game-chip"} onClick={() => choose("all")}>
        <b>All games</b>
        <span>{countLine(totals)}</span>
      </button>
    </div>
  );
}
