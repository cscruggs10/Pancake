export type ScoreBox = { x: number; y: number; w: number; h: number };

export const MIN_BOX_W = 48;
export const MIN_BOX_H = 28;

const HANDLES = ["n", "s", "e", "w", "nw", "ne", "sw", "se", "move"] as const;
export type BoxHandle = (typeof HANDLES)[number];

export function clampBox(box: ScoreBox, width: number, height: number): ScoreBox {
  const w = Math.round(Math.max(MIN_BOX_W, Math.min(box.w, width)));
  const h = Math.round(Math.max(MIN_BOX_H, Math.min(box.h, height)));
  const x = Math.round(Math.max(0, Math.min(box.x, Math.max(0, width - w))));
  const y = Math.round(Math.max(0, Math.min(box.y, Math.max(0, height - h))));
  return { x, y, w, h };
}

export function resizeBox(start: ScoreBox, handle: BoxHandle, dx: number, dy: number, width: number, height: number): ScoreBox {
  if (handle === "move") {
    return clampBox({ x: start.x + dx, y: start.y + dy, w: start.w, h: start.h }, width, height);
  }
  const east = handle === "e" || handle === "ne" || handle === "se";
  const west = handle === "w" || handle === "nw" || handle === "sw";
  const south = handle === "s" || handle === "se" || handle === "sw";
  const north = handle === "n" || handle === "ne" || handle === "nw";
  let x = start.x;
  let y = start.y;
  let w = start.w;
  let h = start.h;
  if (east) w = start.w + dx;
  if (south) h = start.h + dy;
  if (west) {
    x = start.x + dx;
    w = start.w - dx;
  }
  if (north) {
    y = start.y + dy;
    h = start.h - dy;
  }
  if (w < MIN_BOX_W) {
    if (west) x = start.x + start.w - MIN_BOX_W;
    w = MIN_BOX_W;
  }
  if (h < MIN_BOX_H) {
    if (north) y = start.y + start.h - MIN_BOX_H;
    h = MIN_BOX_H;
  }
  return clampBox({ x, y, w, h }, width, height);
}
