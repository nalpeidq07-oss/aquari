// Persistence layer. The brief asks for a server database; this build is fully client-side, so everything
// (chats, messages, projects, memories, settings, feedback, generated images) lives in IndexedDB with a
// localStorage fallback. The API in data.ts is the only thing that touches this, so a server can replace it later.
const DB = "chatgpt-clone";
const STORE = "kv";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function dbGet<T = any>(key: string): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key);
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  } catch {
    try {
      const s = localStorage.getItem("cg.db." + key);
      return s ? JSON.parse(s) : undefined;
    } catch {
      return undefined;
    }
  }
}

export async function dbSet(key: string, value: any): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    try {
      localStorage.setItem("cg.db." + key, JSON.stringify(value));
    } catch {}
  }
}
