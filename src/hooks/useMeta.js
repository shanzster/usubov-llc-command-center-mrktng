// Hooks around the Meta service: resolve a brand's Page / Instagram ids once, load feeds and comments with caching.
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { getMetaToken, discoverMetaOnce, describeMetaError, cached, invalidateMeta, fetchInstagramProfile, fetchInstagramMedia, fetchFacebookPage, fetchFacebookPosts, fetchInstagramInsights, fetchFacebookInsights } from '../services/meta.js';

/** useMetaIds(brandId) → { connected, ready, token, igId, igUsername, pageId, pageName, error } and persists ids on the sub-accounts. */
export function useMetaIds(brandId) {
  const { state, api } = useApp();
  const token = getMetaToken(brandId);
  const ig = state.socialAccounts.find((a) => a.brandId === brandId && a.platform === 'instagram');
  const fb = state.socialAccounts.find((a) => a.brandId === brandId && a.platform === 'facebook');
  const [error, setError] = useState('');
  const need = !!token && !!brandId && ((ig && !ig.metaId) || (fb && !fb.metaId));
  const igAcctId = ig?.id, fbAcctId = fb?.id, igHandle = ig?.handle, igMissing = !!ig && !ig.metaId, fbMissing = !!fb && !fb.metaId;
  useEffect(() => {
    if (!need) return;
    // The lookup is shared and its result is always persisted, even if this component re-renders or unmounts meanwhile.
    discoverMetaOnce(brandId, token).then((d) => {
      const page = d.pages[0];
      if (!page) { setError('This token has no Facebook Page assigned.'); return; }
      if (fbAcctId && fbMissing) api.update('socialAccounts', fbAcctId, { metaId: page.id, metaName: page.name, access: 'admin' });
      if (igAcctId && igMissing && page.ig) api.update('socialAccounts', igAcctId, { metaId: page.ig.id, metaName: page.ig.username, access: 'admin', handle: igHandle || `@${page.ig.username}` });
    }).catch((e) => setError(describeMetaError(e)));
  }, [need, brandId, token, api, igAcctId, fbAcctId, igHandle, igMissing, fbMissing]);
  return { connected: !!token, token, igId: ig?.metaId || '', igUsername: ig?.metaName || '', pageId: fb?.metaId || '', pageName: fb?.metaName || '', ready: !!token && !!(ig?.metaId || fb?.metaId), error };
}

/** useMetaData(key, loader, { enabled, ttl }) → { data, loading, error, refresh }. loader() runs once per key and is cached for ttl ms. */
export function useMetaData(key, loader, { enabled = true, ttl = 3 * 60 * 1000 } = {}) {
  const [st, setSt] = useState({ data: null, error: '', errorObj: null, key: '' });
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback((force) => {
    if (!enabled || !key) return;
    cached(key, ttl, loader, { force })
      .then((data) => setSt({ data, error: '', errorObj: null, key }))
      .catch((e) => setSt({ data: null, error: describeMetaError(e), errorObj: e, key }))
      .finally(() => setRefreshing(false));
    // eslint-disable-next-line
  }, [key, enabled, ttl]);
  useEffect(() => { run(false); }, [run]);
  const refresh = useCallback(() => { invalidateMeta(key); setRefreshing(true); run(true); }, [key, run]);
  const fresh = st.key === key;
  return { data: fresh ? st.data : null, loading: refreshing || (enabled && !!key && !fresh), error: fresh ? st.error : '', errorObj: fresh ? st.errorObj : null, refresh };
}

// Per-device "seen" marker for the Inbox, so new comments show as unread.
const SEEN = 'mcc_inbox_seen';
const seenAll = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}'); } catch { return {}; } };
export const inboxSeenAt = (brandId, kind = 'comments') => seenAll()[`${brandId}:${kind}`] || '';
export function markInboxSeen(brandId, kind = 'comments') { const all = seenAll(); all[`${brandId}:${kind}`] = new Date().toISOString(); localStorage.setItem(SEEN, JSON.stringify(all)); }

export const FEED_LIMIT = 9; // the grid shows the latest nine, like the real profile's first screen

/** useMetaFeed(brandId, ids, platform) → { data: { profile, items }, loading, error, refresh } for the live Instagram grid or Facebook post list. */
export function useMetaFeed(brandId, ids, platform, { limit = FEED_LIMIT } = {}) {
  const isIg = platform === 'instagram';
  const accountId = isIg ? ids.igId : ids.pageId;
  const key = ids.ready && accountId ? `feed:${brandId}:${platform}:${accountId}:${limit}` : '';
  return useMetaData(key, async () => (isIg
    ? { profile: await fetchInstagramProfile(ids.igId, ids.token), items: (await fetchInstagramMedia(ids.igId, ids.token, { limit })).slice(0, limit) }
    : { profile: await fetchFacebookPage(ids.pageId, ids.token), items: (await fetchFacebookPosts(ids.pageId, ids.token, { limit })).slice(0, limit) }), { enabled: !!key });
}

/** useMetaInsights(brandId, ids, days) → { data: { ig, fb }, loading, error, refresh }. Either side is null when the brand has no such account. */
export function useMetaInsights(brandId, ids, days) {
  const key = ids.ready ? `insights:${brandId}:${ids.igId}:${ids.pageId}:${days}` : '';
  return useMetaData(key, async () => {
    const [ig, fb] = await Promise.all([
      ids.igId ? fetchInstagramInsights(ids.igId, ids.token, { days }).catch((e) => ({ error: describeMetaError(e) })) : null,
      ids.pageId ? fetchFacebookInsights(ids.pageId, ids.token, { days }).catch((e) => ({ error: describeMetaError(e) })) : null,
    ]);
    return { ig, fb, at: new Date().toISOString() };
  }, { enabled: !!key, ttl: 10 * 60 * 1000 });
}

