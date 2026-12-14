"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PlayerDTO } from "@/lib/types";

export default function GameForm({ players, playerId }: { players: PlayerDTO[]; playerId?: string }) {
  const router = useRouter();
  const initial = players.find((player) => player.id === playerId) || players[0];
  const [player, setPlayer] = useState(initial?.id || "");
  const [error, setError] = useState("");
  const chosen = players.find((item) => item.id === player) || initial;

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
    if (!response.ok) {
      setError(data.error || "Could not start the game.");
      return;
    }
    router.push(`/app/games/${data.game.id}`);
  }

  if (!chosen) return <p>Add a player first.</p>;

  return (
    <form className="card" onSubmit={onSubmit}>
      {error ? <p className="error">{error}</p> : null}
      <label className="field">
        <span>Player</span>
        <select name="playerId" value={player} onChange={(event) => setPlayer(event.target.value)}>
          {players.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="field"><span>Opponent</span><input name="opponent" placeholder="Optional" /></label>
      <label className="field"><span>Date</span><input name="gameDate" type="date" /></label>
      <label className="field"><span>Jersey this game</span><input name="jerseyNumber" inputMode="numeric" defaultValue={chosen.jerseyNumber} key={chosen.id} /></label>
      <label className="field"><span>Uniform color this game</span><input name="uniformColor" defaultValue={chosen.uniformColor} key={`${chosen.id}-color`} /></label>
      <label className="field">
        <span>Our score on the scoreboard</span>
        <select name="teamSide" defaultValue="left">
          <option value="left">Left side</option>
          <option value="right">Right side</option>
        </select>
      </label>
      <button className="btn btn-primary btn-block" type="submit">Start logging</button>
    </form>
  );
}
