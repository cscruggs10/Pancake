"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DELETE_PLAY_CONFIRM } from "@/lib/constants";
import { clipBucket, clipsHref, type GameChip } from "@/lib/game-filter";
import type { ClipActivityDTO, ClipDTO, EditDTO } from "@/lib/types";
import { ActivityBadges, ActivityTimeline } from "./ActivityView";
import { ClipPlayer, ClipThumb } from "./ClipMedia";
import { DeleteConfirm } from "./DeleteConfirm";
import { SaveToPhone } from "./SaveToPhone";
import { PancakeBot } from "./PancakeBot";
import { ClipTabs } from "./ClipTabs";
import { JobProgress } from "./JobProgress";
import { PlayHeading } from "./PlayHeading";
import { BatchShareBar, SelectCheck } from "./BatchShare";

const STAGE_LABEL: Record<string, string> = {
  raw: "Raw",
  suggested: "Check the score",
  approved: "Approved",
  editing: "Editing",
  ready_to_post: "Approved",
  posted: "Approved",
  rejected: "Rejected",
};

export function isRawClip(clip: ClipDTO) {
  return ["raw", "suggested", "logged"].includes(clip.stage) && ["ready", "suggested", "rendering", "queued", "failed", "logged"].includes(clip.status) && clip.stage !== "rejected" && !["approved", "editing", "ready_to_post", "posted"].includes(clip.stage);
}

export function isApprovedClip(clip: ClipDTO) {
  return ["approved", "editing", "ready_to_post", "posted"].includes(clip.stage);
}

