import type { PlayInput } from "./types";

const DB = "pancake";
const STORE = "plays";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "clientId" });
        store.createIndex("byGame", "gameId");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function localPlays(gameId: string): Promise<PlayInput[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const index = tx.objectStore(STORE).index("byGame");
    const request = index.getAll(gameId);
    request.onsuccess = () => resolve(request.result as PlayInput[]);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocal(play: PlayInput & { gameId: string }) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(play);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearSynced(gameId: string, serverIds: Set<string>) {
  const rows = await localPlays(gameId);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    for (const row of rows) {
      if (!row.pending && !row.deleted && serverIds.has(row.clientId)) store.delete(row.clientId);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
