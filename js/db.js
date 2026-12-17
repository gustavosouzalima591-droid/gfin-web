// Banco de dados local (IndexedDB). Tudo fica no próprio iPhone.
const DB_NAME = 'gfin';
const STORES = ['entries', 'attachments', 'categories', 'cards', 'debts', 'bills', 'rules', 'meta'];
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: s === 'rules' || s === 'meta' ? 'key' : 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const db = {
  all: (store) => tx(store, 'readonly', (s) => reqP(s.getAll())),
  get: (store, key) => tx(store, 'readonly', (s) => reqP(s.get(key))),
  put: (store, value) => tx(store, 'readwrite', (s) => { s.put(value); }),
  putMany: (store, values) => tx(store, 'readwrite', (s) => { for (const v of values) s.put(v); }),
  del: (store, key) => tx(store, 'readwrite', (s) => { s.delete(key); }),
  delMany: (store, keys) => tx(store, 'readwrite', (s) => { for (const k of keys) s.delete(k); }),
  clear: (store) => tx(store, 'readwrite', (s) => { s.clear(); }),
  async clearAll() { for (const s of STORES) await db.clear(s); },
  stores: STORES,
};

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2));
