import { AUTHENTICITY_CHECKS, MIX_GROUPS } from '../data/brands.js';
import { startOfWeek, toDateKey, addDays, DAY_MS } from './dates.js';

export function weekKey(d = new Date()) { return toDateKey(startOfWeek(d)); }

export function authenticityScore(account) {
  const done = AUTHENTICITY_CHECKS.filter((c) => account?.authenticity?.[c.key]).length;
  const total = AUTHENTICITY_CHECKS.length;
  return { done, total, pct: Math.round((done / total) * 100) };
}

/** Classify posted content into mix groups and flag imbalance. */
export function contentMix(posts) {
  const counts = Object.fromEntries(MIX_GROUPS.map((g) => [g.key, 0]));
  counts.other = 0;
  for (const p of posts) {
    const g = MIX_GROUPS.find((x) => x.pillars.includes(p.pillar));
    counts[g ? g.key : 'other']++;
  }
  const total = posts.length;
  const shares = Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, total ? n / total : 0]));
  const flags = [];
  if (total >= 5) {
    for (const g of MIX_GROUPS) {
      if (g.max != null && shares[g.key] > g.max) flags.push(`${Math.round(shares[g.key] * 100)}% ${g.label.toLowerCase()} posts (target under ${Math.round(g.max * 100)}%)`);
      if (g.min != null && shares[g.key] < g.min) flags.push(`Only ${Math.round(shares[g.key] * 100)}% ${g.label.toLowerCase()} (target ${Math.round(g.min * 100)}%+)`);
    }
  }
  const formats = {};
  for (const p of posts) formats[p.format || 'image'] = (formats[p.format || 'image'] || 0) + 1;
  return { counts, shares, total, flags, formats };
}

export function postsInRange(posts, start, end, { brandId, platform, postedOnly } = {}) {
  const s = new Date(start).getTime(), e = new Date(end).getTime();
  return posts.filter((p) => {
    if (brandId && p.brandId !== brandId) return false;
    if (platform && p.platform !== platform) return false;
    if (postedOnly && p.status !== 'posted') return false;
    const t = new Date(postedOnly ? (p.postedAt || p.scheduledAt) : p.scheduledAt).getTime();
    return t >= s && t < e;
  });
}

export function sumMetrics(posts) {
  return posts.reduce((a, p) => ({ reach: a.reach + (Number(p.metrics?.reach) || 0), engagement: a.engagement + (Number(p.metrics?.engagement) || 0) }), { reach: 0, engagement: 0 });
}

export function followersAt(account, dateKey) {
  const log = [...(account.followerLog || [])].filter((l) => l.date <= dateKey).sort((a, b) => a.date.localeCompare(b.date));
  return log.length ? log.at(-1).followers : null;
}

export function followersChange(account, startKey, endKey) {
  const a = followersAt(account, startKey); const b = followersAt(account, endKey);
  if (a == null || b == null) return null;
  return b - a;
}

export function engagementForWeek(account, wk) {
  return (account.engagementLog || []).find((e) => e.week === wk) || null;
}

export function lastPostedAt(posts, brandId, platform) {
  return posts.filter((p) => p.brandId === brandId && (!platform || p.platform === platform) && p.status === 'posted' && p.postedAt).map((p) => p.postedAt).sort().at(-1) || null;
}

export function longestGapDays(posts, days = 30) {
  const since = Date.now() - days * DAY_MS;
  const dates = posts.filter((p) => p.status === 'posted' && p.postedAt && new Date(p.postedAt).getTime() >= since).map((p) => new Date(p.postedAt).getTime()).sort((a, b) => a - b);
  if (dates.length === 0) return days;
  let gap = (dates[0] - since) / DAY_MS;
  for (let i = 1; i < dates.length; i++) gap = Math.max(gap, (dates[i] - dates[i - 1]) / DAY_MS);
  gap = Math.max(gap, (Date.now() - dates.at(-1)) / DAY_MS);
  return Math.round(gap);
}

export const ENGAGEMENT_FIELDS = [
  ['stories', 'Stories posted'],
  ['comments', 'Comments replied'],
  ['dms', 'DMs answered'],
  ['outbound', 'Outbound comments / follows'],
  ['ugc', 'Customer content reposted'],
];

export function weekRange(d = new Date()) {
  const s = startOfWeek(d); const e = addDays(s, 7);
  return { start: s, end: e, key: toDateKey(s) };
}
