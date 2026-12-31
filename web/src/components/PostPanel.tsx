"use client";

import { useState } from "react";
import { PROVIDERS, actionLabel } from "@/lib/constants";
import { SHARE_GATE_COPY, shareAllowed } from "@/lib/share-gate";
import type { ClipDTO } from "@/lib/types";
import { ClipPlayer } from "./ClipMedia";

export function PostPanel({ clip, version, recordPath }: { clip: ClipDTO | null; version: "raw" | "edit"; recordPath?: string }) {
  if (!clip) {
    return (
      <main className="page">
        <h1>Post</h1>
        <section className="card"><p className="note">Nothing is ready to post. Approve a clip, then choose Post raw or save an edit.</p></section>
      </main>
    );
  }
  return <Poster clip={clip} version={version} recordPath={recordPath} />;
}

function Poster({ clip, version, recordPath }: { clip: ClipDTO; version: "raw" | "edit"; recordPath?: string }) {
  const [providers, setProviders] = useState<string[]>(["instagram"]);
  const [message, setMessage] = useState("");
  const [gate, setGate] = useState(false);
  const url = version === "edit" && clip.editUrl ? clip.editUrl : clip.rawUrl;
  const stage = clip.stage === "posted" ? "Posted" : clip.stage === "editing" ? "Editing" : "Ready to post";

  async function record(kind: "shared" | "downloaded") {
    await fetch(recordPath || `/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "activity", kind }),
    });
  }

  async function share() {
    if (!url || !shareAllowed(true)) return;
    setGate(false);
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const file = new File([blob], clip.downloadName, { type: blob.type || "video/mp4" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Pancake" });
        await record("shared");
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = clip.downloadName;
    link.click();
    await record("downloaded");
  }

  async function post() {
    const endpoint = recordPath || `/api/clips/${clip.id}`;
    if (!recordPath) {
      await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "posts", targets: [{ targetKey: version === "edit" ? "edit" : "raw", providers }] }),
      });
    }
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "posted", providers }),
    });
    const data = await response.json().catch(() => ({}));
    setMessage(data.results?.[0]?.detail || (response.ok ? "Posted. Nothing went out until you tapped." : data.error || "Could not post."));
  }

  return (
    <main className="page">
      <h1>Post</h1>
      <p className="sub">{actionLabel(clip.actionLabel)} · Set {clip.setNumber} · {clip.scoreFor}–{clip.scoreAgainst} · {stage}</p>
      {url ? <ClipPlayer src={url} poster={clip.posterUrl || clip.thumbUrl} /> : <p className="banner">Pancake is still finishing this version.</p>}
      <div className="chips">
        {PROVIDERS.map((provider) => (
          <button key={provider.id} type="button" className={providers.includes(provider.id) ? "chip on" : "chip"} onClick={() => setProviders((current) => current.includes(provider.id) ? current.filter((item) => item !== provider.id) : [...current, provider.id])}>{provider.label}</button>
        ))}
      </div>
      <button className="btn btn-ghost btn-block" type="button" onClick={() => setGate(true)}>Download or share</button>
      {gate ? (
        <div className="confirm-pop" role="dialog" aria-label="Before you share">
          <p>Before you share</p>
          <p className="note">{SHARE_GATE_COPY}</p>
          <button className="btn btn-court btn-block" type="button" onClick={() => void share()}>Share</button>
          <button className="btn btn-ghost btn-block" type="button" onClick={() => setGate(false)}>Cancel</button>
        </div>
      ) : null}
      <button className="btn btn-court btn-block" type="button" style={{ marginTop: 8 }} onClick={post}>Post</button>
      {message ? <p className="banner">{message}</p> : null}
      <p className="note">Auto-post stays off until a platform is switched on. This tap never stores a social password.</p>
    </main>
  );
}
