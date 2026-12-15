"use client";

import { useState } from "react";
import { phoneFileName } from "@/lib/constants";
import type { ClipDTO } from "@/lib/types";

export function SaveToPhone({ clip, postHref }: { clip: ClipDTO; postHref?: string }) {
  const [note, setNote] = useState("");
  const fileName = phoneFileName(clip);
  const src = clip.rawUrl || clip.editUrl;
  const downloadUrl = clip.downloadUrl || src || "";

  async function save() {
    setNote("");
    if (!src) return;
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Could not fetch the clip.");
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: "video/mp4" });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        setNote("Tap Save Video to put it in Photos.");
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = fileName;
    link.click();
  }

  return (
    <div className="save-phone">
      <div className="action-row">
        {postHref ? <a className="btn btn-court btn-block" href={postHref}>Post</a> : null}
        <button className="btn btn-primary btn-block" type="button" onClick={() => void save()}>Save to phone</button>
      </div>
      <a className="save-fallback" href={downloadUrl} download={fileName}>Download the mp4</a>
      {note ? <p className="note">{note}</p> : <p className="note">Tap Save Video to put it in Photos.</p>}
    </div>
  );
}
