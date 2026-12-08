// IndexedDB：照片、判讀結果、溫度計進度都存在這台電腦的瀏覽器裡，按 F5 也不會不見
import type { Card } from '../types';

const DB_NAME = 'WarmHeartCards2026';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const r = fn(s);
    let val: T | undefined;
    if (r) r.onsuccess = () => { val = r.result; };
    t.oncomplete = () => resolve(val);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const getAllCards = async () => (await tx<Card[]>('cards', 'readonly', s => s.getAll())) ?? [];
export const putCard = (c: Card) => tx('cards', 'readwrite', s => { s.put(c); });
export const putCards = (cs: Card[]) => tx('cards', 'readwrite', s => { cs.forEach(c => s.put(c)); });
export const clearCards = () => tx('cards', 'readwrite', s => { s.clear(); });
export const getKV = <T,>(k: string) => tx<T>('kv', 'readonly', s => s.get(k));
export const setKV = (k: string, v: unknown) => tx('kv', 'readwrite', s => { s.put(v, k); });
