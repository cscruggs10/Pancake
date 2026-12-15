"use client";

import { useState } from "react";
import { ACTIONS, DELETE_PLAY_CONFIRM, actionLabel } from "@/lib/constants";
import type { ClipDTO, GameDTO } from "@/lib/types";
import { DeleteConfirm } from "./DeleteConfirm";

export type PlaySeed = { setNumber: number; scoreFor: number; scoreAgainst: number; actionLabel: string | null; note: string | null; clientId?: string };

export function AddPlaySheet({
  game,
  clips,
  seed,
  editing,
  onSaved,
  onClose,
}: {
  game: GameDTO;
  clips: ClipDTO[];
  seed?: PlaySeed | null;
  editing?: ClipDTO | null;
  onSaved: (game: GameDTO, clips: ClipDTO[]) => void;
  onClose: () => void;
}) {
  const start = editing || seed;
  const last = clips.at(-1);
  const [setNumber, setSetNumber] = useState(start?.setNumber || last?.setNumber || 1);
  const [us, setUs] = useState(start?.scoreFor ?? last?.scoreFor ?? 0);
  const [them, setThem] = useState(start?.scoreAgainst ?? last?.scoreAgainst ?? 0);
  const [action, setAction] = useState(start?.actionLabel || "kill");
  const [note, setNote] = useState(start?.note || "");
  const [askWinner, setAskWinner] = useState(false);
  const [added, setAdded] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState<ClipDTO | null>(null);

  async function save(plays: object[]) {
    setError("");
    setPending(true);
    const response = await fetch(`/api/games/${game.id}/plays`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plays }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not save that play.");
      return null;
    }
    onSaved(data.game, data.clips);
    return data.clips as ClipDTO[];
  }

  async function logPlay(actionId: string) {
    const now = new Date().toISOString();
    const saved = await save([{
      clientId: crypto.randomUUID(),
      setNumber,
      scoreFor: us,
      scoreAgainst: them,
      actionLabel: actionId,
      note: note.trim() || null,
      wallClock: now,
      updatedAt: now,
    }]);
    if (!saved) return;
    setAdded(`Added set ${setNumber}, ${us}–${them} ${actionLabel(actionId)}.`);
    setNote("");
    setAskWinner(true);
  }

  function award(side: "us" | "them") {
    setUs(side === "us" ? us + 1 : us);
    setThem(side === "them" ? them + 1 : them);
    setAskWinner(false);
  }

  async function remove(clip: ClipDTO) {
    const now = new Date().toISOString();
    const saved = await save([{
      clientId: clip.clientId,
      setNumber: clip.setNumber,
      scoreFor: clip.scoreFor,
      scoreAgainst: clip.scoreAgainst,
      actionLabel: clip.actionLabel,
      note: clip.note,
      wallClock: clip.wallClock,
      updatedAt: now,
      deleted: true,
    }]);
    if (!saved) return;
    setSetNumber(clip.setNumber);
    setUs(clip.scoreFor);
    setThem(clip.scoreAgainst);
    setAction(clip.actionLabel || "kill");
    setNote(clip.note || "");
    setConfirming(null);
    setAdded("Deleted. Fix the score, then save.");
  }

  async function done() {
    if (editing) {
      onClose();
      return;
    }
    const now = new Date().toISOString();
    const saved = await save([{
      clientId: crypto.randomUUID(),
      setNumber,
      scoreFor: us,
      scoreAgainst: them,
      actionLabel: action,
      note: note.trim() || null,
      wallClock: now,
      updatedAt: now,
    }]);
    if (!saved) return;
    onClose();
  }

  async function saveEdited() {
    const now = new Date().toISOString();
    if (!editing) {
      await logPlay(action);
      return;
    }
    const saved = await save([
      {
        clientId: editing.clientId,
        setNumber: editing.setNumber,
        scoreFor: editing.scoreFor,
        scoreAgainst: editing.scoreAgainst,
        actionLabel: editing.actionLabel,
        note: editing.note,
        wallClock: editing.wallClock,
        updatedAt: now,
        deleted: true,
      },
      {
        clientId: crypto.randomUUID(),
        setNumber,
        scoreFor: us,
        scoreAgainst: them,
        actionLabel: action,
        note: note.trim() || null,
        wallClock: now,
        updatedAt: now,
      },
    ]);
    if (saved) onClose();
  }

  const openPlays = clips;

  return (
    <div className="play-sheet" role="dialog" aria-label="Add a play">
      <div className="play-sheet-bar">
        <h1>{editing ? "Edit play" : "Add a play"}</h1>
        <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => void done()}>Done</button>
      </div>
      <p className="sub">Same as during the game. Tap a skill, then who won. Add as many as you need.</p>
      {error ? <p className="error">{error}</p> : null}
      {added ? <p className="banner">{added}</p> : null}
      <section className="card" aria-label="Log a play">
        <div className="chips" aria-label="Set">
          {[1, 2, 3, 4, 5].map((set) => (
            <button key={set} type="button" className={setNumber === set ? "set-pill on" : "set-pill"} onClick={() => setSetNumber(set)}>{set}</button>
          ))}
        </div>
        <p className="note" style={{ marginTop: 10 }}>Score on the board. Either order is fine, like 22–17 or 17–22.</p>
        <div className="score-grid">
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
            <button key={item.id} type="button" className={action === item.id ? "chip on" : "chip"} disabled={pending} onClick={() => setAction(item.id)}>{item.label}</button>
          ))}
        </div>
        {editing || seed ? <button className="btn btn-court btn-block" type="button" disabled={pending} onClick={() => void saveEdited()}>{editing ? "Save play" : "Save this play"}</button> : null}
        <label className="field"><span>Note, optional</span><input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} /></label>
        {askWinner ? (
          <div className="who-won">
            <p><b>Who won the point?</b> <button className="text-btn" type="button" onClick={() => setAskWinner(false)}>Skip</button></p>
            <button className="btn btn-court" type="button" onClick={() => award("us")}>Us +1</button>
            <button className="btn btn-court" type="button" onClick={() => award("them")}>Them +1</button>
          </div>
        ) : null}
      </section>
      {openPlays.length ? (
        <section className="card">
          <h2>Plays</h2>
          {openPlays.map((clip) => (
            <div className="play-row" key={clip.id}>
              <div className="meta">
                <b>Set {clip.setNumber} · {clip.scoreFor}–{clip.scoreAgainst} · {actionLabel(clip.actionLabel)}</b>
                {clip.note ? <span>{clip.note}</span> : null}
              </div>
              <button className="icon-btn" type="button" aria-label="Delete play" onClick={() => setConfirming(clip)}>Delete</button>
            </div>
          ))}
        </section>
      ) : null}
      {confirming ? <DeleteConfirm message={DELETE_PLAY_CONFIRM} onYes={() => void remove(confirming)} onNo={() => setConfirming(null)} /> : null}
    </div>
  );
}
