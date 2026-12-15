"use client";

import { useMemo, useState } from "react";
import type { ClipDTO } from "@/lib/types";
import { withFrameHint } from "./ClipMedia";

type Frame = { t: number; x: number; preset: string };

function presetX(preset: string, width: number, crop: number) {
  if (preset === "left") return crop / 2;
  if (preset === "right") return width - crop / 2;
  return width / 2;
}

export default function VerticalEditor({ clip, videoWidth, upscaleEnabled = false }: { clip: ClipDTO; videoWidth: number; upscaleEnabled?: boolean }) {
  const width = videoWidth || 1920;
  const crop = Math.round(810 * (width / 1920));
  const start = clip.startSec ?? 0;
  const end = clip.endSec ?? start + 4;
  const [frames, setFrames] = useState<Frame[]>([
    { t: start, x: width / 2, preset: "center" },
    { t: (start + end) / 2, x: width / 2, preset: "center" },
    { t: end, x: width / 2, preset: "center" },
  ]);
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState("");
  const [upscale, setUpscale] = useState(false);
  const current = frames[selected];
  const leftPct = ((current.x - crop / 2) / width) * 100;
  const widthPct = (crop / width) * 100;

  const outputs = useMemo(() => clip.outputs, [clip.outputs]);

  function setPreset(preset: string) {
    setFrames((rows) => rows.map((row, index) => index === selected ? { ...row, preset, x: presetX(preset, width, crop) } : row));
  }

  async function render(hd: boolean) {
    setMessage(hd ? "HD upscale is queued. On a CPU this often takes 15–20 minutes." : "Vertical render queued.");
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "vertical", keyframes: frames, upscale: hd }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setMessage(data.error || "Could not start the render.");
  }

  function drag(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    const x = Math.max(crop / 2, Math.min(width - crop / 2, ratio * width));
    setFrames((rows) => rows.map((row, index) => index === selected ? { ...row, x, preset: "custom" } : row));
  }

  return (
    <main className="page">
      <a href={`/app/clips/${clip.id}`}>Back to the clip</a>
      <h1>Vertical</h1>
      <p className="sub">9:16, 1080×1920. Drag the window, or pick left, center, or right for each keyframe. About 810 pixels of the source follow the play, over a lightened blur, with one score strip at the bottom.</p>
      {clip.rawUrl ? (
        <div className="video-wrap" onPointerDown={drag} onPointerMove={(event) => event.buttons === 1 && drag(event)}>
          <video className="clip-player" src={withFrameHint(clip.rawUrl)} poster={clip.posterUrl || clip.thumbUrl || undefined} controls playsInline preload="metadata" />
          <div className="crop-box" style={{ left: `${leftPct}%`, width: `${widthPct}%` }} />
        </div>
      ) : null}
      <div className="chips" style={{ marginTop: 10 }}>
        {frames.map((frame, index) => (
          <button key={frame.t} type="button" className={index === selected ? "chip on" : "chip"} onClick={() => setSelected(index)}>
            {index === 0 ? "Start" : index === frames.length - 1 ? "End" : "Middle"}
          </button>
        ))}
      </div>
      <div className="chips">
        {["left", "center", "right"].map((preset) => (
          <button key={preset} type="button" className={current.preset === preset ? "chip on" : "chip"} onClick={() => setPreset(preset)}>{preset}</button>
        ))}
      </div>
      <label className="field">
        <span>Fine tune</span>
        <input type="range" min={crop / 2} max={width - crop / 2} value={current.x} onChange={(event) => setFrames((rows) => rows.map((row, index) => index === selected ? { ...row, x: Number(event.target.value), preset: "custom" } : row))} />
      </label>
      {message ? <p className="banner">{message}</p> : null}
      <button className="btn btn-primary btn-block" type="button" onClick={() => render(false)}>Render vertical</button>
      {upscaleEnabled ? (
        <>
          <label className="field">
            <span><input type="checkbox" checked={upscale} onChange={(event) => setUpscale(event.target.checked)} /> HD upscale with the local Real-ESRGAN model</span>
          </label>
          <button className="btn btn-ghost btn-block" type="button" disabled={!upscale} onClick={() => render(true)}>Queue HD upscale</button>
        </>
      ) : <p className="note">HD upscale runs only after you approve a clip, and only on a plan that includes it.</p>}
      {outputs.map((output) => (
        <p key={output.id} className="note">{output.kind} · {output.status} {output.progress ? `${output.progress}%` : ""} {output.error || ""} {output.url ? <a href={output.url}>Download</a> : null}</p>
      ))}
      <p className="note">For Google Drive, open the clip and export a .mov after a render finishes. Drive previews were failing on .mp4.</p>
    </main>
  );
}
