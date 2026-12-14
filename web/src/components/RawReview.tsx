"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { actionLabel } from "@/lib/constants";
import type { ClipDTO } from "@/lib/types";

function formatOffset(seconds: number) {
  const abs = Math.abs(seconds);
  const label = abs === 0 ? "on the score" : `${abs}s ${seconds < 0 ? "before" : "after"} the score`;
  return label;
}

export function RawReview({ clip: initial }: { clip: ClipDTO }) {
  const router = useRouter();
  const [clip, setClip] = useState(initial);
  const [startOffset, setStartOffset] = useState(initial.startOffset || 0);
  const [endOffset, setEndOffset] = useState(initial.endOffset || 0);
  const [message, setMessage] = useState("");

  async function nudge(nextStart: number, nextEnd: number) {
    const start = Math.max(-120, Math.min(120, nextStart));
    const end = Math.max(-120, Math.min(120, nextEnd));
    setStartOffset(start);
    setEndOffset(end);
    setMessage("Re-cutting…");
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "nudge", startOffset: start, endOffset: end }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(data.error || "Could not nudge.");
    else {
      setStartOffset(data.startOffset);
      setEndOffset(data.endOffset);
      window.setTimeout(async () => {
        const fresh = await fetch(`/api/clips/${clip.id}`);
        if (fresh.ok) setClip((await fresh.json()).clip);
        setMessage("");
      }, 1200);
    }
  }

  async function act(action: string) {
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setMessage(data.error || "Could not do that.");
      return;
    }
    if (action === "review") router.push("/app/clips?tab=approved");
    if (action === "cancel") router.push("/app/clips");
    if (action === "accept") setMessage("Cutting the suggested score…");
  }

  return (
    <main className="page">
      <a href="/app/clips">Raw clips</a>
      <button className="text-btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("pancake-help", { detail: { clipId: clip.id, gameId: clip.gameId, playId: clip.id } }))}>Get help</button>
      <h1>Set {clip.setNumber} · {clip.scoreFor}–{clip.scoreAgainst}</h1>
      <p className="sub">{actionLabel(clip.actionLabel)} · {clip.stage === "suggested" ? "Check the score" : "Raw"}</p>
      {clip.matchNote ? <p className="banner">{clip.matchNote}</p> : null}
      {message ? <p className="note">{message}</p> : null}
      {clip.rawUrl ? <video key={clip.rawUrl} src={clip.rawUrl} controls playsInline style={{ width: "100%", borderRadius: 16 }} /> : null}
      {clip.stage === "suggested" || clip.status === "suggested" ? (
        <button className="btn btn-court btn-block" type="button" onClick={() => act("accept")}>
          {clip.matchKind === "previous" ? `Yes, use ${clip.matchedFor}–${clip.matchedAgainst}` : `Use ${clip.matchedFor}–${clip.matchedAgainst}`}
        </button>
      ) : (
        <section className="card">
          <h2>Nudge</h2>
          <p className="note">5 second steps. Up to 2 minutes before or after the score.</p>
          <p><b>Start:</b> {formatOffset(startOffset)}</p>
          <div className="stepper">
            <button type="button" onClick={() => nudge(startOffset - 5, endOffset)} disabled={startOffset <= -120}>−5s</button>
            <button type="button" onClick={() => nudge(startOffset + 5, endOffset)} disabled={startOffset >= 120 || startOffset + 5 >= endOffset}>+5s</button>
          </div>
          <p><b>End:</b> {formatOffset(endOffset)}</p>
          <div className="stepper">
            <button type="button" onClick={() => nudge(startOffset, endOffset - 5)} disabled={endOffset <= -120 || endOffset - 5 <= startOffset}>−5s</button>
            <button type="button" onClick={() => nudge(startOffset, endOffset + 5)} disabled={endOffset >= 120}>+5s</button>
          </div>
        </section>
      )}
      {clip.status === "ready" ? (
        <>
          <button className="btn btn-court btn-block" type="button" onClick={() => fetch(`/api/clips/${clip.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "review", decision: "approved" }) }).then(() => router.push("/app/clips?tab=approved"))}>Approve</button>
          <button className="btn btn-danger btn-block" type="button" style={{ marginTop: 8 }} onClick={() => fetch(`/api/clips/${clip.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "review", decision: "rejected" }) }).then(() => router.push("/app/clips"))}>Reject</button>
        </>
      ) : null}
    </main>
  );
}
