"use client";

import { useEffect, useState } from "react";
import type { ClipActivityDTO, EditDTO } from "@/lib/types";
import { ActivityBadges } from "./ActivityView";
import { ClipThumb } from "./ClipMedia";
import { DeleteConfirm } from "./DeleteConfirm";
import { PancakeBot } from "./PancakeBot";
import { PlayHeading } from "./PlayHeading";
import { SaveToPhone } from "./SaveToPhone";
import { ClipTabs } from "./ClipTabs";

const DELETE_EDIT = "Delete this edit? The approved clip stays.";

export function EditsScreen({ edits }: { edits: EditDTO[] }) {
  const [rows, setRows] = useState(edits);
  const [confirming, setConfirming] = useState<EditDTO | null>(null);
  const [extra, setExtra] = useState<Record<string, ClipActivityDTO[]>>({});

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

  return (
    <main className="page">
      <h1>Clips</h1>
      <ClipTabs tab="edits" />
      {rows.length === 0 ? (
        <section className="card">
          <PancakeBot mood="idle" />
          <p className="note">No edits yet. Open an approved clip and tap Make an edit. The original stays put.</p>
        </section>
      ) : null}
      {rows.map((edit) => {
        const events = [...edit.activities, ...(extra[edit.id] || [])];
        const ready = edit.status === "ready" && Boolean(edit.videoUrl);
        const poster = edit.posterUrl || edit.sourcePosterUrl;
        return (
          <article className="card" key={edit.id}>
            <ClipThumb clip={{ posterUrl: poster, thumbUrl: null, rawUrl: edit.videoUrl, editUrl: null }} />
            <PlayHeading play={edit.source} />
            {edit.title ? <p className="note">{edit.title}</p> : null}
            {edit.source.playerName ? <p className="note">{edit.source.playerName}</p> : null}
            <p className="activity-badges">
              <span className="activity-badge">{edit.aspect === "vertical" ? "Vertical" : "16:9"}</span>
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
                postHref={`/app/post?edit=${edit.id}`}
                recordPath={`/api/edits/${edit.id}`}
                onRecorded={(activity) => setExtra((current) => ({ ...current, [edit.id]: [...(current[edit.id] || []), activity] }))}
              />
            ) : null}
            <button className="text-btn" type="button" onClick={() => setConfirming(edit)}>Delete edit</button>
          </article>
        );
      })}
      {confirming ? <DeleteConfirm message={DELETE_EDIT} onYes={() => { const edit = confirming; setConfirming(null); void remove(edit); }} onNo={() => setConfirming(null)} /> : null}
    </main>
  );
}
