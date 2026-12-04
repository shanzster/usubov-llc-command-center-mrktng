import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Modal, Field, Section, TierPill, tint } from '../components/ui.jsx';
import { SEED_BRANDS, DEFAULT_SLOTS, DEFAULT_PLATFORMS, PLATFORM_SHORT, PLATFORM_LABEL, DEFAULT_GUIDE, EMPTY_CATALOG, DEFAULT_PERSONA } from '../data/brands.js';
import { newAccount } from '../data/seed.js';
import { uid } from '../utils/ids.js';
import { startOfWeek, addDays, relTime } from '../utils/dates.js';

const MARKET_DEFAULTS = Object.fromEntries(SEED_BRANDS.map((b) => [b.market, { country: b.country, currency: b.currency, language: b.language, spelling: b.spelling, sizing: b.sizing }]));
const STATUS_COLOR = { active: 'var(--good)', created: 'var(--link)', paused: 'var(--warn)', not_created: 'var(--border-strong)' };

export default function Brands() {
  const { state, api } = useApp();
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', market: 'US', focus: '', tier: 2 });
  const ws = startOfWeek(new Date()); const we = addDays(ws, 7);

  function add() {
    if (!form.name.trim()) return;
    const id = form.name.toLowerCase().replace(/[^a-z0-9]/g, '') + '_' + uid('').slice(1, 5);
    const base = SEED_BRANDS[0];
    const md = MARKET_DEFAULTS[form.market] || MARKET_DEFAULTS.US;
    const brand = { ...base, ...md, id, name: form.name.trim(), market: form.market, focus: form.focus, tier: Number(form.tier), color: '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'), handles: { instagram: '', tiktok: '', facebook: '', pinterest: '' }, slots: [...DEFAULT_SLOTS], gmc: { status: 'pending', notes: '', updatedAt: null }, health: { policies: false, contact: false, about: false, shipping: false, social: false }, colors: [], pillars: [], storeUrl: '', slogan: '', tone: '', fonts: '', logoUrl: '', logoData: '', guide: { ...DEFAULT_GUIDE }, persona: { ...DEFAULT_PERSONA }, catalog: { ...EMPTY_CATALOG }, collectionFocus: '', loginRef: '', notes: '' };
    api.add('brands', brand, `Added brand ${brand.name} (${brand.market})`);
    DEFAULT_PLATFORMS.forEach((p) => api.add('socialAccounts', newAccount(id, p)));
    setAdding(false);
    nav(`/brands/${id}`);
  }

  const sorted = [...state.brands].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  const totalAccounts = state.socialAccounts.length;
  const activeAccounts = state.socialAccounts.filter((a) => a.status === 'active').length;

  return (
    <>
      <PageHead title="Brand hub" sub="One folder per brand. Inside each folder: its three sub-accounts (Instagram, TikTok, Facebook), each with its own profile, queue, creatives, and growth log. Brands are never linked to each other.">
        <span className="small faint">{activeAccounts}/{totalAccounts} sub-accounts active</span>
        <button className="btn primary" onClick={() => setAdding(true)}>+ Add brand</button>
      </PageHead>
      {[1, 2].map((tier) => (
        <div key={tier} className="mb-lg">
          <Section title={tier === 1 ? 'Tier 1 · priority' : 'Tier 2'} count={sorted.filter((b) => b.tier === tier).length} />
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
            {sorted.filter((b) => b.tier === tier).map((b) => {
              const accounts = state.socialAccounts.filter((a) => a.brandId === b.id);
              const weekPosts = state.posts.filter((p) => p.brandId === b.id && p.scheduledAt && new Date(p.scheduledAt) >= ws && new Date(p.scheduledAt) < we);
              const assets = state.assets.filter((a) => a.brandId === b.id).length;
              const lastPost = state.posts.filter((p) => p.brandId === b.id && p.postedAt).map((p) => p.postedAt).sort().at(-1);
              return (
                <div key={b.id} className="folder brandfolder" style={{ '--tint': tint(b.color), minHeight: 170 }} onClick={() => nav(`/brands/${b.id}`)}>
                  <span className="menu" title="Open">→</span>
                  <div className="row" style={{ gap: 10, alignItems: 'center' }}>
                    {(b.persona?.avatarData || b.persona?.avatarUrl) && <img className="folder-avatar" src={b.persona.avatarData || b.persona.avatarUrl} alt="" />}
                    <div style={{ minWidth: 0 }}>
                      <div className="name">{b.name}</div>
                      <div className="small muted" style={{ marginTop: 2 }}>{b.persona?.name ? `${b.persona.name}, ${b.persona.age} · ` : ''}{b.focus}</div>
                    </div>
                  </div>
                  <div className="subaccts">
                    {accounts.map((a) => (
                      <Link key={a.id} to={`/brands/${b.id}/${a.platform}`} className="subacct" onClick={(e) => e.stopPropagation()} title={`${PLATFORM_LABEL[a.platform]} · ${a.status.replace('_', ' ')}${a.handle ? ` · ${a.handle}` : ''}`}>
                        <span className="dot" style={{ background: STATUS_COLOR[a.status] }} />{PLATFORM_SHORT[a.platform]}
                      </Link>
                    ))}
                  </div>
                  <div className="foot">
                    <span className="row" style={{ gap: 6 }}><span style={{ width: 16, height: 16, borderRadius: 5, background: b.color, display: 'inline-block' }} /><TierPill tier={b.tier} /></span>
                    <span>{b.market} · {b.currency}</span>
                  </div>
                  <div className="foot faint" style={{ marginTop: -8 }}><span>{weekPosts.length} posts this wk · {assets} creatives</span><span>{lastPost ? `posted ${relTime(lastPost)}` : 'nothing posted yet'}</span></div>
                </div>
              );
            })}
            {tier === 2 && <div className="folder dashed" onClick={() => setAdding(true)}>+ New brand folder</div>}
          </div>
        </div>
      ))}
      {adding && (
        <Modal title="Add a brand" onClose={() => setAdding(false)} footer={<><button className="btn" onClick={() => setAdding(false)}>Cancel</button><button className="btn primary" onClick={add}>Create brand + 3 sub-accounts</button></>}>
          <div className="form-grid">
            <Field label="Brand name" full><input className="input" autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Market" hint="Sets currency, language, spelling and sizing defaults"><select value={form.market} onChange={(e) => setForm({ ...form, market: e.target.value })}>{Object.keys(MARKET_DEFAULTS).map((m) => <option key={m}>{m}</option>)}</select></Field>
            <Field label="Tier"><select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}><option value={1}>Tier 1 · priority</option><option value={2}>Tier 2</option></select></Field>
            <Field label="Focus" full><input className="input" value={form.focus} onChange={(e) => setForm({ ...form, focus: e.target.value })} placeholder="e.g. Women's resort wear" /></Field>
          </div>
          <div className="notice info">Creates Instagram, TikTok and Facebook sub-account folders automatically. Pinterest can be added from the brand page.</div>
        </Modal>
      )}
    </>
  );
}
