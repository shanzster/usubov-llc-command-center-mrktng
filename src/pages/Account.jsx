import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, Field, Check, BrandContextBar, StatusPill, Empty, Stat, TierPill } from '../components/ui.jsx';
import PostEditor, { newPost } from '../components/PostEditor.jsx';
import PublishKit from '../components/PublishKit.jsx';
import Thumb from '../components/Thumb.jsx';
import { PLATFORM_LABEL, PLATFORM_SPECS, PLATFORM_SHORT, ACCOUNT_STATUSES, POST_STATUS_LABEL, AUTHENTICITY_CHECKS, AUTHENTICITY_GROUPS, ACCESS_LEVELS } from '../data/brands.js';
import { authenticityScore, ENGAGEMENT_FIELDS, weekRange } from '../utils/organic.js';
import { weekLabel } from '../utils/dates.js';
import { looksLikeCredential } from '../utils/rules.js';
import { fmtDateTime, fmtDate, relTime, todayKey, isPast, startOfWeek, addDays } from '../utils/dates.js';
import { uid } from '../utils/ids.js';

const SETUP = [['bio', 'Bio written in the brand voice and market language'], ['link', 'Store link in profile'], ['highlights', 'Highlights / pinned content set up'], ['first9', 'First 9 posts published']];
const TABS = ['Queue', 'Authenticity', 'Weekly log', 'Profile', 'Hashtag sets', 'Growth', 'Creatives used'];
const PROFILE_FIELDS = ['status', 'handle', 'url', 'bio', 'linkInBio', 'loginRef', 'notes', 'setup', 'access'];
const pick = (a) => Object.fromEntries(PROFILE_FIELDS.map((k) => [k, k === 'setup' ? { ...(a.setup || {}) } : (a[k] ?? '')]));

export default function Account() {
  const { id, platform } = useParams();
  const { state } = useApp();
  const brand = state.brands.find((b) => b.id === id);
  const account = state.socialAccounts.find((a) => a.brandId === id && a.platform === platform);
  if (!brand || !account) return <Empty title="Sub-account not found"><Link to={brand ? `/brands/${brand.id}` : '/brands'}>Back</Link></Empty>;
  return <AccountInner key={account.id} brand={brand} account={account} />;
}

