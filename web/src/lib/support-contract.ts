import { createHmac } from "crypto";

export const FALLBACK_REPLY = "Got it, Pancake is on it. You'll see a reply here.";
export const FALLBACK_AFTER_MS = 2 * 60 * 1000;

export type SupportSender = "user" | "pancake";

export type SupportNote = {
  id: string;
  sender: SupportSender;
  body: string;
  createdAt: string;
};

export function signPayload(secret: string, rawBody: string) {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function shouldSendFallback(messages: SupportNote[], now = Date.now()) {
  const last = messages[messages.length - 1];
  if (!last || last.sender !== "user") return false;
  if (last.body === FALLBACK_REPLY) return false;
  return now - new Date(last.createdAt).getTime() >= FALLBACK_AFTER_MS;
}

export type WebhookBody = {
  thread_id: string;
  message: { id: string; body: string; created_at: string; sender: "user" };
  user: { id: string; name: string };
  context: {
    game: Record<string, unknown> | null;
    play: Record<string, unknown> | null;
    clip: Record<string, unknown> | null;
    recentJobErrors: Array<Record<string, unknown>>;
  };
};

type FetchLike = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>;

export async function postSignedWebhook(
  url: string,
  secret: string,
  payload: WebhookBody,
  fetchImpl: FetchLike = fetch,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
) {
  const raw = JSON.stringify(payload);
  const signature = signPayload(secret, raw);
  const delays = [0, 400, 1200];
  let lastStatus = 0;
  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt]) await wait(delays[attempt]);
    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", "X-Pancake-Signature": signature },
        body: raw,
      });
      lastStatus = response.status;
      if (response.ok) return { ok: true, attempts: attempt + 1, status: response.status };
    } catch {
      lastStatus = 0;
    }
  }
  return { ok: false, attempts: delays.length, status: lastStatus };
}
