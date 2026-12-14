export const SESSION_COOKIE = "pancake_session";

export type Session = { uid: string; fid: string; exp: number };

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is not set");
  return value;
}

export function base64url(bytes: Uint8Array) {
  let raw = "";
  for (let i = 0; i < bytes.length; i++) raw += String.fromCharCode(bytes[i]);
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64urlEncode(value: string) {
  return base64url(new TextEncoder().encode(value));
}

function base64urlDecode(value: string) {
  const pad = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = pad + "=".repeat((4 - (pad.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function hmac(value: string, keySecret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(keySecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return base64url(new Uint8Array(sig));
}

export async function seal(payload: Session) {
  const body = base64urlEncode(JSON.stringify(payload));
  const sig = await hmac(body, secret());
  return `${body}.${sig}`;
}

export async function verifyToken(token: string | undefined | null): Promise<Session | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = await hmac(body, secret());
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const data = JSON.parse(base64urlDecode(body)) as Session;
    if (!data.uid || !data.fid || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export async function signMediaToken(value: string) {
  const key = process.env.MEDIA_SIGNING_SECRET;
  if (!key) throw new Error("MEDIA_SIGNING_SECRET is not set");
  return hmac(value, key);
}
