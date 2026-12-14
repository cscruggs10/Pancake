"use client";

import { useEffect, useState } from "react";
import { actionLabel } from "@/lib/constants";
import type { ClipDTO, GameDTO } from "@/lib/types";
import { LiveLogger } from "./LiveLogger";
import { PancakeBot } from "./PancakeBot";

export function GameScreen({ initialGame, initialClips }: { initialGame: GameDTO; initialClips: ClipDTO[] }) {
  const [game, setGame] = useState(initialGame);
  const [clips, setClips] = useState(initialClips);
  const [linkMode, setLinkMode] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const working = ["submitted", "retrieving", "preparing"].includes(game.status);

  useEffect(() => {
    if (!working && game.status !== "ready") return;
    const timer = window.setInterval(async () => {
      const response = await fetch(`/api/games/${game.id}`);
      if (!response.ok) return;
      const data = await response.json();
      setGame(data.game);
      setClips(data.clips);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [game.id, working, game.status]);

  async function submitLink() {
    setError("");
    const response = await fetch(`/api/games/${game.id}/make-clips`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setError(data.error || "Could not start.");
    else {
      setGame(data.game);
      setClips(data.clips);
      setLinkMode(false);
    }
  }

  if (working || (game.status === "ready" && clips.some((clip) => ["queued", "rendering", "logged"].includes(clip.status)))) {
    const done = clips.filter((clip) => clip.status === "ready" || clip.status === "suggested").length;
    return (
      <main className="page">
        <PancakeBot mood={game.status === "ready" ? "party" : "work"} />
        <h1>{game.status === "ready" ? "Clips are in." : "Pancake is on it."}</h1>
        <p className="banner">{game.statusDetail || game.statusLabel}</p>
        {clips.map((clip) => (
          <div className="play-row" key={clip.id}>
            <div className="meta">
              <b>{clip.status === "ready" || clip.status === "suggested" ? "Found" : `Pancake is finding set ${clip.setNumber}, ${clip.scoreFor}–${clip.scoreAgainst}`}</b>
              <span>{actionLabel(clip.actionLabel)} · {clip.statusLabel}</span>
            </div>
          </div>
        ))}
        {game.status === "ready" ? <a className="btn btn-court btn-block" href="/app/clips">Review raw clips</a> : <p className="note">{done} of {clips.length} plays placed.</p>}
      </main>
    );
  }

  if (linkMode) {
    return (
      <main className="page">
        <p className="eyebrow">{game.teamName} vs {game.opponent}</p>
        <h1>Add video link</h1>
        <p className="sub">Paste the full game. Pancake starts as soon as you save it.</p>
        {error ? <p className="error">{error}</p> : null}
        <section className="card">
          <label className="field"><span>YouTube link</span><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" /></label>
          <button className="btn btn-court btn-block" type="button" onClick={submitLink}>Start Pancake</button>
        </section>
        <button className="btn btn-ghost" type="button" onClick={() => setLinkMode(false)}>Back to logging</button>
      </main>
    );
  }

  if (game.status === "failed") {
    return (
      <main className="page">
        <PancakeBot mood="idle" />
        <h1>That one stalled.</h1>
        <p className="error">{game.error}</p>
        <button className="btn btn-primary" type="button" onClick={() => setLinkMode(true)}>Try another link</button>
      </main>
    );
  }

  if (game.status === "ready") {
    return (
      <main className="page">
        <PancakeBot mood="party" />
        <h1>All set.</h1>
        <p className="sub">{game.teamName} vs {game.opponent}. The raw clips are ready to review.</p>
        <a className="btn btn-court btn-block" href="/app/clips">Open raw clips</a>
      </main>
    );
  }

  return <LiveLogger game={game} clips={clips} onAddLink={() => setLinkMode(true)} />;
}
