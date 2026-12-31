"use client";

import { useState } from "react";
import type { TournamentDTO } from "@/lib/types";

export function TournamentMove({ gameId, tournamentId, tournaments }: { gameId: string; tournamentId: string | null; tournaments: TournamentDTO[] }) {
  const [value, setValue] = useState(tournamentId || "");
  const [note, setNote] = useState("");

  async function move(next: string) {
    setValue(next);
    const response = await fetch(`/api/games/${gameId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tournamentId: next }),
    });
    setNote(response.ok ? "Moved." : "Could not move this game.");
  }

  return (
    <label className="field">
      <span>Tournament</span>
      <select value={value} onChange={(event) => void move(event.target.value)}>
        <option value="">No tournament</option>
        {tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}
      </select>
      {note ? <span className="note">{note}</span> : null}
    </label>
  );
}
