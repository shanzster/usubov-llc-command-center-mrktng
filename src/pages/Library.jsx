import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, Modal, Field, BrandSelect, BrandContextBar, Empty, BrandBadge } from '../components/ui.jsx';
import { BrandPill } from '../components/ui.jsx';
import { uid } from '../utils/ids.js';

const CATEGORIES = [['lifestyle', 'Lifestyle'], ['color_swap', 'Colour swap'], ['angle', 'Angle variation'], ['highlight_package', 'Highlight package'], ['other', 'Other']];
const TABS = ['Higgsfield prompts', 'Caption templates', 'Canva templates', 'Photography direction'];

export default function Library() {
  const { state, api } = useApp();
  const [tab, setTab] = useState(TABS[0]);
  const [brandId, setBrandId] = useState('');
  const [modal, setModal] = useState(null);
  const [notes, setNotes] = useState(state.photoNotes);
  const brand = state.brands.find((b) => b.id === brandId);

  const copy = (t) => navigator.clipboard?.writeText(t);

  return (
    <>
      <PageHead title="Prompts & templates" sub="Saved Higgsfield prompt frameworks, per-brand caption templates, Canva links, and the master photography direction.">
        {tab === 'Higgsfield prompts' && <button className="btn primary" onClick={() => setModal({ kind: 'prompt', item: { id: uid('prm'), name: '', category: 'lifestyle', body: '', notes: '' } })}>+ Prompt</button>}
        {tab === 'Caption templates' && <button className="btn primary" disabled={!brandId} onClick={() => setModal({ kind: 'caption', item: { id: uid('cap'), brandId, name: '', body: '' } })}>+ Template for {brand?.name || 'brand'}</button>}
        {tab === 'Canva templates' && <button className="btn primary" disabled={!brandId} onClick={() => setModal({ kind: 'canva', item: { id: uid('cnv'), brandId, name: '', url: '' } })}>+ Canva link for {brand?.name || 'brand'}</button>}
      </PageHead>
      <div className="tabs">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

      {tab === 'Higgsfield prompts' && (
        <div className="grid grid-2">
          {state.prompts.map((p) => (
            <Card key={p.id} title={p.name} sub={CATEGORIES.find((c) => c[0] === p.category)?.[1]} actions={<><button className="btn sm" onClick={() => copy(p.body)}>Copy</button><button className="btn sm ghost" onClick={() => setModal({ kind: 'prompt', item: p })}>Edit</button></>}>
              <pre className="mono" style={{ whiteSpace: 'pre-wrap', margin: 0, background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>{p.body}</pre>
              {p.notes && <p className="small muted mt">{p.notes}</p>}
            </Card>
          ))}
        </div>
      )}

      {(tab === 'Caption templates' || tab === 'Canva templates') && (
        <>
          <div className="row mb"><BrandPill brands={state.brands} value={brandId} onChange={setBrandId} /><span className="small faint">Templates are per brand so tone and spelling never cross over.</span></div>
          {brand && <div className="mb"><BrandContextBar brand={brand} /></div>}
          {tab === 'Caption templates' && (() => {
            const list = state.captionTemplates.filter((t) => !brandId || t.brandId === brandId);
            return list.length === 0 ? <Empty title="No caption templates">Select a brand and add templates that match its tone. They appear in the post editor for that brand only.</Empty> : (
              <div className="grid grid-2">{list.map((t) => <Card key={t.id} title={t.name} sub={<BrandBadge brand={state.brands.find((b) => b.id === t.brandId)} />} actions={<><button className="btn sm" onClick={() => copy(t.body)}>Copy</button><button className="btn sm ghost" onClick={() => setModal({ kind: 'caption', item: t })}>Edit</button></>}><p style={{ whiteSpace: 'pre-wrap' }}>{t.body}</p></Card>)}</div>
            );
          })()}
          {tab === 'Canva templates' && (() => {
            const list = state.canvaLinks.filter((t) => !brandId || t.brandId === brandId);
            return list.length === 0 ? <Empty title="No Canva links">Add links to each brand's Canva templates (feed, story, Pinterest).</Empty> : (
              <table className="table card" style={{ padding: 0 }}><thead><tr><th>Brand</th><th>Template</th><th>Link</th><th /></tr></thead><tbody>{list.map((t) => <tr key={t.id}><td><BrandBadge brand={state.brands.find((b) => b.id === t.brandId)} /></td><td>{t.name}</td><td><a href={t.url} target="_blank" rel="noreferrer">{t.url.slice(0, 50)} ↗</a></td><td className="num"><button className="btn sm ghost" onClick={() => setModal({ kind: 'canva', item: t })}>Edit</button></td></tr>)}</tbody></table>
            );
          })()}
        </>
      )}

      {tab === 'Photography direction' && (
        <Card title="Master photography direction notes" actions={notes !== state.photoNotes && <button className="btn primary sm" onClick={() => api.setField('photoNotes', notes, 'Updated photography direction notes')}>Save</button>}>
          <textarea className="mono" value={notes} onChange={(e) => setNotes(e.target.value)} rows={22} />
        </Card>
      )}

      {modal && <ItemModal modal={modal} onClose={() => setModal(null)} />}
    </>
  );
}

function ItemModal({ modal, onClose }) {
  const { state, api } = useApp();
  const [form, setForm] = useState(modal.item);
  const coll = { prompt: 'prompts', caption: 'captionTemplates', canva: 'canvaLinks' }[modal.kind];
  const isNew = !state[coll].some((x) => x.id === form.id);
  const brand = state.brands.find((b) => b.id === form.brandId);
  const set = (k, v) => setForm({ ...form, [k]: v });
  function save() {
    if (!form.name) return;
    const label = { prompt: 'prompt', caption: 'caption template', canva: 'Canva link' }[modal.kind];
    const summary = `${isNew ? 'Added' : 'Updated'} ${label} "${form.name}"${brand ? ` for ${brand.name}` : ''}`;
    if (isNew) api.add(coll, form, summary); else api.update(coll, form.id, form, summary);
    onClose();
  }
  return (
    <Modal title={isNew ? 'New item' : 'Edit item'} onClose={onClose} footer={<>{!isNew && <button className="btn danger" onClick={() => { if (confirm('Delete?')) { api.remove(coll, form.id, `Deleted "${form.name}"`); onClose(); } }}>Delete</button>}<span className="spacer" /><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      {brand && <BrandContextBar brand={brand} />}
      <div className="form-grid">
        {modal.kind !== 'prompt' && <Field label="Brand" full><BrandSelect brands={state.brands} value={form.brandId} onChange={(v) => set('brandId', v)} /></Field>}
        <Field label="Name" full><input className="input" autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
        {modal.kind === 'prompt' && <Field label="Category"><select value={form.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>}
        {modal.kind === 'canva' ? <Field label="URL" full><input className="input" value={form.url} onChange={(e) => set('url', e.target.value)} placeholder="https://www.canva.com/design/…" /></Field>
          : <Field label={modal.kind === 'prompt' ? 'Prompt (use [PLACEHOLDERS])' : `Template text${brand ? ` · ${brand.spelling} spelling, ${brand.currency}` : ''}`} full><textarea rows={6} value={form.body} onChange={(e) => set('body', e.target.value)} /></Field>}
        {modal.kind === 'prompt' && <Field label="Usage notes" full><input className="input" value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>}
      </div>
    </Modal>
  );
}
