import { actionLabel } from "./constants";

/** Chromium rejects a share above these caps. iOS publishes no cap, so the same split keeps a batch inside what phones reliably accept. */
export const MAX_SHARE_FILES = 10;
export const MAX_SHARE_BYTES = 50 * 1024 * 1024;

export type ShareClipRef = {
  id: string;
  setNumber: number;
  scoreFor: number;
  scoreAgainst: number;
  actionLabel: string | null;
  src: string;
  recordPath: string;
};

export function shareFileName(clip: Pick<ShareClipRef, "setNumber" | "scoreFor" | "scoreAgainst" | "actionLabel">, index: number) {
  const order = String(index + 1).padStart(2, "0");
  return `${order} Set ${clip.setNumber} ${clip.scoreFor}-${clip.scoreAgainst} ${actionLabel(clip.actionLabel)}.mp4`;
}

export function stitchPrompt(clips: Pick<ShareClipRef, "setNumber" | "scoreFor" | "scoreAgainst" | "actionLabel">[]) {
  const list = clips
    .map((clip, index) => `${index + 1}) Set ${clip.setNumber}, ${clip.scoreFor}-${clip.scoreAgainst}, ${actionLabel(clip.actionLabel)}`)
    .join("; ");
  return `Stitch these volleyball clips into one highlight reel in this order: ${list}.`;
}

export function splitShareBatches<T extends { size: number }>(
  files: T[],
  canShareBatch: (batch: T[]) => boolean,
  maxFiles = MAX_SHARE_FILES,
  maxBytes = MAX_SHARE_BYTES,
) {
  const batches: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const file of files) {
    const candidate = [...current, file];
    const candidateBytes = bytes + file.size;
    const fits = candidate.length <= maxFiles && candidateBytes <= maxBytes && canShareBatch(candidate);
    if (current.length && !fits) {
      batches.push(current);
      current = [file];
      bytes = file.size;
    } else {
      current = candidate;
      bytes = candidateBytes;
    }
  }
  if (current.length) batches.push(current);
  return batches;
}
