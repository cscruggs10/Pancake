"use client";

import { useMemo, useState } from "react";
import { shareFileName, splitShareBatches, stitchPrompt, type ShareClipRef } from "@/lib/batch-share";
import { SHARE_GATE_COPY, shareAllowed } from "@/lib/share-gate";
import type { ClipActivityDTO } from "@/lib/types";

type Prepared = ShareClipRef & { file: File };

export function BatchShareBar({
  items,
  selecting,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onClear,
  onRecorded,
}: {
  items: ShareClipRef[];
  selecting: boolean;
  selectedIds: string[];
  onToggleSelect: () => void;
  onSelectAll: () => void;
  onClear: () => void;
  onRecorded?: (id: string, activity: ClipActivityDTO) => void;
}) {
  const selected = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );
  const [phase, setPhase] = useState<"idle" | "fetching" | "gate" | "parts" | "fallback">("idle");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [batches, setBatches] = useState<Prepared[][]>([]);
  const [part, setPart] = useState(0);
  const [note, setNote] = useState("");
  const [gateFor, setGateFor] = useState<"share" | "part" | "fallback">("share");

  function canShareFiles(files: File[]) {
    if (typeof navigator.canShare !== "function") return false;
    try {
      return navigator.canShare({ files });
    } catch {
      return false;
    }
  }

  async function fetchSelected() {
    setPhase("fetching");
    setNote("");
    setProgress({ done: 0, total: selected.length });
    const prepared: Prepared[] = [];
    for (const [index, item] of selected.entries()) {
      const response = await fetch(item.src);
      if (!response.ok) throw new Error(`Could not fetch ${shareFileName(item, index)}.`);
      const blob = await response.blob();
      prepared.push({
        ...item,
        file: new File([blob], shareFileName(item, index), { type: blob.type || "video/mp4" }),
      });
      setProgress({ done: index + 1, total: selected.length });
    }
    return prepared;
  }

  async function beginShare() {
    if (!selected.length) return;
    try {
      const prepared = await fetchSelected();
      if (!canShareFiles(prepared.slice(0, 1).map((item) => item.file))) {
        setBatches([prepared]);
        setGateFor("fallback");
        setPhase("gate");
        return;
      }
      const next = splitShareBatches(
        prepared.map((item) => ({ ...item, size: item.file.size })),
        (batch) => canShareFiles(batch.map((item) => item.file)),
      ).map((batch) => batch.map((item) => prepared.find((row) => row.id === item.id)!));
      setBatches(next);
      setPart(0);
      setGateFor(next.length > 1 ? "part" : "share");
      setPhase("gate");
    } catch (error) {
      setPhase("idle");
      setNote("Could not fetch those clips. Try again.");
    }
  }

  async function record(item: Prepared) {
    const response = await fetch(item.recordPath, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "activity", kind: "shared" }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.activity) onRecorded?.(item.id, data.activity);
  }

  async function sharePart(index: number) {
    if (!shareAllowed(true)) return;
    const batch = batches[index] || [];
    setPhase("idle");
    const files = batch.map((item) => item.file);
    const text = stitchPrompt(batch);
    try {
      const payload = canShareFiles(files) && navigator.canShare?.({ files, text }) ? { files, text, title: "Pancake clips" } : { files, title: "Pancake clips" };
      if (!canShareFiles(files)) {
        await saveEach(batch);
        return;
      }
      await navigator.share(payload);
      for (const item of batch) await record(item);
      if (index + 1 < batches.length) {
        setPart(index + 1);
        setPhase("parts");
        setNote(`Shared part ${index + 1} of ${batches.length}.`);
      } else {
        setNote(batches.length > 1 ? `Shared part ${index + 1} of ${batches.length}.` : `Shared ${batch.length} clips.`);
        setBatches([]);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setPhase(batches.length > 1 ? "parts" : "idle");
        return;
      }
      setNote("This phone couldn't share that batch. Use Save to phone on each clip.");
    }
  }

  async function saveEach(batch: Prepared[]) {
    for (const item of batch) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(item.file);
      link.download = item.file.name;
      link.click();
      URL.revokeObjectURL(link.href);
      const response = await fetch(item.recordPath, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "activity", kind: "saved" }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.activity) onRecorded?.(item.id, data.activity);
    }
    setNote("Saved each clip to this phone. File sharing isn't available here.");
    setBatches([]);
  }

  const allSelected = items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  return (
    <>
      <div className="select-tools">
        <button className="text-btn" type="button" onClick={onToggleSelect}>{selecting ? "Done" : "Select"}</button>
        {selecting ? (
          <button className="text-btn" type="button" onClick={allSelected ? onClear : onSelectAll}>
            {allSelected ? "Clear" : "Select all"}
          </button>
        ) : null}
      </div>
      {note ? <p className="note">{note}</p> : null}
      {phase === "fetching" ? (
        <div className="share-progress" role="status">
          <div className="job-track" aria-hidden="true">
            <span style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 8}%` }} />
          </div>
          <p className="note">Fetching {progress.done} of {progress.total}</p>
        </div>
      ) : null}
      {selecting ? (
        <div className="share-bar">
          {phase === "parts" ? (
            <button className="btn btn-court btn-block" type="button" onClick={() => { setGateFor("part"); setPhase("gate"); }}>
              Share part {part + 1} of {batches.length}
            </button>
          ) : (
            <button className="btn btn-court btn-block" type="button" disabled={!selected.length || phase === "fetching"} onClick={() => void beginShare()}>
              Share {selected.length} clips
            </button>
          )}
        </div>
      ) : null}
      {phase === "gate" ? (
        <div className="confirm-pop" role="dialog" aria-label="Before you share">
          <p>Before you share</p>
          <p className="note">{SHARE_GATE_COPY}</p>
          <button
            className="btn btn-court btn-block"
            type="button"
            onClick={() => {
              if (gateFor === "fallback") {
                if (!shareAllowed(true)) return;
                setPhase("idle");
                void saveEach(batches[0] || []);
                return;
              }
              void sharePart(part);
            }}
          >
            Share
          </button>
          <button className="btn btn-ghost btn-block" type="button" onClick={() => setPhase(batches.length > 1 && part > 0 ? "parts" : "idle")}>Cancel</button>
        </div>
      ) : null}
    </>
  );
}

export function SelectCheck({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <label className="select-check">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}
