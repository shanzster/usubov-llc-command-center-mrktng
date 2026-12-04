import { DEFAULT_GUIDE, EMPTY_CATALOG, DEFAULT_PERSONA, PERSONAS, STORE_URLS } from '../data/brands.js';
import { createContext, useContext, useEffect, useMemo, useReducer, useCallback, useRef } from 'react';
import { buildSeed } from '../data/seed.js';
import { uid } from '../utils/ids.js';
import * as sync from '../services/sync.js';

const STORAGE_KEY = 'mcc_state_v1';

export const USERS = {
  sean: { id: 'sean', name: 'Sean', role: 'Content admin', initials: 'S' },
  ramal: { id: 'ramal', name: 'Ramal', role: 'Owner', initials: 'R' },
};

// Actions only the owner can take.
const OWNER_ONLY = new Set(['deleteBrand', 'reset']);

const COLLECTIONS = [
  'brands', 'socialAccounts', 'posts', 'assets', 'packages', 'campaignMarkers', 'performance',
  'gmcProducts', 'decisions', 'tasks', 'prompts', 'captionTemplates', 'canvaLinks', 'complianceEvents', 'inboxNotes',
];

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const seed = buildSeed();
      // Fill in any collection added after the user's data was saved.
      const socialAccounts = (parsed.socialAccounts || seed.socialAccounts).map((a) => ({ bio: '', linkInBio: '', followerLog: [], notes: '', hashtagSets: [], access: a.brandId === 'oaklynwear' ? 'limited' : 'admin', engagementLog: [], authenticity: {}, ...a }));
      const brands = (parsed.brands || seed.brands).map((b) => ({ ...b, storeUrl: b.storeUrl || STORE_URLS[b.id] || '', guide: { ...DEFAULT_GUIDE, ...(b.guide || {}) }, persona: { ...DEFAULT_PERSONA, ...(PERSONAS[b.id] || {}), ...Object.fromEntries(Object.entries(b.persona || {}).filter(([, v]) => v !== '' && v != null)) }, logoData: b.logoData || '', catalog: { ...EMPTY_CATALOG, ...(b.catalog || {}) } }));
      return { ...seed, ...parsed, brands, socialAccounts, activity: parsed.activity || [], newsletter: { ...seed.newsletter, ...(parsed.newsletter || {}) } };
    }
  } catch (e) {
    console.warn('Could not load saved state, starting fresh', e);
  }
  return buildSeed();
}

function withActivity(state, user, summary) {
  if (!summary) return state;
  const entry = { id: uid('act'), at: new Date().toISOString(), user, summary };
  return { ...state, activity: [entry, ...state.activity].slice(0, 500) };
}

function reducer(state, action) {
  const user = state.currentUser;
  switch (action.type) {
    case 'ADD': {
      if (!COLLECTIONS.includes(action.collection)) return state;
      const next = { ...state, [action.collection]: [...state[action.collection], action.item] };
      return withActivity(next, user, action.summary);
    }
    case 'UPDATE': {
      if (!COLLECTIONS.includes(action.collection)) return state;
      const list = state[action.collection].map((x) => (x.id === action.id ? { ...x, ...action.patch } : x));
      return withActivity({ ...state, [action.collection]: list }, user, action.summary);
    }
    case 'REMOVE': {
      if (!COLLECTIONS.includes(action.collection)) return state;
      const list = state[action.collection].filter((x) => x.id !== action.id);
      return withActivity({ ...state, [action.collection]: list }, user, action.summary);
    }
    case 'SET_FIELD':
      return withActivity({ ...state, [action.field]: action.value }, user, action.summary);
    case 'SET_USER':
      return { ...state, currentUser: action.user };
    case 'CLEAR_SAMPLE': {
      const next = { ...state };
      for (const c of COLLECTIONS) next[c] = state[c].filter((x) => !x.sample);
      return withActivity(next, user, 'Cleared sample data');
    }
    case 'REMOTE_COLLECTION': {
      // Merge a Firestore snapshot. Items deep-equal to what we hold keep their local reference.
      const c = action.collection;
      if (!COLLECTIONS.includes(c)) return state;
      const local = new Map((state[c] || []).map((x) => [x.id, x]));
      let changed = (state[c] || []).length !== action.items.length;
      const items = action.items.map((item, i) => {
        const mine = local.get(item.id);
        if (mine && JSON.stringify(mine) === JSON.stringify(item)) { if (state[c][i] !== mine) changed = true; return mine; }
        changed = true; return item;
      });
      return changed ? { ...state, [c]: items } : state;
    }
    case 'REMOTE_META': {
      const next = { ...state };
      let changed = false;
      for (const [k, v] of Object.entries(action.fields)) {
        if (COLLECTIONS.includes(k) || k === 'currentUser') continue;
        const merged = k === 'newsletter' ? { ...state.newsletter, ...v } : v;
        if (JSON.stringify(state[k]) !== JSON.stringify(merged)) { next[k] = merged; changed = true; }
      }
      return changed ? next : state;
    }
    case 'IMPORT':
      return withActivity({ ...buildSeed(), ...action.state, currentUser: user }, user, 'Imported data from file');
    case 'RESET':
      return { ...buildSeed(), currentUser: user };
    default:
      return state;
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);

  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // Cloud sync: connect once, then push every change (debounced, diffed).
  useEffect(() => { sync.start(() => stateRef.current, dispatch, COLLECTIONS); }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save state (storage full?)', e);
    }
    sync.schedule(state);
  }, [state]);

  const api = useMemo(() => ({
    add: (collection, item, summary) => dispatch({ type: 'ADD', collection, item, summary }),
    update: (collection, id, patch, summary) => dispatch({ type: 'UPDATE', collection, id, patch, summary }),
    remove: (collection, id, summary) => dispatch({ type: 'REMOVE', collection, id, summary }),
    setField: (field, value, summary) => dispatch({ type: 'SET_FIELD', field, value, summary }),
    setUser: (user) => dispatch({ type: 'SET_USER', user }),
    clearSample: () => dispatch({ type: 'CLEAR_SAMPLE' }),
    importState: (s) => dispatch({ type: 'IMPORT', state: s }),
    reset: () => dispatch({ type: 'RESET' }),
  }), []);

  const user = USERS[state.currentUser] || USERS.ramal;
  const can = useCallback((action) => (OWNER_ONLY.has(action) ? state.currentUser === 'ramal' : true), [state.currentUser]);

  const value = useMemo(() => ({ state, api, user, can }), [state, api, user, can]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useBrand(id) {
  const { state } = useApp();
  return state.brands.find((b) => b.id === id) || null;
}

export function brandById(state, id) {
  return state.brands.find((b) => b.id === id) || null;
}