export function ClipLists({ clips, tab, games = [], grouped = false, embedded = false }: { clips: (ClipDTO & { playerName?: string })[]; tab: "raw" | "approved"; games?: GameChip[]; grouped?: boolean; embedded?: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState<ClipDTO | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [stages, setStages] = useState<Record<string, string>>({});
  const [approving, setApproving] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, ClipActivityDTO[]>>({});
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
    if (gone.includes(clip.id)) return false;
    const bucket = stageOf(clip) === "approved" ? "approved" : clipBucket({ stage: stageOf(clip) });
    if (!bucket) return false;
    return tab === "approved" ? bucket === "approved" : bucket === "raw";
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

  const groups = grouped
    ? games.map((game) => ({ label: game.label, items: rows.filter((clip) => clip.gameId === game.id) })).filter((group) => group.items.length)
    : [{ label: null as string | null, items: rows }];
  const shareItems = tab === "approved"
    ? rows.filter((clip) => clip.rawUrl).map((clip) => ({
        id: clip.id,
        setNumber: clip.setNumber,
        scoreFor: clip.scoreFor,
        scoreAgainst: clip.scoreAgainst,
        actionLabel: clip.actionLabel,
        src: clip.rawUrl!,
        recordPath: `/api/clips/${clip.id}`,
      }))
    : [];

  const body = (
    <>
      {tab === "approved" && shareItems.length ? (
        <BatchShareBar
          items={shareItems}
          selecting={selecting}
          selectedIds={selectedIds}
          onToggleSelect={() => { setSelecting((on) => !on); setSelectedIds([]); }}
          onSelectAll={() => setSelectedIds(shareItems.map((item) => item.id))}
          onClear={() => setSelectedIds([])}
          onRecorded={(id, activity) => onRecorded(id, activity)}
        />
      ) : null}
      {rows.length === 0 ? (
        <section className="card">
          <PancakeBot mood="idle" />
          <p className="note">{tab === "raw" ? "No raw clips yet. Log a game, add the link, and Pancake will fill this list." : "No approved clips yet. Approve a raw clip and it lands here."}</p>
        </section>
      ) : null}
      {groups.map((group) => (
        <div key={group.label || "clips"}>
          {group.label ? <h2 className="game-head">{group.label}</h2> : null}
          {group.items.map((clip) => {
            const stage = stageOf(clip);
            const approved = ["approved", "editing", "ready_to_post", "posted"].includes(stage);
            const reviewLabel = approved ? "Approved" : clip.status === "ready" ? "Needs review" : clip.statusLabel;
            return (
              <article className="card" key={clip.id}>
                {selecting && tab === "approved" && clip.rawUrl ? (
                  <SelectCheck
                    checked={selectedIds.includes(clip.id)}
                    label={`Select set ${clip.setNumber}, ${clip.scoreFor}-${clip.scoreAgainst}`}
                    onChange={() => setSelectedIds((ids) => ids.includes(clip.id) ? ids.filter((id) => id !== clip.id) : [...ids, clip.id])}
                  />
                ) : null}
                <a href={`/app/clips/${clip.id}`} style={{ display: "block", textDecoration: "none" }}>
                  <ClipThumb clip={clip} />
                  <PlayHeading play={clip} />
                  {clip.note ? <p className="note">{clip.note}</p> : null}
                  {clip.playerName ? <p className="note">{clip.playerName}</p> : null}
                  <p className={`status-pill ${approved ? "ready" : ""}`}>{reviewLabel}</p>
                  {approved ? <ActivityBadges events={eventsFor(clip)} /> : null}
                </a>
                {approved ? null : <JobProgress clipId={clip.id} status={clip.status} work={clip.work} onRetried={() => router.refresh()} />}
                {clip.status === "ready" && !approved ? (
                  <button className="btn btn-court btn-block" type="button" disabled={approving === clip.id} onClick={() => void approve(clip)}>Approve</button>
                ) : null}
                {approved ? <SaveToPhone clip={clip} onRecorded={(activity) => onRecorded(clip.id, activity)} /> : null}
                {approved ? <a className="text-btn" href={`/app/clips/${clip.id}/edit`}>Make an edit</a> : null}
                <button className="text-btn" type="button" onClick={() => router.push(`/app/games/${clip.gameId}?edit=${clip.clientId}`)}>Edit play</button>
                <button className="text-btn" type="button" onClick={() => setConfirming(clip)}>Delete</button>
              </article>
            );
          })}
        </div>
      ))}
      {tab === "raw" && needsReview.length > 1 ? (
        <button className="text-btn" type="button" onClick={() => { for (const clip of needsReview) void approve(clip); }}>Approve all that are ready</button>
      ) : null}
      {confirming ? <DeleteConfirm message={DELETE_PLAY_CONFIRM} onYes={() => { setGone((ids) => [...ids, confirming.id]); void deletePlay(confirming); }} onNo={() => setConfirming(null)} /> : null}
    </>
  );
  if (embedded) return body;
  return (
    <main className="page">
      <h1>Clips</h1>
      <ClipTabs tab={tab} />
      {body}
    </main>
  );
}

export function ApprovedActions({ clip, edits = [] }: { clip: ClipDTO; edits?: EditDTO[] }) {
  const [events, setEvents] = useState(clip.activities || []);
  return (
    <main className="page">
      <a href={clipsHref("approved", clip.gameId)}>Approved</a>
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
            <a href={`${clipsHref("edits", clip.gameId)}#${edit.id}`}>{edit.aspect === "vertical" ? "Vertical" : "16:9"} · {edit.durationSec.toFixed(1)}s · {edit.status === "ready" ? "Ready" : edit.status === "failed" ? "Failed" : "Rendering"}</a>
          </p>
        ))}
        <a className="btn btn-court btn-block" href={`/app/clips/${clip.id}/edit`}>Make an edit</a>
      </section>
      <button className="text-btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("pancake-help", { detail: { clipId: clip.id, gameId: clip.gameId, playId: clip.id } }))}>Get help</button>
      <SaveToPhone clip={clip} onRecorded={(activity) => setEvents((current) => [...current, activity])} />
      <a className="text-btn" href={`/app/games/${clip.gameId}?edit=${clip.clientId}`}>Edit play</a>
    </main>
  );
}
