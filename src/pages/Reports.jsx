import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, Stat, BrandContextBar, BrandBadge, StatusPill, Empty, Segmented } from '../components/ui.jsx';
import { PLATFORM_LABEL, PLATFORM_SHORT, POST_FORMAT_LABEL, MIX_GROUPS } from '../data/brands.js';
import { startOfWeek, addDays, toDateKey, weekLabel, fmtDateTime, fmtDate } from '../utils/dates.js';
import { compact, pct } from '../utils/format.js';
import MetaMetrics from '../components/MetaMetrics.jsx';
import { postsInRange, sumMetrics, contentMix, followersChange, followersAt, engagementForWeek, authenticityScore, ENGAGEMENT_FIELDS } from '../utils/organic.js';

function brandWeek(state, brand, start, end) {
  const key = toDateKey(start);
  const accounts = state.socialAccounts.filter((a) => a.brandId === brand.id);
  const planned = postsInRange(state.posts, start, end, { brandId: brand.id });
  const published = postsInRange(state.posts, start, end, { brandId: brand.id, postedOnly: true });
  const target = (brand.slots?.length || 3) * 7;
  const metrics = sumMetrics(published);
  const followers = accounts.reduce((s, a) => s + (followersAt(a, toDateKey(end)) ?? a.followers ?? 0), 0);
  const delta = accounts.reduce((s, a) => { const d = followersChange(a, toDateKey(addDays(start, -1)), toDateKey(end)); return d == null ? s : s + d; }, 0);
  const top = [...published].sort((a, b) => ((b.metrics?.engagement || 0) + (b.metrics?.reach || 0) / 50) - ((a.metrics?.engagement || 0) + (a.metrics?.reach || 0) / 50)).slice(0, 3);
  const mix = contentMix(published);
  const engagement = accounts.map((a) => ({ account: a, log: engagementForWeek(a, key) }));
  const engTotals = Object.fromEntries(ENGAGEMENT_FIELDS.map(([k]) => [k, engagement.reduce((s, e) => s + (Number(e.log?.[k]) || 0), 0)]));
  const auth = accounts.length ? Math.round(accounts.reduce((s, a) => s + authenticityScore(a).pct, 0) / accounts.length) : 0;
  const byPlatform = accounts.map((a) => ({ account: a, posted: published.filter((p) => p.platform === a.platform).length, planned: planned.filter((p) => p.platform === a.platform).length }));
  const nextWeek = postsInRange(state.posts, end, addDays(end, 7), { brandId: brand.id }).length;
  const engRate = metrics.reach ? (metrics.engagement / metrics.reach) * 100 : null;
  return { brand, accounts, planned, published, target, metrics, followers, delta, top, mix, engagement, engTotals, auth, byPlatform, nextWeek, engRate };
}

