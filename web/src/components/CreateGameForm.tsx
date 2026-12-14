"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PlayerDTO } from "@/lib/types";

export function CreateGameForm({ players }: { players: PlayerDTO[] }) {
  const router = useRouter();
  const [playerId, setPlayerId] = useState(players[0]?.id || "");
  const [error, setError] = useState("");
  if (!players.length) return <a className="btn btn-primary" href="/app/players/new">Add a player first</a>;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/games", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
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
      <button className="btn btn-court btn-block" type="submit">Create game</button>
    </form>
  );
}
