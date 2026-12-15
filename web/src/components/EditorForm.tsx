"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ClipDTO } from "@/lib/types";
import { ClipPlayer } from "./ClipMedia";

export function EditorForm({ clip }: { clip: ClipDTO }) {
  const router = useRouter();
  const [aspect, setAspect] = useState(clip.editAspect === "wide" ? "wide" : "vertical");
  const [scoreStrip, setScoreStrip] = useState(clip.editScoreStrip !== false);
  const [framing, setFraming] = useState(clip.editFraming || "center");
  const [caption, setCaption] = useState(clip.editCaption || "");
  const [message, setMessage] = useState("");

  async function save() {
    setMessage("Pancake is saving the edit…");
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "edit", aspect, scoreStrip, framing, caption }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(data.error || "Could not save.");
    else router.push(`/app/post?clip=${clip.id}&version=edit`);
  }

  return (
    <main className="page">
      <a href={`/app/clips/${clip.id}`}>Back</a>
      <h1>Edit</h1>
      <p className="sub">Trim stays on the raw nudge. This pass picks the frame, the score strip, and a caption.</p>
      <ClipPlayer src={clip.rawUrl} poster={clip.posterUrl || clip.thumbUrl} />
      <section className="card">
        <div className="chips">
          <button type="button" className={aspect === "vertical" ? "chip on" : "chip"} onClick={() => setAspect("vertical")}>9:16</button>
          <button type="button" className={aspect === "wide" ? "chip on" : "chip"} onClick={() => setAspect("wide")}>16:9</button>
        </div>
        <div className="chips" style={{ marginTop: 8 }}>
          {["left", "center", "right"].map((item) => (
            <button key={item} type="button" className={framing === item ? "chip on" : "chip"} onClick={() => setFraming(item)}>{item}</button>
          ))}
        </div>
        <label className="field"><span><input type="checkbox" checked={scoreStrip} onChange={(event) => setScoreStrip(event.target.checked)} /> Score strip</span></label>
        <label className="field"><span>Caption</span><input value={caption} maxLength={80} onChange={(event) => setCaption(event.target.value)} placeholder="Set 2 kill" /></label>
        {message ? <p className="note">{message}</p> : null}
        <button className="btn btn-court btn-block" type="button" onClick={save}>Save edit</button>
      </section>
    </main>
  );
}
