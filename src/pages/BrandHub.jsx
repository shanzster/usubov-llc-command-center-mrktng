import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, Field, StatusPill, TierPill, BrandContextBar, Empty } from '../components/ui.jsx';
import PostEditor, { newPost } from '../components/PostEditor.jsx';
import Thumb from '../components/Thumb.jsx';
import { PLATFORMS, PLATFORM_LABEL, PLATFORM_SHORT, PLATFORM_SPECS, POST_STATUS_LABEL, EMOJI_POLICY, PERSONA_USAGE } from '../data/brands.js';
import ClaudePanel from '../components/ClaudePanel.jsx';
import { buildBrandBrief, FONT_PAIRS, loadGoogleFont } from '../utils/brief.js';
import { assetStore } from '../services/assetStore.js';
import { makeThumbnail } from '../utils/hash.js';
import { newAccount } from '../data/seed.js';
import { tint, Section } from '../components/ui.jsx';
import { relTime } from '../utils/dates.js';
import { looksLikeCredential } from '../utils/rules.js';
import { fmtDateTime } from '../utils/dates.js';

const TABS = ['Overview', 'Guidelines', 'Founder', 'Links & accounts', 'Content', 'Creatives'];

export default function BrandHub() {
  const { id } = useParams();
  const { state } = useApp();
  const brand = state.brands.find((b) => b.id === id);
  if (!brand) return <Empty title="Brand not found"><Link to="/brands">Back to brands</Link></Empty>;
  // Keyed by brand id so the form state resets when navigating between brands.
  return <BrandHubInner key={brand.id} brand={brand} />;
}

