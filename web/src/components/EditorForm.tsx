"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { editWindow, nudgeTime, previewTime } from "@/lib/edit-window";
import { clipsHref } from "@/lib/game-filter";
import type { ClipDTO } from "@/lib/types";
import { PlayHeading } from "./PlayHeading";

export function EditorForm({ clip, durationSec }: { clip: ClipDTO; durationSec: number | null }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<"start" | "end" | null>(null);
  const window = useMemo(() => {
    if (clip.startSec == null || clip.endSec == null) return null;
    return editWindow({ startSec: clip.startSec, endSec: clip.endSec }, durationSec);
  }, [clip.startSec, clip.endSec, durationSec]);
  const [startSec, setStartSec] = useState(window?.originStart ?? 0);
  const [endSec, setEndSec] = useState(window?.originEnd ?? 1);
  const [previewUrl, setPreviewUrl] = useState(clip.previewUrl);
  const [previewStart, setPreviewStart] = useState(clip.previewStartSec);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const padded = Boolean(previewUrl && previewStart != null);
  const src = padded ? previewUrl : clip.rawUrl;
  const origin = padded && previewStart != null ? previewStart : (window?.originStart ?? 0);

  useEffect(() => {
    if (previewUrl || !window) return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/clips/${clip.id}`);
      const data = await response.json().catch(() => null);
      if (data?.clip?.previewUrl) {
        setPreviewUrl(data.clip.previewUrl);
        setPreviewStart(data.clip.previewStartSec);
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [clip.id, previewUrl, window]);

  function seek(gameTime: number) {
    const video = videoRef.current;
    if (!video) return;
    const next = previewTime(gameTime, origin);
    const limit = Number.isFinite(video.duration) ? Math.max(0, video.duration - 0.05) : next;
    video.currentTime = Math.min(next, limit);
  }

  function timeFromClientX(clientX: number) {
    const track = trackRef.current;
    if (!track || !window) return window?.minStart ?? 0;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    return window.minStart + ratio * (window.maxEnd - window.minStart);
  }

  function moveHandle(which: "start" | "end", gameTime: number) {
    if (!window) return;
    if (which === "start") {
      const next = nudgeTime(gameTime, 0, window.minStart, endSec - 0.4);
      setStartSec(next);
      seek(next);
    } else {
      const next = nudgeTime(gameTime, 0, startSec + 0.4, window.maxEnd);
      setEndSec(next);
      seek(next);
    }
  }

  function playRange() {
    const video = videoRef.current;
    if (!video) return;
    seek(startSec);
    const stopAt = previewTime(endSec, origin);
    const onTime = () => {
      if (video.currentTime >= stopAt - 0.04) {
        video.pause();
        video.removeEventListener("timeupdate", onTime);
      }
    };
    video.addEventListener("timeupdate", onTime);
    void video.play();
  }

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
  const length = Math.max(0.4, endSec - startSec);

  async function save() {
    setSaving(true);
    setMessage("");
    const response = await fetch(`/api/clips/${clip.id}/edits`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ startSec, endSec }),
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
    <main className="page" style={{ paddingBottom: 140 }}>
      <a href={`/app/clips/${clip.id}`}>Back to the approved clip</a>
      <h1>Trim</h1>
      <PlayHeading play={clip} />
      <p className="sub">This makes a new video. The approved clip stays as it is.</p>
      <video key={src || "none"} ref={videoRef} className="clip-player" poster={clip.posterUrl || clip.thumbUrl || undefined} playsInline preload="metadata" controls>
        {src ? <source src={src} type="video/mp4" /> : null}
      </video>
      <button className="btn btn-primary btn-block" type="button" onClick={playRange}>Play this trim</button>
      {!padded ? <p className="note">The seconds before and after this clip are still being prepared. You can trim the approved clip now.</p> : null}
      <section className="card">
        <div
          className="trim-track trim-touch"
          ref={trackRef}
          onPointerMove={(event) => {
            if (!dragRef.current) return;
            moveHandle(dragRef.current, timeFromClientX(event.clientX));
          }}
          onPointerUp={() => { dragRef.current = null; }}
          onPointerCancel={() => { dragRef.current = null; }}
        >
          <div className="trim-origin" style={{ left: `${originLeft}%`, width: `${originWidth}%` }} />
          <div className="trim-select" style={{ left: `${selectLeft}%`, width: `${selectWidth}%` }} />
          <button
            type="button"
            className="trim-handle"
            style={{ left: `${selectLeft}%` }}
            aria-label="Trim start"
            onPointerDown={(event) => {
              dragRef.current = "start";
              event.currentTarget.setPointerCapture(event.pointerId);
              seek(startSec);
            }}
            onPointerMove={(event) => {
              if (dragRef.current === "start") moveHandle("start", timeFromClientX(event.clientX));
            }}
          />
          <button
            type="button"
            className="trim-handle"
            style={{ left: `${selectLeft + selectWidth}%` }}
            aria-label="Trim end"
            onPointerDown={(event) => {
              dragRef.current = "end";
              event.currentTarget.setPointerCapture(event.pointerId);
              seek(endSec);
            }}
            onPointerMove={(event) => {
              if (dragRef.current === "end") moveHandle("end", timeFromClientX(event.clientX));
            }}
          />
        </div>
        <p className="note">Start {startSec.toFixed(1)}s · End {endSec.toFixed(1)}s · {length.toFixed(1)}s</p>
        <div className="nudge-row">
          <span>Start</span>
          {[-1, -0.1, 0.1, 1].map((delta) => (
            <button key={`s${delta}`} type="button" onClick={() => moveHandle("start", startSec + delta)}>{delta > 0 ? `+${delta}` : delta}s</button>
          ))}
        </div>
        <div className="nudge-row">
          <span>End</span>
          {[-1, -0.1, 0.1, 1].map((delta) => (
            <button key={`e${delta}`} type="button" onClick={() => moveHandle("end", endSec + delta)}>{delta > 0 ? `+${delta}` : delta}s</button>
          ))}
        </div>
        {message ? <p className="note">{message}</p> : null}
        <button className="btn btn-court btn-block" type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save trim"}</button>
      </section>
    </main>
  );
}
