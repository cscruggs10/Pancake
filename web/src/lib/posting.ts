import { providerEnabled, PROVIDERS, type ProviderId } from "./constants";

export type PostResult = {
  provider: ProviderId;
  status: "posted" | "manual" | "failed";
  detail: string;
};

const STUBS: Record<ProviderId, string> = {
  instagram:
    "Instagram auto-post needs a Meta app, a Creator or Business account linked to a Facebook Page, and App Review for instagram_content_publish. Until then, download the clip or use the share sheet.",
  tiktok:
    "TikTok auto-post needs the Content Posting API and a passed app audit. Until then, download the clip or use the share sheet.",
  facebook:
    "Facebook auto-post needs a Meta app with pages_manage_posts and App Review. Until then, download the clip or use the share sheet.",
  x: "X auto-post needs OAuth 2.0 with tweet.write and paid media upload access. Until then, download the clip or use the share sheet.",
  youtube:
    "YouTube Shorts can post through the YouTube Data API once SOCIAL_YOUTUBE_ENABLED is true and the OAuth client is set. Until then, download the clip or use the share sheet.",
};

export function providerList() {
  return PROVIDERS.map((provider) => ({
    id: provider.id,
    label: provider.label,
    enabled: providerEnabled(provider.id),
    note: STUBS[provider.id],
  }));
}

export function connectProvider(id: ProviderId, state: string) {
  if (!providerEnabled(id)) {
    return { mode: "stub" as const, message: STUBS[id] };
  }
  if (id === "youtube") {
    const client = process.env.YOUTUBE_CLIENT_ID;
    const redirect = process.env.YOUTUBE_REDIRECT_URI;
    if (!client || !redirect) {
      return { mode: "stub" as const, message: "Set YOUTUBE_CLIENT_ID and YOUTUBE_REDIRECT_URI to connect YouTube." };
    }
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", client);
    url.searchParams.set("redirect_uri", redirect);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("scope", "https://www.googleapis.com/auth/youtube.upload");
    url.searchParams.set("state", state);
    return { mode: "redirect" as const, url: url.toString() };
  }
  return { mode: "stub" as const, message: STUBS[id] };
}

export async function postToProvider(id: ProviderId, title: string): Promise<PostResult> {
  if (!providerEnabled(id) || id !== "youtube") {
    return { provider: id, status: "manual", detail: STUBS[id] };
  }
  // The upload itself runs only when an account has a real OAuth token.
  // Callers check the token before getting here and pass the file bytes.
  return {
    provider: id,
    status: "manual",
    detail: `YouTube is enabled, but this clip still needs a connected channel before Pancake can upload “${title}”.`,
  };
}

export async function uploadYouTubeShort(accessToken: string, bytes: Buffer, title: string) {
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": "video/mp4",
      "X-Upload-Content-Length": String(bytes.length),
    },
    body: JSON.stringify({
      snippet: { title: title.slice(0, 100), description: "Made with Pancake", categoryId: "17" },
      status: { privacyStatus: "private", selfDeclaredMadeForKids: false },
    }),
  });
  if (!init.ok) throw new Error((await init.text()).slice(0, 400) || "YouTube refused the upload");
  const location = init.headers.get("location");
  if (!location) throw new Error("YouTube did not return an upload URL");
  const put = await fetch(location, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4" },
    body: new Uint8Array(bytes),
  });
  if (!put.ok) throw new Error((await put.text()).slice(0, 400) || "YouTube upload failed");
  const data = (await put.json()) as { id?: string };
  if (!data.id) throw new Error("YouTube did not return a video id");
  return `https://www.youtube.com/watch?v=${data.id}`;
}

export async function youtubeExchange(code: string) {
  const body = new URLSearchParams({
    code,
    client_id: process.env.YOUTUBE_CLIENT_ID || "",
    client_secret: process.env.YOUTUBE_CLIENT_SECRET || "",
    redirect_uri: process.env.YOUTUBE_REDIRECT_URI || "",
    grant_type: "authorization_code",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text.slice(0, 400) || "YouTube token exchange failed");
  }
  return (await response.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };
}
