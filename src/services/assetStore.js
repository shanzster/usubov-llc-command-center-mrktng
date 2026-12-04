// Creative files. Metadata lives in app state (synced through Firestore); bytes live in
// Firebase Storage, with IndexedDB as the local cache so grids stay instant and work offline.
import { ref, uploadBytes, getBlob, deleteObject } from 'firebase/storage';
import { getStorage } from 'firebase/storage';
import { app, ensureSignedIn } from './firebase.js';
import { WORKSPACE } from './sync.js';

const DB = 'mcc_assets';
const STORE = 'files';
let dbPromise = null;
const storage = getStorage(app);
const cloudRef = (id, part) => ref(storage, `workspaces/${WORKSPACE}/assets/${id}/${part}`);

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  }));
}

const local = {
  put: (id, record) => tx('readwrite', (s) => s.put(record, id)),
  get: (id) => tx('readonly', (s) => s.get(id)),
  remove: (id) => tx('readwrite', (s) => s.delete(id)),
  keys: () => tx('readonly', (s) => s.getAllKeys()),
};

// Upload in the background; a failure (Storage not enabled, offline) leaves the file local-only.
const uploading = new Map();
async function upload(id, record, { skipFile = false } = {}) {
  try {
    await ensureSignedIn();
    if (!skipFile) {
      const meta = { contentType: record.type || record.blob.type || 'application/octet-stream', customMetadata: { name: record.name || '' } };
      await uploadBytes(cloudRef(id, 'file'), record.blob, meta);
    }
    if (record.thumb) await uploadBytes(cloudRef(id, 'thumb'), record.thumb, { contentType: record.thumb.type || 'image/jpeg' });
    return true;
  } catch (e) {
    if (!String(e?.code || '').startsWith('auth/')) console.warn(`Cloud upload failed for ${id}; kept locally`, e);
    return false;
  } finally { uploading.delete(id); }
}

// Download a file another device uploaded, then cache it.
const downloading = new Map();
async function download(id) {
  if (downloading.has(id)) return downloading.get(id);
  const p = (async () => {
    try {
      await ensureSignedIn();
      const quiet = (e) => { if (e?.code !== 'storage/object-not-found') throw e; return null; };
      // Full file may live on Cloudinary only (asset.fileUrl); the thumb is always here.
      const [blob, thumb] = await Promise.all([getBlob(cloudRef(id, 'file')).catch(quiet), getBlob(cloudRef(id, 'thumb')).catch(quiet)]);
      if (!blob && !thumb) return undefined;
      const record = { blob, thumb, name: '', type: blob?.type || '' };
      await local.put(id, record);
      return record;
    } catch (e) {
      if (!String(e?.code || '').startsWith('auth/')) console.warn(`Cloud download failed for ${id}`, e);
      return undefined;
    } finally { downloading.delete(id); }
  })();
  downloading.set(id, p);
  return p;
}

export const assetStore = {
  async put(id, record, opts = {}) {
    await local.put(id, record);
    if (!(record?.blob instanceof Blob)) return false;   // JSON-only records (catalogues) stay local
    const p = upload(id, record, opts); uploading.set(id, p);
    return p;   // resolves true when the cloud copy exists
  },
  async get(id) {
    const rec = await local.get(id);
    return rec || download(id);
  },
  async remove(id) {
    await local.remove(id);
    for (const part of ['file', 'thumb']) deleteObject(cloudRef(id, part)).catch(() => {});
  },
  keys: () => local.keys(),
  /** Re-upload anything that only exists in this browser (e.g. after enabling Storage). */
  async pushLocal(ids) {
    let ok = 0;
    for (const id of ids) { const rec = await local.get(id); if (rec?.blob && await upload(id, rec)) ok++; }
    return ok;
  },
  async usage() {
    if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); return { used: e.usage || 0, quota: e.quota || 0 }; }
    return { used: 0, quota: 0 };
  },
};

// Thumb URL cache so grids don't re-read IndexedDB on every render.
const urlCache = new Map();
export async function thumbUrl(id, inlineThumb) {
  if (inlineThumb) return inlineThumb;
  if (urlCache.has(id)) return urlCache.get(id);
  const rec = await assetStore.get(id);
  const blob = rec?.thumb || rec?.blob;
  const url = blob ? URL.createObjectURL(blob) : null;
  urlCache.set(id, url);
  return url;
}
export async function fileUrl(id) {
  const rec = await assetStore.get(id);
  return rec?.blob ? URL.createObjectURL(rec.blob) : null;
}
export function forgetUrl(id) { urlCache.delete(id); }
