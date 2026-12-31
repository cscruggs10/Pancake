"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PlayerDTO, TournamentDTO } from "@/lib/types";

export function CreateGameForm({ players, tournaments }: { players: PlayerDTO[]; tournaments: TournamentDTO[] }) {
  const router = useRouter();
  const [playerId, setPlayerId] = useState(players[0]?.id || "");
  const [tournamentId, setTournamentId] = useState(tournaments[0]?.id || "");
  const [rows, setRows] = useState(tournaments);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");

  async function addTournament() {
    setError("");
    const response = await fetch("/api/tournaments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Could not add that tournament.");
      return;
    }
    setRows((current) => [data.tournament, ...current]);
    setTournamentId(data.tournament.id);
    setNewName("");
  }
  if (!players.length) return <a className="btn btn-primary" href="/app/players/new">Add a player first</a>;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/games", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(form.entries()), tournamentId }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setError(data.error || "Could not create the game.");
    else router.push(`/app/games/${data.game.id}`);
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      {error ? <p className="error">{error}</p> : null}
      <label className="field">
        <span>Player we're following</span>
        <select name="playerId" value={playerId} onChange={(event) => setPlayerId(event.target.value)}>
          {players.map((player) => <option key={player.id} value={player.id}>{player.name} · #{player.jerseyNumber}</option>)}
        </select>
      </label>
      <label className="field"><span>Our team</span><input name="teamName" required placeholder="Memphis VB" /></label>
      <label className="field"><span>Opponent</span><input name="opponent" required placeholder="Arkansas Elite" /></label>
      <label className="field"><span>Date</span><input name="gameDate" type="date" /></label>
      <label className="field">
        <span>Tournament</span>
        <select value={tournamentId} onChange={(event) => setTournamentId(event.target.value)}>
          <option value="">No tournament</option>
          {rows.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}
        </select>
      </label>
      <label className="field"><span>New tournament</span><input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Mighty Mississippi" /></label>
      <button className="btn btn-ghost btn-block" type="button" onClick={() => void addTournament()}>Add tournament</button>
      <button className="btn btn-court btn-block" type="submit">Create game</button>
    </form>
  );
}
