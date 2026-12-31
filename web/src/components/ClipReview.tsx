"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PROVIDERS } from "@/lib/constants";
import { PlayHeading } from "./PlayHeading";
import type { ClipDTO } from "@/lib/types";
import { ClipPlayer } from "./ClipMedia";
import { JobProgress } from "./JobProgress";

export default function ClipReview({ clip: initial }: { clip: ClipDTO }) {
  const router = useRouter();
  const [clip, setClip] = useState(initial);
  const [start, setStart] = useState(initial.startSec ?? 0);
  const [end, setEnd] = useState(initial.endSec ?? 0);
  const [message, setMessage] = useState("");
  const [providers, setProviders] = useState<string[]>(["instagram"]);
  const busy = clip.status === "rendering" || clip.status === "queued" || clip.status === "finding";

  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => void reload(), 3000);
    return () => window.clearInterval(timer);
  }, [busy, clip.id]);

  async function reload() {
    const response = await fetch(`/api/clips/${clip.id}`);
    if (!response.ok) return;
    const data = await response.json();
    setClip(data.clip);
    setStart(data.clip.startSec ?? start);
    setEnd(data.clip.endSec ?? end);
  }

  async function nudge(nextStart: number, nextEnd: number) {
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "nudge", startSec: nextStart, endSec: nextEnd }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(data.error || "Could not nudge.");
    else {
      setStart(data.startSec);
      setEnd(data.endSec);
      setMessage("Re-rendering…");
      window.setTimeout(reload, 1500);
    }
  }

  async function act(action: string, extra: Record<string, unknown> = {}) {
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(data.error || "Could not do that.");
    else {
      setMessage(action === "publish" ? (data.results?.[0]?.detail || "Saved") : "Updated");
      if (action === "cancel") router.push(`/app/games/${clip.gameId}`);
      else reload();
    }
  }

  async function downloadFile(url: string, filename: string) {
    const response = await fetch(url);
    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  }

  async function share(url: string, filename: string) {
    const response = await fetch(url);
    const blob = await response.blob();
    const file = new File([blob], filename, { type: blob.type || "video/mp4" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Pancake clip" });
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  }

  return (
    <main className="page">
      <a href={`/app/games/${clip.gameId}`}>Back to the game</a>
      <PlayHeading play={clip} as="h1" />
      {clip.note ? <p className="sub">{clip.note}</p> : null}
      <p className="sub">{clip.statusLabel}{clip.reviewStatus === "approved" ? " · Approved" : ""}</p>
      {clip.matchNote ? <p className="banner">{clip.matchNote}</p> : null}
      {clip.error ? <p className="error">{clip.error}</p> : null}
      <JobProgress clipId={clip.id} status={clip.status} work={clip.work} onRetried={() => void reload()} />
      {message ? <p className="note">{message}</p> : null}
      {clip.status === "suggested" ? (
        <div className="card">
          <button className="btn btn-primary btn-block" type="button" onClick={() => act("accept")}>
            Use {clip.matchedFor}–{clip.matchedAgainst}
          </button>
          <button className="btn btn-danger btn-block" type="button" onClick={() => act("cancel")} style={{ marginTop: 8 }}>Remove</button>
        </div>
      ) : null}
      <ClipPlayer src={clip.rawUrl} poster={clip.posterUrl || clip.thumbUrl} />
      {clip.startSec != null && clip.status !== "suggested" ? (
        <section className="card">
          <h2>Nudge the edges</h2>
          <p className="note">{start.toFixed(1)}s to {end.toFixed(1)}s. About 1.5s before the swing and 1s after the score is the default. More context is a tap away.</p>
          <div className="nudge-grid">
            <button type="button" onClick={() => nudge(start - 1, end)}>Start −1s</button>
            <button type="button" onClick={() => nudge(start + 0.5, end)}>Start +0.5s</button>
            <button type="button" onClick={() => nudge(start - 0.5, end)}>Start −0.5s</button>
            <button type="button" onClick={() => nudge(start, end + 1)}>End +1s</button>
            <button type="button" onClick={() => nudge(start, end - 0.5)}>End −0.5s</button>
            <button type="button" onClick={() => nudge(start, end + 0.5)}>End +0.5s</button>
          </div>
          <button className="btn btn-ghost btn-block" type="button" style={{ marginTop: 8 }} onClick={() => nudge(Math.max(clip.contextStart ?? start - 2, start - 2), Math.min(clip.contextEnd ?? end + 1, end + 1))}>More context</button>
          {busy ? <p className="note">Rendering the new cut…</p> : null}
        </section>
      ) : null}
      {clip.status === "ready" ? (
        <section className="card">
          <button className="btn btn-court btn-block" type="button" onClick={() => act("review", { decision: "approved" })}>Approve</button>
          <button className="btn btn-danger btn-block" type="button" style={{ marginTop: 8 }} onClick={() => act("review", { decision: "rejected" })}>Reject</button>
          {clip.rawUrl ? (
            <>
              <button className="btn btn-primary btn-block" type="button" style={{ marginTop: 8 }} onClick={() => downloadFile(clip.rawUrl!, clip.downloadName)}>Download mp4</button>
              <button className="btn btn-ghost btn-block" type="button" style={{ marginTop: 8 }} onClick={() => share(clip.rawUrl!, clip.downloadName)}>Share</button>
              <button className="btn btn-ghost btn-block" type="button" style={{ marginTop: 8 }} onClick={() => act("mov", { sourceKey: "raw" })}>Make a .mov for Google Drive</button>
            </>
          ) : null}
        </section>
      ) : null}
      {clip.reviewStatus === "approved" ? (
        <section className="card">
          <h2>Vertical and Drive</h2>
          <a className="btn btn-primary btn-block" href={`/app/clips/${clip.id}/edit`}>Make a 9:16 clip</a>
          <p className="note">Highlight reels that stitch approved clips together are later. Each clip downloads on its own for now.</p>
          <h2>Post to</h2>
          <p className="note">Pick where this approved video should go. Nothing is posted until you tap Post.</p>
          <div className="chips">
            {PROVIDERS.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className={providers.includes(provider.id) ? "chip on" : "chip"}
                onClick={() => setProviders((current) => current.includes(provider.id) ? current.filter((item) => item !== provider.id) : [...current, provider.id])}
              >
                {provider.label}
              </button>
            ))}
          </div>
          <button className="btn btn-ghost btn-block" type="button" onClick={() => act("posts", { targets: [{ targetKey: "raw", providers }] })}>Save selection</button>
          <button className="btn btn-primary btn-block" type="button" style={{ marginTop: 8 }} onClick={() => act("publish")}>Post</button>
          {clip.outputs.map((output) => (
            <p key={output.id} className="note">{output.kind} · {output.status}{output.progress ? ` ${output.progress}%` : ""} {output.url ? <a href={output.url}>Open</a> : null} {output.error || ""}</p>
          ))}
        </section>
      ) : null}
      <button className="btn btn-danger" type="button" onClick={() => act("cancel")}>Remove this request</button>
    </main>
  );
}
