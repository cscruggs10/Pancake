"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DELETE_PLAY_CONFIRM } from "@/lib/constants";
import { DELETE_GAME_CONFIRM } from "@/lib/delete-game-copy";
import type { ClipDTO, GameDTO, TournamentDTO } from "@/lib/types";
import { TournamentMove } from "./TournamentMove";
import { AddPlaySheet, type PlaySeed } from "./AddPlaySheet";
import { DeleteConfirm } from "./DeleteConfirm";
import { LiveLogger } from "./LiveLogger";
import { PancakeBot } from "./PancakeBot";
import { ClipThumb } from "./ClipMedia";
import { JobProgress } from "./JobProgress";
import { PlayHeading } from "./PlayHeading";
import { ScoreboardMark } from "./ScoreboardMark";

const DONE_COPY =
  "This removes the full game video from Pancake's computer. Your clips stay. You can add more plays only after you reopen the game, and Pancake will download the video again from the link.";

export function GameScreen({
  initialGame,
  initialClips,
  initialSeed = null,
  initialEditClientId = null,
  tournaments = [],
}: {
  initialGame: GameDTO;
  initialClips: ClipDTO[];
  initialSeed?: PlaySeed | null;
  initialEditClientId?: string | null;
  tournaments?: TournamentDTO[];
}) {
  const [game, setGame] = useState(initialGame);
  const [clips, setClips] = useState(initialClips);
  const [linkMode, setLinkMode] = useState(false);
  const [seed, setSeed] = useState<PlaySeed | null>(initialSeed);
  const [editing, setEditing] = useState<ClipDTO | null>(initialClips.find((clip) => clip.clientId === initialEditClientId) || null);
  const [adding, setAdding] = useState(Boolean(initialSeed || initialEditClientId));
  const router = useRouter();
  const [confirming, setConfirming] = useState<ClipDTO | null>(null);
  const [deletingGame, setDeletingGame] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [box, setBox] = useState(() => startingBox(initialGame));
  const [marking, setMarking] = useState(initialGame.awaitingScoreboard);
  const working = ["submitted", "retrieving", "preparing"].includes(game.status);
  const finished = game.status === "finished";

  useEffect(() => {
    if (!working && game.status !== "ready" && !game.awaitingScoreboard && !marking) return;
    const timer = window.setInterval(async () => {
      const response = await fetch(`/api/games/${game.id}`);
      if (!response.ok) return;
      const data = await response.json();
      setGame(data.game);
      setClips(data.clips);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [game.id, working, game.status, game.awaitingScoreboard, marking]);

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

  async function saveBox() {
    setError("");
    const response = await fetch(`/api/games/${game.id}/scoreboard`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...box, teamSide: game.teamSide }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setError(data.error || "Could not save the box.");
    else {
      setMarking(false);
      setGame(data.game);
    }
  }

  async function removeGame() {
    const response = await fetch(`/api/games/${game.id}`, { method: "DELETE" });
    if (response.ok) router.push("/app");
    else setError("Could not delete this game.");
    setDeletingGame(false);
  }

  async function finishGame() {
    if (!window.confirm(DONE_COPY)) return;
    setError("");
    const response = await fetch(`/api/games/${game.id}/finish`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setError(data.error || "Could not finish this game.");
    else {
      setGame(data.game);
      setClips(data.clips);
      setAdding(false);
    }
  }

  async function reopenGame() {
    setError("");
    const response = await fetch(`/api/games/${game.id}/reopen`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setError(data.error || "Could not reopen this game.");
    else {
      setGame(data.game);
      setClips(data.clips);
    }
  }

  const canFinish = !finished && game.status !== "logging" && (game.hasVideo || working || game.status === "ready" || game.status === "failed");

  async function deletePlay(clip: ClipDTO) {
    setError("");
    const now = new Date().toISOString();
    const response = await fetch(`/api/games/${game.id}/plays`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        plays: [{
          clientId: clip.clientId,
          setNumber: clip.setNumber,
          scoreFor: clip.scoreFor,
          scoreAgainst: clip.scoreAgainst,
          actionLabel: clip.actionLabel,
          note: clip.note,
          wallClock: clip.wallClock,
          updatedAt: now,
          deleted: true,
        }],
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Could not delete that play.");
      return;
    }
    setGame(data.game);
    setClips(data.clips);
    setConfirming(null);
    setEditing(null);
    setSeed({ setNumber: clip.setNumber, scoreFor: clip.scoreFor, scoreAgainst: clip.scoreAgainst, actionLabel: clip.actionLabel, note: clip.note });
    setAdding(true);
  }

  function playRows(rows: ClipDTO[]) {
    return rows.map((clip) => (
      <div className="play-block" key={clip.id}>
        <PlayHeading play={clip} />
        {clip.note ? <p className="note">{clip.note}</p> : null}
        <div className="play-row">
          <ClipThumb clip={clip} />
          <div className="meta">
            <span>{clip.status === "ready" || clip.status === "suggested" ? "Found" : clip.status === "not_found" ? "Not on the scoreboard yet" : "Finding this play"} · {clip.statusLabel}</span>
          </div>
          <button className="text-btn" type="button" onClick={() => { setEditing(clip); setSeed(null); setAdding(true); }}>Edit play</button>
          <button className="text-btn" type="button" onClick={() => setConfirming(clip)}>Delete</button>
        </div>
        <JobProgress clipId={clip.id} status={clip.status} work={clip.work} onRetried={() => {
          void fetch(`/api/games/${game.id}`).then(async (response) => {
            if (!response.ok) return;
            const data = await response.json();
            setGame(data.game);
            setClips(data.clips);
          });
        }} />
      </div>
    ));
  }

  let body: ReactNode;
  const showBox = (game.awaitingScoreboard || marking) && Boolean(game.previewUrl);

  if (showBox) {
    body = (
      <main className="page has-add">
        <section className="card">
          <h1>Draw a box around the scoreboard</h1>
          <p className="note">Drag the box onto the numbers. Pull a corner or an edge to resize it. This uses a preview frame, so the full video stays on Pancake's computer. Our score is on the {game.teamSide}.</p>
          {error ? <p className="error">{error}</p> : null}
          <ScoreboardMark game={game} box={box} setBox={setBox} onError={setError} />
          <div className="chips" style={{ marginTop: 10 }}>
            <button type="button" className={game.teamSide === "left" ? "chip on" : "chip"} onClick={() => setGame({ ...game, teamSide: "left" })}>Our score is on the left</button>
            <button type="button" className={game.teamSide === "right" ? "chip on" : "chip"} onClick={() => setGame({ ...game, teamSide: "right" })}>Our score is on the right</button>
          </div>
          <button className="btn btn-primary btn-block" type="button" onClick={saveBox}>Use this scoreboard</button>
          <button className="btn btn-ghost btn-block" type="button" onClick={() => setAdding(true)}>Add a play</button>
          {canFinish ? <button className="btn btn-ghost btn-block" type="button" onClick={finishGame}>Done with this game</button> : null}
        </section>
      </main>
    );
  } else if (working || (game.status === "ready" && clips.some((clip) => ["queued", "rendering", "logged"].includes(clip.status)))) {
    const done = clips.filter((clip) => clip.status === "ready" || clip.status === "suggested").length;
    body = (
      <main className="page has-add">
        <PancakeBot mood={game.status === "ready" ? "party" : "work"} />
        <h1>{game.status === "ready" ? "Clips are in." : "Pancake is on it."}</h1>
        <p className="banner">{game.statusDetail || game.statusLabel}</p>
        {error ? <p className="error">{error}</p> : null}
        {playRows(clips)}
        {game.status === "ready" ? <a className="btn btn-court btn-block" href={`/app/clips?game=${game.id}`}>Review raw clips</a> : <p className="note">{done} of {clips.length} plays placed.</p>}
        {game.previewUrl && game.status === "ready" ? (
          <button className="btn btn-ghost" type="button" onClick={() => setMarking(true)}>Adjust the scoreboard box</button>
        ) : null}
        {canFinish ? <button className="btn btn-ghost btn-block" type="button" onClick={finishGame}>Done with this game</button> : null}
      </main>
    );
  } else if (linkMode) {
    body = (
      <main className="page has-add">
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
  } else if (game.status === "failed") {
    body = (
      <main className="page has-add">
        <PancakeBot mood="idle" />
        <h1>That one stalled.</h1>
        <p className="error">{game.error}</p>
        <button className="btn btn-primary" type="button" onClick={() => setLinkMode(true)}>Try another link</button>
        {canFinish ? <button className="btn btn-ghost btn-block" type="button" onClick={finishGame}>Done with this game</button> : null}
      </main>
    );
  } else if (finished) {
    body = (
      <main className="page">
        <PancakeBot mood="party" />
        <h1>This game is done.</h1>
        <p className="sub">The full video is off Pancake's computer. Your clips stay. Reopen the game if you need to add another play. Pancake downloads the video again from the link.</p>
        {error ? <p className="error">{error}</p> : null}
        <a className="btn btn-court btn-block" href={`/app/clips?game=${game.id}`}>Open raw clips</a>
        <button className="btn btn-ghost btn-block" type="button" onClick={finishGame}>Remove the full video</button>
        <button className="btn btn-ghost btn-block" type="button" onClick={reopenGame}>Reopen this game</button>
      </main>
    );
  } else if (game.status === "ready") {
    body = (
      <main className="page has-add">
        <PancakeBot mood="party" />
        <h1>All set.</h1>
        <p className="sub">{game.teamName} vs {game.opponent}. The raw clips are ready to review.</p>
        {error ? <p className="error">{error}</p> : null}
        <a className="btn btn-court btn-block" href={`/app/clips?game=${game.id}`}>Open raw clips</a>
        {playRows(clips)}
        {game.previewUrl ? (
          <button className="btn btn-ghost" type="button" onClick={() => setMarking(true)}>Adjust the scoreboard box</button>
        ) : null}
        {canFinish ? <button className="btn btn-ghost btn-block" type="button" onClick={finishGame}>Done with this game</button> : null}
      </main>
    );
  } else {
    body = <LiveLogger game={game} clips={clips} onAddLink={() => setLinkMode(true)} />;
  }

  return (
    <>
      {game.awaitingScoreboard || marking ? <div className="score-banner" role="status">Mark the scoreboard so we can find your plays</div> : null}
      <div className="page" style={{ paddingBottom: 0 }}>
        <TournamentMove gameId={game.id} tournamentId={game.tournamentId} tournaments={tournaments} />
      </div>
      {body}
      {finished || adding || showBox ? null : <button className="add-play-bar btn btn-primary" type="button" onClick={() => { setSeed(null); setEditing(null); setAdding(true); }}>Add a play</button>}
      {adding ? <AddPlaySheet game={game} clips={clips} seed={seed} editing={editing} onSaved={(nextGame, nextClips) => { setGame(nextGame); setClips(nextClips); }} onClose={() => { setAdding(false); setSeed(null); setEditing(null); }} /> : null}
      {confirming ? <DeleteConfirm message={DELETE_PLAY_CONFIRM} onYes={() => void deletePlay(confirming)} onNo={() => setConfirming(null)} /> : null}
      <div className="page" style={{ paddingTop: 0 }}>
        <button className="btn btn-danger btn-block" type="button" onClick={() => setDeletingGame(true)}>Delete game</button>
      </div>
      {deletingGame ? <DeleteConfirm message={DELETE_GAME_CONFIRM} onYes={() => void removeGame()} onNo={() => setDeletingGame(false)} /> : null}
    </>
  );
}

function startingBox(game: GameDTO) {
  const width = game.width || 1920;
  const height = game.height || 1080;
  const raw = game.scoreboard || {
    x: Math.round(width * 0.36),
    y: Math.round(height * 0.62),
    w: Math.round(width * 0.28),
    h: Math.round(Math.max(36, height * 0.09)),
  };
  const w = Math.min(raw.w, Math.max(40, width - 8));
  const h = Math.min(raw.h, Math.max(24, height - 8));
  return {
    w,
    h,
    x: Math.max(0, Math.min(raw.x, width - w)),
    y: Math.max(0, Math.min(raw.y, height - h)),
  };
}

