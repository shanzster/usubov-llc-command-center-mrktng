import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { Card } from './ui.jsx';
import Thumb from './Thumb.jsx';
import { PLATFORM_LABEL, POST_STATUS_LABEL, SHOT_TYPES, SHOT_TYPE_LABEL, POST_FORMAT_LABEL } from '../data/brands.js';
import { fetchCatalog, fetchImageFile, fullSize, fetchScreenshot } from '../services/storefront.js';
import { assetStore } from '../services/assetStore.js';
import { saveCreative } from '../services/media.js';
import { hashFile, makeThumbnail } from '../utils/hash.js';
import { findDuplicateAsset } from '../utils/rules.js';
import { uid } from '../utils/ids.js';
import { fmtDateTime, relTime } from '../utils/dates.js';
import { useMetaIds, useMetaFeed, FEED_LIMIT } from '../hooks/useMeta.js';

const autoCatalogTried = new Set();
export function StoreTab({ brand }) {
  const { state, api } = useApp();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState([]);
  const [allImages, setAllImages] = useState(false);
  const [shot, setShot] = useState('white_background');
  const [progress, setProgress] = useState('');
  const catalog = brand.catalog || { items: [], count: 0 };
  const [all, setAll] = useState([]);
  useEffect(() => { assetStore.get(`catalog_${brand.id}`).then((rec) => setAll(rec?.products || [])).catch(() => {}); }, [brand.id]);
  const imported = new Set(state.assets.filter((a) => a.brandId === brand.id && a.sourceUrl).map((a) => a.sourceUrl));
  const products = all.filter((p) => !q || `${p.title} ${p.type} ${p.tags?.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  useEffect(() => { if (brand.storeUrl && !catalog.fetchedAt && !autoCatalogTried.has(brand.id)) { autoCatalogTried.add(brand.id); refresh(); } }, [brand.id, brand.storeUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  async function refresh() {
    setBusy('fetch'); setErr('');
    try {
      const c = await fetchCatalog(brand.storeUrl);
      await assetStore.put(`catalog_${brand.id}`, c);
      setAll(c.products);
      api.update('brands', brand.id, { catalog: { fetchedAt: c.fetchedAt, origin: c.origin, count: c.products.length, items: c.products.slice(0, 80).map((p) => ({ title: p.title, price: p.price, type: p.type })) } }, `Fetched ${c.products.length} products from the ${brand.name} store`);
    }
    catch (e) { setErr(e.message); }
    finally { setBusy(''); }
  }

  async function importSelected() {
    const list = all.filter((p) => sel.includes(p.id));
    const jobs = list.flatMap((p) => (allImages ? p.images : p.images.slice(0, 1)).map((src, i) => ({ p, src: fullSize(src), i })));
    const todo = jobs.filter((j) => !imported.has(j.src));
    setBusy('import'); setErr(''); let done = 0, skipped = jobs.length - todo.length, dupes = 0;
    for (const j of todo) {
      try {
        const file = await fetchImageFile(j.src, `${j.p.handle}${j.i ? `-${j.i + 1}` : ''}`);
        const [hash, thumb] = await Promise.all([hashFile(file), makeThumbnail(file)]);
        const dupe = findDuplicateAsset(state.assets, hash, brand.id);
        if (dupe) { dupes++; continue; }
        const id = uid('ast');
        const hosted = await saveCreative(id, { blob: file, thumb, name: file.name, type: file.type }, state, { brandId: brand.id });
        api.add('assets', { id, brandId: brand.id, packageId: null, role: null, type: 'image', name: file.name, fileUrl: hosted.fileUrl, cloudinary: hosted.cloudinary, thumb: null, stored: true, hash, size: file.size, mime: file.type, sourceUrl: j.src, sourcePrompt: '', createdAt: new Date().toISOString(), tags: { product: j.p.title, collection: 'Store catalogue', shotType: shot, status: 'approved' } }, done === 0 ? `Imported store images for ${brand.name}` : undefined);
        done++;
      } catch (e) { setErr(`${j.p.title}: ${e.message}`); }
      setProgress(`${done + skipped + dupes}/${jobs.length}`);
    }
    setBusy(''); setSel([]); setProgress(`${done} imported${skipped ? `, ${skipped} already in Creatives` : ''}${dupes ? `, ${dupes} skipped as duplicates of another brand's image` : ''}.`);
  }

  if (!brand.storeUrl) return <Card title="Store"><div className="notice info">Add the store URL under <b>Links &amp; accounts</b> first. The app then reads the public product list (no login needed) so product photos can be pulled straight into this brand's Creatives and Claude knows the catalogue.</div></Card>;

  return (
    <>
    <Card title={`Store catalogue · ${catalog.count || 0} products`} sub={catalog.fetchedAt ? `Fetched ${fmtDateTime(catalog.fetchedAt)} from ${catalog.origin}` : 'Not fetched yet'} actions={<><a className="btn sm" href={brand.storeUrl} target="_blank" rel="noreferrer">Open store ↗</a><button className="btn sm primary" disabled={!!busy} onClick={refresh}>{busy === 'fetch' ? 'Fetching…' : catalog.fetchedAt ? 'Refresh' : 'Fetch products'}</button></>}>
      {err && <div className="notice critical mb">{err}</div>}
      {all.length > 0 && (
        <>
          <div className="row mb" style={{ flexWrap: 'wrap', gap: 8 }}>
            <input className="input" style={{ maxWidth: 240 }} placeholder="Filter products…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn sm" onClick={() => setSel(sel.length === products.length ? [] : products.map((p) => p.id))}>{sel.length === products.length ? 'Clear' : 'Select all shown'}</button>
            <label className="small row" style={{ gap: 6 }}><input type="checkbox" checked={allImages} onChange={(e) => setAllImages(e.target.checked)} /> all images per product (not just the first)</label>
            <select className="fpill" style={{ height: 32, width: 'auto', minWidth: 0, padding: '0 10px' }} value={shot} onChange={(e) => setShot(e.target.value)}>{SHOT_TYPES.map((s) => <option key={s} value={s}>{SHOT_TYPE_LABEL[s]}</option>)}</select>
            <button className="btn sm primary" disabled={!sel.length || !!busy} onClick={importSelected} style={{ marginLeft: 'auto' }}>{busy === 'import' ? `Importing ${progress}` : `Import ${sel.length || ''} to Creatives`}</button>
          </div>
          {progress && !busy && <div className="notice good mb">{progress}</div>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
            {products.map((p) => (
              <div key={p.id} className={`product-card ${sel.includes(p.id) ? 'on' : ''}`} onClick={() => setSel(sel.includes(p.id) ? sel.filter((x) => x !== p.id) : [...sel, p.id])}>
                {imported.has(fullSize(p.images[0] || '')) && <span className="done">in Creatives</span>}
                <div className="img">{p.images[0] ? <img src={p.images[0]} alt="" loading="lazy" /> : <span className="faint small">no image</span>}</div>
                <div className="t"><b title={p.title}>{p.title}</b><span className="muted">{p.price ? `${brand.currency} ${p.price}` : ''}{p.images.length > 1 ? ` · ${p.images.length} images` : ''}</span></div>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
    </>
  );
}


const SHOT_MAX_AGE_DAYS = 14;
const SHOT_RETRY_HOURS = 0.25; // after a failed auto-capture, wait 15 minutes before trying again on reload
const autoShotTried = new Set();
const shotTryKey = (id) => `mcc_shot_try_${id}`;
const recentlyTried = (id) => { try { return Date.now() - Number(localStorage.getItem(shotTryKey(id)) || 0) < SHOT_RETRY_HOURS * 3600000; } catch { return false; } };
const markTried = (id) => { try { localStorage.setItem(shotTryKey(id), String(Date.now())); } catch { /* ignore */ } };
export function WebsitePreview({ brand, products }) {
  const [shot, setShot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [view, setView] = useState('shot');

  async function take(auto = false) {
    if (!brand.storeUrl) return;
    setBusy(true); setErr('');
    try { const blob = await fetchScreenshot(brand.storeUrl); const at = new Date().toISOString(); await assetStore.put(`shot_${brand.id}`, { blob, at, type: blob.type }); setShot({ url: URL.createObjectURL(blob), at }); setView('shot'); }
    catch (e) { setErr(auto ? `Live screenshot not available right now (${e.message}) Showing the mock. Press Take screenshot to try again.` : e.message); setView('mock'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    let url; let cancelled = false;
    assetStore.get(`shot_${brand.id}`).then((rec) => {
      if (cancelled) return;
      setShot(null); setErr('');
      const ageDays = rec?.at ? (Date.now() - new Date(rec.at).getTime()) / 86400000 : Infinity;
      if (rec?.blob) { url = URL.createObjectURL(rec.blob); setShot({ url, at: rec.at }); setView('shot'); }
      // Capture automatically the first time, or when the cached one is stale.
      if ((!rec?.blob || ageDays > SHOT_MAX_AGE_DAYS) && brand.storeUrl && !autoShotTried.has(brand.id) && !recentlyTried(brand.id)) { autoShotTried.add(brand.id); markTried(brand.id); take(true); }
      else if (!rec?.blob) setView('mock');
    }).catch(() => { if (!cancelled) setView('mock'); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [brand.id, brand.storeUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const g = brand.guide || {};
  const heading = g.fontHeading ? `'${g.fontHeading}', serif` : 'var(--font-display)';
  const body = g.fontBody ? `'${g.fontBody}', sans-serif` : 'inherit';
  const feats = products.slice(0, 4);
  return (
    <Card title="Website preview" sub={shot ? `Live screenshot of ${brand.storeUrl.replace(/^https?:\/\//, '')}. Shopify refuses to be embedded as a frame, so the page is captured with the browser on this PC and refreshed every ${SHOT_MAX_AGE_DAYS} days.` : brand.storeUrl ? 'Capturing a live screenshot of the storefront. Shopify refuses to be embedded as a frame, so the page is captured as an image.' : 'Add the store URL under Links & accounts to see the live site here.'} actions={<><div className="btn-group"><button className={view === 'shot' ? 'on' : ''} onClick={() => setView('shot')} disabled={!shot}>Live</button><button className={view === 'mock' ? 'on' : ''} onClick={() => setView('mock')}>Mock</button></div><button className="btn sm" disabled={busy || !brand.storeUrl} onClick={() => take(false)}>{busy ? 'Capturing…' : shot ? 'Refresh screenshot' : 'Take screenshot'}</button><a className="btn sm" href={brand.storeUrl} target="_blank" rel="noreferrer">Open ↗</a></>}>
      {err && <div className="notice info mb">{err}</div>}
      {busy && !shot && <div className="notice info mb">Capturing the live site… this takes about ten seconds.</div>}
      {view === 'shot' && shot ? (
        <div><img src={shot.url} alt="" style={{ width: '100%', borderRadius: 14, border: '1px solid var(--border)' }} /><div className="small faint mt">Captured {fmtDateTime(shot.at)}</div></div>
      ) : (
        <div className="storefront" style={{ fontFamily: body, color: brand.colors?.[0] || '#111' }}>
          <div className="nav"><span className="row" style={{ gap: 8 }}>{(brand.logoData || brand.logoUrl) && <img src={brand.logoData || brand.logoUrl} alt="" style={{ height: 22 }} />}<b style={{ fontFamily: heading, fontSize: 18, fontWeight: 400 }}>{brand.name}</b></span><span className="links"><span>New in</span><span>Shop</span><span>About</span><span>{brand.currency}</span></span></div>
          <div className="hero" style={{ background: brand.colors?.[1] || '#f6f3ee' }}><h2 style={{ fontFamily: heading }}>{brand.slogan || brand.collectionFocus || brand.focus}</h2><p>{brand.guide?.positioning || `Shipping across ${brand.country}`}</p></div>
          {feats.length > 0 ? <div className="pg">{feats.map((p) => <div className="p" key={p.id}><div className="im">{p.images[0] && <img src={p.images[0]} alt="" loading="lazy" />}</div><div className="n">{p.title}</div><div className="pr">{p.price ? `${brand.currency} ${p.price}` : ''}</div></div>)}</div> : <div className="small faint" style={{ padding: 16 }}>Fetch the catalogue below to fill the product row.</div>}
        </div>
      )}
    </Card>
  );
}

/** Feed preview: the real account feed from Meta when the brand has a token, the planned queue otherwise (or on demand). */
export function FeedTab({ brand, accounts, posts, assets }) {
  const ids = useMetaIds(brand.id);
  const [mode, setMode] = useState('live');
  const live = ids.connected && mode === 'live';
  return (
    <div>
      <div className="row mb" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {ids.connected ? <div className="btn-group"><button className={mode === 'live' ? 'on' : ''} onClick={() => setMode('live')}>Live feed</button><button className={mode === 'planned' ? 'on' : ''} onClick={() => setMode('planned')}>Planned</button></div>
          : <span className="small faint">No Meta token for this brand, so this is the planned feed. Add one in Settings → Meta publishing to see the real account.</span>}
      </div>
      {live ? <LiveFeed brand={brand} ids={ids} /> : <PlannedFeed brand={brand} accounts={accounts} posts={posts} assets={assets} />}
    </div>
  );
}

const IG_FMT = { VIDEO: '▶', CAROUSEL_ALBUM: '⧉' };
function LiveFeed({ brand, ids }) {
  const [platform, setPlatform] = useState(ids.igId || !ids.pageId ? 'instagram' : 'facebook');
  const isIg = platform === 'instagram';
  const q = useMetaFeed(brand.id, ids, platform);
  const d = q.data;
  const p = d?.profile;
  const items = d?.items || [];
  const cells = items.slice(0, FEED_LIMIT); while (isIg && cells.length < FEED_LIMIT) cells.push(null);
  const avatar = (isIg ? p?.profile_picture_url : p?.picture_url) || brand.persona?.avatarData || brand.persona?.avatarUrl || brand.logoData || brand.logoUrl;
  return (
    <div>
      <div className="row mb" style={{ gap: 10, flexWrap: 'wrap' }}>
        <div className="btn-group">{ids.igId && <button className={isIg ? 'on' : ''} onClick={() => setPlatform('instagram')}>Instagram</button>}{ids.pageId && <button className={!isIg ? 'on' : ''} onClick={() => setPlatform('facebook')}>Facebook</button>}</div>
        <span className="feed-live-tag">● live from Meta · latest {FEED_LIMIT}</span>
        <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={q.refresh} disabled={q.loading}>{q.loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      {(q.error || ids.error) && <div className="notice critical mb">{q.error || ids.error}</div>}
      {!ids.ready && !ids.error && <div className="small faint mb">Looking up the Meta account…</div>}
      <div className="feed">
        <div className="feed-head">
          <div className="top">
            <div className="feed-avatar">{avatar ? <img src={avatar} alt="" /> : brand.name.slice(0, 1)}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{isIg ? (p ? `@${p.username}` : ids.igUsername ? `@${ids.igUsername}` : '…') : (p?.name || ids.pageName || '…')}</div>
              <div className="feed-stats mt" style={{ marginTop: 6 }}>
                {isIg ? <><span><b>{p?.media_count ?? '—'}</b> posts</span><span><b>{p?.followers_count ?? '—'}</b> followers</span><span><b>{p?.follows_count ?? '—'}</b> following</span></>
                  : <><span><b>{p?.followers_count ?? p?.fan_count ?? '—'}</b> followers</span><span><b>{p?.fan_count ?? '—'}</b> likes</span><span><b>{items.length}</b> recent posts</span></>}
              </div>
            </div>
          </div>
          <div className="feed-bio"><b>{isIg ? (p?.name || brand.name) : brand.name}</b>{'\n'}{(isIg ? p?.biography : p?.about) || <span className="faint">no bio set on the account</span>}{'\n'}<span style={{ color: 'var(--link)' }}>{((isIg ? p?.website : p?.link) || '').replace(/^https?:\/\//, '')}</span></div>
        </div>
        {isIg ? (
          <div className="feed-grid">{cells.map((m, i) => {
            if (!m) return <div key={`e${i}`} className="feed-cell empty">{q.loading ? '…' : 'empty'}</div>;
            const src = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
            return <div key={m.id} className="feed-cell" title={m.caption || ''}><a href={m.permalink} target="_blank" rel="noreferrer">{src ? <img src={src} alt="" loading="lazy" /> : <span className="small faint">no preview</span>}</a>{IG_FMT[m.media_type] && <span className="fmt">{IG_FMT[m.media_type]}</span>}<div className="stats" style={{ pointerEvents: 'none' }}><span>♡ {m.like_count ?? 0}</span><span>💬 {m.comments_count ?? 0}</span></div></div>;
          })}</div>
        ) : (
          <div className="feed-list">{items.length === 0 ? <div className="small faint" style={{ padding: 20 }}>{q.loading ? 'Loading…' : 'No posts on this Page yet.'}</div> : items.map((x) => (
            <div key={x.id} className="feed-post"><div className="img">{x.full_picture && <a href={x.permalink_url} target="_blank" rel="noreferrer"><img src={x.full_picture} alt="" loading="lazy" /></a>}</div><div><div className="small faint">{fmtDateTime(x.created_time)} · {relTime(x.created_time)} · 👍 {x.likes} · 💬 {x.comments}{x.shares ? ` · ↗ ${x.shares}` : ''}</div><div className="small" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{(x.message || '').slice(0, 220)}{(x.message || '').length > 220 ? '…' : ''}</div>{x.permalink_url && <a className="small" href={x.permalink_url} target="_blank" rel="noreferrer">Open on Facebook ↗</a>}</div></div>
          ))}</div>
        )}
      </div>
    </div>
  );
}

function PlannedFeed({ brand, accounts, posts, assets }) {
  const [platform, setPlatform] = useState('instagram');
  const [onlyPosted, setOnlyPosted] = useState(false);
  const acct = accounts.find((a) => a.platform === platform);
  const list = posts.filter((p) => p.platform === platform && (!onlyPosted || p.status === 'posted') && p.status !== 'idea').sort((a, b) => (b.postedAt || b.scheduledAt || '').localeCompare(a.postedAt || a.scheduledAt || ''));
  const cells = [...list]; while (cells.length < 9) cells.push(null);
  const avatar = brand.persona?.avatarData || brand.persona?.avatarUrl || brand.logoData || brand.logoUrl;
  const firstAsset = (p) => assets.find((a) => p.assetIds?.includes(a.id));
  const fmtIcon = { reel: '▶', carousel: '⧉', story: '◔', text: 'T' };
  return (
    <div>
      <div className="row mb" style={{ gap: 10, flexWrap: 'wrap' }}>
        <div className="btn-group">{accounts.map((a) => <button key={a.id} className={platform === a.platform ? 'on' : ''} onClick={() => setPlatform(a.platform)}>{PLATFORM_LABEL[a.platform]}</button>)}</div>
        <label className="small row" style={{ gap: 6 }}><input type="checkbox" checked={onlyPosted} onChange={(e) => setOnlyPosted(e.target.checked)} /> posted only</label>
        <span className="small faint" style={{ marginLeft: 'auto' }}>{list.filter((p) => p.status === 'posted').length} posted · {list.filter((p) => p.status !== 'posted').length} scheduled or in progress (dashed)</span>
      </div>
      <div className="feed">
        <div className="feed-head">
          <div className="top">
            <div className="feed-avatar">{avatar ? <img src={avatar} alt="" /> : brand.name.slice(0, 1)}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{acct?.handle || `@${brand.id}`}</div>
              <div className="feed-stats mt" style={{ marginTop: 6 }}><span><b>{list.filter((p) => p.status === 'posted').length}</b> posts</span><span><b>{acct?.followers || 0}</b> followers</span><span><b>—</b> following</span></div>
            </div>
          </div>
          <div className="feed-bio"><b>{brand.name}</b>{'\n'}{acct?.bio || brand.guide?.positioning || brand.focus}{'\n'}<span style={{ color: 'var(--link)' }}>{(acct?.linkInBio || brand.storeUrl || '').replace(/^https?:\/\//, '')}</span></div>
        </div>
        {platform === 'instagram' && <div className="feed-hl">{['New in', 'Reviews', 'Shipping', 'About', 'Styling'].map((h) => <span key={h}><i />{h}</span>)}</div>}
        {platform === 'facebook' ? (
          <div className="feed-list">{list.length === 0 ? <div className="small faint" style={{ padding: 20 }}>No posts yet for this account.</div> : list.slice(0, 8).map((p) => { const a = firstAsset(p); return <div key={p.id} className="feed-post"><div className="img">{a && <Thumb asset={a} />}</div><div><div className="small faint">{fmtDateTime(p.postedAt || p.scheduledAt)} · {POST_STATUS_LABEL[p.status]}</div><div className="small" style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{p.caption?.slice(0, 220)}</div></div></div>; })}</div>
        ) : (
          <div className="feed-grid">{cells.map((p, i) => {
            if (!p) return <div key={`e${i}`} className={`feed-cell empty ${platform === 'tiktok' ? 'tall' : ''}`}>next slot</div>;
            const a = firstAsset(p);
            return <div key={p.id} className={`feed-cell ${platform === 'tiktok' ? 'tall' : ''} ${p.status !== 'posted' ? 'scheduled' : ''}`} title={p.caption}>{a ? <Thumb asset={a} /> : <span className="small faint" style={{ padding: 8, textAlign: 'center' }}>{p.caption?.slice(0, 60) || 'no creative yet'}</span>}{p.status !== 'posted' && <span className="tag-s">{POST_STATUS_LABEL[p.status]}</span>}{fmtIcon[p.format] && <span className="fmt">{fmtIcon[p.format]}</span>}<div className="cap">{POST_FORMAT_LABEL[p.format] || 'Image'} · {p.pillar || 'no pillar'}</div></div>;
          })}</div>
        )}
      </div>
    </div>
  );
}
