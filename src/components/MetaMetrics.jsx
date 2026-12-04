import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { Card, Stat, Segmented } from '../components/ui.jsx';
import { useMetaIds, useMetaInsights } from '../hooks/useMeta.js';
import { metaReady, invalidateMeta } from '../services/meta.js';
import { compact } from '../utils/format.js';
import { fmtDateTime } from '../utils/dates.js';

const PERIODS = [{ value: 7, label: '7d' }, { value: 14, label: '14d' }, { value: 28, label: '28d' }, { value: 60, label: '60d' }, { value: 90, label: '90d' }, { value: 180, label: '6 months' }, { value: 365, label: '1 year' }];
const IG_COLS = [
  ['followers_count', 'Followers', 'Total followers right now'],
  ['reach', 'Reach', 'Unique accounts that saw any of your content'],
  ['views', 'Views', 'Times your posts, reels and stories were played or displayed'],
  ['profile_views', 'Profile visits', 'Times the profile was opened'],
  ['link_taps', 'Link taps', 'Taps on the website link and profile buttons'],
  ['accounts_engaged', 'Engaged', 'Unique accounts that liked, commented, saved or shared'],
  ['total_interactions', 'Interactions', 'Likes + comments + saves + shares + replies'],
  ['likes', 'Likes', ''], ['comments', 'Comments', ''], ['saves', 'Saves', ''], ['shares', 'Shares', ''],
];
const FB_COLS = [
  ['followers_count', 'Followers', 'Page followers right now'],
  ['page_views_total', 'Page views', 'Times the Page was viewed'],
  ['page_media_view', 'Media views', 'Views of photos and videos on the Page'],
  ['page_post_engagements', 'Post engagements', 'Reactions, comments, shares and clicks on posts'],
  ['page_daily_follows_unique', 'New follows', 'New followers in the period'],
  ['page_video_views', 'Video views', ''],
  ['page_total_actions', 'Actions', 'Clicks on the Page\'s buttons, website and contact details'],
];
const TOTAL_SKIP = new Set(['followers_count']); // snapshot values are summed too, that is still meaningful across brands

const num = (v) => (v == null ? <span className="faint">—</span> : compact(v));

/** Live Meta insights for every connected brand, one row per brand on Instagram and on Facebook. */
export default function MetaMetrics() {
  const { state } = useApp();
  const [days, setDays] = useState(28);
  const [tick, setTick] = useState(0);
  const [rows, setRows] = useState({});
  const brands = useMemo(() => state.brands.filter((b) => metaReady(b.id)).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name)), [state.brands]);
  const onData = useCallback((id, d) => setRows((r) => (r[id] === d ? r : { ...r, [id]: d })), []);
  const sum = (side, k) => { let n = 0, any = false; for (const b of brands) { const v = rows[b.id]?.[side]?.[k]; if (typeof v === 'number') { n += v; any = true; } } return any ? n : null; };
  const loaded = brands.filter((b) => rows[b.id]).length;
  const at = Object.values(rows).map((r) => r.at).filter(Boolean).sort().at(-1);
  if (!brands.length) return <div className="notice info">No brand is connected to Meta yet. Add a system-user token in <Link to="/settings">Settings → Meta publishing</Link>.</div>;
  return (
    <>
      <div className="row mb" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <Segmented value={days} onChange={setDays} options={PERIODS} />
        <button className="btn sm" onClick={() => { invalidateMeta('insights:'); setRows({}); setTick(tick + 1); }}>Refresh</button>
        <span className="small faint" style={{ marginLeft: 'auto' }}>{loaded} of {brands.length} brands loaded{at ? ` · as of ${fmtDateTime(at)}` : ''}{days > 30 ? ` · ${Math.ceil(days / 30)} Meta windows summed` : ''}</span>
      </div>
      <div className="grid grid-4 mb">
        <Stat label="Instagram reach" value={num(sum('ig', 'reach'))} delta={`${days} days, all brands`} />
        <Stat label="Instagram profile visits" value={num(sum('ig', 'profile_views'))} delta="profile opens" />
        <Stat label="Instagram link taps" value={num(sum('ig', 'link_taps'))} delta="website + profile buttons" />
        <Stat label="Facebook page views" value={num(sum('fb', 'page_views_total'))} delta={`${days} days, all Pages`} />
      </div>
      <Card title="Instagram" sub="Account insights per brand. Followers is the current total; everything else is the sum over the period.">
        <MetricsTable side="ig" cols={IG_COLS} brands={brands} days={days} tick={tick} rows={rows} onData={onData} />
      </Card>
      <Card title="Facebook" sub="Page insights per brand. Followers is the current total; the rest sums the daily values over the period." className="mt">
        <MetricsTable side="fb" cols={FB_COLS} brands={brands} days={days} tick={tick} rows={rows} onData={onData} />
      </Card>
      <p className="small faint mt">Meta counts these on its side with a delay of up to 48 hours, so today and yesterday can still move. Meta answers at most 30 days of Instagram data per request, so longer periods are the sum of back-to-back 30-day windows: Reach and Engaged count unique accounts per window, so over 60 days and up a person seen in two windows is counted twice. Meta keeps two years of history. Impressions and several Page metrics were retired by Meta in 2025 and are not available any more.</p>
    </>
  );
}

function MetricsTable({ side, cols, brands, days, tick, rows, onData }) {
  const total = (k) => { let n = 0, any = false; for (const b of brands) { const v = rows[b.id]?.[side]?.[k]; if (typeof v === 'number') { n += v; any = true; } } return any ? n : null; };
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Brand</th>{cols.map(([k, l, hint]) => <th key={k} className="num" title={hint}>{l}</th>)}</tr></thead>
        <tbody>
          {brands.map((b) => <BrandRow key={`${b.id}:${tick}:${days}`} brand={b} side={side} cols={cols} days={days} onData={onData} />)}
          <tr style={{ background: 'var(--surface-2)', fontWeight: 600 }}><td>All brands</td>{cols.map(([k]) => <td key={k} className="num">{TOTAL_SKIP.has(k) ? num(total(k)) : num(total(k))}</td>)}</tr>
        </tbody>
      </table>
    </div>
  );
}

function BrandRow({ brand, side, cols, days, onData }) {
  const ids = useMetaIds(brand.id);
  const q = useMetaInsights(brand.id, ids, days);
  useEffect(() => { if (q.data) onData(brand.id, q.data); }, [q.data, brand.id, onData]);
  const d = q.data?.[side];
  const handle = side === 'ig' ? (ids.igUsername ? `@${ids.igUsername}` : '') : ids.pageName;
  const cell = (k) => <td key={k} className="num">{num(d?.[k])}</td>;
  return (
    <tr>
      <td style={{ whiteSpace: 'nowrap' }}><span className="row" style={{ gap: 8 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: brand.color, display: 'inline-block' }} /><b>{brand.name}</b>{handle && <span className="small faint">{handle}</span>}</span></td>
      {q.error || ids.error || d?.error ? <td colSpan={cols.length} className="small" style={{ color: 'var(--critical)' }}>{q.error || ids.error || d.error}</td>
        : !ids.ready || q.loading && !q.data ? <td colSpan={cols.length} className="small faint">Loading…</td>
        : !d ? <td colSpan={cols.length} className="small faint">No {side === 'ig' ? 'Instagram account linked to this Page' : 'Facebook Page'} on this token.</td>
        : cols.map(([k]) => cell(k))}
    </tr>
  );
}
