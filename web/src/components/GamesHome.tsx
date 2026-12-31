"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TOURNAMENT_DELETE_COPY, groupGames } from "@/lib/tournaments";
import type { TournamentDTO } from "@/lib/types";
import { PancakeBot } from "./PancakeBot";

type HomeGame = {
  id: string;
  tournamentId: string | null;
  teamName: string | null;
  opponent: string | null;
  gameDate: string | null;
  createdAt: string;
  playerName: string;
  status: string;
};

export function GamesHome({ tournaments, games }: { tournaments: TournamentDTO[]; games: HomeGame[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(tournaments);
  const [name, setName] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const grouped = groupGames(rows, games);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/tournaments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, startsOn, endsOn, location }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Could not save the tournament.");
      return;
    }
    setRows((current) => [data.tournament, ...current]);
    setName("");
    setStartsOn("");
    setEndsOn("");
    setLocation("");
    router.refresh();
  }

  async function rename(id: string, next: string) {
    const response = await fetch(`/api/tournaments/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: next }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) setRows((current) => current.map((row) => (row.id === id ? data.tournament : row)));
    setEditing(null);
  }

  async function remove(id: string) {
    if (!window.confirm(TOURNAMENT_DELETE_COPY)) return;
    const response = await fetch(`/api/tournaments/${id}`, { method: "DELETE" });
    if (response.ok) router.refresh();
  }

  return (
    <>
      <form className="card" onSubmit={create}>
        <label className="field"><span>Tournament</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Mighty Mississippi" required /></label>
        <label className="field"><span>Starts, optional</span><input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} /></label>
        <label className="field"><span>Ends, optional</span><input type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} /></label>
        <label className="field"><span>Location, optional</span><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Southaven" /></label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-ghost btn-block" type="submit">Add tournament</button>
      </form>
      {games.length === 0 && rows.length === 0 ? <section className="card"><PancakeBot mood="idle" /><p className="note">No games yet. Create one and log the first point.</p></section> : null}
      {grouped.groups.map((group) => {
        const tournament = rows.find((row) => row.id === group.id);
        return (
          <section className="card" key={group.id}>
            {editing === group.id ? (
              <input defaultValue={group.name} aria-label="Tournament name" onBlur={(event) => void rename(group.id, event.target.value)} />
            ) : (
              <h2 className="game-head">{group.name}</h2>
            )}
            <p className="note">{[tournament?.startsOn, tournament?.location].filter(Boolean).join(" · ")}</p>
            <button className="text-btn" type="button" onClick={() => setEditing(group.id)}>Rename</button>
            <button className="text-btn" type="button" onClick={() => void remove(group.id)}>Delete</button>
            {group.games.length === 0 ? <p className="note">No games in this tournament yet.</p> : null}
            {group.games.map((game) => <GameRow key={game.id} game={game} />)}
          </section>
        );
      })}
      {grouped.loose.length ? (
        <section className="card">
          <h2 className="game-head">No tournament</h2>
          {grouped.loose.map((game) => <GameRow key={game.id} game={game} />)}
        </section>
      ) : null}
    </>
  );
}

function GameRow({ game }: { game: HomeGame }) {
  return (
    <a className="row-link" href={`/app/games/${game.id}`}>
      <span>
        <b>{game.teamName || "Us"} vs {game.opponent || "Opponent"}</b>
        <span className="note" style={{ display: "block" }}>{game.playerName} · {game.status}{game.gameDate ? ` · ${game.gameDate}` : ""}</span>
      </span>
    </a>
  );
}
