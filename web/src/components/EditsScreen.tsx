"use client";

import { useEffect, useState } from "react";
import type { ClipActivityDTO, EditDTO } from "@/lib/types";
import { ActivityBadges } from "./ActivityView";
import { ClipPlayer, ClipThumb } from "./ClipMedia";
import { DeleteConfirm } from "./DeleteConfirm";
import { PancakeBot } from "./PancakeBot";
import { PlayHeading } from "./PlayHeading";
import { SaveToPhone } from "./SaveToPhone";
import { ClipTabs } from "./ClipTabs";
import type { GameChip } from "@/lib/game-filter";
import { BatchShareBar, SelectCheck } from "./BatchShare";

const DELETE_EDIT = "Delete this edit? The approved clip stays.";

export function EditsScreen({ edits, games = [], grouped = false, embedded = false, gameId = null }: { edits: EditDTO[]; games?: GameChip[]; grouped?: boolean; embedded?: boolean; gameId?: string | null }) {
  const [rows, setRows] = useState(edits);
  const [confirming, setConfirming] = useState<EditDTO | null>(null);
  const [extra, setExtra] = useState<Record<string, ClipActivityDTO[]>>({});
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setRows(edits);
  }, [edits]);

  useEffect(() => {
    if (!rows.some((edit) => edit.status === "queued" || edit.status === "rendering")) return;
    const timer = window.setInterval(async () => {
      const response = await fetch("/api/edits");
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.edits)) setRows(data.edits);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [rows]);

  async function remove(edit: EditDTO) {
    const response = await fetch(`/api/edits/${edit.id}`, { method: "DELETE" });
    if (response.ok) setRows((current) => current.filter((item) => item.id !== edit.id));
  }

  const shown = gameId ? rows.filter((edit) => edit.gameId === gameId) : rows;
  const groups = grouped
    ? games.map((game) => ({ label: game.label, items: shown.filter((edit) => edit.gameId === game.id) })).filter((group) => group.items.length)
    : [{ label: null as string | null, items: shown }];
  const shareItems = shown
    .filter((edit) => edit.status === "ready" && edit.videoUrl)
    .map((edit) => ({
      id: edit.id,
      setNumber: edit.source.setNumber,
      scoreFor: edit.source.scoreFor,
      scoreAgainst: edit.source.scoreAgainst,
      actionLabel: edit.source.actionLabel,
      src: edit.videoUrl!,
      recordPath: `/api/edits/${edit.id}`,
    }));
  const body = (
    <>
      {shareItems.length ? (
        <BatchShareBar
          items={shareItems}
          selecting={selecting}
          selectedIds={selectedIds}
          onToggleSelect={() => { setSelecting((on) => !on); setSelectedIds([]); }}
          onSelectAll={() => setSelectedIds(shareItems.map((item) => item.id))}
          onClear={() => setSelectedIds([])}
          onRecorded={(id, activity) => setExtra((current) => ({ ...current, [id]: [...(current[id] || []), activity] }))}
        />
      ) : null}
      {shown.length === 0 ? (
        <section className="card">
          <PancakeBot mood="idle" />
          <p className="note">No edits yet. Open an approved clip and tap Make an edit. The original stays put.</p>
        </section>
      ) : null}
      {groups.map((group) => (
        <div key={group.label || "edits"}>
          {group.label ? <h2 className="game-head">{group.label}</h2> : null}
          {group.items.map((edit) => {
        const events = [...edit.activities, ...(extra[edit.id] || [])];
        const ready = edit.status === "ready" && Boolean(edit.videoUrl);
        const poster = edit.posterUrl || edit.sourcePosterUrl;
        return (
          <article className="card" id={edit.id} key={edit.id}>
            {selecting && ready ? (
              <SelectCheck
                checked={selectedIds.includes(edit.id)}
                label={`Select set ${edit.source.setNumber}, ${edit.source.scoreFor}-${edit.source.scoreAgainst}`}
                onChange={() => setSelectedIds((ids) => ids.includes(edit.id) ? ids.filter((id) => id !== edit.id) : [...ids, edit.id])}
              />
            ) : null}
            {ready ? (
              <div className={edit.aspect === "vertical" ? "edit-play vertical" : "edit-play"}>
                <ClipPlayer src={edit.videoUrl} poster={poster} />
              </div>
            ) : (
              <ClipThumb clip={{ posterUrl: poster, thumbUrl: null, rawUrl: null, editUrl: null }} />
            )}
            <PlayHeading play={edit.source} />
            {edit.title ? <p className="note">{edit.title}</p> : null}
            {edit.source.playerName ? <p className="note">{edit.source.playerName}</p> : null}
            <p className="activity-badges">
              <span className="activity-badge">{edit.aspect === "vertical" ? "Vertical" : "Trim"}</span>
              <span className="activity-badge">{edit.durationSec.toFixed(1)}s</span>
              {edit.framing !== "center" && edit.aspect === "vertical" ? <span className="activity-badge">{edit.framing}</span> : null}
            </p>
            {ready ? null : <p className="note">{edit.status === "failed" ? edit.error || "This edit failed." : edit.status === "rendering" ? `Rendering ${edit.progress}%` : "Waiting to render"}</p>}
            {ready ? <ActivityBadges events={events} /> : null}
            {ready ? (
              <SaveToPhone
                clip={{
                  id: edit.id,
                  setNumber: edit.source.setNumber,
                  scoreFor: edit.source.scoreFor,
                  scoreAgainst: edit.source.scoreAgainst,
                  actionLabel: edit.source.actionLabel,
                  rawUrl: edit.videoUrl,
                  editUrl: null,
                  downloadUrl: edit.downloadUrl,
                }}
                recordPath={`/api/edits/${edit.id}`}
                onRecorded={(activity) => setExtra((current) => ({ ...current, [edit.id]: [...(current[edit.id] || []), activity] }))}
              />
            ) : null}
            <button className="text-btn" type="button" onClick={() => setConfirming(edit)}>Delete edit</button>
          </article>
          );
          })}
        </div>
      ))}
      {confirming ? <DeleteConfirm message={DELETE_EDIT} onYes={() => { const edit = confirming; setConfirming(null); void remove(edit); }} onNo={() => setConfirming(null)} /> : null}
    </>
  );
  if (embedded) return body;
  return (
    <main className="page">
      <h1>Clips</h1>
      <ClipTabs tab="edits" game={gameId} />
      {body}
    </main>
  );
}
