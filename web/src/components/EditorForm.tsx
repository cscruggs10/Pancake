"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { editWindow } from "@/lib/edit-window";
import { clipsHref } from "@/lib/game-filter";
import type { ClipDTO } from "@/lib/types";
import { PlayHeading } from "./PlayHeading";

export function EditorForm({ clip, durationSec }: { clip: ClipDTO; durationSec: number | null }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const window = useMemo(() => {
    if (clip.startSec == null || clip.endSec == null) return null;
    return editWindow({ startSec: clip.startSec, endSec: clip.endSec }, durationSec);
  }, [clip.startSec, clip.endSec, durationSec]);
  const [startSec, setStartSec] = useState(window?.originStart ?? 0);
  const [endSec, setEndSec] = useState(window?.originEnd ?? 1);
  const [aspect, setAspect] = useState<"vertical" | "wide">(clip.editAspect === "wide" ? "wide" : "vertical");
  const [framing, setFraming] = useState(clip.editFraming || "center");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !window) return;
    const relative = startSec - window.originStart;
    if (relative < 0) return;
    const seek = () => {
      const limit = Number.isFinite(video.duration) ? Math.max(0, video.duration - 0.05) : relative;
      video.currentTime = Math.min(Math.max(0, relative), limit);
    };
    if (video.readyState >= 1) seek();
    else video.addEventListener("loadedmetadata", seek, { once: true });
  }, [startSec, window]);

  if (!window || clip.startSec == null || clip.endSec == null) {
    return (
      <main className="page">
        <a href={`/app/clips/${clip.id}`}>Back</a>
        <h1>Make an edit</h1>
        <p className="note">This clip is not ready to trim yet.</p>
      </main>
    );
  }

  const span = Math.max(0.1, window.maxEnd - window.minStart);
  const originLeft = ((window.originStart - window.minStart) / span) * 100;
  const originWidth = ((window.originEnd - window.originStart) / span) * 100;
  const selectLeft = ((startSec - window.minStart) / span) * 100;
  const selectWidth = ((endSec - startSec) / span) * 100;
  const earlier = Math.max(0, window.originStart - startSec);
  const later = Math.max(0, endSec - window.originEnd);
  const length = Math.max(0.4, endSec - startSec);

  async function save() {
    setSaving(true);
    setMessage("");
    const response = await fetch(`/api/clips/${clip.id}/edits`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ startSec, endSec, aspect, framing, title }),
    });
    const data = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) {
      setMessage(data.error || "Could not save this edit.");
      return;
    }
    router.push(clipsHref("edits", clip.gameId));
    router.refresh();
  }

  return (
    <main className="page">
      <a href={`/app/clips/${clip.id}`}>Back to the approved clip</a>
      <h1>Make an edit</h1>
      <PlayHeading play={clip} />
      <p className="sub">This makes a new video. The approved clip stays as it is.</p>
      <video
        ref={videoRef}
        className="clip-player"
        poster={clip.posterUrl || clip.thumbUrl || undefined}
        controls
        playsInline
        preload="metadata"
      >
        {clip.rawUrl ? <source src={`${clip.rawUrl}#t=0.1`} type="video/mp4" /> : null}
      </video>
      <section className="card">
        <div className="trim-track" aria-hidden="true">
          <div className="trim-origin" style={{ left: `${originLeft}%`, width: `${originWidth}%` }} />
          <div className="trim-select" style={{ left: `${selectLeft}%`, width: `${selectWidth}%` }} />
        </div>
        <label className="field">
          <span>Start · {startSec.toFixed(1)}s</span>
          <input type="range" min={window.minStart} max={Math.max(window.minStart, endSec - 0.4)} step={0.1} value={startSec} onChange={(event) => setStartSec(Math.min(Number(event.target.value), endSec - 0.4))} />
        </label>
        <label className="field">
          <span>End · {endSec.toFixed(1)}s</span>
          <input type="range" min={Math.min(window.maxEnd, startSec + 0.4)} max={window.maxEnd} step={0.1} value={endSec} onChange={(event) => setEndSec(Math.max(Number(event.target.value), startSec + 0.4))} />
        </label>
        <p className="note">{length.toFixed(1)}s{earlier > 0.05 ? ` · starts ${earlier.toFixed(1)}s earlier` : ""}{later > 0.05 ? ` · ends ${later.toFixed(1)}s later` : ""}</p>
        {earlier > 0.05 || later > 0.05 ? <p className="note">Seconds outside the approved clip come from the full game when this renders.</p> : null}
        <div className="chips">
          <button type="button" className={aspect === "wide" ? "chip on" : "chip"} onClick={() => setAspect("wide")}>16:9</button>
          <button type="button" className={aspect === "vertical" ? "chip on" : "chip"} onClick={() => setAspect("vertical")}>Vertical</button>
        </div>
        {aspect === "vertical" ? (
          <>
            <p className="note">Left and right mean that side of the camera frame. Vertical adds one score strip on a solid band.</p>
            <div className="chips">
              {["left", "center", "right"].map((item) => (
                <button key={item} type="button" className={framing === item ? "chip on" : "chip"} onClick={() => setFraming(item)}>{item}</button>
              ))}
            </div>
          </>
        ) : null}
        <label className="field">
          <span>Title, optional</span>
          <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="Set 2 kill" />
        </label>
        {message ? <p className="note">{message}</p> : null}
        <button className="btn btn-court btn-block" type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save edit"}</button>
      </section>
    </main>
  );
}
