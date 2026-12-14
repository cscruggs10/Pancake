"use client";

import { actionLabel } from "@/lib/constants";
import type { ClipDTO } from "@/lib/types";
import { PancakeBot } from "./PancakeBot";

const STAGE_LABEL: Record<string, string> = {
  raw: "Raw",
  suggested: "Check the score",
  approved: "Approved",
  editing: "Editing",
  ready_to_post: "Ready to post",
  posted: "Posted",
  rejected: "Rejected",
};

export function isRawClip(clip: ClipDTO) {
  return ["raw", "suggested", "logged"].includes(clip.stage) && ["ready", "suggested", "rendering", "queued", "failed", "logged"].includes(clip.status) && clip.stage !== "rejected" && !["approved", "editing", "ready_to_post", "posted"].includes(clip.stage);
}

export function isApprovedClip(clip: ClipDTO) {
  return ["approved", "editing", "ready_to_post", "posted"].includes(clip.stage);
}

export function ClipLists({ clips, tab }: { clips: (ClipDTO & { playerName?: string })[]; tab: "raw" | "approved" }) {
  const rows = clips.filter((clip) => (tab === "raw" ? ["raw", "suggested"].includes(clip.stage) || (clip.status === "rendering" && clip.stage === "raw") : isApprovedClip(clip)));
  return (
    <main className="page">
      <h1>Clips</h1>
      <div className="tabs-inline">
        <a className={tab === "raw" ? "on" : ""} href="/app/clips">Raw</a>
        <a className={tab === "approved" ? "on" : ""} href="/app/clips?tab=approved">Approved</a>
      </div>
      {rows.length === 0 ? (
        <section className="card">
          <PancakeBot mood="idle" />
          <p className="note">{tab === "raw" ? "No raw clips yet. Log a game, add the link, and Pancake will fill this list." : "No approved clips yet. Approve a raw clip and it lands here."}</p>
        </section>
      ) : null}
      {rows.map((clip) => (
        <a className="card" key={clip.id} href={tab === "approved" ? `/app/clips/${clip.id}` : `/app/clips/${clip.id}`} style={{ display: "block", textDecoration: "none" }}>
          <b>{clip.playerName} · Set {clip.setNumber} · {clip.scoreFor}–{clip.scoreAgainst} · {actionLabel(clip.actionLabel)}</b>
          <p className="note">{STAGE_LABEL[clip.stage] || clip.statusLabel}</p>
        </a>
      ))}
    </main>
  );
}

export function ApprovedActions({ clip }: { clip: ClipDTO }) {
  return (
    <main className="page">
      <a href="/app/clips?tab=approved">Approved</a>
      <h1>Set {clip.setNumber} · {clip.scoreFor}–{clip.scoreAgainst}</h1>
      <p className="sub">{actionLabel(clip.actionLabel)} · {STAGE_LABEL[clip.stage] || clip.stage}</p>
      {clip.editUrl || clip.rawUrl ? <video src={clip.editUrl || clip.rawUrl || ""} controls playsInline style={{ width: "100%", borderRadius: 16 }} /> : null}
      <button className="text-btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("pancake-help", { detail: { clipId: clip.id, gameId: clip.gameId, playId: clip.id } }))}>Get help</button>
      <a className="btn btn-court btn-block" href={`/app/post?clip=${clip.id}&version=raw`}>Post raw</a>
      <a className="btn btn-primary btn-block" style={{ marginTop: 8 }} href={`/app/clips/${clip.id}/edit`}>Edit</a>
    </main>
  );
}