export default function Reports() {
  const { state } = useApp();
  const [mode, setMode] = useState('meta');
  const [brandId, setBrandId] = useState(state.brands.find((b) => b.tier === 1)?.id || state.brands[0]?.id || '');
  const [weekCursor, setWeekCursor] = useState(startOfWeek(new Date()));
  const [copied, setCopied] = useState(false);
  const weekEnd = addDays(weekCursor, 7);
  const rows = useMemo(() => state.brands.map((b) => brandWeek(state, b, weekCursor, weekEnd)).sort((a, b) => a.brand.tier - b.brand.tier), [state, weekCursor, weekEnd]);
  const r = rows.find((x) => x.brand.id === brandId);
  const totals = { published: rows.reduce((s, x) => s + x.published.length, 0), target: rows.reduce((s, x) => s + x.target, 0), followers: rows.reduce((s, x) => s + x.followers, 0), delta: rows.reduce((s, x) => s + x.delta, 0), reach: rows.reduce((s, x) => s + x.metrics.reach, 0), engagement: rows.reduce((s, x) => s + x.metrics.engagement, 0) };

  function textReport() {
    const lines = [`Organic social · weekly report · ${weekLabel(weekCursor)}`, ''];
    const list = mode === 'portfolio' ? rows : [r];
    if (mode === 'portfolio') lines.push(`Portfolio: ${totals.published}/${totals.target} posts published (${pct(totals.published, totals.target)}%) · ${compact(totals.followers)} followers (${totals.delta >= 0 ? '+' : ''}${totals.delta}) · ${compact(totals.reach)} reach · ${compact(totals.engagement)} engagement`, '');
    for (const x of list) {
      lines.push(`${x.brand.name} (${x.brand.market}) · Tier ${x.brand.tier}`);
      lines.push(`  Posts: ${x.published.length}/${x.target} (${pct(x.published.length, x.target)}%) · ${x.byPlatform.map((p) => `${PLATFORM_SHORT[p.account.platform]} ${p.posted}`).join(', ')}`);
      lines.push(`  Followers: ${x.followers} (${x.delta >= 0 ? '+' : ''}${x.delta}) · Reach ${x.metrics.reach} · Engagement ${x.metrics.engagement}${x.engRate != null ? ` (${x.engRate.toFixed(1)}%)` : ''}`);
      lines.push(`  Engagement actions: ${ENGAGEMENT_FIELDS.map(([k, l]) => `${l.toLowerCase()} ${x.engTotals[k]}`).join(' · ')}`);
      lines.push(`  Content mix: ${MIX_GROUPS.map((g) => `${g.label} ${Math.round(x.mix.shares[g.key] * 100)}%`).join(' · ')}${x.mix.flags.length ? ` · ⚠ ${x.mix.flags.join('; ')}` : ''}`);
      lines.push(`  Authenticity: ${x.auth}% · Next week queued: ${x.nextWeek}`);
      if (x.top.length) lines.push(`  Top posts: ${x.top.map((p) => `"${(p.caption || '').slice(0, 60)}" (${PLATFORM_SHORT[p.platform]}, reach ${p.metrics?.reach || 0}, eng ${p.metrics?.engagement || 0})`).join('; ')}`);
      lines.push('');
    }
    return lines.join('\n');
  }
  const copy = () => navigator.clipboard?.writeText(textReport()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });

  return (
    <>
      <PageHead title="Reports" sub={mode === 'meta' ? 'Live Instagram and Facebook metrics from Meta for every connected brand: reach, views, profile visits, link taps, engagement, follows.' : 'What happened on organic social this week: output, followers, reach and engagement, engagement actions, content mix, authenticity. Print to PDF or copy as text for Ramal.'}>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'meta', label: 'Meta metrics' }, { value: 'portfolio', label: 'Weekly · all brands' }, { value: 'brand', label: 'Weekly · one brand' }]} />
        {mode === 'brand' && <select style={{ width: 'auto' }} value={brandId} onChange={(e) => setBrandId(e.target.value)}>{state.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        {mode !== 'meta' && <><div className="btn-group"><button onClick={() => setWeekCursor(addDays(weekCursor, -7))}>‹</button><button onClick={() => setWeekCursor(startOfWeek(new Date()))}>This week</button><button onClick={() => setWeekCursor(addDays(weekCursor, 7))}>›</button></div>
        <button className="btn" onClick={copy}>{copied ? 'Copied ✓' : 'Copy as text'}</button>
        <button className="btn primary" onClick={() => window.print()}>Print / Save PDF</button></>}
      </PageHead>
      {mode === 'meta' && <MetaMetrics />}
      {mode !== 'meta' && <><div className="print-only mb"><h1>Organic social · weekly report</h1><p className="muted">{weekLabel(weekCursor)} · prepared {fmtDate(new Date(), { year: 'numeric' })}</p></div>
      <h2 className="mb no-print">{weekLabel(weekCursor)}</h2></>}

      {mode === 'portfolio' && (
        <>
          <div className="grid grid-4 mb">
            <Stat label="Posts published vs plan" value={`${totals.published} / ${totals.target}`} delta={`${pct(totals.published, totals.target)}% across ${rows.length} brands`} deltaDir={pct(totals.published, totals.target) >= 80 ? 'up' : 'down'} />
            <Stat label="Followers" value={compact(totals.followers)} delta={`${totals.delta >= 0 ? '+' : ''}${totals.delta} this week`} deltaDir={totals.delta > 0 ? 'up' : totals.delta < 0 ? 'down' : undefined} />
            <Stat label="Reach logged" value={compact(totals.reach)} delta={`${compact(totals.engagement)} engagement`} />
            <Stat label="Avg authenticity" value={`${rows.length ? Math.round(rows.reduce((s, x) => s + x.auth, 0) / rows.length) : 0}%`} delta={`${rows.filter((x) => x.mix.flags.length).length} brands with mix warnings`} />
          </div>
          <Card title="By brand">
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Brand</th><th className="num">Posts</th><th>By account</th><th className="num">Followers</th><th className="num">Reach</th><th className="num">Eng. rate</th><th className="num">Stories</th><th className="num">Replies</th><th>Mix</th><th className="num">Auth.</th><th className="num">Next wk</th></tr></thead>
              <tbody>{rows.map((x) => (
                <tr key={x.brand.id} className="clickable" onClick={() => { setBrandId(x.brand.id); setMode('brand'); }}>
                  <td><BrandBadge brand={x.brand} link={false} /></td>
                  <td className="num" style={{ color: pct(x.published.length, x.target) < 50 ? 'var(--critical)' : undefined }}>{x.published.length}/{x.target}</td>
                  <td className="small muted">{x.byPlatform.map((p) => `${PLATFORM_SHORT[p.account.platform]} ${p.posted}`).join(' · ')}</td>
                  <td className="num">{x.followers ? compact(x.followers) : '—'}{x.delta ? <span className="small" style={{ color: x.delta > 0 ? 'var(--good)' : 'var(--critical)' }}> {x.delta > 0 ? '+' : ''}{x.delta}</span> : null}</td>
                  <td className="num">{x.metrics.reach ? compact(x.metrics.reach) : '—'}</td><td className="num">{x.engRate != null ? `${x.engRate.toFixed(1)}%` : '—'}</td>
                  <td className="num">{x.engTotals.stories || '—'}</td><td className="num">{x.engTotals.comments + x.engTotals.dms || '—'}</td>
                  <td>{x.mix.total < 5 ? <span className="faint small">—</span> : x.mix.flags.length ? <span className="pill warn">off</span> : <span className="pill good">ok</span>}</td>
                  <td className="num">{x.auth}%</td><td className="num">{x.nextWeek}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </Card>
        </>
      )}

      {mode === 'brand' && r && (
        <>
          <div className="mb"><BrandContextBar brand={r.brand} /></div>
          <div className="grid grid-4 mb">
            <Stat label="Posts published vs plan" value={`${r.published.length} / ${r.target}`} delta={`${pct(r.published.length, r.target)}% of the 3-a-day plan · ${r.planned.length - r.published.length} still in pipeline`} deltaDir={pct(r.published.length, r.target) >= 80 ? 'up' : 'down'} />
            <Stat label="Followers" value={r.followers ? compact(r.followers) : '—'} delta={r.delta ? `${r.delta > 0 ? '+' : ''}${r.delta} this week` : 'Log followers on each sub-account'} deltaDir={r.delta > 0 ? 'up' : r.delta < 0 ? 'down' : undefined} />
            <Stat label="Reach / engagement" value={r.metrics.reach ? compact(r.metrics.reach) : '—'} delta={r.metrics.engagement ? `${compact(r.metrics.engagement)} engagement${r.engRate != null ? ` · ${r.engRate.toFixed(1)}%` : ''}` : 'Enter reach and engagement on posted items'} />
            <Stat label="Authenticity" value={`${r.auth}%`} delta={r.mix.flags.length ? r.mix.flags[0] : r.mix.total >= 5 ? 'Content mix balanced' : 'Content mix: not enough posts yet'} deltaDir={r.auth >= 80 ? 'up' : r.auth < 50 ? 'down' : undefined} />
          </div>
          <div className="grid grid-2">
            <Card title="Output by sub-account">
              <table className="table"><thead><tr><th>Account</th><th>Status</th><th className="num">Posted</th><th className="num">Planned</th><th className="num">Followers</th><th className="num">Auth.</th></tr></thead>
                <tbody>{r.byPlatform.map((p) => <tr key={p.account.id}><td><span className="subacct" style={{ background: 'var(--surface-3)' }}>{PLATFORM_SHORT[p.account.platform]}</span> {p.account.handle || PLATFORM_LABEL[p.account.platform]}</td><td><StatusPill status={p.account.status} /></td><td className="num">{p.posted}</td><td className="num">{p.planned}</td><td className="num">{p.account.followers || '—'}</td><td className="num">{authenticityScore(p.account).pct}%</td></tr>)}</tbody></table>
              <h3 className="mt mb">Formats</h3>
              <div className="row small">{Object.entries(r.mix.formats).map(([f, n]) => <span key={f} className="pill">{POST_FORMAT_LABEL[f] || f} · {n}</span>)}{!Object.keys(r.mix.formats).length && <span className="faint">—</span>}</div>
            </Card>
            <Card title="Engagement actions this week" sub="From the weekly log on each sub-account">
              <table className="table"><thead><tr><th>Action</th>{r.accounts.map((a) => <th key={a.id} className="num">{PLATFORM_SHORT[a.platform]}</th>)}<th className="num">Total</th></tr></thead>
                <tbody>{ENGAGEMENT_FIELDS.map(([k, l]) => <tr key={k}><td>{l}</td>{r.engagement.map((e) => <td key={e.account.id} className="num">{e.log ? e.log[k] || 0 : <span className="faint">—</span>}</td>)}<td className="num"><b>{r.engTotals[k]}</b></td></tr>)}</tbody></table>
              {r.engagement.some((e) => e.log?.notes) && <div className="small muted mt">{r.engagement.filter((e) => e.log?.notes).map((e) => <div key={e.account.id}><b>{PLATFORM_SHORT[e.account.platform]}:</b> {e.log.notes}</div>)}</div>}
            </Card>
            <Card title="Content mix" sub="Published this week by pillar group">
              {r.published.length === 0 ? <div className="small faint">No posts marked posted this week.</div> : MIX_GROUPS.map((g) => <div key={g.key} className="row small" style={{ padding: '4px 0' }}><span style={{ width: 170 }}>{g.label}</span><div className="meter" style={{ flex: 1 }}><div style={{ width: `${r.mix.shares[g.key] * 100}%` }} /></div><span style={{ width: 40, textAlign: 'right' }}>{Math.round(r.mix.shares[g.key] * 100)}%</span></div>)}
              {r.mix.flags.length > 0 && <div className="notice warn mt">{r.mix.flags.join(' · ')}</div>}
            </Card>
            <Card title="Top posts" sub="By engagement and reach entered on posted items">
              {r.top.length === 0 ? <div className="small faint">Add reach and engagement to posted items to rank them.</div> : r.top.map((p, i) => <div key={p.id} className="alert-row"><span className="avatar" style={{ background: 'var(--text)', color: '#fff' }}>{i + 1}</span><div style={{ flex: 1, minWidth: 0 }}><div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.caption}</div><div className="small faint">{PLATFORM_LABEL[p.platform]} · {POST_FORMAT_LABEL[p.format] || 'Image'} · {fmtDateTime(p.postedAt || p.scheduledAt)} · reach {p.metrics?.reach || 0} · engagement {p.metrics?.engagement || 0}</div></div></div>)}
              <div className="small faint mt">Next week: {r.nextWeek} posts already queued.</div>
            </Card>
          </div>
        </>
      )}
      {mode === 'brand' && !r && <Empty title="No brands yet" />}
    </>
  );
}
