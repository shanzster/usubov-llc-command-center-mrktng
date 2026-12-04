import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { Modal, BrandContextBar } from './ui.jsx';
import Thumb from './Thumb.jsx';
import { buildBrandBrief } from '../utils/brief.js';
import { ask, providerInfo, describeError } from '../services/claude.js';
import { assetStore } from '../services/assetStore.js';

const SYSTEM_PREFIX = `You are the in-house social media writer and art director for ONE fashion brand. Everything you write is for this brand only, in its voice, for its market. Use only the brief below as truth about the brand; if something is missing, make a tasteful, generic choice and say what you assumed. Keep answers compact and ready to paste.`;

function presets(brand, ctx) {
  const product = ctx?.product || brand.collectionFocus || 'a product from the current collection';
  return [
    { key: 'captions', label: 'Write 3 captions', prompt: `Write 3 caption options for a ${ctx?.platform || 'Instagram'} ${ctx?.format || 'post'} about ${product}. Each: a hook first line, one idea, an invitation or question at the end, under 120 words, in the brand voice. Put 5 to 8 relevant hashtags on a separate last line. Number them 1 to 3.` },
    { key: 'critique', label: 'Critique my caption', prompt: ctx?.caption ? `Critique this caption against the brand voice and the hard rules, in 4 short bullets, then give a rewritten version:\n\n"""\n${ctx.caption}\n"""` : null },
    { key: 'week', label: "Plan next week's posts", prompt: `Plan next week's posts: 3 per day across Instagram, TikTok and Facebook, 21 in total. Keep product-only posts under half; include lifestyle and styling, behind the brand, and community or social proof. Return a table with columns Day · Platform · Format (image, carousel, reel, story) · Pillar · Idea (one line) · Caption hook.` },
    { key: 'bio', label: 'Bios for all platforms', prompt: `Write 3 Instagram bio options (under 150 characters each, with what we sell, who it is for, where we ship), 1 TikTok bio (under 80 characters), and a Facebook About paragraph (under 90 words).` },
    { key: 'image', label: 'Higgsfield image prompt', prompt: `Write an image-generation prompt for a model-in-scene lifestyle photo featuring ${product}, in this brand's photography style: specify setting, time of day and light, model and styling, pose, camera and lens feel, mood, colour palette. Then a second prompt for a reel first frame (vertical 9:16). No text or logos in the image.` },
    { key: 'hashtags', label: 'Hashtag sets', prompt: `Suggest 3 Instagram hashtag sets (8 tags each) and 2 TikTok sets (5 each) specific to this brand, its product type and its market. Mix niche, mid-size and local tags; avoid generic mega-tags. One set per line, named.` },
    { key: 'founder', label: brand.persona?.name ? `Post as ${brand.persona.name}` : null, prompt: brand.persona?.name ? `Write 3 behind-the-brand posts in first person as ${brand.persona.name}, drawing on the story, values and a normal day from the brief. One about the studio or process, one about a product decision, one casual and personal. Under 90 words each, in ${brand.persona.name}'s voice, with a caption-ready format. Mark which creative type would suit each (hands at work, studio corner, packaging, fabric close-up).` : null },
    { key: 'stories', label: 'Story ideas this week', prompt: `Give 10 Instagram story ideas for this week that make the account look alive and human: polls, questions, behind the brand, packing, styling, customer love. One line each with the sticker or format to use.` },
  ].filter((p) => p.prompt && p.label);
}

/**
 * Claude, scoped to one brand. props: brandId, onClose, onInsert(text)?, context {caption, product, platform, format}?
 */
