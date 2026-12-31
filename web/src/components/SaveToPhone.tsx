"use client";

import { useState } from "react";
import { phoneFileName } from "@/lib/constants";
import type { ClipActivityDTO } from "@/lib/types";
import { ShareClip } from "./ShareClip";
import { SHARE_GATE_COPY, shareAllowed } from "@/lib/share-gate";

type SaveTarget = {
  id: string;
  setNumber: number;
  scoreFor: number;
  scoreAgainst: number;
  actionLabel: string | null;
  rawUrl: string | null;
  editUrl: string | null;
  downloadUrl: string | null;
};

export function SaveToPhone({ clip, postHref, recordPath, onRecorded }: { clip: SaveTarget; postHref?: string; recordPath?: string; onRecorded?: (activity: ClipActivityDTO) => void }) {
  const [note, setNote] = useState("");
  const [gate, setGate] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  const fileName = phoneFileName(clip);
  const src = clip.rawUrl || clip.editUrl;
  const downloadUrl = clip.downloadUrl || src || "";

  async function record(kind: "saved" | "downloaded") {
    const response = await fetch(recordPath || `/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "activity", kind }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.activity) onRecorded?.(data.activity);
  }

  async function save() {
    setNote("");
    if (!src) return;
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Could not fetch the clip.");
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: "video/mp4" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        setPending(file);
        setGate(true);
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = fileName;
    link.click();
    await record("saved");
  }

  async function confirmSave() {
    if (!pending || !shareAllowed(true)) return;
    const file = pending;
    setGate(false);
    setPending(null);
    try {
      await navigator.share({ files: [file] });
      setNote("Tap Save Video to put it in Photos.");
      await record("saved");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
  }

  return (
    <div className="save-phone">
      <div className="action-row">
        {postHref ? <a className="btn btn-court btn-block" href={postHref}>Post</a> : null}
        <button className="btn btn-primary btn-block" type="button" onClick={() => void save()}>Save to phone</button>
      </div>
      {src ? <ShareClip src={src} fileName={fileName} link={downloadUrl || src} recordPath={recordPath || `/api/clips/${clip.id}`} onRecorded={onRecorded} /> : null}
      <a className="save-fallback" href={downloadUrl} download={fileName} onClick={() => void record("downloaded")}>Download the mp4</a>
      {note ? <p className="note">{note}</p> : <p className="note">Tap Save Video to put it in Photos.</p>}
      {gate ? (
        <div className="confirm-pop" role="dialog" aria-label="Before you share">
          <p>Before you share</p>
          <p className="note">{SHARE_GATE_COPY}</p>
          <button className="btn btn-court btn-block" type="button" onClick={() => void confirmSave()}>Share</button>
          <button className="btn btn-ghost btn-block" type="button" onClick={() => { setGate(false); setPending(null); }}>Cancel</button>
        </div>
      ) : null}
    </div>
  );
}
