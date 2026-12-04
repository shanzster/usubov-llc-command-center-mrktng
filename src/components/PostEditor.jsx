import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { Modal, StatusPill, BrandAvatarPicker } from './ui.jsx';
import Thumb from './Thumb.jsx';
import { PLATFORMS, PLATFORM_LABEL, PLATFORM_SHORT, PLATFORM_SPECS, POST_STATUSES, POST_STATUS_LABEL, PILLARS_ORGANIC, POST_FORMATS, POST_FORMAT_LABEL } from '../data/brands.js';
import { uid } from '../utils/ids.js';
import { toDateKey, timeOf, combineDateTime, todayKey } from '../utils/dates.js';
import { findCaptionReuse, foreignAssets, PRE_PUBLISH_CHECKS, checklistComplete } from '../utils/rules.js';
import ClaudePanel from './ClaudePanel.jsx';

export function newPost(overrides = {}) {
  return {
    id: uid('post'), brandId: '', platform: 'instagram', caption: '', hashtags: '', assetIds: [], status: 'idea',
    scheduledAt: combineDateTime(todayKey(), '09:00'), postedAt: null, pillar: '', productRef: '', slot: 1, format: 'image',
    checklist: {}, metrics: {}, ...overrides,
  };
}

const FMT_ICON = { image: '▣', carousel: '▤', reel: '▶', story: '◍', text: 'Aa' };

