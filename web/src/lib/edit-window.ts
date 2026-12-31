export const EDIT_PAD_SEC = 10;

export type EditWindow = {
  originStart: number;
  originEnd: number;
  minStart: number;
  maxEnd: number;
};

export function editWindow(clip: { startSec: number; endSec: number }, durationSec: number | null): EditWindow {
  const originStart = Math.max(0, clip.startSec);
  const originEnd = Math.max(originStart + 0.4, clip.endSec);
  const minStart = Math.max(0, originStart - EDIT_PAD_SEC);
  const cap = durationSec != null && durationSec > originEnd ? durationSec : originEnd + EDIT_PAD_SEC;
  const maxEnd = Math.min(cap, originEnd + EDIT_PAD_SEC);
  return { originStart, originEnd, minStart, maxEnd };
}

export function clampEditRange(startSec: number, endSec: number, window: EditWindow) {
  const start = Math.min(Math.max(startSec, window.minStart), window.maxEnd - 0.4);
  const end = Math.max(Math.min(endSec, window.maxEnd), start + 0.4);
  return {
    startSec: Math.round(start * 10) / 10,
    endSec: Math.round(end * 10) / 10,
  };
}

export function nudgeTime(value: number, delta: number, min: number, max: number) {
  const next = Math.min(max, Math.max(min, value + delta));
  return Math.round(next * 10) / 10;
}

export function previewTime(gameTime: number, previewStart: number) {
  return Math.max(0, gameTime - previewStart);
}

export function editRangeError(startSec: number, endSec: number, window: EditWindow) {
  if (!Number.isFinite(startSec) || !Number.isFinite(endSec)) return "Choose a start and end.";
  if (startSec < window.minStart - 0.05 || endSec > window.maxEnd + 0.05) {
    return "Keep the edit within 10 seconds of the original clip.";
  }
  if (endSec - startSec < 0.4) return "The edit needs to be at least half a second.";
  return null;
}
