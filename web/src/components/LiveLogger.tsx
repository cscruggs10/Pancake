"use client";

import { useEffect, useMemo, useState } from "react";
import { ACTIONS, DELETE_PLAY_CONFIRM, actionLabel } from "@/lib/constants";
import { localPlays, saveLocal } from "@/lib/idb-plays";
import { mergePlays } from "@/lib/play-merge";
import type { ClipDTO, GameDTO, PlayInput } from "@/lib/types";
import { DeleteConfirm } from "./DeleteConfirm";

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
  const [askWinner, setAskWinner] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const newest = useMemo(() => [...plays].sort((a, b) => b.wallClock.localeCompare(a.wallClock)), [plays]);
  const scoreKey = `pancake-serve-${game.id}`;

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
      const saved = window.localStorage.getItem(scoreKey);
      let restored = false;
      if (saved) {
        try {
          const board = JSON.parse(saved) as { setNumber: number; us: number; them: number };
          setSetNumber(board.setNumber);
          setUs(board.us);
          setThem(board.them);
          restored = true;
        } catch { restored = false; }
      }
      if (!restored) {
        const last = [...merged].sort((a, b) => a.wallClock.localeCompare(b.wallClock)).at(-1);
        if (last) {
          setSetNumber(last.setNumber);
          setUs(last.scoreFor);
          setThem(last.scoreAgainst);
        }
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

  function rememberBoard(set: number, our: number, their: number) {
    window.localStorage.setItem(scoreKey, JSON.stringify({ setNumber: set, us: our, them: their }));
  }

  async function logPlay(nextAction: string) {
    const now = new Date().toISOString();
    const clientId = editing || crypto.randomUUID();
    const existing = plays.find((row) => row.clientId === clientId);
    const play: PlayInput & { gameId: string } = {
      clientId,
      gameId: game.id,
      setNumber,
      scoreFor: us,
      scoreAgainst: them,
      actionLabel: nextAction,
      note: note.trim() || null,
      wallClock: existing?.wallClock || now,
      updatedAt: now,
      pending: true,
    };
    setPlays(mergePlays(plays, [play]));
    await saveLocal(play);
    setEditing(null);
    setNote("");
    setAction(nextAction);
    if (!existing) setAskWinner(true);
    if (navigator.vibrate) navigator.vibrate(12);
    try { await flush([play]); } catch { setOffline(true); }
  }

  function award(side: "us" | "them") {
    const our = side === "us" ? us + 1 : us;
    const their = side === "them" ? them + 1 : them;
    setUs(our);
    setThem(their);
    rememberBoard(setNumber, our, their);
    setAskWinner(false);
  }

  async function remove(clientId: string) {
    const current = plays.find((row) => row.clientId === clientId);
    if (!current) return;
    const deleted = { ...current, gameId: game.id, deleted: true, pending: true, updatedAt: new Date().toISOString() };
    await saveLocal(deleted);
    setSetNumber(current.setNumber);
    setUs(current.scoreFor);
    setThem(current.scoreAgainst);
    setAction(current.actionLabel || "kill");
    setNote(current.note || "");
    setConfirming(null);
    try {
      await flush([deleted]);
      setPlays((rows) => rows.filter((row) => row.clientId !== clientId));
    } catch {
      setOffline(true);
    }
  }

  return (
    <main className="page has-add">
      <p className="eyebrow" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>{game.playerName}</span>
        <a href="/app/help" aria-label="How to log">?</a>
      </p>
      <h1>{game.teamName || "Us"} vs {game.opponent || "Them"}</h1>
      {offline ? <p className="banner">Saved on this phone. Pancake will sync when you're back online.</p> : null}
      <section className="card" aria-label="Log a play">
        {editing ? <p className="banner">Editing this play</p> : null}
        <div className="chips" aria-label="Set">
          {[1, 2, 3, 4, 5].map((set) => (
            <button key={set} type="button" className={setNumber === set ? "set-pill on" : "set-pill"} onClick={() => { setSetNumber(set); rememberBoard(set, us, them); }}>{set}</button>
          ))}
        </div>
        <p className="note" style={{ marginTop: 10 }}>Score on the board. Either order is fine, like 22–17 or 17–22.</p>
        <div className="score-grid">
          <div className="score-side">
            <strong>Us</strong>
            <div className="stepper">
              <button type="button" aria-label="Us minus one" onClick={() => setUs((value) => { const next = Math.max(0, value - 1); rememberBoard(setNumber, next, them); return next; })}>−1</button>
              <span className="score-readout">{us}</span>
              <button type="button" aria-label="Us plus one" onClick={() => setUs((value) => { const next = value + 1; rememberBoard(setNumber, next, them); return next; })}>+1</button>
            </div>
          </div>
          <div className="score-side">
            <strong>Them</strong>
            <div className="stepper">
              <button type="button" aria-label="Them minus one" onClick={() => setThem((value) => { const next = Math.max(0, value - 1); rememberBoard(setNumber, us, next); return next; })}>−1</button>
              <span className="score-readout">{them}</span>
              <button type="button" aria-label="Them plus one" onClick={() => setThem((value) => { const next = value + 1; rememberBoard(setNumber, us, next); return next; })}>+1</button>
            </div>
          </div>
        </div>
        <div className="chips" style={{ marginTop: 10 }}>
          {ACTIONS.map((item) => (
            <button key={item.id} type="button" className={action === item.id && editing ? "chip on" : "chip"} onClick={() => { if (editing) setAction(item.id); else void logPlay(item.id); }}>{item.label}</button>
          ))}
        </div>
        <label className="field"><span>Note, optional</span><input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} /></label>
        {editing ? <button className="btn btn-court btn-block" type="button" onClick={() => logPlay(action)}>Save play</button> : null}
        {askWinner ? (
          <div className="who-won">
            <p><b>Who won the point?</b> <button className="text-btn" type="button" onClick={() => setAskWinner(false)}>Skip</button></p>
            <button className="btn btn-court" type="button" onClick={() => award("us")}>Us +1</button>
            <button className="btn btn-court" type="button" onClick={() => award("them")}>Them +1</button>
          </div>
        ) : null}
      </section>
      <section className="card">
        <h2>Logged plays</h2>
        {newest.length === 0 ? <p className="note">Nothing yet. Watch the rally, tap the skill, then tap who won.</p> : null}
        {newest.map((play) => (
          <div className="play-row" key={play.clientId}>
            <span className="jersey">{play.setNumber}</span>
            <div className="meta">
              <b>Set {play.setNumber} · {play.scoreFor}–{play.scoreAgainst} · {actionLabel(play.actionLabel)}</b>
              <span>{new Date(play.wallClock).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{play.pending ? " · on this phone" : ""}</span>
            </div>
            <button className="icon-btn" type="button" onClick={() => { setEditing(play.clientId); setSetNumber(play.setNumber); setUs(play.scoreFor); setThem(play.scoreAgainst); setAction(play.actionLabel || "other"); setNote(play.note || ""); }}>Edit</button>
            <button className="icon-btn" type="button" aria-label="Delete play" onClick={() => setConfirming(play.clientId)}>Delete</button>
          </div>
        ))}
      </section>
      <button className="btn btn-primary btn-block" type="button" onClick={onAddLink}>Add video link</button>
      {confirming ? <DeleteConfirm message={DELETE_PLAY_CONFIRM} onYes={() => void remove(confirming)} onNo={() => setConfirming(null)} /> : null}
    </main>
  );
}
