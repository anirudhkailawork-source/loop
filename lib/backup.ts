/** A copy of every unsent piece, kept in this browser. If the tab, browser or internet dies, the rest can still be uploaded later. */
export type Unsent = { asset: string; key: string; video: string; title: string; at: number; extra: object };
let db: Promise<IDBDatabase> | null = null;
const open = () =>
  (db ??= new Promise((ok, no) => {
    const r = indexedDB.open('loop', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('pieces');
      r.result.createObjectStore('meta', { keyPath: 'asset' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
async function run<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const d = await open();
    return await new Promise((ok, no) => {
      const t = d.transaction(store, mode);
      const q = f(t.objectStore(store));
      t.oncomplete = () => ok(q.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  } catch {
    return undefined;
  } // private windows may have no storage: recording still works
}
const range = (a: string) => IDBKeyRange.bound([a, 0], [a, 1e9]);
export const backup = {
  meta: (m: Unsent) => run('meta', 'readwrite', s => s.put(m)),
  put: (a: string, i: number, p: Uint8Array) => run('pieces', 'readwrite', s => s.put(p, [a, i])),
  drop: (a: string, i: number) => run('pieces', 'readwrite', s => s.delete([a, i])),
  clear: async (a: string) => {
    await run('pieces', 'readwrite', s => s.delete(range(a)));
    await run('meta', 'readwrite', s => s.delete(a));
  },
  list: async () => (await run<Unsent[]>('meta', 'readonly', s => s.getAll())) || [],
  pieces: async (a: string) => {
    const keys = (await run<IDBValidKey[]>('pieces', 'readonly', s => s.getAllKeys(range(a)))) || [];
    const vals = (await run<Uint8Array[]>('pieces', 'readonly', s => s.getAll(range(a)))) || [];
    return keys.map((k, i) => ({ i: (k as [string, number])[1], data: vals[i] }));
  },
};
