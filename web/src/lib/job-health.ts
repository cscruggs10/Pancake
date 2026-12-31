export const STUCK_MS = 4 * 60 * 1000;
export const STALE_MS = 8 * 60 * 1000;
export const MAX_ATTEMPTS = 3;
export const RETRY_COOLDOWN_MS = 60 * 1000;
export const STUCK_COPY = "Taking longer than usual";
export const GAVE_UP_COPY = "Pancake lost track of this one. Tap Try again.";

export function isStale(updatedAt: Date | string, now = Date.now(), staleMs = STUCK_MS) {
  const at = typeof updatedAt === "string" ? Date.parse(updatedAt) : updatedAt.getTime();
  return Number.isFinite(at) && now - at >= staleMs;
}

/** attempts is how many times a worker has claimed the job. */
export function reclaimDecision(attempts: number, maxAttempts = MAX_ATTEMPTS): "requeue" | "fail" {
  return attempts >= maxAttempts ? "fail" : "requeue";
}

export function queueWaitLabel(since: Date | string, now = Date.now()) {
  const at = typeof since === "string" ? Date.parse(since) : since.getTime();
  if (!Number.isFinite(at)) return "Waiting in line";
  const minutes = Math.max(0, Math.floor((now - at) / 60000));
  if (minutes < 1) return "Waiting in line · under a minute";
  if (minutes === 1) return "Waiting in line · 1 min";
  return `Waiting in line · ${minutes} min`;
}

export function phaseLabel(message: string | null | undefined, status: string) {
  const text = (message || "").toLowerCase();
  if (status === "queued") return "Waiting in line";
  if (/upload/.test(text)) return "Uploading";
  if (/cut|clip|poster|render/.test(text)) return "Cutting";
  if (/find|score|prepar|retriev|read/.test(text)) return "Finding the play";
  if (status === "running") return "Working";
  return message || "Working";
}

export function workView(input: {
  jobStatus: string;
  progress: number;
  message: string | null;
  createdAt: string;
  heartbeatAt: string;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const queued = input.jobStatus === "queued";
  const stuck = input.jobStatus === "running" && isStale(input.heartbeatAt, now);
  const percent = Math.max(0, Math.min(100, Math.round(input.progress || 0)));
  return {
    queued,
    stuck,
    percent,
    phase: stuck ? STUCK_COPY : queued ? "Waiting in line" : phaseLabel(input.message, input.jobStatus),
    detail: queued ? queueWaitLabel(input.createdAt, now) : stuck ? STUCK_COPY : `${phaseLabel(input.message, input.jobStatus)} · ${percent}%`,
    canRetry: stuck,
  };
}
