"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ACTIONS } from "@/lib/constants";
import { clearSynced, localPlays, saveLocal } from "@/lib/idb-plays";
import { mergePlays } from "@/lib/play-merge";
import type { ClipDTO, GameDTO, PlayInput } from "@/lib/types";

function clipToPlay(clip: ClipDTO): PlayInput {
  return {
    clientId: clip.clientId,
    gameId: clip.gameId,
    setNumber: clip.setNumber,
    scoreFor: clip.scoreFor,
    scoreAgainst: clip.scoreAgainst,
    actionLabel: clip.actionLabel,
    note: clip.note,
    wallClock: clip.wallClock,
    updatedAt: clip.updatedAt,
    pending: false,
  };
}

export default function GameDesk({ game: initialGame, clips: initialClips }: { game: GameDTO; clips: ClipDTO[] }) {
  const [game, setGame] = useState(initialGame);
  const [clips, setClips] = useState(initialClips);
  const [plays, setPlays] = useState<PlayInput[]>(initialClips.map(clipToPlay));
  const [offline, setOffline] = useState(false);
  const [setNumber, setSetNumber] = useState(initialClips.at(-1)?.setNumber || 1);
  const [scoreFor, setScoreFor] = useState(initialClips.at(-1)?.scoreFor || 0);
  const [scoreAgainst, setScoreAgainst] = useState(initialClips.at(-1)?.scoreAgainst || 0);
  const [action, setAction] = useState<string>("kill");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [box, setBox] = useState(initialGame.scoreboard || { x: 750, y: 935, w: 420, h: 70 });
  const [dragging, setDragging] = useState(false);

  const newest = useMemo(() => [...plays].sort((a, b) => b.wallClock.localeCompare(a.wallClock)), [plays]);

  async function refresh() {
    const response = await fetch(`/api/games/${game.id}`);
    if (!response.ok) return;
    const data = await response.json();
    setGame(data.game);
    setClips(data.clips);
    const local = await localPlays(game.id).catch(() => [] as PlayInput[]);
    const server = (data.clips as ClipDTO[]).map(clipToPlay);
    setPlays(mergePlays(server, local.filter((row) => row.pending || row.deleted)));
    const pending = local.filter((row) => row.pending || row.deleted);
    if (pending.length) await flush(pending);
  }

  async function flush(pending: PlayInput[]) {
    const response = await fetch(`/api/games/${game.id}/plays`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        plays: pending.map((row) => ({ ...row, gameId: undefined })),
      }),
    });
    if (!response.ok) throw new Error("sync failed");
    const data = await response.json();
    setClips(data.clips);
    setGame(data.game);
    const server = (data.clips as ClipDTO[]).map(clipToPlay);
    await clearSynced(game.id, new Set(server.map((row) => row.clientId)));
    setPlays(server);
    setOffline(false);
  }

  useEffect(() => {
    let stop = false;
    (async () => {
      const local = await localPlays(game.id).catch(() => [] as PlayInput[]);
      if (stop) return;
      const merged = mergePlays(initialClips.map(clipToPlay), local);
      setPlays(merged);
      const last = [...merged].sort((a, b) => a.wallClock.localeCompare(b.wallClock)).at(-1);
      if (last) {
        setSetNumber(last.setNumber);
        setScoreFor(last.scoreFor);
        setScoreAgainst(last.scoreAgainst);
      }
      const pending = local.filter((row) => row.pending || row.deleted);
      if (pending.length && navigator.onLine) {
        try { await flush(pending); } catch { setOffline(true); }
      }
    })();
    const onOnline = () => {
      localPlays(game.id).then((rows) => flush(rows.filter((row) => row.pending || row.deleted))).catch(() => setOffline(true));
    };
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh().catch(() => undefined);
    }, 2500);
    return () => {
      stop = true;
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
    };
    // initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  async function savePlay() {
    const now = new Date().toISOString();
    const clientId = editing || crypto.randomUUID();
    const existing = plays.find((row) => row.clientId === clientId);
    const play: PlayInput & { gameId: string } = {
      clientId,
      gameId: game.id,
      setNumber,
      scoreFor,
      scoreAgainst,
      actionLabel: action,
      note: note.trim() || null,
      wallClock: existing?.wallClock || now,
      updatedAt: now,
      pending: true,
    };
    setPlays(mergePlays(plays.filter((row) => !row.pending), [play, ...plays.filter((row) => row.pending)]));
    await saveLocal(play);
    setEditing(null);
    setNote("");
    setShowNote(false);
    if (navigator.vibrate) navigator.vibrate(12);
    try {
      await flush([play]);
      setMessage("Saved");
    } catch {
      setOffline(true);
      setMessage("Saved on this phone. It will sync when you're back online.");
    }
  }

  async function removePlay(clientId: string) {
    const current = plays.find((row) => row.clientId === clientId);
    if (!current) return;
    const deleted: PlayInput & { gameId: string } = { ...current, gameId: game.id, deleted: true, pending: true, updatedAt: new Date().toISOString() };
    await saveLocal(deleted);
    setPlays(plays.filter((row) => row.clientId !== clientId));
    try { await flush([deleted]); } catch { setOffline(true); }
  }

  function editPlay(play: PlayInput) {
    setEditing(play.clientId);
    setSetNumber(play.setNumber);
    setScoreFor(play.scoreFor);
    setScoreAgainst(play.scoreAgainst);
    setAction(play.actionLabel || "other");
    setNote(play.note || "");
    setShowNote(Boolean(play.note));
  }

  async function makeClips(file?: File) {
    setMessage("");
    const form = new FormData();
    if (file) form.set("file", file);
    else form.set("url", url);
    const response = await fetch(`/api/games/${game.id}/make-clips`, { method: "POST", body: file ? form : JSON.stringify({ url }), headers: file ? undefined : { "content-type": "application/json" } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.error || "Could not start clips.");
      return;
    }
    setGame(data.game);
    setClips(data.clips);
    setMessage(data.game.statusLabel);
  }

  async function saveBox() {
    const response = await fetch(`/api/games/${game.id}/scoreboard`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...box, teamSide: game.teamSide }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(data.error || "Could not save the box.");
    else setGame(data.game);
  }

  function onPointer(event: React.PointerEvent<HTMLDivElement>, image: HTMLImageElement | null) {
    if (!image) return;
    const rect = image.getBoundingClientRect();
    const scaleX = image.naturalWidth / rect.width;
    const scaleY = image.naturalHeight / rect.height;
    const x = Math.round((event.clientX - rect.left) * scaleX - box.w / 2);
    const y = Math.round((event.clientY - rect.top) * scaleY - box.h / 2);
    setBox({
      ...box,
      x: Math.max(0, Math.min(x, image.naturalWidth - box.w)),
      y: Math.max(0, Math.min(y, image.naturalHeight - box.h)),
    });
  }

  const clipByClient = new Map(clips.map((clip) => [clip.clientId, clip]));
  const busy = ["submitted", "retrieving", "preparing"].includes(game.status) && !game.awaitingScoreboard;

  return (
    <main className={game.status === "logging" ? "page has-logger" : "page"}>
      <p className="eyebrow">{game.playerName} · #{game.jerseyNumber} {game.uniformColor}</p>
      <h1>{game.opponent || "Game"}</h1>
      <p>
        <span className={`status-pill ${game.status === "failed" ? "failed" : game.status === "ready" ? "ready" : ""}`}>{game.statusLabel}</span>
        {game.statusDetail && game.statusDetail !== "awaiting_scoreboard" ? <span className="note"> {game.statusDetail}</span> : null}
      </p>
      {offline ? <p className="banner">You're offline. Plays are saved on this phone and will sync later.</p> : null}
      {game.status === "failed" && game.error ? <p className="error">{game.error}</p> : null}
      {message ? <p className="banner">{message}</p> : null}

      {game.previewUrl && !game.awaitingScoreboard ? (
        <button className="btn btn-ghost" type="button" onClick={() => setGame({ ...game, awaitingScoreboard: true })}>Adjust the scoreboard box</button>
      ) : null}
      {(game.awaitingScoreboard || false) && game.previewUrl ? (
        <section className="card">
          <h2>Draw a box around the scoreboard</h2>
          <p className="note">One time for this game. Drag the box onto the numbers. Our score is on the {game.teamSide}.</p>
          <div
            className="box-stage"
            onPointerDown={(event) => { setDragging(true); onPointer(event, event.currentTarget.querySelector("img")); }}
            onPointerMove={(event) => dragging && onPointer(event, event.currentTarget.querySelector("img"))}
            onPointerUp={() => setDragging(false)}
          >
            <img src={game.previewUrl} alt="A frame from the game, used to mark the scoreboard" />
            <ScoreBox box={box} width={game.width || 1920} height={game.height || 1080} />
          </div>
          <div className="chips" style={{ marginTop: 10 }}>
            <button type="button" className={game.teamSide === "left" ? "chip on" : "chip"} onClick={() => setGame({ ...game, teamSide: "left" })}>Our score is on the left</button>
            <button type="button" className={game.teamSide === "right" ? "chip on" : "chip"} onClick={() => setGame({ ...game, teamSide: "right" })}>Our score is on the right</button>
          </div>
          <button className="btn btn-primary btn-block" type="button" onClick={saveBox}>Use this scoreboard</button>
        </section>
      ) : null}

      <section className="card">
        <h2>{game.hasVideo ? "Game video" : "Make my clips"}</h2>
        <p className="note">Paste the full game link after the match, or upload a file from the camera roll.</p>
        <label className="field"><span>YouTube link</span><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" /></label>
        <button className="btn btn-primary btn-block" type="button" onClick={() => makeClips()}>Make my clips</button>
        <button className="btn btn-ghost btn-block" type="button" onClick={() => fileRef.current?.click()} style={{ marginTop: 8 }}>Upload a video file</button>
        <input ref={fileRef} hidden type="file" accept="video/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) makeClips(file); }} />
        {busy ? <p className="note">Working in the background. You can leave this page.</p> : null}
      </section>

      <section className={game.status === "logging" ? "logger" : "card"} aria-label="Log a play">
        {editing ? <p className="banner">Editing a play. <button className="icon-btn" type="button" onClick={() => setEditing(null)}>Cancel</button></p> : null}
        <div className="chips" aria-label="Set">
          {[1, 2, 3, 4, 5].map((set) => (
            <button key={set} type="button" className={setNumber === set ? "set-pill on" : "set-pill"} onClick={() => setSetNumber(set)}>{set}</button>
          ))}
        </div>
        <div className="score-grid">
          <div className="score-side">
            <div>
              <strong>Us</strong>
              <input className="score-num" inputMode="numeric" aria-label="Our score" value={scoreFor} onChange={(event) => setScoreFor(Number(event.target.value) || 0)} />
            </div>
            <button className="plus" type="button" onClick={() => setScoreFor((value) => value + 1)}>+1</button>
          </div>
          <div className="score-side">
            <div>
              <strong>Them</strong>
              <input className="score-num" inputMode="numeric" aria-label="Their score" value={scoreAgainst} onChange={(event) => setScoreAgainst(Number(event.target.value) || 0)} />
            </div>
            <button className="plus" type="button" onClick={() => setScoreAgainst((value) => value + 1)}>+1</button>
          </div>
        </div>
        <div className="chips" aria-label="Action" style={{ marginTop: 8 }}>
          {ACTIONS.map((item) => (
            <button key={item.id} type="button" className={action === item.id ? "chip on" : "chip"} onClick={() => setAction(item.id)}>{item.label}</button>
          ))}
        </div>
        {showNote ? (
          <label className="field"><span>Note</span><input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} /></label>
        ) : (
          <button className="btn btn-ghost" type="button" onClick={() => setShowNote(true)}>Add a note</button>
        )}
        <button className="btn btn-court btn-block" type="button" onClick={savePlay} style={{ marginTop: 8 }}>Save play</button>
      </section>

      <section className="card">
        <h2>Plays</h2>
        {newest.length === 0 ? <p className="note">Nothing logged yet. After a point, hit +1 and save.</p> : null}
        {newest.map((play) => {
          const clip = clipByClient.get(play.clientId);
          return (
            <div className="play-row" key={play.clientId}>
              {clip?.thumbUrl ? <img className="thumb" src={clip.thumbUrl} alt="" /> : <span className="jersey">{play.setNumber}</span>}
              <div className="meta">
                <b>Set {play.setNumber} · {play.scoreFor}–{play.scoreAgainst} · {play.actionLabel}</b>
                <span>{clip?.statusLabel || "Logged"}{play.note ? ` · ${play.note}` : ""}{play.pending ? " · on this phone" : ""}</span>
                {clip?.matchNote ? <span style={{ display: "block" }}>{clip.matchNote}</span> : null}
                {clip?.status === "suggested" ? (
                  <a href={`/app/clips/${clip.id}`}>Review the suggestion</a>
                ) : clip && clip.status !== "logged" ? (
                  <a href={`/app/clips/${clip.id}`}>Open clip</a>
                ) : null}
              </div>
              <button className="icon-btn" type="button" onClick={() => editPlay(play)} aria-label="Edit play">Edit</button>
              <button className="icon-btn" type="button" onClick={() => removePlay(play.clientId)} aria-label="Remove play">✕</button>
            </div>
          );
        })}
      </section>

      {game.status === "ready" && clips.some((clip) => clip.status === "failed") && game.videoUrl ? (
        <AnchorCard game={game} clips={clips} onDone={() => refresh()} />
      ) : null}
    </main>
  );
}

