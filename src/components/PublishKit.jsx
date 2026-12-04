import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { Modal, BrandContextBar, Check, StatusPill } from './ui.jsx';
import Thumb from './Thumb.jsx';
import { PLATFORM_LABEL, PLATFORM_SPECS, POST_STATUS_LABEL } from '../data/brands.js';
import { PRE_PUBLISH_CHECKS, checklistComplete } from '../utils/rules.js';
import { fileUrl } from '../services/assetStore.js';
import { metaReady, publishPost, describeMetaError } from '../services/meta.js';
import { hostCreative } from '../services/media.js';
import { fmtDateTime } from '../utils/dates.js';

/** Everything needed to publish a post by hand: caption to copy, files to download, limits, checklist, mark posted. */
export default function PublishKit({ post, onClose, onEdit }) {
  const { state, api } = useApp();
  const brand = state.brands.find((b) => b.id === post.brandId);
  const account = state.socialAccounts.find((a) => a.brandId === post.brandId && a.platform === post.platform);
  const spec = PLATFORM_SPECS[post.platform] || PLATFORM_SPECS.instagram;
  const assets = (post.assetIds || []).map((id) => state.assets.find((a) => a.id === id)).filter(Boolean);
  const [urls, setUrls] = useState({});
  const [checklist, setChecklist] = useState({ ...(post.checklist || {}) });
  const [copied, setCopied] = useState('');
  const [metrics, setMetrics] = useState({ reach: '', engagement: '' });
  const [pub, setPub] = useState({ busy: false, status: '', error: '', done: null });

  useEffect(() => {
    let alive = true; const made = [];
    Promise.all(assets.filter((a) => a.stored).map(async (a) => [a.id, await fileUrl(a.id)])).then((pairs) => { if (!alive) return; const m = {}; pairs.forEach(([id, u]) => { if (u) { m[id] = u; made.push(u); } }); setUrls(m); });
    return () => { alive = false; made.forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line
  }, [post.id]);

  const caption = post.caption || '';
  const hashtags = (post.hashtags || '').trim();
  const fullText = hashtags ? `${caption}\n\n${hashtags}` : caption;
  const hashtagCount = (hashtags.match(/#\w+/g) || []).length;
  const overCaption = fullText.length > spec.captionMax;
  const overTags = hashtagCount > spec.hashtagsMax;
  const ok = checklistComplete(checklist);

  const copy = (text, key) => navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1200); });

  function finish(postedAt, extra, summary) {
    api.update('posts', post.id, { status: 'posted', postedAt, checklist, metrics: { ...(post.metrics || {}), reach: Number(metrics.reach) || 0, engagement: Number(metrics.engagement) || 0 }, sample: false, ...extra }, summary);
    if (account) api.update('socialAccounts', account.id, { lastPostAt: postedAt, status: account.status === 'not_created' || account.status === 'created' ? 'active' : account.status });
  }
  function markPosted() {
    if (!ok) return;
    finish(new Date().toISOString(), {}, `Published ${PLATFORM_LABEL[post.platform]} post for ${brand.name} (manual)`);
    onClose();
  }

  const canAuto = ['instagram', 'facebook'].includes(post.platform) && account?.access !== 'limited' && metaReady(post.brandId);
  const autoWhy = !['instagram', 'facebook'].includes(post.platform) ? `${PLATFORM_LABEL[post.platform]} has no auto-publishing yet` : account?.access === 'limited' ? 'manual-only brand' : !metaReady(post.brandId) ? 'no Meta token (Settings → Meta publishing)' : '';

  async function publishNow() {
    if (!ok || pub.busy) return;
    if (!confirm(`Publish this ${PLATFORM_LABEL[post.platform]} post for ${brand.name} now? It goes live on the real account immediately.`)) return;
    setPub({ busy: true, status: 'Preparing creatives…', error: '', done: null });
    try {
      const hosted = [];
      for (const a of assets) {
        if (a.type === 'link') { hosted.push(a); continue; }
        const h = await hostCreative(a, state);
        if (h.fileUrl !== a.fileUrl) api.update('assets', a.id, { fileUrl: h.fileUrl, cloudinary: h.cloudinary });
        hosted.push({ ...a, ...h });
      }
      const r = await publishPost({ post, brand, account, assets: hosted, caption: fullText, onStatus: (status) => setPub((p) => ({ ...p, status })) });
      const postedAt = new Date().toISOString();
      if (r.discovered && account) {
        const d = r.discovered;
        api.update('socialAccounts', account.id, post.platform === 'instagram'
          ? { metaId: d.ig?.id, metaName: d.ig?.username, handle: account.handle || `@${d.ig?.username}` }
          : { metaId: d.page.id, metaName: d.page.name });
      }
      finish(postedAt, { published: { via: 'meta', id: r.id, permalink: r.permalink, at: postedAt } }, `Published ${PLATFORM_LABEL[post.platform]} post for ${brand.name} via Meta`);
      setPub({ busy: false, status: '', error: '', done: r });
    } catch (e) {
      console.warn('Meta publish failed', e);
      setPub({ busy: false, status: '', error: describeMetaError(e), done: null });
    }
  }

  return (
    <Modal title={`Publish kit · ${brand?.name} · ${PLATFORM_LABEL[post.platform]}`} onClose={onClose} wide footer={
      <>
        <button className="btn" onClick={onEdit}>Edit post</button>
        <span className="spacer" />
        {pub.error && <span className="small" style={{ color: 'var(--critical)', maxWidth: 420 }}>{pub.error}</span>}
        {pub.busy && <span className="small muted">{pub.status}</span>}
        {pub.done && <span className="small" style={{ color: 'var(--good)' }}>Published ✓ {pub.done.permalink && <a href={pub.done.permalink} target="_blank" rel="noreferrer">Open post ↗</a>}</span>}
        {!ok && !pub.busy && <span className="small" style={{ color: 'var(--warn)' }}>Tick all six checks to publish</span>}
        <button className="btn" onClick={onClose}>Close</button>
        <button className="btn" disabled={!ok || post.status === 'posted' || pub.busy} onClick={markPosted}>{post.status === 'posted' ? 'Already posted' : 'Mark as posted'}</button>
        {canAuto && <button className="btn primary" disabled={!ok || post.status === 'posted' || pub.busy} onClick={publishNow} title={assets.length ? '' : 'Attach a creative first'}>{pub.busy ? 'Publishing…' : post.status === 'posted' ? 'Published' : `Publish to ${PLATFORM_LABEL[post.platform]} now`}</button>}
      </>
    }>
      <BrandContextBar brand={brand} />
      <div className="row small muted"><span>Scheduled {fmtDateTime(post.scheduledAt)}</span><span>·</span><StatusPill status={post.status} label={POST_STATUS_LABEL[post.status]} />{account?.handle && <><span>·</span><span>Post from <b>{account.handle}</b></span></>}{account?.url && <a href={account.url} target="_blank" rel="noreferrer">Open profile ↗</a>}<span>·</span>{canAuto ? <span className="pill good">Auto-publish on{account?.metaName ? ` · ${post.platform === 'instagram' ? '@' : ''}${account.metaName}` : ''}</span> : <span className="pill" title={autoWhy}>Manual · {autoWhy}</span>}{post.published?.permalink && <a href={post.published.permalink} target="_blank" rel="noreferrer">View live post ↗</a>}</div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 300px' }}>
        <div className="stack">
          <div>
            <div className="row between mb" style={{ marginBottom: 6 }}>
              <h3>1 · Caption</h3>
              <span className="row">
                <span className={`counter ${overCaption ? 'over' : ''}`}>{fullText.length}/{spec.captionMax} chars</span>
                <span className={`counter ${overTags ? 'over' : ''}`}>{hashtagCount}/{spec.hashtagsMax} hashtags</span>
                <button className="btn sm" onClick={() => copy(caption, 'cap')}>{copied === 'cap' ? 'Copied ✓' : 'Copy caption'}</button>
                <button className="btn sm" onClick={() => copy(hashtags, 'tags')} disabled={!hashtags}>{copied === 'tags' ? 'Copied ✓' : 'Copy hashtags'}</button>
                <button className="btn sm primary" onClick={() => copy(fullText, 'all')}>{copied === 'all' ? 'Copied ✓' : 'Copy all'}</button>
              </span>
            </div>
            <div className="kit-caption">{fullText || <i className="faint">No caption yet. Edit the post to add one.</i>}</div>
            {(overCaption || overTags) && <div className="notice warn mt">Over the {PLATFORM_LABEL[post.platform]} limit. Shorten before posting.</div>}
          </div>
          <div>
            <h3 style={{ marginBottom: 6 }}>2 · Creatives ({assets.length})</h3>
            {assets.length === 0 ? <div className="notice info">No creatives attached. Edit the post to attach from the {brand?.name} folder.</div> : (
              <div className="media-grid dense" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                {assets.map((a) => (
                  <div key={a.id} className="media compact" style={{ cursor: 'default' }}>
                    <div className="cover" style={{ aspectRatio: '1' }}><Thumb asset={a} /></div>
                    <div className="body"><span className="title">{a.name}</span>{urls[a.id] ? <a className="btn sm" href={urls[a.id]} download={a.name}>Download</a> : a.fileUrl ? <a className="btn sm" href={a.fileUrl} target="_blank" rel="noreferrer">Open link</a> : <span className="small faint">preview only</span>}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="small faint mt">Sizes for {PLATFORM_LABEL[post.platform]}: {spec.sizes.join(' · ')}</div>
          </div>
        </div>
        <div className="stack">
          <div className="card" style={{ padding: 14 }}>
            <h3 style={{ marginBottom: 4 }}>3 · Pre-publish checks</h3>
            {PRE_PUBLISH_CHECKS.map((c) => <Check key={c.key} checked={checklist[c.key]} label={c.label} onChange={(v) => setChecklist({ ...checklist, [c.key]: v })} />)}
          </div>
          <div className="card" style={{ padding: 14 }}>
            <h3 style={{ marginBottom: 6 }}>4 · After posting (optional)</h3>
            <div className="form-grid">
              <label className="field"><span className="small muted">Reach / views</span><input className="input" type="number" value={metrics.reach} onChange={(e) => setMetrics({ ...metrics, reach: e.target.value })} /></label>
              <label className="field"><span className="small muted">Engagement</span><input className="input" type="number" value={metrics.engagement} onChange={(e) => setMetrics({ ...metrics, engagement: e.target.value })} /></label>
            </div>
            <div className="small faint mt">You can fill these in later from the post editor.</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <h3 style={{ marginBottom: 6 }}>{PLATFORM_LABEL[post.platform]} tips</h3>
            <ul className="small muted" style={{ paddingLeft: 16, margin: 0 }}>{spec.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
        </div>
      </div>
    </Modal>
  );
}