function BrandHubInner({ brand }) {
  const nav = useNavigate();
  const { state, api, can } = useApp();
  const [tab, setTab] = useState(TABS[0]);
  const [form, setForm] = useState(brand);
  const [editing, setEditing] = useState(null);
  const [warn, setWarn] = useState('');
  const [claude, setClaude] = useState(false);
  const setGuide = (k, v) => setForm((f) => ({ ...f, guide: { ...f.guide, [k]: v } }));
  const setPersona = (k, v) => setForm((f) => ({ ...f, persona: { ...f.persona, [k]: v } }));
  async function pickAvatar(file) {
    if (!file) return;
    const thumb = await makeThumbnail(file, 512);
    const r = new FileReader(); r.onload = () => setPersona('avatarData', String(r.result)); r.readAsDataURL(thumb || file);
  }
  useEffect(() => { loadGoogleFont(form.guide?.fontHeading); loadGoogleFont(form.guide?.fontBody); }, [form.guide?.fontHeading, form.guide?.fontBody]);
  async function pickLogo(file) {
    if (!file) return;
    const thumb = await makeThumbnail(file, 256);
    const r = new FileReader(); r.onload = () => set('logoData', String(r.result)); r.readAsDataURL(thumb || file);
  }

  const strip = ({ catalog: _c, ...rest }) => rest; // catalog is written by the Store tab, not the form
  const dirty = JSON.stringify(strip(form)) !== JSON.stringify(strip(brand));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setDeep = (k, sub, v) => setForm((f) => ({ ...f, [k]: { ...f[k], [sub]: v } }));

  function save() {
    if (looksLikeCredential(form.loginRef) || looksLikeCredential(form.notes)) {
      return setWarn('That looks like a password. Credentials are never stored here. Save a reference only (e.g. the name of the entry in your password manager).');
    }
    setWarn('');
    const next = { ...form, catalog: brand.catalog };
    setForm(next);
    api.update('brands', brand.id, next, `Updated brand settings for ${brand.name}`);
  }

  function removeBrand() {
    if (!confirm(`Delete ${brand.name} and all its posts, assets, accounts, and tasks? This cannot be undone.`)) return;
    for (const c of ['posts', 'assets', 'socialAccounts', 'tasks', 'performance', 'gmcProducts', 'decisions', 'complianceEvents', 'captionTemplates', 'canvaLinks', 'packages', 'campaignMarkers']) {
      state[c].filter((x) => x.brandId === brand.id).forEach((x) => api.remove(c, x.id));
    }
    assetStore.remove(`catalog_${brand.id}`).catch(() => {});
    api.remove('brands', brand.id, `Deleted brand ${brand.name}`);
    nav('/brands');
  }

  const posts = state.posts.filter((p) => p.brandId === brand.id).sort((a, b) => (b.scheduledAt || '').localeCompare(a.scheduledAt || ''));
  const assets = state.assets.filter((a) => a.brandId === brand.id);
  const accounts = state.socialAccounts.filter((a) => a.brandId === brand.id).sort((x, y) => PLATFORMS.indexOf(x.platform) - PLATFORMS.indexOf(y.platform));

  return (
    <>
      <PageHead title={brand.name} sub={`${brand.focus || 'No focus set'} · ${brand.country}`}>
        <TierPill tier={brand.tier} />
        {dirty && <button className="btn primary" onClick={save}>Save changes</button>}
        <Link className="btn" to={`/stores?brand=${brand.id}`}>Store &amp; feed →</Link>
        <button className="btn" onClick={() => setClaude(true)}>✦ Ask Claude</button>
        <button className="btn" onClick={() => setEditing(newPost({ brandId: brand.id }))}>+ Post</button>
      </PageHead>
      {claude && <ClaudePanel brandId={brand.id} onClose={() => setClaude(false)} />}
      <BrandContextBar brand={brand} />
      {warn && <div className="notice critical mt">{warn}</div>}
      <div className="mt" />
      <Section title="Sub-accounts" count={accounts.length} actions={accounts.length < PLATFORMS.length && (
        <select className="fpill" style={{ padding: '0 12px', height: 32, width: 'auto', minWidth: 0 }} value="" onChange={(e) => { if (e.target.value) api.add('socialAccounts', newAccount(brand.id, e.target.value), `Added ${PLATFORM_LABEL[e.target.value]} sub-account to ${brand.name}`); }}>
          <option value="">+ Add sub-account…</option>
          {PLATFORMS.filter((p) => !accounts.some((a) => a.platform === p)).map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}
        </select>
      )} />
      <div className="grid mb-lg" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 16 }}>
        {accounts.map((a) => {
          const accPosts = state.posts.filter((p) => p.brandId === brand.id && p.platform === a.platform);
          const queued = accPosts.filter((p) => p.status !== 'posted').length;
          const setupDone = Object.values(a.setup || {}).filter(Boolean).length;
          return (
            <Link key={a.id} to={`/brands/${brand.id}/${a.platform}`} className="folder acct-folder" style={{ '--tint': tint(brand.color, 0.88), textDecoration: 'none', color: 'inherit' }}>
              <span className="menu">→</span>
              <div><div className="big">{PLATFORM_SHORT[a.platform]}</div><div className="small" style={{ fontWeight: 600 }}>{PLATFORM_LABEL[a.platform]}</div><div className="small muted">{a.handle || <i>no handle yet</i>}</div></div>
              <div className="foot"><StatusPill status={a.status} /><span>{a.followers ? `${a.followers} followers` : setupDone < 4 ? `setup ${setupDone}/4` : ''}</span></div>
              <div className="foot faint" style={{ marginTop: -8 }}><span>{queued} queued · {accPosts.length - queued} posted</span><span>{a.lastPostAt ? relTime(a.lastPostAt) : PLATFORM_SPECS[a.platform]?.bestFor.split(',')[0]}</span></div>
            </Link>
          );
        })}
      </div>
      <div className="tabs">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

      {tab === 'Overview' && (
        <div className="grid grid-2">
          <Card title="Market settings" sub="Shown on every editor screen for this brand">
            <div className="form-grid">
              <Field label="Brand name"><input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="Tier"><select value={form.tier} onChange={(e) => set('tier', Number(e.target.value))}><option value={1}>Tier 1 · priority</option><option value={2}>Tier 2</option></select></Field>
              <Field label="Market code"><input className="input" value={form.market} onChange={(e) => set('market', e.target.value.toUpperCase())} /></Field>
              <Field label="Country"><input className="input" value={form.country} onChange={(e) => set('country', e.target.value)} /></Field>
              <Field label="Currency"><input className="input" value={form.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
              <Field label="Language"><input className="input" value={form.language} onChange={(e) => set('language', e.target.value)} /></Field>
              <Field label="Spelling"><input className="input" value={form.spelling} onChange={(e) => set('spelling', e.target.value)} placeholder="US / UK" /></Field>
              <Field label="Sizing system"><input className="input" value={form.sizing} onChange={(e) => set('sizing', e.target.value)} /></Field>
              <Field label="Focus" full><input className="input" value={form.focus} onChange={(e) => set('focus', e.target.value)} /></Field>
              <Field label="Current content focus" full hint="What posts should centre on right now"><input className="input" value={form.collectionFocus} onChange={(e) => set('collectionFocus', e.target.value)} placeholder="e.g. Autumn knitwear drop" /></Field>
              <Field label="Posting slots" full hint="Three daily slots, comma-separated 24h times"><input className="input" value={form.slots.join(', ')} onChange={(e) => set('slots', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} /></Field>
              <Field label="Brand colour (app only)"><input type="color" value={form.color} onChange={(e) => set('color', e.target.value)} /></Field>
            </div>
          </Card>
          <div className="stack">
            <Card title="At a glance">
              <div className="grid grid-3">
                <div className="stat"><div className="label">Posts</div><div className="value">{posts.length}</div><div className="delta">{posts.filter((p) => p.status === 'posted').length} posted</div></div>
                <div className="stat"><div className="label">Assets</div><div className="value">{assets.length}</div><div className="delta">{state.packages.filter((p) => p.brandId === brand.id).length} highlight packages</div></div>
                <div className="stat"><div className="label">Active sub-accounts</div><div className="value">{accounts.filter((a) => a.status === 'active').length}/{accounts.length}</div><div className="delta">{accounts.filter((a) => a.access === 'limited').length ? 'manual posting only' : 'admin access'}</div></div>
              </div>
            </Card>
            <Card title="Internal notes"><textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={4} placeholder="Supplier notes, strategy, anything the team should know. Never passwords." /></Card>
          </div>
        </div>
      )}

      {tab === 'Guidelines' && (
        <div className="grid grid-2">
          <Card title="Identity" sub="Logo, colours, fonts. Used on every creative and in every Claude prompt.">
            <div className="form-grid">
              <div className="full row" style={{ alignItems: 'center', gap: 14 }}>
                <div style={{ width: 84, height: 84, borderRadius: 16, border: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                  {(form.logoData || form.logoUrl) ? <img src={form.logoData || form.logoUrl} alt="logo" style={{ maxWidth: '100%', maxHeight: '100%' }} /> : <span className="faint small">logo</span>}
                </div>
                <div style={{ flex: 1 }}>
                  <label className="btn sm" style={{ cursor: 'pointer' }}>Upload logo<input type="file" accept="image/*" hidden onChange={(e) => pickLogo(e.target.files[0])} /></label>
                  {form.logoData && <button className="btn sm" style={{ marginLeft: 6 }} onClick={() => set('logoData', '')}>Remove</button>}
                  <input className="input mt" value={form.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} placeholder="…or a link to the logo file (Canva, Drive)" />
                </div>
              </div>
              <Field label="Brand colours" full hint="Hex codes, comma-separated. First is primary."><input className="input" value={form.colors.join(', ')} onChange={(e) => set('colors', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} placeholder="#111111, #f4e9dd, #b08d57" /></Field>
              <div className="row full" style={{ gap: 6 }}>{form.colors.map((c) => <span key={c} title={c} style={{ width: 30, height: 30, borderRadius: 8, background: c, border: '1px solid var(--border)' }} />)}</div>
              <Field label="Font pairing" full hint="Pick a luxury pairing or type your own Google Fonts names below">
                <select value="" onChange={(e) => { const p = FONT_PAIRS[e.target.value]; if (p) { setGuide('fontHeading', p[0]); setForm((f) => ({ ...f, guide: { ...f.guide, fontHeading: p[0], fontBody: p[1] } })); } }}>
                  <option value="">Choose a pairing…</option>
                  {FONT_PAIRS.map((p, i) => <option key={i} value={i}>{p[0]} + {p[1]}</option>)}
                </select>
              </Field>
              <Field label="Heading font"><input className="input" value={form.guide.fontHeading} onChange={(e) => setGuide('fontHeading', e.target.value)} placeholder="Cormorant Garamond" /></Field>
              <Field label="Body font"><input className="input" value={form.guide.fontBody} onChange={(e) => setGuide('fontBody', e.target.value)} placeholder="Inter" /></Field>
              <Field label="Font files / source" full><input className="input" value={form.guide.fontUrl} onChange={(e) => setGuide('fontUrl', e.target.value)} placeholder="Google Fonts link, Canva brand kit, or Drive folder" /></Field>
              <Field label="Font notes" full><input className="input" value={form.guide.fontNotes} onChange={(e) => setGuide('fontNotes', e.target.value)} placeholder="e.g. headings in italic, all caps for labels, letter-spacing 0.08em" /></Field>
              <Field label="Slogan" full><input className="input" value={form.slogan} onChange={(e) => set('slogan', e.target.value)} /></Field>
              <div className="full font-preview" style={{ background: form.colors[1] || 'var(--surface)', color: form.colors[0] || 'var(--text)' }}>
                <div className="h" style={{ fontFamily: form.guide.fontHeading ? `'${form.guide.fontHeading}', serif` : 'var(--font-display)' }}>{form.slogan || form.name}</div>
                <div className="b" style={{ fontFamily: form.guide.fontBody ? `'${form.guide.fontBody}', sans-serif` : 'inherit', color: 'inherit', opacity: .8 }}>{form.guide.sampleCaptions?.split('\n')[0] || `New in at ${form.name}. Made for ${form.country}, shipped from our studio. Which colour would you wear first?`}</div>
              </div>
            </div>
          </Card>
          <Card title="Voice" sub="How the brand talks. Claude writes every caption from this.">
            <div className="form-grid">
              <Field label="Tone of voice" full><textarea rows={2} value={form.tone} onChange={(e) => set('tone', e.target.value)} placeholder="Warm, confident, quietly luxurious. Short sentences. No exclamation marks." /></Field>
              <Field label="Personality in 3 words"><input className="input" value={form.guide.personality} onChange={(e) => setGuide('personality', e.target.value)} placeholder="Considered, warm, understated" /></Field>
              <Field label="Emoji"><select value={form.guide.emoji} onChange={(e) => setGuide('emoji', e.target.value)}>{Object.entries(EMOJI_POLICY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              <Field label="Audience" full><input className="input" value={form.guide.audience} onChange={(e) => setGuide('audience', e.target.value)} placeholder="Women 28–45 in Australia who dress for work and weekends, value quality over logos" /></Field>
              <Field label="Positioning" full><input className="input" value={form.guide.positioning} onChange={(e) => setGuide('positioning', e.target.value)} placeholder="Elevated everyday pieces at an honest price; a small label, not a marketplace" /></Field>
              <Field label="Words and phrases we use" full hint="One per line"><textarea rows={3} value={form.guide.weSay} onChange={(e) => setGuide('weSay', e.target.value)} placeholder={'considered\neveryday luxury\nyour new favourite'} /></Field>
              <Field label="Words we never use" full hint="One per line"><textarea rows={3} value={form.guide.weNeverSay} onChange={(e) => setGuide('weNeverSay', e.target.value)} placeholder={'cheap\nhurry\nlimited time only!!!\nbest quality'} /></Field>
              <Field label="Caption style" full><input className="input" value={form.guide.captionStyle} onChange={(e) => setGuide('captionStyle', e.target.value)} placeholder="Hook line, 2–3 short sentences, a question. Lowercase first line on TikTok." /></Field>
              <Field label="Call-to-action style"><input className="input" value={form.guide.cta} onChange={(e) => setGuide('cta', e.target.value)} placeholder="Soft: 'link in bio', 'tell us which'" /></Field>
              <Field label="Hashtag style"><input className="input" value={form.guide.hashtagStyle} onChange={(e) => setGuide('hashtagStyle', e.target.value)} placeholder="5–8, niche + local, last line" /></Field>
              <Field label="Sample captions in our voice" full hint="Paste 2–3 captions you love. Claude copies the rhythm."><textarea rows={4} value={form.guide.sampleCaptions} onChange={(e) => setGuide('sampleCaptions', e.target.value)} /></Field>
              <Field label="Content pillars" full hint="One per line"><textarea rows={3} value={form.pillars.join('\n')} onChange={(e) => set('pillars', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean))} placeholder={'Product highlight\nStyling tips\nBehind the brand'} /></Field>
            </div>
          </Card>
          <Card title="Visual direction" sub="For Higgsfield prompts, Canva layouts, and choosing creatives">
            <div className="form-grid">
              <Field label="Photography style" full><textarea rows={2} value={form.guide.photography} onChange={(e) => setGuide('photography', e.target.value)} placeholder="Natural light, soft shadows, warm neutrals, 50mm feel, slightly underexposed, film grain" /></Field>
              <Field label="Models and settings" full><textarea rows={2} value={form.guide.models} onChange={(e) => setGuide('models', e.target.value)} placeholder="Women 30–40, relaxed poses, no direct smiles; settings: coastal homes, cafés, city mornings in Sydney" /></Field>
              <Field label="Composition"><input className="input" value={form.guide.composition} onChange={(e) => setGuide('composition', e.target.value)} placeholder="Centred, lots of air, 4:5 for feed" /></Field>
              <Field label="Colour use"><input className="input" value={form.guide.colorUse} onChange={(e) => setGuide('colorUse', e.target.value)} placeholder="Palette-led; one accent per image" /></Field>
              <Field label="Do" full hint="One per line"><textarea rows={3} value={form.guide.visualDo} onChange={(e) => setGuide('visualDo', e.target.value)} placeholder={'Show fabric texture close up\nMovement: walking, turning\nReal locations'} /></Field>
              <Field label="Don't" full hint="One per line"><textarea rows={3} value={form.guide.visualDont} onChange={(e) => setGuide('visualDont', e.target.value)} placeholder={'White-background cut-outs in the feed\nStock-photo smiles\nText over faces'} /></Field>
            </div>
          </Card>
          <Card title="Brand brief" sub="Generated from everything above plus bios and the store catalogue. This is what Claude reads." actions={<><button className="btn sm" onClick={() => navigator.clipboard?.writeText(buildBrandBrief(form, accounts))}>Copy</button><button className="btn sm" onClick={() => { const b = new Blob([buildBrandBrief(form, accounts)], { type: 'text/markdown' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${brand.id}-brand-brief.md`; a.click(); }}>Download .md</button></>}>
            <pre className="small" style={{ whiteSpace: 'pre-wrap', maxHeight: 420, overflow: 'auto', margin: 0, fontFamily: 'var(--font-mono)', fontSize: 11.5, lineHeight: 1.5, color: 'var(--text-2)' }}>{buildBrandBrief(form, accounts)}</pre>
            <div className="notice info mt">Paste this as the instructions of a claude.ai Project named <b>{brand.name}</b>, and as the brand description in Higgsfield or Canva. One Project per brand keeps designs consistent and isolated.</div>
          </Card>
        </div>
      )}

      {tab === 'Founder' && (
        <div className="grid grid-2">
          <Card title="The person behind the brand" sub="Gives the account a human voice: stories, replies, behind-the-brand posts. Feeds the brand brief and Claude.">
            <div className="persona-card mb">
              <div className="persona-avatar">{(form.persona.avatarData || form.persona.avatarUrl) ? <img src={form.persona.avatarData || form.persona.avatarUrl} alt="" /> : (form.persona.name || '?').slice(0, 1)}</div>
              <div style={{ flex: 1 }}>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <label className="btn sm" style={{ cursor: 'pointer' }}>Upload avatar<input type="file" accept="image/*" hidden onChange={(e) => pickAvatar(e.target.files[0])} /></label>
                  {form.persona.avatarData && <button className="btn sm" onClick={() => setPersona('avatarData', '')}>Remove upload</button>}
                </div>
                <input className="input mt" value={form.persona.avatarUrl} onChange={(e) => setPersona('avatarUrl', e.target.value)} placeholder="…or an image link" />
                <div className="small faint mt">Square, face centred, same image on every platform if it is shown publicly.</div>
              </div>
            </div>
            <div className="form-grid">
              <Field label="Name"><input className="input" value={form.persona.name} onChange={(e) => setPersona('name', e.target.value)} placeholder="Oaklyn" /></Field>
              <Field label="Age"><input className="input" value={form.persona.age} onChange={(e) => setPersona('age', e.target.value)} placeholder="29" /></Field>
              <Field label="Role"><input className="input" value={form.persona.role} onChange={(e) => setPersona('role', e.target.value)} placeholder="Founder & creative director" /></Field>
              <Field label="Based in"><input className="input" value={form.persona.city} onChange={(e) => setPersona('city', e.target.value)} placeholder="Nashville, Tennessee" /></Field>
              <Field label="Story" full hint="Where they came from, why the brand exists, where they work from"><textarea rows={4} value={form.persona.story} onChange={(e) => setPersona('story', e.target.value)} /></Field>
              <Field label="What they care about" full><textarea rows={2} value={form.persona.values} onChange={(e) => setPersona('values', e.target.value)} /></Field>
              <Field label="How they talk" full><textarea rows={2} value={form.persona.voice} onChange={(e) => setPersona('voice', e.target.value)} /></Field>
              <Field label="Signature phrases" full hint="One per line"><textarea rows={3} value={form.persona.phrases} onChange={(e) => setPersona('phrases', e.target.value)} /></Field>
              <Field label="A normal day" full hint="Source material for behind-the-brand posts and stories"><textarea rows={3} value={form.persona.routine} onChange={(e) => setPersona('routine', e.target.value)} /></Field>
              <Field label="How this persona is used" full><select value={form.persona.usage} onChange={(e) => setPersona('usage', e.target.value)}>{Object.entries(PERSONA_USAGE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            </div>
          </Card>
          <div className="stack">
            <Card title="How to use the persona without getting flagged">
              <ul className="muted" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.7 }}>
                <li><b>Voice first.</b> The biggest win is consistency: every caption, reply and story sounds like the same person. Use "Post as {form.persona.name || 'the founder'}" in Ask Claude.</li>
                <li><b>Behind-the-brand content is hands, studio, packaging, fabric, desk.</b> It reads as real because it is real work. No face needed.</li>
                <li><b>A generated face is a brand character, not a testimonial.</b> Meta's misleading-content rules and FTC endorsement guidance bite when an AI person is presented as a real founder next to reviews or claims. Keep it as a profile illustration or an occasional stylised portrait, and never put it next to "customer" quotes.</li>
                <li><b>If a real person is willing to be the face</b> (you, a friend, a model with a release), switch usage to Public founder and use their photo. That is the strongest authenticity signal there is.</li>
                <li>Keep one persona per brand. Never reuse a name, story or face across brands.</li>
              </ul>
            </Card>
            <Card title="In the brief">
              <pre className="small" style={{ whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-2)', maxHeight: 300, overflow: 'auto' }}>{form.persona.name ? buildBrandBrief(form, accounts).split('## The person behind the brand')[1]?.split('\n## ')[0]?.trim() || '' : 'Add a name to include the persona in the brand brief.'}</pre>
            </Card>
          </div>
        </div>
      )}


      {tab === 'Links & accounts' && (
        <div className="grid grid-2">
          <Card title="Store">
            <div className="form-grid">
              <Field label="Store URL" full><input className="input" value={form.storeUrl} onChange={(e) => set('storeUrl', e.target.value)} placeholder="https://" /></Field>
              <Field label="Login reference" full hint="Reference only, e.g. the entry name in the password manager. Passwords are never stored in this app."><input className="input" value={form.loginRef} onChange={(e) => set('loginRef', e.target.value)} placeholder="1Password → Oaklynwear Shopify" /></Field>
            </div>
            {form.storeUrl && <div className="row mt" style={{ gap: 8 }}><a className="btn sm" href={form.storeUrl} target="_blank" rel="noreferrer">Open store ↗</a><Link className="btn sm" to={`/stores?brand=${brand.id}`}>Catalogue, website and feed preview →</Link></div>}
          </Card>
          <Card title="Social handles" actions={<Link className="btn sm" to="/social">Accounts tracker</Link>}>
            <div className="form-grid">
              {PLATFORMS.map((p) => (
                <Field key={p} label={PLATFORM_LABEL[p]}><input className="input" value={form.handles?.[p] || ''} onChange={(e) => setDeep('handles', p, e.target.value)} placeholder="@handle" /></Field>
              ))}
            </div>
            <table className="table mt">
              <tbody>{accounts.map((a) => <tr key={a.id}><td>{PLATFORM_LABEL[a.platform]}</td><td><StatusPill status={a.status} /></td><td className="num">{a.followers || 0} followers</td></tr>)}</tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'Content' && (
        <Card title={`Posts · ${brand.name} only`} sub="Isolation enforced: other brands' posts never appear here." actions={<button className="btn sm primary" onClick={() => setEditing(newPost({ brandId: brand.id }))}>+ Post</button>}>
          {posts.length === 0 ? <Empty title="No posts yet">Create the first post for {brand.name}, or auto-fill slots from the calendar.</Empty> : (
            <table className="table">
              <thead><tr><th>When</th><th>Platform</th><th>Caption</th><th>Pillar</th><th>Status</th></tr></thead>
              <tbody>{posts.map((p) => (
                <tr key={p.id} className="clickable" onClick={() => setEditing(p)}>
                  <td className="small">{fmtDateTime(p.scheduledAt)}</td><td>{PLATFORM_LABEL[p.platform]}</td>
                  <td className="small muted" style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.caption || <i>No caption</i>}</td>
                  <td className="small">{p.pillar}</td><td><StatusPill status={p.status} label={POST_STATUS_LABEL[p.status]} /></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Card>
      )}

      {tab === 'Creatives' && (
        <Card title={`Creatives · ${brand.name} only`} actions={<Link className="btn sm" to={`/creatives?brand=${brand.id}`}>Open in library</Link>}>
          {assets.length === 0 ? <Empty title="No assets yet">Upload product photos and generated images in Creatives. Each asset belongs to exactly one brand.</Empty> : (
            <div className="asset-grid">{assets.map((a) => (
              <div key={a.id} className="asset"><div className="thumb"><Thumb asset={a} /></div><div className="meta"><span className="n">{a.name}</span><span className="faint">{a.tags?.shotType}</span></div></div>
            ))}</div>
          )}
        </Card>
      )}

      {can('deleteBrand') && tab === 'Overview' && <div className="mt"><button className="btn danger sm" onClick={removeBrand}>Delete brand</button></div>}
      {editing && <PostEditor post={editing} onClose={() => setEditing(null)} lockBrand />}
    </>
  );
}


