"use client";

import { useEffect, useRef, useState } from "react";
import { resizeBox, type BoxHandle, type ScoreBox } from "@/lib/score-box";
import type { GameDTO } from "@/lib/types";

const HANDLES: { id: BoxHandle; label: string }[] = [
  { id: "nw", label: "Resize from the top left" },
  { id: "n", label: "Resize from the top" },
  { id: "ne", label: "Resize from the top right" },
  { id: "e", label: "Resize from the right" },
  { id: "se", label: "Resize from the bottom right" },
  { id: "s", label: "Resize from the bottom" },
  { id: "sw", label: "Resize from the bottom left" },
  { id: "w", label: "Resize from the left" },
];

export function ScoreboardMark({
  game,
  box,
  setBox,
  onError,
}: {
  game: GameDTO;
  box: ScoreBox;
  setBox: (box: ScoreBox) => void;
  onError: (message: string) => void;
}) {
  const urls = game.previewUrls.length ? game.previewUrls : game.previewUrl ? [game.previewUrl] : [];
  const [index, setIndex] = useState(() => Math.max(0, Math.min(game.previewIndex || 0, Math.max(0, urls.length - 1))));
  const [grabbing, setGrabbing] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const count = urls.length;
  const seen = useRef(count);

  useEffect(() => {
    if (count === seen.current) return;
    seen.current = count;
    setIndex(Math.max(0, Math.min(game.previewIndex || 0, count - 1)));
    setGrabbing(false);
  }, [count, game.previewIndex]);

  const frame = urls[Math.max(0, Math.min(index, urls.length - 1))] || game.previewUrl || undefined;
  const [frameSize, setFrameSize] = useState({ width: game.width || 1920, height: game.height || 1080 });

  function point(event: { clientX: number; clientY: number }) {
    const image = stageRef.current?.querySelector("img");
    if (!image || !image.naturalWidth || !image.naturalHeight) return null;
    const rect = image.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * image.naturalWidth,
      y: ((event.clientY - rect.top) / rect.height) * image.naturalHeight,
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  }

  function begin(event: React.PointerEvent, handle: BoxHandle) {
    event.preventDefault();
    event.stopPropagation();
    const origin = point(event);
    if (!origin) return;
    const start = box;
    const move = (ev: PointerEvent) => {
      const next = point(ev);
      if (!next) return;
      setBox(resizeBox(start, handle, next.x - origin.x, next.y - origin.y, next.width, next.height));
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  async function later() {
    if (index < urls.length - 1) {
      setIndex(index + 1);
      return;
    }
    if (urls.length > 1) return;
    onError("");
    setGrabbing(true);
    const response = await fetch(`/api/games/${game.id}/previews`, { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setGrabbing(false);
      onError(data.error || "Could not grab another frame.");
    }
  }

  return (
    <>
      {grabbing ? <p className="banner">Pancake is grabbing frames from later in the game.</p> : null}
      <div className="box-stage" ref={stageRef}>
        <img
          src={frame}
          alt="A frame from the game, used to mark the scoreboard"
          onLoad={(event) => setFrameSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
        />
        <div
          className="draw-box"
          role="group"
          aria-label="Scoreboard box"
          style={{
            left: `${(box.x / frameSize.width) * 100}%`,
            top: `${(box.y / frameSize.height) * 100}%`,
            width: `${(box.w / frameSize.width) * 100}%`,
            height: `${(box.h / frameSize.height) * 100}%`,
          }}
          onPointerDown={(event) => begin(event, "move")}
        >
          {HANDLES.map((handle) => (
            <button
              key={handle.id}
              type="button"
              className={`draw-handle draw-handle-${handle.id}`}
              aria-label={handle.label}
              onPointerDown={(event) => begin(event, handle.id)}
            />
          ))}
        </div>
      </div>
      <div className="frame-nav">
        <button className="btn btn-ghost" type="button" onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index <= 0}>Earlier</button>
        <span>{urls.length > 1 ? `Frame ${index + 1} of ${urls.length}` : "One frame"}</span>
        <button className="btn btn-ghost" type="button" onClick={later} disabled={urls.length > 1 && index >= urls.length - 1}>Later</button>
      </div>
    </>
  );
}
