export const ACTIONS = ["kill", "block", "dig", "serve", "ace", "set", "other"] as const;
export type ActionLabel = (typeof ACTIONS)[number];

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
    case "failed":
      return "Failed";
    default:
      return status;
  }
}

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

export function safeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "clip";
}
