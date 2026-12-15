"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DELETE_PLAY_CONFIRM } from "@/lib/constants";
import type { ClipActivityDTO, ClipDTO, EditDTO } from "@/lib/types";
import { ActivityBadges, ActivityTimeline } from "./ActivityView";
import { ClipPlayer, ClipThumb } from "./ClipMedia";
import { DeleteConfirm } from "./DeleteConfirm";
import { SaveToPhone } from "./SaveToPhone";
import { PancakeBot } from "./PancakeBot";
import { ClipTabs } from "./ClipTabs";
import { PlayHeading } from "./PlayHeading";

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
  const router = useRouter();
  const [confirming, setConfirming] = useState<ClipDTO | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [stages, setStages] = useState<Record<string, string>>({});
  const [approving, setApproving] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, ClipActivityDTO[]>>({});
  function eventsFor(clip: ClipDTO) {
    return [...(clip.activities || []), ...(extra[clip.id] || [])];
  }
  function onRecorded(clipId: string, activity: ClipActivityDTO) {
    setExtra((current) => ({ ...current, [clipId]: [...(current[clipId] || []), activity] }));
  }
  function stageOf(clip: ClipDTO) {
    return stages[clip.id] || clip.stage;
  }
  const rows = clips.filter((clip) => {
    if (gone.includes(clip.id) || clip.stage === "rejected") return false;
    if (tab === "approved") return isApprovedClip(clip) || stageOf(clip) === "approved";
    return !isApprovedClip(clip);
  });

  async function approve(clip: ClipDTO) {
    setApproving(clip.id);
    const response = await fetch(`/api/clips/${clip.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "review", decision: "approved" }),
    });
    setApproving(null);
    if (response.ok) setStages((current) => ({ ...current, [clip.id]: "approved" }));
  }

  const needsReview = rows.filter((clip) => stageOf(clip) !== "approved" && clip.status === "ready");

  async function deletePlay(clip: ClipDTO) {
    const response = await fetch(`/api/clips/${clip.id}`, { method: "DELETE" });
    if (!response.ok) return;
    const params = new URLSearchParams({ add: "1", set: String(clip.setNumber), us: String(clip.scoreFor), them: String(clip.scoreAgainst), action: clip.actionLabel || "" });
    if (clip.note) params.set("note", clip.note);
    router.push(`/app/games/${clip.gameId}?${params}`);
  }

  return (
    <main className="page">
      <h1>Clips</h1>
      <ClipTabs tab={tab} />
      {rows.length === 0 ? (
        <section className="card">
          <PancakeBot mood="idle" />
          <p className="note">{tab === "raw" ? "No raw clips yet. Log a game, add the link, and Pancake will fill this list." : "No approved clips yet. Approve a raw clip and it lands here."}</p>
        </section>
      ) : null}
      {rows.map((clip) => {
        const stage = stageOf(clip);
        const approved = ["approved", "editing", "ready_to_post", "posted"].includes(stage);
        const reviewLabel = approved ? "Approved" : clip.status === "ready" ? "Needs review" : clip.statusLabel;
        return (
          <article className="card" key={clip.id}>
            <a href={`/app/clips/${clip.id}`} style={{ display: "block", textDecoration: "none" }}>
              <ClipThumb clip={clip} />
              <PlayHeading play={clip} />
              {clip.note ? <p className="note">{clip.note}</p> : null}
              {clip.playerName ? <p className="note">{clip.playerName}</p> : null}
              <p className={`status-pill ${approved ? "ready" : ""}`}>{reviewLabel}</p>
              {approved ? <ActivityBadges events={eventsFor(clip)} /> : null}
            </a>
            {clip.status === "ready" && !approved ? (
              <button className="btn btn-court btn-block" type="button" disabled={approving === clip.id} onClick={() => void approve(clip)}>Approve</button>
            ) : null}
            {approved ? <SaveToPhone clip={clip} postHref={`/app/post?clip=${clip.id}&version=raw`} onRecorded={(activity) => onRecorded(clip.id, activity)} /> : null}
            {approved ? <a className="text-btn" href={`/app/clips/${clip.id}/edit`}>Make an edit</a> : null}
            <button className="text-btn" type="button" onClick={() => router.push(`/app/games/${clip.gameId}?edit=${clip.clientId}`)}>Edit play</button>
            <button className="text-btn" type="button" onClick={() => setConfirming(clip)}>Delete</button>
          </article>
        );
      })}
      {tab === "raw" && needsReview.length > 1 ? (
        <button className="text-btn" type="button" onClick={() => { for (const clip of needsReview) void approve(clip); }}>Approve all that are ready</button>
      ) : null}
      {confirming ? <DeleteConfirm message={DELETE_PLAY_CONFIRM} onYes={() => { setGone((ids) => [...ids, confirming.id]); void deletePlay(confirming); }} onNo={() => setConfirming(null)} /> : null}
    </main>
  );
}

export function ApprovedActions({ clip, edits = [] }: { clip: ClipDTO; edits?: EditDTO[] }) {
  const [events, setEvents] = useState(clip.activities || []);
  return (
    <main className="page">
      <a href="/app/clips?tab=approved">Approved</a>
      <PlayHeading play={clip} as="h1" />
      {clip.note ? <p className="sub">{clip.note}</p> : null}
      <p className="sub">{STAGE_LABEL[clip.stage] || clip.stage}</p>
      <ActivityBadges events={events} />
      <ClipPlayer src={clip.rawUrl} poster={clip.posterUrl || clip.thumbUrl} />
      <ActivityTimeline events={events} />
      <section className="card">
        <p className="activity-title">Edits from this clip</p>
        {edits.length === 0 ? <p className="note">None yet. Make an edit when you want another version. This approved clip stays as it is.</p> : null}
        {edits.map((edit) => (
          <p key={edit.id} className="note">
            <a href="/app/clips?tab=edits">{edit.aspect === "vertical" ? "Vertical" : "16:9"} · {edit.durationSec.toFixed(1)}s · {edit.status === "ready" ? "Ready" : edit.status === "failed" ? "Failed" : "Rendering"}</a>
          </p>
        ))}
        <a className="btn btn-court btn-block" href={`/app/clips/${clip.id}/edit`}>Make an edit</a>
      </section>
      <button className="text-btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("pancake-help", { detail: { clipId: clip.id, gameId: clip.gameId, playId: clip.id } }))}>Get help</button>
      <SaveToPhone clip={clip} postHref={`/app/post?clip=${clip.id}&version=raw`} onRecorded={(activity) => setEvents((current) => [...current, activity])} />
      <a className="text-btn" href={`/app/games/${clip.gameId}?edit=${clip.clientId}`}>Edit play</a>
    </main>
  );
}
