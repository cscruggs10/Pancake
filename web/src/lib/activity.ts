import { firstName } from "./names";

export const ACTIVITY_KINDS = ["saved", "posted", "shared", "downloaded"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

const PLATFORMS = ["instagram", "tiktok", "facebook", "x", "youtube"] as const;

const SHORT: Record<string, string> = {
  instagram: "IG",
  tiktok: "TikTok",
  facebook: "Facebook",
  x: "X",
  youtube: "YouTube",
};

const LONG: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  x: "X",
  youtube: "YouTube",
};

export function activityKind(value: unknown): ActivityKind | null {
  return ACTIVITY_KINDS.includes(value as ActivityKind) ? (value as ActivityKind) : null;
}

export function activityPlatform(value: unknown): string | null {
  const id = String(value || "");
  return PLATFORMS.includes(id as (typeof PLATFORMS)[number]) ? id : null;
}

export function actorFirstName(name: string | null | undefined) {
  return firstName(name) || "Family";
}

export function activityBadges(events: { kind: string; platform: string | null }[]) {
  const badges: string[] = [];
  if (events.some((event) => event.kind === "saved")) badges.push("Saved");
  const posted = new Set(events.filter((event) => event.kind === "posted").map((event) => event.platform));
  const named = PLATFORMS.filter((id) => posted.has(id));
  if (named.length) {
    for (const id of named) badges.push(`Posted to ${SHORT[id]}`);
  } else if (posted.size) {
    badges.push("Posted");
  }
  if (events.some((event) => event.kind === "shared")) badges.push("Shared");
  if (events.some((event) => event.kind === "downloaded")) badges.push("Downloaded");
  return badges;
}

export function activityPhrase(event: { kind: string; platform: string | null }) {
  if (event.kind === "saved") return "Saved to phone";
  if (event.kind === "shared") return "Shared";
  if (event.kind === "downloaded") return "Downloaded";
  if (event.kind === "posted") {
    const name = event.platform ? LONG[event.platform] : "";
    return name ? `Posted to ${name}` : "Posted";
  }
  return "Updated";
}

export function formatActivityWhen(iso: string, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return time;
  const day = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${day} · ${time}`;
}
