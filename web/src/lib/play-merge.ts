import type { PlayInput } from "./types";

/** Last write wins. Pending local edits beat an older server copy. Deletes drop out. */
export function mergePlays(server: PlayInput[], local: PlayInput[]): PlayInput[] {
  const map = new Map<string, PlayInput>();
  for (const row of server) map.set(row.clientId, { ...row, pending: false, deleted: false });
  for (const row of local) {
    const current = map.get(row.clientId);
    const localTime = Date.parse(row.updatedAt);
    const serverTime = current ? Date.parse(current.updatedAt) : -1;
    if (!current || localTime >= serverTime) map.set(row.clientId, row);
  }
  return [...map.values()]
    .filter((row) => !row.deleted)
    .sort((a, b) => a.wallClock.localeCompare(b.wallClock));
}

export function pendingPlays(local: PlayInput[]) {
  return local.filter((row) => row.pending || row.deleted);
}
