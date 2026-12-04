import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, Modal, Field, BrandSelect, BrandContextBar, Empty, Section, FilterPill, tint, TierPill } from '../components/ui.jsx';
import Thumb from '../components/Thumb.jsx';
import { Icons } from '../components/icons.jsx';
import { SHOT_TYPES, SHOT_TYPE_LABEL } from '../data/brands.js';
import { uid } from '../utils/ids.js';
import { hashFile, makeThumbnail } from '../utils/hash.js';
import { findDuplicateAsset } from '../utils/rules.js';
import { assetStore, fileUrl, forgetUrl } from '../services/assetStore.js';
import { saveCreative } from '../services/media.js';
import { relTime, fmtDateTime } from '../utils/dates.js';

const ASSET_STATUS = ['draft', 'approved', 'used', 'archived'];
const PACKAGE_ROLES = [['source', 'Source product photo'], ['model_scene', 'Model in scene'], ['white_background', 'White-background store shot'], ['studio_pose', 'Dynamic studio pose']];
const fmtBytes = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);

export default function Creatives() {
  const { state, api } = useApp();
  const [params, setParams] = useSearchParams();
  const brandId = params.get('brand') || '';
  const brand = state.brands.find((b) => b.id === brandId);
  const [q, setQ] = useState('');
  const [shot, setShot] = useState('');
  const [status, setStatus] = useState('');
  const [collection, setCollection] = useState('');
  const [tab, setTab] = useState('assets');
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null);
  const [pkgModal, setPkgModal] = useState(null);
  const [uploadInit, setUploadInit] = useState(null);
  const [usage, setUsage] = useState(null);
  const [over, setOver] = useState(false);

  useEffect(() => { assetStore.usage().then(setUsage); }, [state.assets.length]);
  useEffect(() => { setSelected([]); }, [brandId, tab]);

  const brandAssets = useMemo(() => state.assets.filter((a) => !brandId || a.brandId === brandId), [state.assets, brandId]);
  const collections = useMemo(() => [...new Set(brandAssets.map((a) => a.tags?.collection).filter(Boolean))].sort(), [brandAssets]);
  const assets = useMemo(() => brandAssets.filter((a) => (!shot || a.tags?.shotType === shot) && (!status || a.tags?.status === status) && (!collection || a.tags?.collection === collection) && (!q || `${a.name} ${a.tags?.product} ${a.tags?.collection}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [brandAssets, shot, status, collection, q]);
  const packages = state.packages.filter((p) => !brandId || p.brandId === brandId);

  const toggleSel = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  async function bulkDelete() {
    if (!confirm(`Delete ${selected.length} creative(s)? This cannot be undone.`)) return;
    for (const id of selected) { await assetStore.remove(id); forgetUrl(id); api.remove('assets', id); }
    api.setField('photoNotes', state.photoNotes, `Deleted ${selected.length} creatives from ${brand?.name || 'library'}`);
    setSelected([]);
  }
  function bulkStatus(s) { selected.forEach((id, i) => { const a = state.assets.find((x) => x.id === id); api.update('assets', id, { tags: { ...a.tags, status: s } }, i === 0 ? `Marked ${selected.length} creatives as ${s}` : undefined); }); setSelected([]); }

  function onDrop(e) {
    e.preventDefault(); setOver(false);
    if (!brandId) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length) setUploadInit({ brandId, files });
  }

  return (
    <div onDragOver={(e) => { e.preventDefault(); if (brandId) setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
      <PageHead title="Creatives" sub="Every creative lives in exactly one brand folder. It can never be attached to another brand's post, and the same image uploaded under two brands is flagged.">
        {brandId && <button className="btn" onClick={() => setPkgModal({ id: uid('pkg'), brandId, product: '' })}>+ Highlight package</button>}
        <button className="btn primary" disabled={!brandId} title={brandId ? '' : 'Open a brand folder first'} onClick={() => setUploadInit({ brandId })}>{Icons.upload()}<span style={{ marginLeft: 2 }}>Upload{brand ? ` to ${brand.name}` : ''}</span></button>
      </PageHead>

      <Section title="Folders" count={state.brands.length} actions={<span className="small faint">{usage ? `${fmtBytes(usage.used)} used of ${fmtBytes(usage.quota)} available in this browser` : ''}</span>} />
      <div className="grid grid-auto mb-lg" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14 }}>
        {[...state.brands].sort((a, b) => a.tier - b.tier).map((b) => {
          const n = state.assets.filter((a) => a.brandId === b.id).length;
          const last = state.assets.filter((a) => a.brandId === b.id).map((a) => a.createdAt).sort().at(-1);
          return (
            <div key={b.id} className={`folder ${brandId === b.id ? 'selected' : ''}`} style={{ '--tint': tint(b.color) }} onClick={() => setParams(brandId === b.id ? {} : { brand: b.id })}>
              <Link to={`/brands/${b.id}`} className="menu" title="Open brand hub" onClick={(e) => e.stopPropagation()}>⋮</Link>
              <div className="name">{b.name}</div>
              <div className="foot"><span className="row" style={{ gap: 6 }}><span className="tile" style={{ width: 18, height: 18, borderRadius: 6, background: b.color, display: 'inline-block' }} /><TierPill tier={b.tier} /></span><span>{n} item{n === 1 ? '' : 's'}{last ? ` · ${relTime(last)}` : ''}</span></div>
            </div>
          );
        })}
        <Link to="/brands" className="folder dashed" style={{ textDecoration: 'none' }}>+ New brand folder</Link>
      </div>

      {brand ? <div className="mb"><BrandContextBar brand={brand} /></div> : <div className="notice info mb">Showing every brand. Open a folder to upload, or drop files onto the page once a folder is open.</div>}

      <Section title={brand ? `${brand.name} creatives` : 'All creatives'} count={assets.length}>
        <div className="btn-group"><button className={tab === 'assets' ? 'on' : ''} onClick={() => setTab('assets')}>Files</button><button className={tab === 'packages' ? 'on' : ''} onClick={() => setTab('packages')}>Highlight packages · {packages.length}</button></div>
      </Section>
      <div className="filters mb">
        <FilterPill label="Shot" value={shot} onChange={setShot} options={SHOT_TYPES.map((s) => ({ value: s, label: SHOT_TYPE_LABEL[s] }))} />
        <FilterPill label="Status" value={status} onChange={setStatus} options={ASSET_STATUS} />
        {collections.length > 0 && <FilterPill label="Collection" value={collection} onChange={setCollection} options={collections} />}
        <input className="input" style={{ maxWidth: 240, borderRadius: 999, height: 34 }} placeholder="Search product, collection, file" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="spacer" />
        {selected.length > 0 && (
          <span className="row"><span className="small"><b>{selected.length}</b> selected</span><button className="btn sm" onClick={() => bulkStatus('approved')}>Approve</button><button className="btn sm" onClick={() => bulkStatus('archived')}>Archive</button><button className="btn sm danger" onClick={bulkDelete}>Delete</button><button className="btn ghost sm" onClick={() => setSelected([])}>Clear</button></span>
        )}
      </div>

      {over && <div className="dropzone over mb">Drop to upload into <b>{brand?.name}</b></div>}

      {tab === 'assets' && (assets.length === 0 ? (
        brandId ? <div className="dropzone" onClick={() => setUploadInit({ brandId })} style={{ cursor: 'pointer' }}>{Icons.upload()}<div className="mt"><b>Drop creatives here</b> or click to upload to {brand.name}</div><div className="small mt">Images and videos. Each file is hashed to catch duplicates across brands.</div></div>
          : <Empty title="No creatives yet">Open a brand folder above and upload the first product photos.</Empty>
      ) : (
        <div className="media-grid">
          {assets.map((a) => <MediaCard key={a.id} asset={a} brand={state.brands.find((b) => b.id === a.brandId)} showBrand={!brandId} selected={selected.includes(a.id)} onSelect={() => toggleSel(a.id)} onOpen={() => setEditing(a)} />)}
        </div>
      ))}

      {tab === 'packages' && (packages.length === 0 ? <Empty title="No Product Highlight Packages">One source product photo plus its three generated images: model in scene, white-background store shot, dynamic studio pose.</Empty> : (
        <div className="stack">
          {packages.map((p) => {
            const b = state.brands.find((x) => x.id === p.brandId);
            const items = state.assets.filter((a) => a.packageId === p.id);
            return (
              <Card key={p.id} title={p.product} sub={`${b?.name} · ${items.length}/4 images`} actions={<><button className="btn sm" onClick={() => setUploadInit({ brandId: p.brandId, packageId: p.id })}>+ Add image</button><button className="btn ghost sm danger" onClick={() => { if (confirm('Delete package? Its files are kept.')) api.remove('packages', p.id, `Deleted package ${p.product}`); }}>Delete</button></>}>
                <div className="media-grid dense" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                  {PACKAGE_ROLES.map(([role, label]) => {
                    const a = items.find((x) => x.role === role);
                    return (
                      <div key={role} className="media compact" onClick={() => a ? setEditing(a) : setUploadInit({ brandId: p.brandId, packageId: p.id, role })} style={{ opacity: a ? 1 : .75 }}>
                        <div className="cover">{a ? <Thumb asset={a} /> : <span style={{ fontSize: 13, color: 'var(--text-2)' }}>+ add</span>}</div>
                        <div className="body"><span className="title">{label}</span><span className="meta">{a ? a.name : 'missing'}</span></div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      ))}

      {uploadInit && <UploadModal init={uploadInit} onClose={() => setUploadInit(null)} />}
      {editing && <AssetModal asset={editing} onClose={() => setEditing(null)} />}
      {pkgModal && (
        <Modal title="New Product Highlight Package" onClose={() => setPkgModal(null)} footer={<><button className="btn" onClick={() => setPkgModal(null)}>Cancel</button><button className="btn primary" disabled={!pkgModal.product} onClick={() => { api.add('packages', { ...pkgModal, createdAt: new Date().toISOString() }, `Created highlight package "${pkgModal.product}" for ${brand?.name}`); setPkgModal(null); setTab('packages'); }}>Create</button></>}>
          <BrandContextBar brand={brand} />
          <Field label="Product name"><input className="input" autoFocus value={pkgModal.product} onChange={(e) => setPkgModal({ ...pkgModal, product: e.target.value })} placeholder="e.g. Harlow Blazer – Ivory" /></Field>
        </Modal>
      )}
    </div>
  );
}

function MediaCard({ asset: a, brand, showBrand, selected, onSelect, onOpen }) {
  return (
    <div className={`media ${selected ? 'selected' : ''}`} onClick={onOpen}>
      <div className="cover">
        <Thumb asset={a} alt={a.name} />
        <span className="check" onClick={(e) => { e.stopPropagation(); onSelect(); }}>{selected ? '✓' : ''}</span>
        <div className="notch"><span className="dots" onClick={(e) => { e.stopPropagation(); onOpen(); }}>⋮</span></div>
      </div>
      <div className="body">
        <div className="meta"><span>{relTime(a.createdAt)}</span><span className="sep" /><span>{a.tags?.status || 'draft'}</span>{a.type === 'video' && <><span className="sep" /><span>video</span></>}</div>
        <div className="title" title={a.name}>{a.tags?.product || a.name}</div>
        <div className="foot">
          {showBrand ? <span className="brand-badge small"><span className="swatch" style={{ background: brand?.color }} />{brand?.name}</span> : <span className="small faint">{a.tags?.shotType ? SHOT_TYPE_LABEL[a.tags.shotType] : a.name}</span>}
          {a.tags?.collection && <span className="tag">{a.tags.collection}</span>}
        </div>
      </div>
    </div>
  );
}

function UploadModal({ init, onClose }) {
  const { state, api } = useApp();
  const fileRef = useRef();
  const [brandId, setBrandId] = useState(init.brandId);
  const [mode, setMode] = useState(init.files ? 'file' : 'file');
  const [files, setFiles] = useState([]);
  const [link, setLink] = useState('');
  const [tags, setTags] = useState({ product: '', collection: '', shotType: init.role === 'source' ? 'source_photo' : init.role || '', status: 'draft' });
  const [prompt, setPrompt] = useState('');
  const [dupes, setDupes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const brand = state.brands.find((b) => b.id === brandId);

  useEffect(() => { if (init.files) pick(init.files); /* eslint-disable-next-line */ }, []);

  async function pick(list) {
    const arr = Array.from(list).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    setBusy(true); setProgress(0);
    const prepared = []; const found = [];
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      const [hash, thumb] = await Promise.all([hashFile(f), makeThumbnail(f)]);
      const dupe = findDuplicateAsset(state.assets, hash, brandId);
      if (dupe) found.push({ file: f.name, brand: state.brands.find((b) => b.id === dupe.brandId)?.name, asset: dupe.name });
      if (prepared.some((p) => p.hash === hash)) continue; // same file picked twice
      prepared.push({ file: f, hash, thumb, url: thumb ? URL.createObjectURL(thumb) : null });
      setProgress(Math.round(((i + 1) / arr.length) * 100));
    }
    setFiles((prev) => [...prev, ...prepared]); setDupes(found); setBusy(false);
  }

  async function save() {
    if (!brandId) return;
    const base = { brandId, packageId: init.packageId || null, role: init.role || null, tags, sourcePrompt: prompt, createdAt: new Date().toISOString() };
    if (mode === 'link') {
      if (!link) return;
      api.add('assets', { id: uid('ast'), ...base, type: 'link', name: link.replace(/^https?:\/\//, '').slice(0, 60), fileUrl: link, thumb: null, hash: null }, `Added linked creative for ${brand.name}`);
      return onClose();
    }
    setBusy(true);
    for (let i = 0; i < files.length; i++) {
      const f = files[i]; const id = uid('ast');
      const hosted = await saveCreative(id, { blob: f.file, thumb: f.thumb, name: f.file.name, type: f.file.type }, state, { brandId });
      api.add('assets', { id, ...base, type: f.file.type.startsWith('video') ? 'video' : 'image', name: f.file.name, fileUrl: hosted.fileUrl, cloudinary: hosted.cloudinary, thumb: null, stored: true, hash: f.hash, size: f.file.size, mime: f.file.type }, i === 0 ? `Uploaded ${files.length} creative(s) to ${brand.name}` : undefined);
    }
    setBusy(false);
    onClose();
  }

  return (
    <Modal title={init.packageId ? 'Add image to package' : `Upload creatives${brand ? ` · ${brand.name}` : ''}`} onClose={onClose} wide footer={<><span className="small faint" style={{ marginRight: 'auto' }}>Files are stored in this browser (IndexedDB). Keep originals in Drive or Canva too.</span><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || (mode === 'file' ? files.length === 0 : !link)} onClick={save}>{busy ? `Working… ${progress}%` : dupes.length ? 'Upload anyway' : `Save ${files.length || ''}`}</button></>}>
      <BrandContextBar brand={brand} />
      <div className="form-grid">
        <Field label="Brand folder" full><BrandSelect brands={state.brands} value={brandId} onChange={setBrandId} disabled={!!init.packageId || !!init.brandId} /></Field>
        <div className="full btn-group"><button className={mode === 'file' ? 'on' : ''} onClick={() => setMode('file')}>Upload files</button><button className={mode === 'link' ? 'on' : ''} onClick={() => setMode('link')}>Paste a link</button></div>
        {mode === 'file' ? (
          <div className="full">
            <div className="dropzone" onClick={() => fileRef.current.click()} style={{ cursor: 'pointer' }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}>
              <input ref={fileRef} type="file" multiple accept="image/*,video/*" hidden onChange={(e) => pick(e.target.files)} />
              <b>Drop files here</b> or click to choose · images and videos, many at once
              {busy && <div className="meter mt" style={{ maxWidth: 320, margin: '10px auto 0' }}><div style={{ width: `${progress}%` }} /></div>}
            </div>
            {files.length > 0 && (
              <div className="media-grid dense mt" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
                {files.map((f) => (
                  <div key={f.hash} className="media compact" onClick={() => setFiles(files.filter((x) => x !== f))} title="Click to remove">
                    <div className="cover" style={{ aspectRatio: '1' }}>{f.url ? <img src={f.url} alt="" /> : '▶'}</div>
                    <div className="body"><span className="title">{f.file.name}</span><span className="meta">{fmtBytes(f.file.size)}</span></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <Field label="Link (Canva, Higgsfield, Drive…)" full><input className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></Field>
        )}
        {dupes.length > 0 && (
          <div className="notice critical full">
            <b>Duplicate image across brands.</b> {dupes.map((d) => <div key={d.file}>“{d.file}” already exists as “{d.asset}” under <b>{d.brand}</b>.</div>)}
            Brands must never share images. Only continue if this is genuinely a different product.
          </div>
        )}
        <Field label="Product"><input className="input" value={tags.product} onChange={(e) => setTags({ ...tags, product: e.target.value })} placeholder="Applied to all files in this upload" /></Field>
        <Field label="Collection"><input className="input" value={tags.collection} onChange={(e) => setTags({ ...tags, collection: e.target.value })} placeholder="e.g. Autumn 26, Meta test, Competitor swipe" /></Field>
        <Field label="Shot type"><select value={tags.shotType} onChange={(e) => setTags({ ...tags, shotType: e.target.value })}><option value="">—</option>{SHOT_TYPES.map((s) => <option key={s} value={s}>{SHOT_TYPE_LABEL[s]}</option>)}</select></Field>
        <Field label="Status"><select value={tags.status} onChange={(e) => setTags({ ...tags, status: e.target.value })}>{ASSET_STATUS.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Source prompt (if generated)" full><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} placeholder="Paste the Higgsfield prompt used" /></Field>
      </div>
    </Modal>
  );
}

function AssetModal({ asset, onClose }) {
  const { state, api } = useApp();
  const [form, setForm] = useState({ ...asset, tags: { ...asset.tags } });
  const [full, setFull] = useState(null);
  const brand = state.brands.find((b) => b.id === asset.brandId);
  const usedIn = state.posts.filter((p) => p.assetIds?.includes(asset.id));
  const pkg = state.packages.find((p) => p.id === asset.packageId);
  useEffect(() => { let u; if (asset.stored) fileUrl(asset.id).then((x) => { u = x; setFull(x || asset.fileUrl || null); }); return () => u && URL.revokeObjectURL(u); }, [asset]);
  const setTag = (k, v) => setForm({ ...form, tags: { ...form.tags, [k]: v } });

  async function remove() {
    if (!confirm('Delete this creative?')) return;
    await assetStore.remove(asset.id); forgetUrl(asset.id);
    api.remove('assets', asset.id, `Deleted creative ${asset.name} (${brand?.name})`);
    onClose();
  }

  return (
    <Modal title={asset.name} onClose={onClose} wide footer={<><button className="btn danger" onClick={remove}>Delete</button>{full && <a className="btn" href={full} download={asset.name}>Download</a>}<span className="spacer" /><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={() => { api.update('assets', asset.id, form, `Updated creative ${asset.name}`); onClose(); }}>Save</button></>}>
      <BrandContextBar brand={brand} />
      <div className="grid" style={{ gridTemplateColumns: '320px 1fr' }}>
        <div className="media" style={{ cursor: 'default' }}>
          <div className="cover" style={{ aspectRatio: 'auto', minHeight: 240, maxHeight: 420 }}>
            {asset.type === 'video' && full ? <video src={full} controls style={{ maxHeight: 420 }} /> : asset.type === 'link' ? <a href={asset.fileUrl} target="_blank" rel="noreferrer">Open link ↗</a> : full ? <img src={full} alt="" style={{ objectFit: 'contain', maxHeight: 420 }} /> : <Thumb asset={asset} />}
          </div>
        </div>
        <div className="form-grid">
          <Field label="Name" full><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Product"><input className="input" value={form.tags.product || ''} onChange={(e) => setTag('product', e.target.value)} /></Field>
          <Field label="Collection"><input className="input" value={form.tags.collection || ''} onChange={(e) => setTag('collection', e.target.value)} /></Field>
          <Field label="Shot type"><select value={form.tags.shotType || ''} onChange={(e) => setTag('shotType', e.target.value)}><option value="">—</option>{SHOT_TYPES.map((s) => <option key={s} value={s}>{SHOT_TYPE_LABEL[s]}</option>)}</select></Field>
          <Field label="Status"><select value={form.tags.status || 'draft'} onChange={(e) => setTag('status', e.target.value)}>{ASSET_STATUS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          {pkg && <Field label="Package role" full><select value={form.role || ''} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="">—</option>{PACKAGE_ROLES.map(([r, l]) => <option key={r} value={r}>{l}</option>)}</select><span className="hint">Part of “{pkg.product}”</span></Field>}
          <Field label="Source prompt" full><textarea value={form.sourcePrompt || ''} onChange={(e) => setForm({ ...form, sourcePrompt: e.target.value })} rows={2} /></Field>
          <div className="full small faint">Added {fmtDateTime(asset.createdAt)}{asset.size ? ` · ${fmtBytes(asset.size)}` : ''} · {asset.hash ? `sha256 ${asset.hash.slice(0, 12)}…` : 'link'} · used in {usedIn.length} post(s)</div>
        </div>
      </div>
    </Modal>
  );
}