export default function PostEditor({ post, onClose, lockBrand }) {
  const { state, api } = useApp();
  const isNew = !state.posts.some((p) => p.id === post.id);
  const [claude, setClaude] = useState(false);
  const [more, setMore] = useState(!!(post.pillar || post.productRef));
  const [form, setForm] = useState({ ...post, checklist: { ...(post.checklist || {}) }, metrics: { ...(post.metrics || {}) } });
  const [dateKey, setDateKey] = useState(post.scheduledAt ? toDateKey(post.scheduledAt) : todayKey());
  const [time, setTime] = useState(post.scheduledAt ? timeOf(post.scheduledAt) : '09:00');
  const [error, setError] = useState('');

  const brand = state.brands.find((b) => b.id === form.brandId) || null;
  const brandAssets = useMemo(() => state.assets.filter((a) => a.brandId === form.brandId), [state.assets, form.brandId]);
  const templates = state.captionTemplates.filter((t) => t.brandId === form.brandId);
  const account = state.socialAccounts.find((a) => a.brandId === form.brandId && a.platform === form.platform);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const captionClash = useMemo(() => findCaptionReuse(state.posts, form.caption, form.brandId, form.id), [state.posts, form.caption, form.brandId, form.id]);
  const needsChecklist = ['scheduled', 'posted'].includes(form.status);
  const spec = PLATFORM_SPECS[form.platform] || PLATFORM_SPECS.instagram;
  const totalLen = (form.caption || '').length + (form.hashtags ? form.hashtags.length + 2 : 0);
  const tagCount = ((form.hashtags || '').match(/#\w+/g) || []).length;
  const accountSets = account?.hashtagSets || [];
  const checklistOk = checklistComplete(form.checklist);
  const doneChecks = PRE_PUBLISH_CHECKS.filter((c) => form.checklist[c.key]).length;
  const selected = form.assetIds.map((id) => brandAssets.find((a) => a.id === id)).filter(Boolean);
  const avatar = brand ? (brand.persona?.avatarData || brand.persona?.avatarUrl || brand.logoData || brand.logoUrl) : '';
  const handle = account?.handle || (brand ? '@' + brand.name.toLowerCase().replace(/[^a-z0-9]/g, '') : '@brand');

  function changeBrand(id) { setForm((f) => ({ ...f, brandId: id, assetIds: [] })); }
  function toggleAsset(id) { setForm((f) => ({ ...f, assetIds: f.assetIds.includes(id) ? f.assetIds.filter((x) => x !== id) : [...f.assetIds, id] })); }

  function save() {
    if (!form.brandId) return setError('Pick a brand first.');
    if (captionClash) {
      const other = state.brands.find((b) => b.id === captionClash.brandId);
      return setError(`This caption is already used by ${other?.name || 'another brand'}. Rewrite it for this brand.`);
    }
    if (foreignAssets(state.assets, form.assetIds, form.brandId).length) return setError('An attached creative belongs to another brand.');
    if (needsChecklist && !checklistOk) return setError('Tick all six publish checks before saving as Scheduled or Posted.');
    const scheduledAt = combineDateTime(dateKey, time);
    const postedAt = form.status === 'posted' ? (form.postedAt || new Date().toISOString()) : null;
    const next = { ...form, scheduledAt, postedAt, sample: false };
    const summary = `${isNew ? 'Created' : 'Updated'} ${PLATFORM_LABEL[form.platform]} post for ${brand.name} (${POST_STATUS_LABEL[form.status]})`;
    if (isNew) api.add('posts', next, summary); else api.update('posts', form.id, next, summary);
    onClose();
  }
  function remove() {
    if (!confirm('Delete this post?')) return;
    api.remove('posts', form.id, `Deleted post for ${brand?.name || 'unknown brand'}`);
    onClose();
  }

  const dateLabel = new Date(dateKey + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <Modal title={isNew ? 'New post' : 'Edit post'} onClose={onClose} wide className="composer" footer={
      <>
        {!isNew && <button className="btn danger" onClick={remove}>Delete</button>}
        <span className="spacer" />
        {error && <span className="small" style={{ color: 'var(--critical)' }}>{error}</span>}
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>{form.status === 'posted' ? 'Save as posted' : form.status === 'scheduled' ? 'Save & schedule' : 'Save post'}</button>
      </>
    }>
      <div className="cmp">
        {/* ---------- preview ---------- */}
        <div className="cmp-preview">
          <div className={`phone ${form.platform}`}>
            {form.platform !== 'tiktok' && (
              <div className="ph-head">
                <span className="ph-av">{avatar ? <img src={avatar} alt="" /> : (brand?.name || '?').slice(0, 1)}</span>
                <span><b>{form.platform === 'facebook' ? (brand?.name || 'Brand') : handle.replace(/^@/, '')}</b><small>{form.platform === 'facebook' ? `${dateLabel} · ${time}` : brand?.country || ''}</small></span>
                <span className="ph-dots">···</span>
              </div>
            )}
            {form.platform === 'facebook' && (form.caption || form.hashtags) && <div className="ph-fbcap">{form.caption}{form.hashtags && <span className="h"> {form.hashtags}</span>}</div>}
            <div className={`ph-media ${form.format === 'reel' || form.format === 'story' ? 'tall' : ''} ${form.format === 'text' ? 'text' : ''}`}>
              {form.format === 'text' ? <div className="ph-textpost">{form.caption || 'Text post'}</div>
                : selected.length ? <Thumb asset={selected[0]} /> : <span className="ph-empty">{brand ? 'Pick a creative below' : 'Pick a brand'}</span>}
              {selected.length > 1 && <span className="ph-count">1/{selected.length}</span>}
              {form.format === 'carousel' && selected.length > 1 && <span className="ph-dotsrow">{selected.map((a, i) => <i key={a.id} className={i === 0 ? 'on' : ''} />)}</span>}
              {form.platform === 'tiktok' && (
                <div className="ph-tt">
                  <b>{handle}</b>
                  <span>{form.caption?.slice(0, 120) || 'Caption'} {form.hashtags}</span>
                </div>
              )}
            </div>
            {form.platform === 'instagram' && (
              <div className="ph-body">
                <div className="ph-icons"><span>♡</span><span>◯</span><span>➤</span><span className="r">⌑</span></div>
                <div className="ph-cap"><b>{handle.replace(/^@/, '')}</b> {form.caption || <i className="faint">Your caption appears here</i>}{form.hashtags && <span className="h"> {form.hashtags}</span>}</div>
                <div className="ph-time">{dateLabel} · {time}</div>
              </div>
            )}
            {form.platform === 'facebook' && <div className="ph-fbbar"><span>👍 Like</span><span>💬 Comment</span><span>↗ Share</span></div>}
          </div>
          <div className="cmp-status">
            {POST_STATUSES.map((s, i) => {
              const idx = POST_STATUSES.indexOf(form.status);
              return <button key={s} className={`st ${i <= idx ? 'on' : ''} ${s === form.status ? 'cur' : ''}`} onClick={() => set('status', s)}><i>{i + 1}</i>{POST_STATUS_LABEL[s]}</button>;
            })}
          </div>
          <div className="small faint" style={{ textAlign: 'center' }}>Click a step to change the status.</div>
        </div>

        {/* ---------- editor ---------- */}
        <div className="cmp-edit">
          <section>
            <div className="cmp-label">Brand</div>
            <BrandAvatarPicker brands={state.brands} value={form.brandId} onChange={changeBrand} disabled={lockBrand} />
          </section>

          <section className="cmp-row2">
            <div>
              <div className="cmp-label">Platform</div>
              <div className="pills">{PLATFORMS.map((p) => <button key={p} className={form.platform === p ? 'on' : ''} onClick={() => set('platform', p)}>{PLATFORM_LABEL[p]}</button>)}</div>
            </div>
            <div>
              <div className="cmp-label">Format</div>
              <div className="pills">{POST_FORMATS.map((f) => <button key={f} className={form.format === f ? 'on' : ''} onClick={() => set('format', f)} title={POST_FORMAT_LABEL[f]}><i>{FMT_ICON[f]}</i>{POST_FORMAT_LABEL[f].split(' ')[0]}</button>)}</div>
            </div>
          </section>

          <section>
            <div className="cmp-label">When</div>
            <div className="pills when">
              <label className="datepill"><span>{dateLabel}</span><input type="date" value={dateKey} onChange={(e) => setDateKey(e.target.value)} /></label>
              {brand && brand.slots.map((s, i) => <button key={s} className={time === s ? 'on' : ''} onClick={() => { setTime(s); set('slot', i + 1); }}>Slot {i + 1} · {s}</button>)}
              <label className="datepill"><span>{brand && brand.slots.includes(time) ? 'Custom' : time}</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
            </div>
          </section>

          <section className="cmp-caption">
            <div className="cmp-label row" style={{ gap: 8 }}>
              Caption
              <span className="spacer" />
              {templates.length > 0 && <select className="mini" value="" onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) set('caption', form.caption ? `${form.caption}\n${t.body}` : t.body); }}><option value="">Template…</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
              {form.brandId && <button className="btn sm" onClick={() => setClaude(true)}>✦ Claude</button>}
            </div>
            <textarea className="cmp-ta" value={form.caption} onChange={(e) => set('caption', e.target.value)} rows={5} placeholder={brand ? `Write as ${brand.persona?.name || brand.name}, in ${brand.language} with ${brand.spelling} spelling. Prices in ${brand.currency}.` : 'Pick a brand, then write.'} />
            <div className="row" style={{ gap: 8 }}>
              <input className="cmp-tags" value={form.hashtags} onChange={(e) => set('hashtags', e.target.value)} placeholder="#hashtags" />
              {accountSets.length > 0 && <select className="mini" value="" onChange={(e) => { const s = accountSets.find((x) => x.id === e.target.value); if (s) set('hashtags', form.hashtags ? `${form.hashtags} ${s.tags}` : s.tags); }}><option value="">Saved set…</option>{accountSets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
              <span className={`counter ${totalLen > spec.captionMax ? 'over' : ''}`} style={{ marginLeft: 'auto' }}>{totalLen}/{spec.captionMax} · {tagCount}/{spec.hashtagsMax} tags</span>
            </div>
            {captionClash && <div className="notice critical">This exact caption exists on a {state.brands.find((b) => b.id === captionClash.brandId)?.name} post. Rewrite it for this brand.</div>}
            {claude && <ClaudePanel brandId={form.brandId} context={{ caption: form.caption, product: form.productRef, platform: PLATFORM_LABEL[form.platform], format: form.format }} onInsert={(t) => set('caption', t)} onClose={() => setClaude(false)} />}
          </section>

          <section>
            <div className="cmp-label">Creatives {brand && <span className="faint">· {brand.name} only{selected.length ? ` · ${selected.length} attached` : ''}</span>}</div>
            {!brand ? <div className="small faint">Pick a brand to see its creatives.</div> : brandAssets.length === 0 ? <div className="small faint">No creatives yet. Upload them in Creatives or import from the Store page.</div> : (
              <div className="media-strip">
                {brandAssets.map((a) => { const n = form.assetIds.indexOf(a.id); return (
                  <button key={a.id} className={`ms ${n >= 0 ? 'on' : ''}`} onClick={() => toggleAsset(a.id)} title={a.name}><Thumb asset={a} />{n >= 0 && <b>{n + 1}</b>}</button>
                ); })}
              </div>
            )}
          </section>

          <section>
            <button className="cmp-more" onClick={() => setMore(!more)}>{more ? '▾' : '▸'} Pillar &amp; product {!more && (form.pillar || form.productRef) && <span className="faint">· {[form.pillar, form.productRef].filter(Boolean).join(' · ')}</span>}</button>
            {more && (
              <div className="stack" style={{ gap: 10, marginTop: 8 }}>
                <div className="pills">{PILLARS_ORGANIC.map((p) => <button key={p} className={form.pillar === p ? 'on' : ''} onClick={() => set('pillar', form.pillar === p ? '' : p)}>{p}</button>)}</div>
                <input className="input" value={form.productRef} onChange={(e) => set('productRef', e.target.value)} placeholder="Featured product, e.g. Harlow Blazer" />
              </div>
            )}
          </section>

          {(needsChecklist || form.status === 'ready') && (
            <section className={`cmp-checks ${checklistOk ? 'ok' : ''}`}>
              <div className="cmp-label row">Publish checks <span className="faint" style={{ marginLeft: 6 }}>{doneChecks}/6</span><span className="spacer" />{!checklistOk && <button className="btn sm ghost" onClick={() => set('checklist', Object.fromEntries(PRE_PUBLISH_CHECKS.map((c) => [c.key, true])))}>I checked all six</button>}</div>
              <div className="checks">{PRE_PUBLISH_CHECKS.map((c) => <button key={c.key} className={form.checklist[c.key] ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, checklist: { ...f.checklist, [c.key]: !f.checklist[c.key] } }))}><i>{form.checklist[c.key] ? '✓' : ''}</i>{c.label}</button>)}</div>
              {needsChecklist && !checklistOk && <div className="small" style={{ color: 'var(--warn)' }}>Required to save as <StatusPill status={form.status} />.</div>}
            </section>
          )}

          {form.status === 'posted' && (
            <section className="cmp-row2">
              <div><div className="cmp-label">Reach / views</div><input className="input" type="number" value={form.metrics.reach || ''} onChange={(e) => set('metrics', { ...form.metrics, reach: Number(e.target.value) })} /></div>
              <div><div className="cmp-label">Likes + comments + saves</div><input className="input" type="number" value={form.metrics.engagement || ''} onChange={(e) => set('metrics', { ...form.metrics, engagement: Number(e.target.value) })} /></div>
            </section>
          )}
          <div className="small faint">{PLATFORM_SHORT[form.platform]} · {brand ? `${brand.market} · ${brand.currency}` : ''}</div>
        </div>
      </div>
    </Modal>
  );
}

