export const ACTIONS = [
  { id: "kill", label: "Kill" },
  { id: "block", label: "Block" },
  { id: "dig", label: "Dig" },
  { id: "serve_ace", label: "Serve/Ace" },
  { id: "set", label: "Set" },
  { id: "pass", label: "Pass" },
  { id: "save", label: "Save/Pancake" },
  { id: "other", label: "Other" },
] as const;
export type ActionLabel = (typeof ACTIONS)[number]["id"];
export const ACTION_IDS: string[] = ACTIONS.map((action) => action.id);

export function actionLabel(id: string | null | undefined) {
  return ACTIONS.find((action) => action.id === id)?.label || (id ? id[0].toUpperCase() + id.slice(1) : "Play");
}

export function snapOffset(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-120, Math.min(120, Math.round(value / 5) * 5));
}

export function windowFromOffsets(moment: number, startOffset: number, endOffset: number, duration: number) {
  let startOff = snapOffset(startOffset);
  let endOff = snapOffset(endOffset);
  if (endOff <= startOff) endOff = Math.min(120, startOff + 5);
  const start = Math.max(0, moment + startOff);
  const end = Math.min(duration, Math.max(start + 0.4, moment + endOff));
  return { startOffset: startOff, endOffset: endOff, startSec: start, endSec: end };
}

export const POSITIONS = ["Opposite", "Outside", "Middle", "Setter", "Libero", "DS"] as const;

export const PROVIDERS = [
  { id: "instagram", label: "Instagram", env: "SOCIAL_INSTAGRAM_ENABLED" },
  { id: "tiktok", label: "TikTok", env: "SOCIAL_TIKTOK_ENABLED" },
  { id: "facebook", label: "Facebook", env: "SOCIAL_FACEBOOK_ENABLED" },
  { id: "x", label: "X", env: "SOCIAL_X_ENABLED" },
  { id: "youtube", label: "YouTube", env: "SOCIAL_YOUTUBE_ENABLED" },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]["id"];

export function providerEnabled(id: string) {
  const row = PROVIDERS.find((item) => item.id === id);
  if (!row) return false;
  return process.env[row.env] === "true";
}

export function statusLabel(status: string) {
  switch (status) {
    case "logging":
      return "Logging plays";
    case "submitted":
      return "Submitted";
    case "retrieving":
      return "Retrieving video";
    case "preparing":
      return "Preparing";
    case "ready":
      return "Ready";
    case "finished":
      return "Finished";
    case "failed":
      return "Failed";
    default:
      return status;
  }
}

export function canDeletePlay(_clip?: { status: string; rawUrl?: string | null }) {
  return true;
}

export const DELETE_PLAY_CONFIRM = "Delete this clip and play? You can add the right play after.";

export function clipStatusLabel(status: string) {
  switch (status) {
    case "logged":
      return "Logged";
    case "queued":
    case "finding":
    case "rendering":
      return "Making clip";
    case "suggested":
      return "Check the score";
    case "ready":
      return "Ready to review";
    case "failed":
      return "Failed";
    case "not_found":
      return "Not found yet";
    case "cancelled":
      return "Removed";
    default:
      return status;
  }
}

export function youtubeId(url: string) {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return parsed.pathname.split("/").filter(Boolean)[0] || null;
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      if (parsed.pathname.startsWith("/shorts/")) return parsed.pathname.split("/")[2] || null;
      if (parsed.pathname.startsWith("/live/")) return parsed.pathname.split("/")[2] || null;
      return parsed.searchParams.get("v");
    }
  } catch {
    return null;
  }
  return null;
}

export function phoneFileName(clip: { setNumber: number; scoreFor: number; scoreAgainst: number; actionLabel: string | null }) {
  return `Set ${clip.setNumber} ${clip.scoreFor}-${clip.scoreAgainst} ${actionLabel(clip.actionLabel)}.mp4`;
}

export function safeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "clip";
}
