"use client";

import { useState } from "react";
import { SHARE_GATE_COPY, shareAllowed } from "@/lib/share-gate";
import type { ClipActivityDTO } from "@/lib/types";

export function ShareClip({
  src,
  fileName,
  link,
  recordPath,
  onRecorded,
}: {
  src: string;
  fileName: string;
  link: string;
  recordPath: string;
  onRecorded?: (activity: ClipActivityDTO) => void;
}) {
  const [gate, setGate] = useState(false);
  const [note, setNote] = useState("");

  async function record() {
    const response = await fetch(recordPath, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "activity", kind: "shared" }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.activity) onRecorded?.(data.activity);
  }

  async function shareNow() {
    if (!shareAllowed(true)) return;
    setGate(false);
    setNote("");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Could not fetch the clip.");
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: "video/mp4" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
        await record();
        return;
      }
      if (typeof navigator.share === "function") {
        await navigator.share({ title: fileName, url: link });
        await record();
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    setNote("This phone can't open the share sheet. Use Save to phone.");
  }

  return (
    <div className="share-clip">
      <button className="btn btn-ghost btn-block" type="button" onClick={() => setGate(true)}>Share</button>
      {note ? <p className="note">{note}</p> : null}
      {gate ? (
        <div className="confirm-pop" role="dialog" aria-label="Before you share">
          <p>Before you share</p>
          <p className="note">{SHARE_GATE_COPY}</p>
          <button className="btn btn-court btn-block" type="button" onClick={() => void shareNow()}>Share</button>
          <button className="btn btn-ghost btn-block" type="button" onClick={() => setGate(false)}>Cancel</button>
        </div>
      ) : null}
    </div>
  );
}
