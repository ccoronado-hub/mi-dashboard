/* ============================================================
   PERSISTENCIA: IndexedDB (nativa, sin librerías).
   Cada escritura es una transacción: el guardado es automático.
   ============================================================ */

const DB_NAME = 'life-dashboard';
const DB_VERSION = 1;
export const STORES = ['habits', 'entries', 'items', 'journal', 'reviews', 'settings'];
let dbPromise = null;

export function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('Este navegador no permite guardar datos (IndexedDB no disponible).'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error); };
    req.onblocked = () => { dbPromise = null; reject(new Error('La base de datos está bloqueada por otra pestaña. Cierra otras ventanas de la app.')); };
  });
  return dbPromise;
}

function run(stores, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode);
    const out = fn(t);
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('La operación de guardado fue cancelada.'));
  }));
}

export const getAll = (store) => run(store, 'readonly', (t) => t.objectStore(store).getAll());
export const put = (store, obj) => run(store, 'readwrite', (t) => t.objectStore(store).put(obj));
export const del = (store, id) => run(store, 'readwrite', (t) => t.objectStore(store).delete(id));
export const delMany = (store, ids) => run(store, 'readwrite', (t) => { const os = t.objectStore(store); ids.forEach((id) => os.delete(id)); });

export async function loadAll() {
  const out = {};
  await Promise.all(STORES.map(async (s) => { out[s] = await getAll(s); }));
  return out;
}

/** Reemplaza TODO el contenido en una sola transacción: o se guarda completo o no cambia nada. */
export const replaceAll = (data) => run(STORES, 'readwrite', (t) => {
  for (const s of STORES) {
    const os = t.objectStore(s); os.clear();
    for (const rec of data[s] || []) os.put(rec);
  }
});
