import bcrypt from "bcryptjs";

export const MIN_PASSWORD = 8;
export const MAX_FAILS = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const IP_WINDOW_MS = 15 * 60 * 1000;
export const IP_MAX = 20;

export const MISMATCH = "That email or password doesn't match.";
export const LOCKED = "Too many tries. Wait a few minutes.";
export const TOO_SHORT = "Use at least 8 characters.";

const DUMMY_HASH = bcrypt.hashSync("pancake-dummy-password", 10);

export function passwordOk(value: unknown) {
  return String(value || "").length >= MIN_PASSWORD;
}

export function lockReason(input: { lockedUntil: Date | null; now?: Date }) {
  const now = input.now ?? new Date();
  if (input.lockedUntil && input.lockedUntil.getTime() > now.getTime()) return LOCKED;
  return null;
}

export function nextLock(failedLogins: number, now = new Date()) {
  const fails = failedLogins + 1;
  return {
    failedLogins: fails,
    lockedUntil: fails >= MAX_FAILS ? new Date(now.getTime() + LOCK_MS) : null,
  };
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export function checkPassword(password: string, hash: string | null) {
  return bcrypt.compare(password, hash || DUMMY_HASH);
}
