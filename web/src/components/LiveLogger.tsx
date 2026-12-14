"use client";

import { useEffect, useMemo, useState } from "react";
import { ACTIONS } from "@/lib/constants";
import { localPlays, saveLocal } from "@/lib/idb-plays";
import { mergePlays } from "@/lib/play-merge";
import type { ClipDTO, GameDTO, PlayInput } from "@/lib/types";
import { actionLabel } from "@/lib/constants";

function toPlay(clip: ClipDTO): PlayInput {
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
  };
}

export function LiveLogger({ game, clips, onAddLink }: { game: GameDTO; clips: ClipDTO[]; onAddLink: () => void }) {
  const [plays, setPlays] = useState<PlayInput[]>(clips.map(toPlay));
  const [offline, setOffline] = useState(false);
  const [setNumber, setSetNumber] = useState(clips.at(-1)?.setNumber || 1);
  const [us, setUs] = useState(clips.at(-1)?.scoreFor || 0);
  const [them, setThem] = useState(clips.at(-1)?.scoreAgainst || 0);
  const [action, setAction] = useState("kill");
  const [editing, setEditing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const newest = useMemo(() => [...plays].sort((a, b) => b.wallClock.localeCompare(a.wallClock)), [plays]);

  async function flush(pending: PlayInput[]) {
    const response = await fetch(`/api/games/${game.id}/plays`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plays: pending }),
    });
    if (!response.ok) throw new Error("sync");
    const data = await response.json();
    setPlays((data.clips as ClipDTO[]).map(toPlay));
    setOffline(false);
  }

  useEffect(() => {
    localPlays(game.id).then(async (local) => {
      const merged = mergePlays(clips.map(toPlay), local);
      setPlays(merged);
      const last = [...merged].sort((a, b) => a.wallClock.localeCompare(b.wallClock)).at(-1);
      if (last) {
        setSetNumber(last.setNumber);
        setUs(last.scoreFor);
        setThem(last.scoreAgainst);
      }
      const pending = local.filter((row) => row.pending || row.deleted);
      if (pending.length) {
        try { await flush(pending); } catch { setOffline(true); }
      }
    }).catch(() => undefined);
    const onOnline = () => {
      localPlays(game.id).then((rows) => flush(rows.filter((row) => row.pending || row.deleted))).catch(() => setOffline(true));
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [game.id]);

  async function logIt() {
    const now = new Date().toISOString();
    const clientId = editing || crypto.randomUUID();
    const existing = plays.find((row) => row.clientId === clientId);
    const play: PlayInput & { gameId: string } = {
      clientId,
      gameId: game.id,
      setNumber,
      scoreFor: us,
      scoreAgainst: them,
      actionLabel: action,
      note: note.trim() || null,
      wallClock: existing?.wallClock || now,
      updatedAt: now,
      pending: true,
    };
    setPlays(mergePlays(plays, [play]));
    await saveLocal(play);
    setEditing(null);
    setNote("");
    if (navigator.vibrate) navigator.vibrate(12);
    try { await flush([play]); } catch { setOffline(true); }
  }

  async function remove(clientId: string) {
    const current = plays.find((row) => row.clientId === clientId);
    if (!current) return;
    const deleted = { ...current, gameId: game.id, deleted: true, pending: true, updatedAt: new Date().toISOString() };
    await saveLocal(deleted);
    setPlays(plays.filter((row) => row.clientId !== clientId));
    try { await flush([deleted]); } catch { setOffline(true); }
  }

  return (
    <main className="page">
      <p className="eyebrow">{game.playerName}</p>
      <h1>{game.teamName || "Us"} vs {game.opponent || "Them"}</h1>
      {offline ? <p className="banner">Saved on this phone. Pancake will sync when you're back online.</p> : null}
      <section className="card" aria-label="Log a play">
        {editing ? <p className="banner">Editing this play</p> : null}
        <div className="chips" aria-label="Set">
          {[1, 2, 3, 4, 5].map((set) => (
            <button key={set} type="button" className={setNumber === set ? "set-pill on" : "set-pill"} onClick={() => setSetNumber(set)}>{set}</button>
          ))}
        </div>
        <div className="score-grid" style={{ marginTop: 10 }}>
          <div className="score-side">
            <strong>Us</strong>
            <div className="stepper">
              <button type="button" aria-label="Us minus one" onClick={() => setUs((value) => Math.max(0, value - 1))}>−1</button>
              <span className="score-readout">{us}</span>
              <button type="button" aria-label="Us plus one" onClick={() => setUs((value) => value + 1)}>+1</button>
            </div>
          </div>
          <div className="score-side">
            <strong>Them</strong>
            <div className="stepper">
              <button type="button" aria-label="Them minus one" onClick={() => setThem((value) => Math.max(0, value - 1))}>−1</button>
              <span className="score-readout">{them}</span>
              <button type="button" aria-label="Them plus one" onClick={() => setThem((value) => value + 1)}>+1</button>
            </div>
          </div>
        </div>
        <div className="chips" style={{ marginTop: 10 }}>
          {ACTIONS.map((item) => (
            <button key={item.id} type="button" className={action === item.id ? "chip on" : "chip"} onClick={() => setAction(item.id)}>{item.label}</button>
          ))}
        </div>
        <label className="field"><span>Note, optional</span><input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} /></label>
        <button className="btn btn-court btn-block" type="button" onClick={logIt}>Log it</button>
      </section>
      <section className="card">
        <h2>Logged plays</h2>
        {newest.length === 0 ? <p className="note">Nothing yet. After a point, tap +1 and Log it.</p> : null}
        {newest.map((play) => (
          <div className="play-row" key={play.clientId}>
            <span className="jersey">{play.setNumber}</span>
            <div className="meta">
              <b>Set {play.setNumber} · {play.scoreFor}–{play.scoreAgainst} · {actionLabel(play.actionLabel)}</b>
              <span>{new Date(play.wallClock).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{play.pending ? " · on this phone" : ""}</span>
            </div>
            <button className="icon-btn" type="button" onClick={() => { setEditing(play.clientId); setSetNumber(play.setNumber); setUs(play.scoreFor); setThem(play.scoreAgainst); setAction(play.actionLabel || "other"); setNote(play.note || ""); }}>Edit</button>
            <button className="icon-btn" type="button" aria-label="Delete play" onClick={() => remove(play.clientId)}>✕</button>
          </div>
        ))}
      </section>
      <button className="btn btn-primary btn-block" type="button" onClick={onAddLink}>Add video link</button>
    </main>
  );
}