function ScoreBox({ box, width, height }: { box: { x: number; y: number; w: number; h: number }; width: number; height: number }) {
  return (
    <div
      className="draw-box"
      style={{
        left: `${(box.x / width) * 100}%`,
        top: `${(box.y / height) * 100}%`,
        width: `${(box.w / width) * 100}%`,
        height: `${(box.h / height) * 100}%`,
      }}
    />
  );
}

function AnchorCard({ game, clips, onDone }: { game: GameDTO; clips: ClipDTO[]; onDone: () => void }) {
  const [clientId, setClientId] = useState(clips[0]?.clientId || "");
  const [videoSec, setVideoSec] = useState(0);
  const [error, setError] = useState("");
  async function save() {
    const response = await fetch(`/api/games/${game.id}/anchor`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clientId, videoSec }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setError(data.error || "Could not mark that play.");
    else onDone();
  }
  return (
    <section className="card">
      <h2>Mark one play to place the rest</h2>
      <p className="note">Scrub to the swing, block, or dig — the moment of the play. Pancake uses the time between your notes for the ones the scoreboard missed.</p>
      {error ? <p className="error">{error}</p> : null}
      <label className="field">
        <span>Which play is this?</span>
        <select value={clientId} onChange={(event) => setClientId(event.target.value)}>
          {clips.map((clip) => (
            <option key={clip.clientId} value={clip.clientId}>Set {clip.setNumber} {clip.scoreFor}–{clip.scoreAgainst} {clip.actionLabel}</option>
          ))}
        </select>
      </label>
      {game.videoUrl ? <video src={game.videoUrl} controls playsInline onTimeUpdate={(event) => setVideoSec(event.currentTarget.currentTime)} /> : null}
      <button className="btn btn-primary btn-block" type="button" onClick={save}>Use this moment</button>
    </section>
  );
}
