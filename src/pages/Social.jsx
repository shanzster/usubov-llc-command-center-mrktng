import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, Modal, Field, BrandContextBar, BrandBadge, StatusPill, Check } from '../components/ui.jsx';
import { BrandPill } from '../components/ui.jsx';
import { PLATFORMS, PLATFORM_LABEL, ACCOUNT_STATUSES } from '../data/brands.js';
import { newAccount } from '../data/seed.js';
import { Link } from 'react-router-dom';
import { relTime } from '../utils/dates.js';
import { looksLikeCredential } from '../utils/rules.js';

const SETUP = [['bio', 'Bio written (brand tone, market language)'], ['link', 'Store link in profile'], ['highlights', 'Highlights / pinned content set up'], ['first9', 'First 9 posts published']];

export default function Social() {
  const { state, api } = useApp();
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('');

  const counts = ACCOUNT_STATUSES.map((s) => [s, state.socialAccounts.filter((a) => a.status === s).length]);
  const brands = [...state.brands].filter((b) => !filter || b.id === filter).sort((a, b) => a.tier - b.tier);

  return (
    <>
      <PageHead title="Social accounts" sub="Every brand × platform at a glance. Each brand has three sub-accounts by default; click a cell for quick edits or “open” for the full workspace.">
        <BrandPill brands={state.brands} value={filter} onChange={setFilter} />
      </PageHead>
      <div className="grid grid-4 mb">{counts.map(([s, n]) => <div key={s} className="stat"><div className="label"><StatusPill status={s} /></div><div className="value">{n}</div></div>)}</div>
      <Card>
        <table className="table">
          <thead><tr><th>Brand</th>{PLATFORMS.map((p) => <th key={p}>{PLATFORM_LABEL[p]}</th>)}</tr></thead>
          <tbody>{brands.map((b) => (
            <tr key={b.id}>
              <td><BrandBadge brand={b} /></td>
              {PLATFORMS.map((p) => {
                const a = state.socialAccounts.find((x) => x.brandId === b.id && x.platform === p);
                if (!a) return <td key={p}><button className="btn ghost sm" onClick={() => api.add('socialAccounts', newAccount(b.id, p), `Added ${PLATFORM_LABEL[p]} sub-account to ${b.name}`)}>+ add</button></td>;
                const setupDone = SETUP.filter(([k]) => a.setup?.[k]).length;
                return (
                  <td key={p} className="clickable" onClick={() => setEditing(a)} style={{ cursor: 'pointer' }}>
                    <div className="stack" style={{ gap: 3 }}>
                      <span className="row" style={{ gap: 6 }}><StatusPill status={a.status} /><Link to={`/brands/${b.id}/${p}`} className="small" onClick={(e) => e.stopPropagation()}>open</Link></span>
                      <span className="small muted">{a.handle || <i className="faint">no handle</i>}</span>
                      <span className="small faint">{a.followers ? `${a.followers} followers · ` : ''}last post {relTime(a.lastPostAt)}{a.status !== 'active' && setupDone < 4 ? ` · setup ${setupDone}/4` : ''}</span>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}</tbody>
        </table>
      </Card>
      {editing && <AccountModal account={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AccountModal({ account, onClose }) {
  const { state, api } = useApp();
  const [form, setForm] = useState({ ...account, setup: { ...account.setup } });
  const [err, setErr] = useState('');
  const brand = state.brands.find((b) => b.id === account.brandId);
  const set = (k, v) => setForm({ ...form, [k]: v });
  function save() {
    if (looksLikeCredential(form.loginRef)) return setErr('Credentials are never stored here. Enter a reference only, e.g. the password-manager entry name.');
    api.update('socialAccounts', account.id, { ...form, followers: Number(form.followers) || 0 }, `Updated ${PLATFORM_LABEL[account.platform]} account for ${brand.name} (${form.status})`);
    if (form.handle && brand.handles?.[account.platform] !== form.handle) api.update('brands', brand.id, { handles: { ...brand.handles, [account.platform]: form.handle } });
    onClose();
  }
  return (
    <Modal title={`${brand?.name} · ${PLATFORM_LABEL[account.platform]}`} onClose={onClose} footer={<>{err && <span className="small" style={{ color: 'var(--critical)', marginRight: 'auto' }}>{err}</span>}<button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      <BrandContextBar brand={brand} />
      <div className="form-grid">
        <Field label="Status"><select value={form.status} onChange={(e) => set('status', e.target.value)}>{ACCOUNT_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></Field>
        <Field label="Handle"><input className="input" value={form.handle} onChange={(e) => set('handle', e.target.value)} placeholder="@brand" /></Field>
        <Field label="Profile URL" full><input className="input" value={form.url} onChange={(e) => set('url', e.target.value)} placeholder="https://" /></Field>
        <Field label="Followers"><input className="input" type="number" value={form.followers} onChange={(e) => set('followers', e.target.value)} /></Field>
        <Field label="Last post date"><input className="input" type="datetime-local" value={form.lastPostAt ? form.lastPostAt.slice(0, 16) : ''} onChange={(e) => set('lastPostAt', e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>
        <Field label="Login reference" full hint="Reference only (password manager entry). Never a password."><input className="input" value={form.loginRef} onChange={(e) => set('loginRef', e.target.value)} /></Field>
        <Field label="New account setup checklist" full>
          {SETUP.map(([k, l]) => <Check key={k} checked={form.setup?.[k]} label={l} onChange={(v) => setForm({ ...form, setup: { ...form.setup, [k]: v } })} />)}
        </Field>
      </div>
    </Modal>
  );
}
