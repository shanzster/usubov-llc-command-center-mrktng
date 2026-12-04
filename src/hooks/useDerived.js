import { useMemo } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { toDateKey, hoursAgo, isPast, addDays } from '../utils/dates.js';
import { authenticityScore, contentMix, postsInRange, sumMetrics, weekRange, engagementForWeek, followersChange } from '../utils/organic.js';

/** Posts grouped by brand for a given day, with per-slot status. */
export function useDayQueue(dateKey) {
  const { state } = useApp();
  return useMemo(() => state.brands.map((b) => {
    const dayPosts = state.posts.filter((p) => p.brandId === b.id && p.scheduledAt && toDateKey(p.scheduledAt) === dateKey);
    const posted = dayPosts.filter((p) => p.status === 'posted').length;
    const scheduled = dayPosts.filter((p) => p.status === 'scheduled').length;
    const inProgress = dayPosts.filter((p) => ['idea', 'drafting', 'ready'].includes(p.status)).length;
    const missing = Math.max(0, (b.slots?.length || 3) - dayPosts.length);
    return { brand: b, posts: dayPosts, posted, scheduled, inProgress, missing };
  }), [state.brands, state.posts, dateKey]);
}

/** Organic health per brand: followers, this week's output, engagement, mix, authenticity. */
export function useOrganic() {
  const { state } = useApp();
  return useMemo(() => {
    const { start, end, key } = weekRange();
    const prevStart = addDays(start, -7);
    const since14 = addDays(new Date(), -14);
    return state.brands.map((b) => {
      const accounts = state.socialAccounts.filter((a) => a.brandId === b.id);
      const followers = accounts.reduce((s, a) => s + (Number(a.followers) || 0), 0);
      const followerDelta = accounts.reduce((s, a) => { const d = followersChange(a, toDateKey(prevStart), toDateKey(end)); return d == null ? s : s + d; }, 0);
      const weekPosts = postsInRange(state.posts, start, end, { brandId: b.id });
      const weekPosted = weekPosts.filter((p) => p.status === 'posted');
      const planned = (b.slots?.length || 3) * 7;
      const metrics = sumMetrics(weekPosted);
      const mix = contentMix(postsInRange(state.posts, since14, addDays(new Date(), 1), { brandId: b.id, postedOnly: true }));
      const auth = accounts.length ? Math.round(accounts.reduce((s, a) => s + authenticityScore(a).pct, 0) / accounts.length) : 0;
      const active = accounts.filter((a) => a.status === 'active').length;
      const engagement = accounts.map((a) => engagementForWeek(a, key)).filter(Boolean);
      return { brand: b, accounts, followers, followerDelta, weekPosts, weekPosted, planned, metrics, mix, auth, active, engagementLogged: engagement.length, engagement };
    });
  }, [state.brands, state.socialAccounts, state.posts]);
}

export function useAlerts() {
  const { state } = useApp();
  const organic = useOrganic();
  return useMemo(() => {
    const alerts = [];
    for (const p of state.posts) {
      if (p.status === 'scheduled' && p.scheduledAt && isPast(p.scheduledAt)) alerts.push({ kind: 'missed', brandId: p.brandId, text: `Scheduled ${p.platform} post was not marked posted`, link: `/brands/${p.brandId}/${p.platform}`, id: p.id });
    }
    for (const a of state.socialAccounts) {
      if (a.status !== 'active') continue;
      const b = state.brands.find((x) => x.id === a.brandId);
      const last = state.posts.filter((p) => p.brandId === a.brandId && p.platform === a.platform && p.status === 'posted' && p.postedAt).map((p) => p.postedAt).sort().at(-1) || a.lastPostAt;
      if (!last || hoursAgo(last) > 48) alerts.push({ kind: 'silent', brandId: a.brandId, text: `${a.platform} has had no posts for ${last ? Math.round(hoursAgo(last) / 24) + ' days' : 'a while'}`, link: `/brands/${a.brandId}/${a.platform}`, id: `silent_${a.id}` });
      if (b && authenticityScore(a).pct < 50) alerts.push({ kind: 'auth', brandId: a.brandId, text: `${a.platform} authenticity score ${authenticityScore(a).pct}%`, link: `/brands/${a.brandId}/${a.platform}`, id: `auth_${a.id}` });
    }
    for (const o of organic) {
      if (o.mix.flags.length) alerts.push({ kind: 'mix', brandId: o.brand.id, text: `Content mix: ${o.mix.flags[0]}`, link: '/authenticity', id: `mix_${o.brand.id}` });
      if (o.active > 0 && o.engagementLogged === 0 && new Date().getDay() >= 5) alerts.push({ kind: 'log', brandId: o.brand.id, text: 'No engagement log for this week yet', link: `/brands/${o.brand.id}`, id: `log_${o.brand.id}` });
    }
    return alerts;
  }, [state.posts, state.socialAccounts, state.brands, organic]);
}