function AccountInner({ brand, account }) {
  const { state, api } = useApp();
  const [tab, setTab] = useState(TABS[0]);
  const [form, setForm] = useState(() => pick(account));
  const [editing, setEditing] = useState(null);
  const [kit, setKit] = useState(null);
  const [err, setErr] = useState('');
  const [logEntry, setLogEntry] = useState({ date: todayKey(), followers: '' });
  const [newSet, setNewSet] = useState({ name: '', tags: '' });
  const wk = weekRange();
  const [logWeek, setLogWeek] = useState(wk.key);
  const existingLog = (account.engagementLog || []).find((e) => e.week === logWeek);
  const [eng, setEng] = useState(() => ({ stories: '', comments: '', dms: '', outbound: '', ugc: '', notes: '' }));
  const auth = authenticityScore(account);
  const spec = PLATFORM_SPECS[account.platform];
  const dirty = JSON.stringify(form) !== JSON.stringify(pick(account));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const posts = useMemo(() => state.posts.filter((p) => p.brandId === brand.id && p.platform === account.platform).sort((a, b) => (a.scheduledAt || '').localeCompare(b.scheduledAt || '')), [state.posts, brand.id, account.platform]);
  const upcoming = posts.filter((p) => p.status !== 'posted');
  const posted = posts.filter((p) => p.status === 'posted').reverse();
  const ws = startOfWeek(new Date()); const we = addDays(ws, 7);
  const thisWeek = posts.filter((p) => p.scheduledAt && new Date(p.scheduledAt) >= ws && new Date(p.scheduledAt) < we);
  const usedAssetIds = [...new Set(posts.flatMap((p) => p.assetIds || []))];
  const usedAssets = usedAssetIds.map((x) => state.assets.find((a) => a.id === x)).filter(Boolean);
  const log = [...(account.followerLog || [])].sort((a, b) => a.date.localeCompare(b.date));
  const setupDone = SETUP.filter(([k]) => account.setup?.[k]).length;
  function saveLog() {
    const entry = { week: logWeek, ...Object.fromEntries(ENGAGEMENT_FIELDS.map(([k]) => [k, Number(eng[k]) || 0])), notes: eng.notes || '' };
    const engagementLog = [...(account.engagementLog || []).filter((e) => e.week !== logWeek), entry].sort((a, b) => b.week.localeCompare(a.week));
    api.update('socialAccounts', account.id, { engagementLog }, `Logged weekly engagement for ${brand.name} ${PLATFORM_LABEL[account.platform]} (${logWeek})`);
    setEng({ stories: '', comments: '', dms: '', outbound: '', ugc: '', notes: '' });
  }
  function toggleAuth(key, v) { api.update('socialAccounts', account.id, { authenticity: { ...(account.authenticity || {}), [key]: v } }); }

  function save() {
    if (looksLikeCredential(form.loginRef) || looksLikeCredential(form.notes)) return setErr('Credentials are never stored here. Use a reference to your password manager entry instead.');
    setErr('');
    api.update('socialAccounts', account.id, { ...form }, `Updated ${PLATFORM_LABEL[account.platform]} sub-account for ${brand.name}`);
    if (form.handle !== brand.handles?.[account.platform]) api.update('brands', brand.id, { handles: { ...brand.handles, [account.platform]: form.handle } });
  }
  function addLog() {
    const n = Number(logEntry.followers); if (!logEntry.date || Number.isNaN(n)) return;
    const followerLog = [...(account.followerLog || []).filter((l) => l.date !== logEntry.date), { date: logEntry.date, followers: n }];
    api.update('socialAccounts', account.id, { followerLog, followers: n }, `Logged ${n} followers for ${brand.name} ${PLATFORM_LABEL[account.platform]}`);
    setLogEntry({ date: todayKey(), followers: '' });
  }
  function addSet() {
    if (!newSet.name || !newSet.tags) return;
    const hashtagSets = [...(account.hashtagSets || []), { id: uid('hs'), name: newSet.name, tags: newSet.tags.trim() }];
    api.update('socialAccounts', account.id, { hashtagSets }, `Added hashtag set "${newSet.name}" to ${brand.name} ${PLATFORM_LABEL[account.platform]}`);
    setNewSet({ name: '', tags: '' });
  }
  function removeSet(sid) {
    const hashtagSets = (account.hashtagSets || []).filter((s) => s.id !== sid);
    api.update('socialAccounts', account.id, { hashtagSets });
  }
  const maxF = Math.max(1, ...log.map((l) => l.followers));
  const growth = log.length >= 2 ? log.at(-1).followers - log.at(-2).followers : null;

  return (
    <>
      <div className="row small muted mb" style={{ gap: 6 }}><Link to="/brands">Brand hub</Link><span>›</span><Link to={`/brands/${brand.id}`}>{brand.name}</Link><span>›</span><span>{PLATFORM_LABEL[account.platform]}</span></div>
      <PageHead title={<span className="row" style={{ gap: 12 }}><span className="subacct" style={{ fontSize: 14, padding: '6px 10px', background: 'var(--surface-3)' }}>{PLATFORM_SHORT[account.platform]}</span>{account.handle || `${brand.name} on ${PLATFORM_LABEL[account.platform]}`}</span>} sub={`${PLATFORM_LABEL[account.platform]} sub-account · ${spec.bestFor}`}>
        <StatusPill status={account.status} />
        <span className={`pill ${account.access === 'limited' ? 'warn' : account.access === 'none' ? '' : 'good'}`}>{ACCESS_LEVELS[account.access] || ACCESS_LEVELS.admin}</span>
        <TierPill tier={brand.tier} />
        {account.url && <a className="btn" href={account.url} target="_blank" rel="noreferrer">Open profile ↗</a>}
        {dirty && <button className="btn primary" onClick={save}>Save changes</button>}
        <button className="btn" onClick={() => setEditing(newPost({ brandId: brand.id, platform: account.platform }))}>+ Post</button>
      </PageHead>
      <BrandContextBar brand={brand} />
      {err && <div className="notice critical mt">{err}</div>}
      <div className="grid grid-4 mt mb">
        <Stat label="Followers" value={account.followers || 0} delta={growth != null ? `${growth >= 0 ? '+' : ''}${growth} since last log` : 'Log followers weekly in Growth'} deltaDir={growth > 0 ? 'up' : growth < 0 ? 'down' : undefined} />
        <Stat label="Last post" value={account.lastPostAt ? relTime(account.lastPostAt) : '—'} delta={account.lastPostAt ? fmtDateTime(account.lastPostAt) : 'Nothing marked posted yet'} />
        <Stat label="This week" value={`${thisWeek.filter((p) => p.status === 'posted').length} / ${thisWeek.length}`} delta="posted / planned on this account" />
        <Stat label="Authenticity" value={`${auth.pct}%`} delta={`${auth.done}/${auth.total} signals · setup ${setupDone}/4`} deltaDir={auth.pct >= 80 ? 'up' : auth.pct < 50 ? 'down' : undefined} />
      </div>
      <div className="tabs">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}{t === 'Queue' && upcoming.length ? ` · ${upcoming.length}` : ''}</button>)}</div>

      {tab === 'Queue' && (
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Card title="Up next" sub="Open the publish kit to copy the caption, download creatives, and mark posted" actions={<button className="btn sm primary" onClick={() => setEditing(newPost({ brandId: brand.id, platform: account.platform }))}>+ Post</button>}>
            {upcoming.length === 0 ? <Empty title="Nothing queued">Add a post, or auto-fill slots from the calendar.</Empty> : upcoming.slice(0, 20).map((p) => {
              const missed = p.status === 'scheduled' && isPast(p.scheduledAt);
              const first = (p.assetIds || []).map((x) => state.assets.find((a) => a.id === x)).find(Boolean);
              return (
                <div key={p.id} className="alert-row">
                  <span style={{ width: 44, height: 44, borderRadius: 10, overflow: 'hidden', background: 'var(--surface-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{first ? <Thumb asset={first} style={{ width: 44, height: 44, objectFit: 'cover' }} /> : <span className="faint">—</span>}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row small"><b>{fmtDateTime(p.scheduledAt)}</b><StatusPill status={missed ? 'suspended' : p.status} label={missed ? 'Missed' : POST_STATUS_LABEL[p.status]} />{p.pillar && <span className="tag">{p.pillar}</span>}</div>
                    <div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.caption || <i>No caption yet</i>}</div>
                  </div>
                  <button className="btn sm" onClick={() => setEditing(p)}>Edit</button>
                  <button className="btn sm primary" onClick={() => setKit(p)}>Publish kit</button>
                </div>
              );
            })}
          </Card>
          <Card title="Posted" sub={`${posted.length} on this account`}>
            {posted.length === 0 ? <div className="small faint">Nothing posted yet.</div> : posted.slice(0, 15).map((p) => (
              <div key={p.id} className="alert-row" style={{ cursor: 'pointer' }} onClick={() => setEditing(p)}>
                <div style={{ flex: 1, minWidth: 0 }}><div className="small"><b>{fmtDateTime(p.postedAt || p.scheduledAt)}</b> {p.pillar && <span className="tag">{p.pillar}</span>}</div><div className="small muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.caption}</div></div>
                <span className="small faint">{p.metrics?.reach ? `${p.metrics.reach} reach` : ''}{p.metrics?.engagement ? ` · ${p.metrics.engagement} eng.` : ''}</span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'Authenticity' && (
        <div className="grid grid-2">
          {AUTHENTICITY_GROUPS.map((g) => {
            const items = AUTHENTICITY_CHECKS.filter((c) => c.group === g); const done = items.filter((c) => account.authenticity?.[c.key]).length;
            return (
              <Card key={g} title={g} sub={`${done}/${items.length}`}>
                {items.map((c) => <Check key={c.key} checked={account.authenticity?.[c.key]} label={c.label} onChange={(v) => toggleAuth(c.key, v)} />)}
                <div className="meter mt"><div style={{ width: `${(done / items.length) * 100}%` }} /></div>
              </Card>
            );
          })}
          <div className="notice info" style={{ gridColumn: '1 / -1' }}>Review this list monthly. The score feeds the dashboard, the Authenticity page, and the weekly report. The Playbook on the Authenticity page explains each signal.</div>
        </div>
      )}

      {tab === 'Weekly log' && (
        <div className="grid grid-2">
          <Card title="Log this week's engagement" sub="Takes a minute on Friday. Shows up in the weekly report.">
            <div className="row mb"><span className="small muted">Week</span><input className="input" type="date" style={{ maxWidth: 170 }} value={logWeek} onChange={(e) => setLogWeek(e.target.value)} /><span className="small faint">{weekLabel(new Date(logWeek))}</span></div>
            {existingLog && <div className="notice info mb">Already logged for this week: {ENGAGEMENT_FIELDS.map(([k, l]) => `${l.toLowerCase()} ${existingLog[k] || 0}`).join(' · ')}. Saving again replaces it.</div>}
            <div className="form-grid">
              {ENGAGEMENT_FIELDS.map(([k, l]) => <Field key={k} label={l}><input className="input" type="number" min="0" value={eng[k]} onChange={(e) => setEng({ ...eng, [k]: e.target.value })} placeholder={existingLog ? String(existingLog[k] || 0) : '0'} /></Field>)}
              <Field label="Notes for the report" full><textarea rows={2} value={eng.notes} onChange={(e) => setEng({ ...eng, notes: e.target.value })} placeholder="What worked, what to try next week" /></Field>
            </div>
            <button className="btn primary mt" onClick={saveLog}>Save week</button>
          </Card>
          <Card title="History">
            {(account.engagementLog || []).length === 0 ? <div className="small faint">No weeks logged yet.</div> : (
              <table className="table"><thead><tr><th>Week</th>{ENGAGEMENT_FIELDS.map(([k, l]) => <th key={k} className="num" title={l}>{l.split(' ')[0]}</th>)}</tr></thead>
                <tbody>{(account.engagementLog || []).slice(0, 12).map((e) => <tr key={e.week}><td>{fmtDate(e.week)}</td>{ENGAGEMENT_FIELDS.map(([k]) => <td key={k} className="num">{e[k] || 0}</td>)}</tr>)}</tbody></table>
            )}
          </Card>
        </div>
      )}

      {tab === 'Profile' && (
        <div className="grid grid-2">
          <Card title="Profile" sub="What is on the account right now">
            <div className="form-grid">
              <Field label="Status"><select value={form.status} onChange={(e) => set('status', e.target.value)}>{ACCOUNT_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></Field>
              <Field label="Handle"><input className="input" value={form.handle} onChange={(e) => set('handle', e.target.value)} placeholder="@brand" /></Field>
              <Field label="Our access" full hint="Admin access means auto-posting can be connected later. Manual only means every post goes through the Publish kit."><select value={form.access || 'admin'} onChange={(e) => set('access', e.target.value)}>{Object.entries(ACCESS_LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              <Field label="Profile URL" full><input className="input" value={form.url} onChange={(e) => set('url', e.target.value)} placeholder="https://" /></Field>
              <Field label={`Bio (${(form.bio || '').length}/${spec.bioMax})`} full hint={`${brand.language}, ${brand.spelling} spelling. Copy-ready.`}><textarea rows={3} value={form.bio || ''} onChange={(e) => set('bio', e.target.value)} /><div className="row mt"><button className="btn sm" onClick={() => navigator.clipboard?.writeText(form.bio || '')}>Copy bio</button>{(form.bio || '').length > spec.bioMax && <span className="counter over">Over the limit</span>}</div></Field>
              <Field label="Link in bio" full hint={brand.storeUrl ? `Store: ${brand.storeUrl}` : 'Set the store URL in the brand hub'}><input className="input" value={form.linkInBio || ''} onChange={(e) => set('linkInBio', e.target.value)} placeholder={brand.storeUrl || 'https://'} /></Field>
              <Field label="Login reference" full hint="Reference only, e.g. the password-manager entry. Never a password."><input className="input" value={form.loginRef || ''} onChange={(e) => set('loginRef', e.target.value)} /></Field>
              <Field label="Notes" full><textarea rows={3} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} placeholder="Posting rhythm, what works, who has access…" /></Field>
            </div>
          </Card>
          <div className="stack">
            <Card title="Setup checklist" sub="New-account essentials">
              {SETUP.map(([k, l]) => <Check key={k} checked={form.setup?.[k]} label={l} onChange={(v) => setForm({ ...form, setup: { ...form.setup, [k]: v } })} />)}
              <div className="meter mt"><div style={{ width: `${(SETUP.filter(([k]) => form.setup?.[k]).length / 4) * 100}%` }} /></div>
            </Card>
            <Card title={`${PLATFORM_LABEL[account.platform]} specs`}>
              <div className="small muted"><b>Caption</b> up to {spec.captionMax.toLocaleString()} characters · <b>Hashtags</b> up to {spec.hashtagsMax}</div>
              <div className="small muted mt"><b>Sizes</b><br />{spec.sizes.map((s) => <div key={s}>{s}</div>)}</div>
              <ul className="small muted mt" style={{ paddingLeft: 16, margin: 0 }}>{spec.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </Card>
          </div>
        </div>
      )}

      {tab === 'Hashtag sets' && (
        <div className="grid grid-2">
          <Card title="Saved hashtag sets" sub="Per account, so tags never cross brands">
            {(account.hashtagSets || []).length === 0 ? <div className="small faint">No sets yet.</div> : (account.hashtagSets || []).map((s) => (
              <div key={s.id} className="alert-row"><div style={{ flex: 1 }}><b>{s.name}</b><div className="small muted">{s.tags}</div><div className="counter">{(s.tags.match(/#\w+/g) || []).length}/{spec.hashtagsMax} tags</div></div><button className="btn sm" onClick={() => navigator.clipboard?.writeText(s.tags)}>Copy</button><button className="btn ghost sm" onClick={() => removeSet(s.id)}>✕</button></div>
            ))}
          </Card>
          <Card title="Add a set">
            <div className="form-grid">
              <Field label="Name" full><input className="input" value={newSet.name} onChange={(e) => setNewSet({ ...newSet, name: e.target.value })} placeholder="e.g. Core brand, Boots launch" /></Field>
              <Field label="Hashtags" full hint={`Max ${spec.hashtagsMax} on ${PLATFORM_LABEL[account.platform]}`}><textarea rows={3} value={newSet.tags} onChange={(e) => setNewSet({ ...newSet, tags: e.target.value })} placeholder="#brand #collection #style" /></Field>
            </div>
            <button className="btn primary mt" onClick={addSet}>Save set</button>
          </Card>
        </div>
      )}

      {tab === 'Growth' && (
        <div className="grid grid-2">
          <Card title="Follower log" sub="Log once a week. The dashboard and reports use the latest number.">
            <div className="row mb"><input className="input" type="date" style={{ maxWidth: 170 }} value={logEntry.date} onChange={(e) => setLogEntry({ ...logEntry, date: e.target.value })} /><input className="input" type="number" style={{ maxWidth: 150 }} placeholder="Followers" value={logEntry.followers} onChange={(e) => setLogEntry({ ...logEntry, followers: e.target.value })} /><button className="btn primary" onClick={addLog}>Log</button></div>
            {log.length > 0 && <div className="spark mb">{log.slice(-24).map((l) => <span key={l.date} title={`${fmtDate(l.date)}: ${l.followers}`} style={{ height: `${Math.max(6, (l.followers / maxF) * 100)}%` }} />)}</div>}
            {log.length === 0 ? <div className="small faint">No entries yet.</div> : <table className="table"><thead><tr><th>Date</th><th className="num">Followers</th><th className="num">Change</th></tr></thead><tbody>{[...log].reverse().slice(0, 12).map((l, i, arr) => { const prev = arr[i + 1]; return <tr key={l.date}><td>{fmtDate(l.date)}</td><td className="num">{l.followers}</td><td className="num" style={{ color: prev && l.followers - prev.followers < 0 ? 'var(--critical)' : 'var(--good)' }}>{prev ? `${l.followers - prev.followers >= 0 ? '+' : ''}${l.followers - prev.followers}` : '—'}</td></tr>; })}</tbody></table>}
          </Card>
          <Card title="Posting consistency" sub="Posts marked posted on this account, by week">
            {posted.length === 0 ? <div className="small faint">Nothing posted yet.</div> : (() => {
              const weeks = {};
              posted.forEach((p) => { const k = fmtDate(startOfWeek(new Date(p.postedAt || p.scheduledAt))); weeks[k] = (weeks[k] || 0) + 1; });
              const rows = Object.entries(weeks).slice(0, 10);
              const max = Math.max(...rows.map(([, n]) => n));
              return rows.map(([w, n]) => <div key={w} className="row small" style={{ padding: '4px 0' }}><span style={{ width: 70 }}>{w}</span><div className="meter" style={{ flex: 1 }}><div style={{ width: `${(n / max) * 100}%` }} /></div><span style={{ width: 24, textAlign: 'right' }}>{n}</span></div>);
            })()}
          </Card>
        </div>
      )}

      {tab === 'Creatives used' && (
        <Card title={`Creatives used on ${PLATFORM_LABEL[account.platform]}`} sub={`${usedAssets.length} from the ${brand.name} folder`} actions={<Link className="btn sm" to={`/creatives?brand=${brand.id}`}>Open folder</Link>}>
          {usedAssets.length === 0 ? <div className="small faint">No creatives attached to this account's posts yet.</div> : <div className="media-grid dense">{usedAssets.map((a) => <div key={a.id} className="media compact" style={{ cursor: 'default' }}><div className="cover"><Thumb asset={a} /></div><div className="body"><span className="title">{a.tags?.product || a.name}</span><span className="meta">used {posts.filter((p) => p.assetIds?.includes(a.id)).length}×</span></div></div>)}</div>}
        </Card>
      )}

      {editing && <PostEditor post={editing} onClose={() => setEditing(null)} lockBrand />}
      {kit && <PublishKit post={state.posts.find((p) => p.id === kit.id) || kit} onClose={() => setKit(null)} onEdit={() => { setEditing(kit); setKit(null); }} />}
    </>
  );
}