export default function ClaudePanel({ brandId, onClose, onInsert, context }) {
  const { state } = useApp();
  const brand = state.brands.find((b) => b.id === brandId);
  const accounts = state.socialAccounts.filter((a) => a.brandId === brandId);
  const brandAssets = state.assets.filter((a) => a.brandId === brandId && a.type === 'image' && a.stored).slice(0, 60);
  const system = useMemo(() => `${SYSTEM_PREFIX}\n\n${buildBrandBrief(brand, accounts)}`, [brand, accounts]);
  const [provider, setProvider] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [live, setLive] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState([]);
  const [showPicker, setShowPicker] = useState(false);
  const abortRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => { providerInfo().then(setProvider); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages, live]);

  async function send(text) {
    const content = (text || draft).trim();
    if (!content || busy) return;
    const next = [...messages, { role: 'user', content }];
    setMessages(next); setDraft(''); setLive(''); setError(''); setBusy(true);
    const ctrl = new AbortController(); abortRef.current = ctrl;
    try {
      const images = [];
      for (const id of picked) { const rec = await assetStore.get(id); if (rec?.blob) images.push(rec.blob); }
      const out = await ask({ system, messages: next, images, onText: setLive, signal: ctrl.signal });
      setMessages([...next, { role: 'assistant', content: out }]);
      setPicked([]);
    } catch (e) {
      if (e?.name !== 'AbortError') setError(describeError(e));
      setMessages(next.slice(0, -1));
    } finally { setBusy(false); setLive(''); abortRef.current = null; }
  }

  const copy = (t) => navigator.clipboard?.writeText(t);
  const last = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <Modal title={<span className="row"><span style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>✦</span> Claude · {brand?.name}</span>} onClose={onClose} wide
      footer={<>
        <span className="small faint" style={{ marginRight: 'auto' }}>{provider ? provider.kind === 'none' ? <>Not connected. <Link to="/settings">Connect in Settings</Link>.</> : provider.label : '…'} · Only this brand's brief is sent.</span>
        {last && onInsert && <button className="btn primary" onClick={() => { onInsert(last.content); onClose(); }}>Use in caption</button>}
        {last && <button className="btn" onClick={() => copy(last.content)}>Copy last answer</button>}
        <button className="btn" onClick={onClose}>Close</button>
      </>}>
      <BrandContextBar brand={brand} />
      <div className="row mt" style={{ flexWrap: 'wrap', gap: 6 }}>
        {presets(brand, context).map((p) => <button key={p.key} className="btn sm" disabled={busy} onClick={() => send(p.prompt)}>{p.label}</button>)}
      </div>
      <div className="claude-thread mt">
        {messages.length === 0 && !busy && <div className="small faint" style={{ padding: '18px 6px' }}>Pick a task above or write your own. Claude reads the brand brief from Guidelines, the sub-account bios, and the store catalogue, and nothing about any other brand. Attach up to 3 creatives to write about a specific image.</div>}
        {messages.map((m, i) => (
          <div key={i} className={`claude-msg ${m.role}`}>
            <div className="who">{m.role === 'user' ? 'You' : 'Claude'}</div>
            <div className="body">{m.content}</div>
            {m.role === 'assistant' && <div className="row" style={{ gap: 6, marginTop: 6 }}><button className="btn sm" onClick={() => copy(m.content)}>Copy</button>{onInsert && <button className="btn sm" onClick={() => { onInsert(m.content); onClose(); }}>Use in caption</button>}</div>}
          </div>
        ))}
        {busy && <div className="claude-msg assistant"><div className="who">Claude</div><div className="body">{live || 'Thinking…'}</div></div>}
        {error && <div className="notice critical">{error}</div>}
        <div ref={endRef} />
      </div>
      {picked.length > 0 && <div className="row mt" style={{ gap: 6 }}>{picked.map((id) => { const a = brandAssets.find((x) => x.id === id); return <span key={id} className="pill" onClick={() => setPicked(picked.filter((x) => x !== id))} style={{ cursor: 'pointer' }}>🖼 {a?.name?.slice(0, 24)} ×</span>; })}</div>}
      {showPicker && (
        <div className="media-grid dense mt" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', maxHeight: 220, overflow: 'auto' }}>
          {brandAssets.length === 0 && <div className="small faint">No stored creatives for this brand yet.</div>}
          {brandAssets.map((a) => <div key={a.id} className={`media compact ${picked.includes(a.id) ? 'selected' : ''}`} onClick={() => setPicked(picked.includes(a.id) ? picked.filter((x) => x !== a.id) : picked.length < 3 ? [...picked, a.id] : picked)}><div className="cover" style={{ aspectRatio: '1' }}><Thumb asset={a} /></div></div>)}
        </div>
      )}
      <div className="row mt" style={{ alignItems: 'flex-end', gap: 8 }}>
        <button className="btn sm" title="Attach creatives" onClick={() => setShowPicker(!showPicker)}>🖼 {picked.length || ''}</button>
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} style={{ flex: 1 }} placeholder={`Ask anything for ${brand?.name}… (Ctrl+Enter to send)`} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); }} />
        {busy ? <button className="btn" onClick={() => abortRef.current?.abort()}>Stop</button> : <button className="btn primary" onClick={() => send()} disabled={!draft.trim()}>Send</button>}
      </div>
    </Modal>
  );
}
