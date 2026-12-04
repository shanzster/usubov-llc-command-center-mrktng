// Firestore sync for app state.
//
// Layout:  workspaces/main                 → scalar fields (version, photoNotes, newsletter prefs, activity)
//          workspaces/main/{collection}/{id} → one document per item in each COLLECTIONS array
//
// Local state stays the source of truth for rendering (and is mirrored to localStorage).
// After every change we diff against the last synced snapshot and write only what moved.
// Remote snapshots are merged back in; items that are deep-equal keep their local reference,
// so a remote echo of our own write never triggers another write.
import { collection, doc, getDoc, onSnapshot, writeBatch } from 'firebase/firestore';
import { db, ensureSignedIn } from './firebase.js';

export const WORKSPACE = 'main';
const LOCAL_ONLY = new Set(['currentUser']);               // per device, never synced
const NEWSLETTER_LOCAL = ['items', 'fetchedAt'];           // cached feed content, too big and too volatile to sync
const DEBOUNCE_MS = 700;
const BATCH_LIMIT = 400;
const SETUP_ERRORS = new Set(['auth/configuration-not-found', 'auth/admin-restricted-operation', 'auth/operation-not-allowed']);

let collections = [];
let dispatch = null;
let lastSynced = null;   // state as of the last successful diff
let pending = null;      // newest state waiting to be flushed
let timer = null;
let started = false;
let bootstrapped = false; // true once we know whether the remote workspace exists
const unsubs = [];

// ---- status store (for useSyncStatus) ----
let status = { phase: 'off', detail: '', at: null };   // off | connecting | synced | offline | error
const listeners = new Set();
function setStatus(phase, detail = '') { status = { phase, detail, at: new Date().toISOString() }; listeners.forEach((l) => l()); }
export const syncStore = { subscribe(l) { listeners.add(l); return () => listeners.delete(l); }, get: () => status };

// ---- helpers ----
const metaRef = () => doc(db, 'workspaces', WORKSPACE);
const colRef = (c) => collection(db, 'workspaces', WORKSPACE, c);
const itemRef = (c, id) => doc(db, 'workspaces', WORKSPACE, c, String(id));
const clean = (v) => JSON.parse(JSON.stringify(v));       // drops undefined, functions; Firestore rejects undefined
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const stripPos = ({ _pos, ...rest }) => rest;

function metaOf(state) {
  const m = {};
  for (const [k, v] of Object.entries(state)) {
    if (collections.includes(k) || LOCAL_ONLY.has(k)) continue;
    if (k === 'newsletter' && v) { const n = { ...v }; for (const f of NEWSLETTER_LOCAL) delete n[f]; m[k] = n; } else m[k] = v;
  }
  return m;
}

// ---- writes ----
async function commitOps(ops) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + BATCH_LIMIT)) {
      if (op.type === 'set') { if (op.merge) batch.set(op.ref, op.data, { merge: true }); else batch.set(op.ref, op.data); } else batch.delete(op.ref);
    }
    await batch.commit();
  }
}

function diffOps(prev, next) {
  const ops = [];
  for (const c of collections) {
    const prevList = prev?.[c] || [], nextList = next[c] || [];
    if (prevList === nextList) continue;
    const prevById = new Map(prevList.map((x) => [x.id, x]));
    nextList.forEach((item, i) => {
      if (!item?.id) return;
      const old = prevById.get(item.id);
      prevById.delete(item.id);
      if (old && same(old, item)) return;
      ops.push({ type: 'set', ref: itemRef(c, item.id), data: { ...clean(item), _pos: i } });
    });
    for (const id of prevById.keys()) ops.push({ type: 'del', ref: itemRef(c, id) });
  }
  const pm = prev ? metaOf(prev) : null, nm = metaOf(next);
  if (!pm || !same(pm, nm)) ops.push({ type: 'set', ref: metaRef(), data: clean(nm), merge: true });
  return ops;
}

async function flush() {
  timer = null;
  if (!pending || !bootstrapped) return;
  const next = pending; pending = null;
  const ops = diffOps(lastSynced, next);
  lastSynced = next;
  if (!ops.length) return;
  try { await commitOps(ops); setStatus('synced', `${ops.length} change${ops.length === 1 ? '' : 's'} saved`); }
  catch (e) { console.warn('Firestore write failed', e); setStatus(navigator.onLine ? 'error' : 'offline', e.message); }
}

/** Call on every state change. Debounced; diffs against the last synced state. */
export function schedule(state) {
  if (!started) return;
  pending = state;
  if (!timer) timer = setTimeout(flush, DEBOUNCE_MS);
}

// ---- reads ----
function applyCollection(c, snap) {
  // An empty cache-only snapshot (first open while offline) says nothing about the server: ignore it.
  if (snap.metadata.fromCache && snap.empty) return;
  if (snap.metadata.hasPendingWrites) return;   // our own unacked writes; local state already has them
  const items = snap.docs.map((d) => ({ _pos: d.data()._pos ?? 1e9, ...d.data() })).sort((a, b) => a._pos - b._pos || String(a.id).localeCompare(String(b.id))).map(stripPos);
  dispatch({ type: 'REMOTE_COLLECTION', collection: c, items });
}
function applyMeta(snap) {
  if (!snap.exists() || snap.metadata.hasPendingWrites) return;
  const data = snap.data();
  if (data.newsletter) for (const f of NEWSLETTER_LOCAL) delete data.newsletter[f];
  dispatch({ type: 'REMOTE_META', fields: data });
}

/**
 * start(getState, dispatchFn): sign in, decide whether the remote workspace exists
 * (if not, upload the local state once), then subscribe to live updates.
 */
export async function start(getState, dispatchFn, cols) {
  if (started) return;
  started = true; dispatch = dispatchFn; collections = cols;
  setStatus('connecting');
  try {
    await ensureSignedIn();
    let exists = null;
    try { const snap = await getDoc(metaRef()); exists = snap.exists(); } catch (e) { console.warn('Could not read workspace', e); }
    const local = getState();
    if (exists === false) {
      // First device to connect: seed the cloud from this browser.
      bootstrapped = true;
      await commitOps(diffOps(null, local));
      lastSynced = local;
      setStatus('synced', 'Workspace created from this browser');
    } else {
      bootstrapped = true;
      lastSynced = local;   // remote snapshots below will replace collections; nothing to upload yet
      setStatus(exists ? 'synced' : 'offline', exists ? 'Connected' : 'Waiting for connection');
    }
    unsubs.push(onSnapshot(metaRef(), { includeMetadataChanges: true }, applyMeta, (e) => setStatus('error', e.message)));
    for (const c of collections) unsubs.push(onSnapshot(colRef(c), { includeMetadataChanges: true }, (s) => applyCollection(c, s), (e) => setStatus('error', e.message)));
    window.addEventListener('online', () => setStatus('synced', 'Back online'));
    window.addEventListener('offline', () => setStatus('offline', 'Changes queue until you reconnect'));
    window.addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); flush(); } });
  } catch (e) {
    console.warn('Firebase sync unavailable', e);
    setStatus('error', SETUP_ERRORS.has(e.code)
      ? 'Firebase Authentication is not set up. In the Firebase console open Authentication → Sign-in method and enable Anonymous.'
      : e.message);
  }
}

export function stop() { unsubs.splice(0).forEach((u) => u()); started = false; }
