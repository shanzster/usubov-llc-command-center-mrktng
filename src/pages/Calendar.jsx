import { useCallback, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Segmented, Modal, StatusPill, BrandPill, FilterPill, BrandAvatarPicker } from '../components/ui.jsx';
import Thumb from '../components/Thumb.jsx';
import PostEditor, { newPost } from '../components/PostEditor.jsx';
import PublishKit from '../components/PublishKit.jsx';
import MetaCalendarLoader from '../components/MetaCalendarLoader.jsx';
import { metaReady, invalidateMeta } from '../services/meta.js';
import { PLATFORMS, PLATFORM_LABEL, POST_STATUSES, POST_STATUS_LABEL } from '../data/brands.js';
import { toDateKey, todayKey, monthGrid, startOfWeek, daysInRange, sameDay, combineDateTime, timeOf, isPast, weekLabel } from '../utils/dates.js';
import { uid } from '../utils/ids.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Calendar() {
  const { state, api } = useApp();
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(new Date());
  const [brandId, setBrandId] = useState('');
  const [platform, setPlatform] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [kit, setKit] = useState(null);
  const [markerModal, setMarkerModal] = useState(false);
  const [marker, setMarker] = useState({ brandId: '', name: '', type: 'launch', start: todayKey(), end: todayKey() });
  const [fillModal, setFillModal] = useState(false);
  const [fill, setFill] = useState({ scope: 'tier1', range: 'day' });

  // Posts that live on Meta's side: Facebook posts scheduled in Business Suite and everything already published.
  const [showMeta, setShowMeta] = useState(true);
  const [metaByBrand, setMetaByBrand] = useState({});
  const [metaTick, setMetaTick] = useState(0);
  const connected = useMemo(() => state.brands.filter((b) => metaReady(b.id)), [state.brands]);
  const [metaStatus, setMetaStatus] = useState({});
  const onMetaData = useCallback((id, items, loading, error) => {
    setMetaByBrand((m) => (m[id] === items ? m : { ...m, [id]: items }));
    setMetaStatus((st) => (st[id]?.loading === loading && st[id]?.error === error ? st : { ...st, [id]: { loading, error } }));
    if (error) console.warn('Meta calendar failed for', id, error);
  }, []);
  const metaLoading = connected.some((b) => !metaStatus[b.id] || metaStatus[b.id].loading);
  const metaErrors = connected.map((b) => metaStatus[b.id]?.error && `${b.name}: ${metaStatus[b.id].error}`).filter(Boolean);
  const metaPosts = useMemo(() => {
    const publishedHere = new Set(state.posts.map((p) => p.published?.id).filter(Boolean));
    return Object.values(metaByBrand).flat().filter((p) => !publishedHere.has(p.metaId));
  }, [metaByBrand, state.posts]);
  const allPosts = useMemo(() => (showMeta ? [...state.posts, ...metaPosts] : state.posts), [state.posts, metaPosts, showMeta]);
  const metaSummary = useMemo(() => {
    const inView = (d) => (view === 'month' ? d.getMonth() === cursor.getMonth() && d.getFullYear() === cursor.getFullYear() : view === 'week' ? daysInRange(startOfWeek(cursor), 7).some((x) => sameDay(x, d)) : sameDay(d, cursor));
    const counts = {};
    for (const p of metaPosts) if (p.scheduledAt && inView(new Date(p.scheduledAt))) counts[p.brandId] = (counts[p.brandId] || 0) + 1;
    return Object.entries(counts).map(([id, n]) => [state.brands.find((b) => b.id === id)?.name || id, n]).sort((a, b) => b[1] - a[1]);
  }, [metaPosts, view, cursor, state.brands]);
  const posts = useMemo(() => allPosts.filter((p) => (!brandId || p.brandId === brandId) && (!platform || p.platform === platform) && (!status || p.status === status)), [allPosts, brandId, platform, status]);
  const openPost = (p) => { if (p.meta) { if (p.meta.permalink) window.open(p.meta.permalink, '_blank', 'noopener'); } else setEditing(p); };
  const markers = state.campaignMarkers.filter((m) => !brandId || m.brandId === brandId);
  const brandOf = (id) => state.brands.find((b) => b.id === id);

  const days = view === 'month' ? monthGrid(cursor) : view === 'week' ? daysInRange(startOfWeek(cursor), 7) : [cursor];
  const postsOn = (d) => posts.filter((p) => p.scheduledAt && sameDay(p.scheduledAt, d)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const markersOn = (d) => markers.filter((m) => toDateKey(d) >= m.start && toDateKey(d) <= m.end);

  function move(n) {
    const d = new Date(cursor);
    if (view === 'month') d.setMonth(d.getMonth() + n); else d.setDate(d.getDate() + n * (view === 'week' ? 7 : 1));
    setCursor(d);
  }

  function autoFill() {
    const brands = state.brands.filter((b) => fill.scope === 'all' || (fill.scope === 'tier1' ? b.tier === 1 : b.id === fill.scope));
    const dayList = fill.range === 'day' ? [cursor] : daysInRange(startOfWeek(cursor), 7);
    const items = [];
    for (const b of brands) for (const d of dayList) {
      const key = toDateKey(d);
      const existing = state.posts.filter((p) => p.brandId === b.id && p.scheduledAt && toDateKey(p.scheduledAt) === key);
      b.slots.forEach((time, i) => {
        if (existing.some((p) => p.slot === i + 1 || timeOf(p.scheduledAt) === time)) return;
        items.push(newPost({ brandId: b.id, slot: i + 1, scheduledAt: combineDateTime(key, time), status: 'idea', platform: PLATFORMS[i % PLATFORMS.length] }));
      });
    }
    items.forEach((it, i) => api.add('posts', it, i === 0 ? `Auto-filled ${items.length} empty slots for ${brands.length} brand(s)` : undefined));
    setFillModal(false);
  }

  function addMarker() {
    if (!marker.brandId || !marker.name) return;
    api.add('campaignMarkers', { id: uid('mk'), ...marker }, `Added ${marker.type} marker "${marker.name}" for ${brandOf(marker.brandId)?.name}`);
    setMarkerModal(false);
  }

  const title = view === 'month' ? cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : view === 'week' ? weekLabel(cursor) : cursor.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <>
      <PageHead title="Content calendar" sub="Idea → Drafting → Ready → Scheduled → Posted. Three slots per brand per day.">
        <button className="btn" onClick={() => setFillModal(true)}>Auto-fill slots</button>
        <button className="btn" onClick={() => setMarkerModal(true)}>+ Campaign marker</button>
        <button className="btn primary" onClick={() => setEditing(newPost({ brandId, scheduledAt: combineDateTime(toDateKey(cursor), '09:00') }))}>+ New post</button>
      </PageHead>

      <div className="cal-toolbar">
        <div className="btn-group"><button onClick={() => move(-1)}>‹</button><button onClick={() => setCursor(new Date())}>Today</button><button onClick={() => move(1)}>›</button></div>
        <h2 style={{ minWidth: 220 }}>{title}</h2>
        <Segmented value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} />
        <span className="spacer" />
        <BrandPill brands={state.brands} value={brandId} onChange={setBrandId} />
        <FilterPill label="Platform" value={platform} onChange={setPlatform} options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_LABEL[p] }))} />
        <FilterPill label="Status" value={status} onChange={setStatus} options={POST_STATUSES.map((s) => ({ value: s, label: POST_STATUS_LABEL[s] }))} />
        {connected.length > 0 && <label className="small row" style={{ gap: 6 }} title="Every post published on Instagram and Facebook, plus Facebook posts scheduled through the API. Posts scheduled inside Meta Business Suite are not exposed by Meta until they go live."><input type="checkbox" checked={showMeta} onChange={(e) => setShowMeta(e.target.checked)} /> Meta posts <span className="faint">{showMeta && metaLoading ? '(loading…)' : `(${metaPosts.length})`}</span></label>}
        {connected.length > 0 && showMeta && <button className="btn sm ghost" onClick={() => { invalidateMeta('metacal:'); setMetaByBrand({}); setMetaTick(metaTick + 1); }}>↻</button>}
        {connected.length > 0 && showMeta && !metaLoading && metaSummary.length > 0 && <span className="small faint">{view === 'month' ? 'This month' : view === 'week' ? 'This week' : 'Today'}: {metaSummary.map(([name, n]) => `${name} ${n}`).join(' · ')}</span>}
      </div>
      {showMeta && connected.map((b) => <MetaCalendarLoader key={`${b.id}:${metaTick}`} brand={b} onData={onMetaData} />)}
      {showMeta && metaErrors.length > 0 && <div className="notice critical mb small">Could not load Meta posts · {metaErrors.join(' · ')}</div>}

      {view === 'month' && (
        <div className="cal-month">
          {DOW.map((d) => <div key={d} className="cal-dow">{d}</div>)}
          {days.map((d) => {
            const list = postsOn(d); const mk = markersOn(d);
            const dim = d.getMonth() !== cursor.getMonth();
            return (
              <div key={d.toISOString()} className={`cal-cell ${dim ? 'dim' : ''} ${sameDay(d, new Date()) ? 'today' : ''}`} onClick={() => { setCursor(d); setView('day'); }}>
                <span className="dnum">{d.getDate()}</span>
                {mk.slice(0, 1).map((m) => <span key={m.id} className="chip marker" title={m.name}>{m.type === 'launch' ? '★' : '◐'} {m.name}</span>)}
                {list.slice(0, 4).map((p) => <Chip key={p.id} post={p} brand={brandOf(p.brandId)} onClick={(e) => { e.stopPropagation(); openPost(p); }} />)}
                {list.length > 4 && <span className="small faint">+{list.length - 4} more</span>}
                <span className="addday" title="New post on this day" onClick={(e) => { e.stopPropagation(); setEditing(newPost({ brandId, scheduledAt: combineDateTime(toDateKey(d), '09:00') })); }}>＋</span>
              </div>
            );
          })}
        </div>
      )}

      {view === 'week' && (
        <div className="cal-week">
          {days.map((d) => (
            <div key={d.toISOString()} className={`cal-day-col ${sameDay(d, new Date()) ? 'today' : ''}`}>
              <h4>{DOW[(d.getDay() + 6) % 7]} {d.getDate()}</h4>
              {markersOn(d).map((m) => <div key={m.id} className="chip marker mb" style={{ marginBottom: 6 }}>{m.type === 'launch' ? '★' : '◐'} {m.name}</div>)}
              <div className="stack" style={{ gap: 6 }}>
                {postsOn(d).map((p) => <PostCard key={p.id} post={p} brand={brandOf(p.brandId)} onClick={() => openPost(p)} />)}
                <button className="btn ghost sm" onClick={() => setEditing(newPost({ brandId, scheduledAt: combineDateTime(toDateKey(d), '09:00') }))}>+ add</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'day' && (
        <div className="grid" style={{ gridTemplateColumns: '1fr 300px' }}>
          <div className="card">
            {markersOn(cursor).map((m) => <div key={m.id} className="notice warn mb">{m.type === 'launch' ? '★ Collection launch' : '◐ Seasonal campaign'}: <b>{m.name}</b> · {brandOf(m.brandId)?.name} <button className="btn ghost sm" style={{ float: 'right' }} onClick={() => api.remove('campaignMarkers', m.id, `Removed marker ${m.name}`)}>remove</button></div>)}
            {postsOn(cursor).length === 0 ? <div className="empty"><h3>No posts on this day</h3><div className="small">Use “Auto-fill slots” to create the 3-a-day template for each brand, or add a post.</div></div> : (
              <div className="stack">{postsOn(cursor).map((p) => <PostCard key={p.id} post={p} brand={brandOf(p.brandId)} onClick={() => openPost(p)} onKit={p.status !== 'posted' && !p.meta ? () => setKit(p) : null} full />)}</div>
            )}
          </div>
          <div className="card">
            <h3 className="mb">Slot coverage</h3>
            {(brandId ? state.brands.filter((b) => b.id === brandId) : state.brands).map((b) => {
              const list = allPosts.filter((p) => p.brandId === b.id && p.scheduledAt && sameDay(p.scheduledAt, cursor));
              return (
                <div key={b.id} className="row small" style={{ padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
                  <span className="brand-badge"><span className="swatch" style={{ background: b.color }} />{b.name}</span>
                  <span className="spacer" />
                  <span style={{ color: list.length >= b.slots.length ? 'var(--good)' : 'var(--text-3)' }}>{list.length}/{b.slots.length}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {editing && <PostEditor post={editing} onClose={() => setEditing(null)} />}
      {kit && <PublishKit post={state.posts.find((p) => p.id === kit.id) || kit} onClose={() => setKit(null)} onEdit={() => { setEditing(kit); setKit(null); }} />}

      {markerModal && (
        <Modal title="Campaign marker" onClose={() => setMarkerModal(false)} footer={<><button className="btn" onClick={() => setMarkerModal(false)}>Cancel</button><button className="btn primary" disabled={!marker.brandId || !marker.name} onClick={addMarker}>Add marker</button></>}>
          <div className="lite-form">
            <div><div className="cmp-label">Brand</div><BrandAvatarPicker brands={state.brands} value={marker.brandId} onChange={(v) => setMarker({ ...marker, brandId: v })} /></div>
            <div><div className="cmp-label">What is it</div><input className="input" autoFocus value={marker.name} onChange={(e) => setMarker({ ...marker, name: e.target.value })} placeholder="Boots launch, Black Friday, Spring edit…" /></div>
            <div><div className="cmp-label">Type</div><div className="pills"><button className={marker.type === 'launch' ? 'on' : ''} onClick={() => setMarker({ ...marker, type: 'launch' })}>★ Collection launch</button><button className={marker.type === 'seasonal' ? 'on' : ''} onClick={() => setMarker({ ...marker, type: 'seasonal' })}>◐ Seasonal campaign</button></div></div>
            <div><div className="cmp-label">Dates</div><div className="pills when">
              <label className="datepill"><span>From {new Date(marker.start + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><input type="date" value={marker.start} onChange={(e) => setMarker({ ...marker, start: e.target.value, end: marker.end < e.target.value ? e.target.value : marker.end })} /></label>
              <label className="datepill"><span>to {new Date(marker.end + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span><input type="date" value={marker.end} min={marker.start} onChange={(e) => setMarker({ ...marker, end: e.target.value })} /></label>
            </div></div>
          </div>
        </Modal>
      )}

      {fillModal && (
        <Modal title="Auto-fill posting slots" onClose={() => setFillModal(false)} footer={<><button className="btn" onClick={() => setFillModal(false)}>Cancel</button><button className="btn primary" onClick={autoFill}>Create idea posts</button></>}>
          <div className="lite-form">
            <p className="muted" style={{ margin: 0 }}>Creates an <b>Idea</b> post for every empty slot in each brand's 3-a-day template. Existing posts are left alone.</p>
            <div><div className="cmp-label">Which brands</div><div className="pills"><button className={fill.scope === 'tier1' ? 'on' : ''} onClick={() => setFill({ ...fill, scope: 'tier1' })}>Tier 1</button><button className={fill.scope === 'all' ? 'on' : ''} onClick={() => setFill({ ...fill, scope: 'all' })}>All 15</button></div>
              <div className="small faint" style={{ margin: '8px 0 4px' }}>or one brand</div>
              <BrandAvatarPicker brands={state.brands} value={['tier1', 'all'].includes(fill.scope) ? '' : fill.scope} onChange={(v) => setFill({ ...fill, scope: v })} /></div>
            <div><div className="cmp-label">Range</div><div className="pills"><button className={fill.range === 'day' ? 'on' : ''} onClick={() => setFill({ ...fill, range: 'day' })}>{cursor.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} only</button><button className={fill.range === 'week' ? 'on' : ''} onClick={() => setFill({ ...fill, range: 'week' })}>Week of {weekLabel(cursor)}</button></div></div>
          </div>
        </Modal>
      )}
    </>
  );
}

function Chip({ post, brand, onClick }) {
  const missed = post.status === 'scheduled' && isPast(post.scheduledAt);
  return (
    <span className={`chip ${missed ? 'missed' : post.status} ${post.meta ? 'meta' : ''}`} onClick={onClick} title={`${brand?.name} · ${PLATFORM_LABEL[post.platform]} · ${POST_STATUS_LABEL[post.status]}${post.meta ? (post.meta.scheduled ? ' · scheduled in Meta Business Suite' : ' · live on Meta') : ''}`}>
      <span className="sw" style={{ background: brand?.color }} />
      {post.meta && <span className="mbadge">M</span>}{timeOf(post.scheduledAt)} {brand?.name}
    </span>
  );
}

function PostCard({ post, brand, onClick, onKit, full }) {
  const { state } = useApp();
  const missed = post.status === 'scheduled' && isPast(post.scheduledAt);
  const attached = (post.assetIds || []).map((id) => state.assets.find((a) => a.id === id)).filter(Boolean).slice(0, 4);
  return (
    <div className="post-card" onClick={onClick} style={{ borderLeft: `3px solid ${brand?.color || 'var(--border)'}` }}>
      <div className="row between small">
        <span><b>{timeOf(post.scheduledAt)}</b> · {PLATFORM_LABEL[post.platform]}</span>
        <span className="row" style={{ gap: 6 }}>{post.meta && <span className="pill accent" style={{ fontSize: 10 }}>{post.meta.scheduled ? 'Meta Business Suite' : 'Live on Meta'}</span>}<StatusPill status={missed ? 'suspended' : post.status} label={missed ? 'Missed' : POST_STATUS_LABEL[post.status]} />{onKit && <button className="btn sm primary" onClick={(e) => { e.stopPropagation(); onKit(); }}>Publish kit</button>}{post.meta?.permalink && <a className="btn sm" href={post.meta.permalink} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Open ↗</a>}</span>
      </div>
      <div className="row small"><span className="brand-badge"><span className="swatch" style={{ background: brand?.color }} />{brand?.name}</span>{post.pillar && <span className="tag">{post.pillar}</span>}</div>
      <div className="cap" style={full ? { WebkitLineClamp: 3 } : undefined}>{post.caption || <i className="faint">No caption yet</i>}</div>
      {post.meta?.thumb && <div className="thumbs"><img src={post.meta.thumb} alt="" style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 6 }} /></div>}
      {attached.length > 0 && <div className="thumbs">{attached.map((a) => <span key={a.id} style={{ width: 34, height: 34, borderRadius: 6, overflow: 'hidden', background: 'var(--surface-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Thumb asset={a} style={{ width: 34, height: 34, objectFit: 'cover' }} /></span>)}</div>}
    </div>
  );
}

