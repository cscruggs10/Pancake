"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { clipsHref, countLine, type GameChip } from "@/lib/game-filter";
import type { ClipDTO, EditDTO } from "@/lib/types";
import { ClipLists } from "./ClipLists";
import { ClipTabs } from "./ClipTabs";
import { EditsScreen } from "./EditsScreen";

type Row = ClipDTO & { playerName?: string };

const TOURNAMENT_KEY = "pancake.clipsTournament";
const GAME_KEY = "pancake.clipsGame";

export function ClipsBrowser({
  tournaments,
  games,
  clips,
  edits,
  tab,
  urlGame,
  urlTournament,
  selectedTournament,
  selectedGame,
}: {
  tournaments: { id: string; name: string }[];
  games: GameChip[];
  clips: Row[];
  edits: EditDTO[];
  tab: "raw" | "approved" | "edits";
  urlGame: string | null;
  urlTournament: string | null;
  selectedTournament: string;
  selectedGame: string;
}) {
  const router = useRouter();
  const inTournament = games.filter((game) => {
    if (selectedTournament === "all") return true;
    if (selectedTournament === "none") return !game.tournamentId;
    return game.tournamentId === selectedTournament;
  });
  const gameIds = new Set((selectedGame === "all" ? inTournament : inTournament.filter((game) => game.id === selectedGame)).map((game) => game.id));
  const visibleClips = clips.filter((clip) => gameIds.has(clip.gameId));
  const visibleEdits = edits.filter((edit) => gameIds.has(edit.gameId));
  const visibleGames = games.filter((game) => gameIds.has(game.id));

  useEffect(() => {
    if (!clips.some((clip) => ["logged", "queued", "finding", "rendering"].includes(clip.status))) return;
    const timer = window.setInterval(() => router.refresh(), 3000);
    return () => window.clearInterval(timer);
  }, [clips, router]);

  useEffect(() => {
    if (urlTournament || urlGame) {
      localStorage.setItem(TOURNAMENT_KEY, selectedTournament);
      localStorage.setItem(GAME_KEY, selectedGame);
      return;
    }
    const storedTournament = localStorage.getItem(TOURNAMENT_KEY);
    const storedGame = localStorage.getItem(GAME_KEY);
    if (!storedTournament) return;
    router.replace(clipsHref(tab, storedGame || "all", storedTournament));
  }, [router, selectedGame, selectedTournament, tab, urlGame, urlTournament]);

  function chooseTournament(id: string) {
    localStorage.setItem(TOURNAMENT_KEY, id);
    localStorage.setItem(GAME_KEY, "all");
    router.push(clipsHref(tab, "all", id));
  }

  function chooseGame(id: string) {
    localStorage.setItem(TOURNAMENT_KEY, selectedTournament);
    localStorage.setItem(GAME_KEY, id);
    router.push(clipsHref(tab, id, selectedTournament));
  }

  const tournamentTotals = (id: string) => {
    const rows = games.filter((game) => (id === "all" ? true : id === "none" ? !game.tournamentId : game.tournamentId === id));
    return rows.reduce((sum, game) => ({ raw: sum.raw + game.raw, approved: sum.approved + game.approved, edits: sum.edits + game.edits }), { raw: 0, approved: 0, edits: 0 });
  };

  return (
    <main className="page">
      <h1>Clips</h1>
      <div className="game-chips" role="tablist" aria-label="Tournaments">
        {tournaments.map((tournament) => (
          <button key={tournament.id} type="button" className={selectedTournament === tournament.id ? "game-chip on" : "game-chip"} onClick={() => chooseTournament(tournament.id)}>
            <b>{tournament.name}</b>
            <span>{countLine(tournamentTotals(tournament.id))}</span>
          </button>
        ))}
        {games.some((game) => !game.tournamentId) ? (
          <button type="button" className={selectedTournament === "none" ? "game-chip on" : "game-chip"} onClick={() => chooseTournament("none")}>
            <b>No tournament</b>
            <span>{countLine(tournamentTotals("none"))}</span>
          </button>
        ) : null}
        <button type="button" className={selectedTournament === "all" ? "game-chip on" : "game-chip"} onClick={() => chooseTournament("all")}>
          <b>All tournaments</b>
          <span>{countLine(tournamentTotals("all"))}</span>
        </button>
      </div>
      {selectedTournament !== "all" ? (
        <div className="game-chips" role="tablist" aria-label="Games">
          <button type="button" className={selectedGame === "all" ? "game-chip on" : "game-chip"} onClick={() => chooseGame("all")}>
            <b>All games</b>
            <span>{countLine(tournamentTotals(selectedTournament))}</span>
          </button>
          {inTournament.map((game) => (
            <button key={game.id} type="button" className={selectedGame === game.id ? "game-chip on" : "game-chip"} onClick={() => chooseGame(game.id)}>
              <b>{game.label}</b>
              <span>{countLine(game)}</span>
            </button>
          ))}
        </div>
      ) : null}
      <ClipTabs tab={tab} game={selectedGame} tournament={selectedTournament} />
      {tab === "edits" ? (
        <EditsScreen edits={visibleEdits} games={visibleGames} grouped={visibleGames.length > 1} embedded />
      ) : (
        <ClipLists clips={visibleClips} tab={tab} games={visibleGames} grouped={visibleGames.length > 1} embedded />
      )}
    </main>
  );
}
