import { createHmac, randomInt, timingSafeEqual } from "crypto";

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const EMAIL_GAP_MS = 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const MAX_PER_HOUR = 5;

export function emailCodesEnabled() {
  return process.env.AUTH_EMAIL_CODES_ENABLED === "true";
}

export const GENERIC_SENT = "If that email can use Pancake, we sent a 6-digit code.";
export const GENERIC_CODE = "That code doesn't match. Ask for a new one if it expired.";
export const RATE_LIMITED = "Wait a minute and try again.";

export type RateCounts = {
  emailLastMinute: number;
  emailLastHour: number;
  ipLastMinute: number;
  ipLastHour: number;
};

export function generateCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashCode(code: string, secret: string) {
  return createHmac("sha256", secret).update(code).digest("hex");
}

export function hashesMatch(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function rateLimitReason(counts: RateCounts) {
  if (counts.emailLastMinute >= 1 || counts.ipLastMinute >= 1) return RATE_LIMITED;
  if (counts.emailLastHour >= MAX_PER_HOUR || counts.ipLastHour >= MAX_PER_HOUR) return RATE_LIMITED;
  return null;
}

export function codeFailure(input: { expiresAt: Date; usedAt: Date | null; attempts: number; now?: Date }) {
  const now = input.now ?? new Date();
  if (input.usedAt) return GENERIC_CODE;
  if (input.expiresAt.getTime() <= now.getTime()) return GENERIC_CODE;
  if (input.attempts >= MAX_ATTEMPTS) return GENERIC_CODE;
  return null;
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "unknown";
  return (request.headers.get("x-real-ip") || "unknown").slice(0, 64);
}
