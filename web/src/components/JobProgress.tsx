"use client";

import { useState } from "react";
import { workView } from "@/lib/job-health";
import type { WorkDTO } from "@/lib/types";

export function JobProgress({
  clipId,
  status,
  work,
  onRetried,
}: {
  clipId: string;
  status: string;
  work?: WorkDTO | null;
  onRetried?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const processing = ["logged", "queued", "finding", "rendering"].includes(status);
  if (!processing && status !== "failed") return null;
  const view = work
    ? workView({
        jobStatus: work.status,
        progress: work.progress,
        message: work.message,
        createdAt: work.createdAt,
        heartbeatAt: work.heartbeatAt,
      })
    : null;
  const stuck = Boolean(view?.stuck);
  const showRetry = status === "failed" || stuck;

  async function retry() {
    setBusy(true);
    setNote("");
    const response = await fetch(`/api/clips/${clipId}/retry`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) setNote(data.error || "Could not try again.");
    else {
      setNote(data.already ? "Already waiting in line." : "Trying again.");
      onRetried?.();
    }
  }

  return (
    <div className="job-progress">
      {view && processing ? (
        <>
          <div className="job-track" aria-hidden="true">
            <span style={{ width: `${view.queued ? 8 : Math.max(8, view.percent)}%` }} />
          </div>
          <p className="note">{view.detail}</p>
        </>
      ) : null}
      {status === "failed" && !stuck ? <p className="note">This play stopped.</p> : null}
      {showRetry ? (
        <button className="btn btn-ghost btn-block" type="button" disabled={busy} onClick={() => void retry()}>
          {busy ? "Trying again…" : "Try again"}
        </button>
      ) : null}
      {note ? <p className="note">{note}</p> : null}
    </div>
  );
}
