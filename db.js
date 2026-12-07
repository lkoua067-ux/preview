// Accès à IndexedDB (stockage local de l'iPad : marques, posts, références, médias, réglages).
const NAME = 'preview-db';
const VERSION = 1;
let dbPromise;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      const make = (name, indexes = [], keyPath = 'id') => {
        if (d.objectStoreNames.contains(name)) return;
        const s = d.createObjectStore(name, { keyPath });
        indexes.forEach((i) => s.createIndex(i, i));
      };
      make('brands');
      make('posts', ['brandId']);     // posts (Instagram aujourd'hui, TikTok/stories plus tard via le champ "platform")
      make('refs', ['brandId']);      // références du moodboard (DA)
      make('media');                  // fichiers images / vidéos + miniatures
      make('settings', [], 'key');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
async function store(name, mode = 'readonly') {
  return (await openDB()).transaction(name, mode).objectStore(name);
}

export const db = {
  async get(s, key) { return wrap((await store(s)).get(key)); },
  async all(s) { return wrap((await store(s)).getAll()); },
  async keys(s) { return wrap((await store(s)).getAllKeys()); },
  async where(s, index, value) { return wrap((await store(s)).index(index).getAll(value)); },
  async put(s, value) { await wrap((await store(s, 'readwrite')).put(value)); return value; },
  async putMany(s, values) {
    const t = (await openDB()).transaction(s, 'readwrite');
    const st = t.objectStore(s);
    values.forEach((v) => st.put(v));
    await done(t);
  },
  async del(s, key) { return wrap((await store(s, 'readwrite')).delete(key)); },
  async delMany(s, keys) {
    const t = (await openDB()).transaction(s, 'readwrite');
    const st = t.objectStore(s);
    keys.forEach((k) => st.delete(k));
    await done(t);
  },
  async clear(s) { return wrap((await store(s, 'readwrite')).clear()); },
};
