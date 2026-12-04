import { useRef, useState, useEffect, useSyncExternalStore } from 'react';
import { getKey, setKey, getModel, setModel, MODELS, PROVIDERS, getProvider, setProvider, providerInfo, ask, describeError } from '../services/claude.js';
import { getGeminiKey, setGeminiKey, getGeminiModel, setGeminiModel, geminiKeySource, listGeminiModels, DEFAULT_GEMINI_MODEL } from '../services/gemini.js';
import { auth } from '../services/auth.js';
import { syncStore } from '../services/sync.js';
import { firebaseConfig } from '../services/firebase.js';
import { assetStore } from '../services/assetStore.js';
import { mediaConfig, cloudinaryReady, uploadToCloudinary, testImage } from '../services/cloudinary.js';
import { getMetaToken, setMetaToken, metaTokenSource, discoverMeta, describeMetaError, GRAPH_VERSION } from '../services/meta.js';
import { useApp, USERS } from '../context/AppContext.jsx';
import { PageHead, Card, OwnerOnly, Field } from '../components/ui.jsx';
import { fmtDateTime } from '../utils/dates.js';

export default function Settings() {
  const { state, api, can } = useApp();
  const fileRef = useRef();

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `marketing-command-center-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.brands) throw new Error('Not a Command Center export');
        if (confirm('Replace all current data with this file?')) api.importState(parsed);
      } catch (e) { alert(`Could not import: ${e.message}`); }
    };
    reader.readAsText(file);
  }

  const counts = ['brands', 'posts', 'assets', 'tasks', 'socialAccounts', 'performance', 'complianceEvents'].map((k) => [k, state[k].length]);

  return (
    <>
      <PageHead title="Settings & activity" sub="Users, data backup, and the log of who changed what." />
      <div className="grid grid-2">
        <div className="stack">
          <ClaudeCard />
          <SyncCard assets={state.assets} />
          <MediaCard />
          <MetaCard />
          <Card title="Sign-in" sub="Passcodes are hashed and stored only in this browser.">
            <div className="row" style={{ gap: 8 }}>
              {Object.values(USERS).map((u) => <span key={u.id} className={`pill ${auth.hasPasscode(u.id) ? 'good' : ''}`}>{u.name}: {auth.hasPasscode(u.id) ? 'passcode set' : 'no passcode'}</span>)}
              {can('reset') && <button className="btn sm danger" style={{ marginLeft: 'auto' }} onClick={() => { if (confirm('Remove all passcodes on this browser? Everyone will create a new one at next sign-in.')) { auth.resetAll(); window.location.assign('/login'); } }}>Reset passcodes</button>}
            </div>
          </Card>
          <Card title="Users">
            {Object.values(USERS).map((u) => <div key={u.id} className="alert-row"><span className="avatar">{u.initials}</span><div><b>{u.name}</b> <span className="faint small">· {u.role}</span><div className="small muted">{u.id === 'ramal' ? 'Owner: everything, plus deleting brands and resetting data.' : 'Content admin: brands, calendar, creatives, templates, sub-accounts, authenticity, tasks, reports.'}</div></div></div>)}
            <p className="small faint mt">Switch user from the sidebar. Real sign-in comes with the backend in Phase 2.</p>
          </Card>
          <Card title="Data" sub="Synced to Firebase and cached in this browser. Export a backup now and then.">
            <div className="row mb">{counts.map(([k, n]) => <span key={k} className="pill">{k} {n}</span>)}</div>
            <div className="row">
              <button className="btn" onClick={exportJson}>Export JSON backup</button>
              <button className="btn" onClick={() => fileRef.current.click()}>Import JSON</button>
              <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files[0] && importJson(e.target.files[0])} />
              {state.posts.some((p) => p.sample) || state.tasks.some((t) => t.sample) ? <button className="btn" onClick={() => api.clearSample()}>Remove sample posts & tasks</button> : null}
              {can('reset') ? <button className="btn danger" onClick={() => confirm('Reset everything to the default brand list? All posts, assets and tasks will be deleted.') && api.reset()}>Reset all data</button> : null}
            </div>
            {!can('reset') && <div className="mt"><OwnerOnly>Only Ramal can reset the workspace.</OwnerOnly></div>}
          </Card>
          <Card title="Auto-posting roadmap" sub="What publishes itself and what is still manual">
            <ol className="small muted" style={{ paddingLeft: 18, margin: 0, lineHeight: 1.8 }}>
              <li><b>Instagram &amp; Facebook publishing</b>: live for every brand with a Meta token above. Open a post's Publish kit and press Publish now. Oaklynwear stays manual. Still to come: scheduled publishing while the app is closed and deleting the Cloudinary file after a post goes out (both need a small server).</li>
              <li><b>Insights sync</b>: followers, reach and engagement pulled automatically instead of logged by hand.</li>
              <li><b>TikTok publishing</b> via the Content Posting API, same server.</li>
              <li><b>Canva &amp; Higgsfield</b>: asset import.</li>
            </ol>
          </Card>
        </div>
        <Card title="Activity log" sub="Who changed what and when">
          {state.activity.length === 0 ? <div className="small faint">No activity yet.</div> : (
            <div className="activity"><ul>{state.activity.slice(0, 100).map((a) => <li key={a.id}><span className="avatar">{USERS[a.user]?.initials}</span><span style={{ flex: 1 }}>{a.summary}</span><span className="faint" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.at)}</span></li>)}</ul></div>
          )}
        </Card>
      </div>
    </>
  );
}


function MediaCard() {
  const { state, api } = useApp();
  const saved = mediaConfig(state);
  const [form, setForm] = useState(saved);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value.trim() });
  function save() { api.setField('media', form, 'Updated media hosting settings'); setMsg('Saved.'); }
  async function test() {
    setBusy(true); setMsg('');
    try { const up = await uploadToCloudinary(form, await testImage(), { folder: `${form.folder || 'command-center'}/_test`, publicId: 'connection-test' }); setMsg(`Connected · uploaded ${up.url}`); }
    catch (e) { setMsg(e.message); }
    finally { setBusy(false); }
  }
  const hosted = state.assets.filter((a) => a.cloudinary).length;
  return (
    <Card title="Media hosting" sub="Full-size creatives go to Cloudinary so they have public URLs for publishing. Thumbnails and records stay in Firebase.">
      <div className="notice info mb">
        {cloudinaryReady(saved) ? <><b>Cloudinary connected</b> as {saved.cloudName}. {hosted} creative{hosted === 1 ? '' : 's'} hosted there.</> : <><b>Not connected.</b> In Cloudinary open Settings → Upload → Upload presets, add a preset with signing mode <b>Unsigned</b>, and paste its name below with your cloud name. Never paste the API secret anywhere in this app.</>}
      </div>
      <div className="form-grid">
        <Field label="Cloud name" hint="Cloudinary dashboard → Product environment"><input className="input" value={form.cloudName} onChange={set('cloudName')} placeholder="e.g. dxxxxxxx" autoComplete="off" /></Field>
        <Field label="Unsigned upload preset"><input className="input" value={form.uploadPreset} onChange={set('uploadPreset')} placeholder="e.g. command-center" autoComplete="off" /></Field>
        <Field label="Folder" full hint="Uploads are grouped as folder/brand-id"><input className="input" value={form.folder} onChange={set('folder')} placeholder="command-center" autoComplete="off" /></Field>
      </div>
      <div className="row mt" style={{ gap: 8 }}>
        <button className="btn primary" onClick={save}>Save</button>
        <button className="btn" onClick={test} disabled={busy || !cloudinaryReady(form)}>{busy ? 'Uploading test…' : 'Test upload'}</button>
        {msg && <span className="small muted" style={{ wordBreak: 'break-all' }}>{msg}</span>}
      </div>
      <p className="small faint mt">Deleting from Cloudinary after a post goes out needs the API secret, so that part runs on the server with the Meta publishing work.</p>
    </Card>
  );
}

function MetaCard() {
  const { state, api } = useApp();
  const brands = state.brands;
  const [tokens, setTokens] = useState(() => Object.fromEntries(brands.map((b) => [b.id, getMetaToken(b.id)])));
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState({});
  const [open, setOpen] = useState(false);
  const linked = brands.filter((b) => state.socialAccounts.some((a) => a.brandId === b.id && a.metaId)).length;
  const withToken = brands.filter((b) => (tokens[b.id] || '').trim()).length;

  function persist(brand, d) {
    const page = d.pages[0];
    if (!page) return;
    const accounts = state.socialAccounts.filter((a) => a.brandId === brand.id);
    const fb = accounts.find((a) => a.platform === 'facebook');
    const ig = accounts.find((a) => a.platform === 'instagram');
    const live = (a) => (a.status === 'not_created' || a.status === 'created' ? 'active' : a.status);
    if (fb) api.update('socialAccounts', fb.id, { metaId: page.id, metaName: page.name, access: 'admin', status: live(fb), url: fb.url || `https://www.facebook.com/${page.id}` }, `Linked ${brand.name} Facebook Page "${page.name}" for publishing`);
    if (ig && page.ig) api.update('socialAccounts', ig.id, { metaId: page.ig.id, metaName: page.ig.username, access: 'admin', status: live(ig), handle: ig.handle || `@${page.ig.username}`, url: ig.url || `https://www.instagram.com/${page.ig.username}/` }, `Linked ${brand.name} Instagram @${page.ig.username} for publishing`);
  }

  async function check(brand) {
    const token = (tokens[brand.id] || '').trim();
    setMetaToken(brand.id, token);
    if (!token) { setResults((r) => ({ ...r, [brand.id]: { ok: false, text: 'Token removed.' } })); return; }
    setBusy((b) => ({ ...b, [brand.id]: true }));
    try {
      const d = await discoverMeta(token);
      const page = d.pages[0];
      const text = page ? `${page.name}${page.ig ? ` · @${page.ig.username}` : ' · no Instagram linked'}${d.pages.length > 1 ? ` (+${d.pages.length - 1} more Pages)` : ''}${d.missing.length ? ` · missing ${d.missing.join(', ')}` : ''}` : 'Token works but no Page is assigned to this system user.';
      setResults((r) => ({ ...r, [brand.id]: { ok: !!page && !d.missing.length, text } }));
      persist(brand, d);
    } catch (e) {
      setResults((r) => ({ ...r, [brand.id]: { ok: false, text: describeMetaError(e) } }));
    } finally { setBusy((b) => ({ ...b, [brand.id]: false })); }
  }
  async function checkAll() { for (const b of brands) if ((tokens[b.id] || '').trim()) await check(b); }

  const rows = open ? brands : brands.filter((b) => (tokens[b.id] || '').trim() || results[b.id]);
  return (
    <Card title="Meta publishing" sub="One system-user token per brand publishes to its Facebook Page and Instagram account. Tokens stay in this browser (or .env.local on this machine)." actions={<button className="btn sm" onClick={checkAll} disabled={!withToken || Object.values(busy).some(Boolean)}>Check all</button>}>
      <div className="notice info mb">
        {linked ? <><b>{linked} of {brands.length} brands linked</b> for publishing. </> : <><b>No brand linked yet.</b> Press Check on a row with a token. </>}
        Tokens come from Meta Business Settings → Users → System users → Generate token (assign the Page with full control; permissions pages_manage_posts, instagram_content_publish, pages_read_engagement, instagram_basic, pages_show_list). Graph API {GRAPH_VERSION}.
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Brand</th><th>System-user token</th><th style={{ width: 90 }} /><th>Linked accounts</th></tr></thead>
          <tbody>
            {rows.map((b) => {
              const accs = state.socialAccounts.filter((a) => a.brandId === b.id && a.metaId);
              const src = metaTokenSource(b.id);
              const res = results[b.id];
              const saved = getMetaToken(b.id);
              return (
                <tr key={b.id}>
                  <td style={{ whiteSpace: 'nowrap' }}><b>{b.name}</b>{b.id === 'oaklynwear' && <div className="small faint">manual only</div>}</td>
                  <td style={{ minWidth: 220 }}>
                    <input className="input" type="password" value={tokens[b.id] || ''} onChange={(e) => setTokens({ ...tokens, [b.id]: e.target.value })} placeholder="EAA…" autoComplete="off" />
                    <div className="small faint" style={{ marginTop: 3 }}>{src === 'env' && tokens[b.id] === saved ? 'Pre-filled from .env.local' : src === 'browser' && tokens[b.id] === saved ? 'Saved in this browser' : tokens[b.id] ? 'Not saved yet · press Check' : 'No token'}</div>
                  </td>
                  <td><button className="btn sm" onClick={() => check(b)} disabled={busy[b.id]}>{busy[b.id] ? 'Checking…' : tokens[b.id] ? 'Check' : saved ? 'Remove' : 'Check'}</button></td>
                  <td className="small">
                    {res ? <span style={{ color: res.ok ? 'var(--good)' : 'var(--critical)' }}>{res.text}</span>
                      : accs.length ? <span className="muted">{accs.map((a) => (a.platform === 'instagram' ? `@${a.metaName}` : a.metaName)).join(' · ')}</span>
                      : <span className="faint">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="row mt" style={{ gap: 8 }}>
        <button className="btn sm ghost" onClick={() => setOpen(!open)}>{open ? 'Show only brands with tokens' : `Show all ${brands.length} brands`}</button>
        <span className="small faint">Checking a token also fills the brand's Instagram handle and Facebook Page in Social accounts.</span>
      </div>
    </Card>
  );
}

const SYNC_LABEL = { off: 'Off', connecting: 'Connecting…', synced: 'Synced', offline: 'Offline', error: 'Problem' };
function SyncCard({ assets }) {
  const status = useSyncExternalStore(syncStore.subscribe, syncStore.get);
  const [pushMsg, setPushMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const stored = assets.filter((a) => a.stored && !a.cloudinary).map((a) => a.id);
  async function pushFiles() {
    setBusy(true); setPushMsg('');
    try { const n = await assetStore.pushLocal(stored); setPushMsg(`${n} of ${stored.length} file(s) are in cloud storage.`); }
    finally { setBusy(false); }
  }
  const tone = status.phase === 'synced' ? 'good' : status.phase === 'error' ? 'bad' : '';
  return (
    <Card title="Cloud sync" sub={`Firebase project ${firebaseConfig.projectId}. Brands, posts, tasks and every other record live in Firestore; creative files in Storage.`}>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <span className={`pill ${tone}`}>{SYNC_LABEL[status.phase] || status.phase}</span>
        {status.detail && <span className="small muted">{status.detail}</span>}
        {status.at && <span className="small faint" style={{ marginLeft: 'auto' }}>{fmtDateTime(status.at)}</span>}
      </div>
      <div className="row mt" style={{ gap: 8 }}>
        <button className="btn sm" onClick={pushFiles} disabled={busy || !stored.length}>{busy ? 'Uploading…' : 'Re-upload local creatives'}</button>
        {pushMsg && <span className="small muted">{pushMsg}</span>}
      </div>
      <p className="small faint mt">Changes made offline queue in this browser and upload when you reconnect. Passcodes, AI keys and Meta tokens stay on this device only.</p>
    </Card>
  );
}

function ClaudeCard() {
  const [provider, setProviderState] = useState(getProvider());
  const [key, setKeyState] = useState(getKey());
  const [model, setModelState] = useState(getModel());
  const [gKey, setGKey] = useState(getGeminiKey());
  const [gModel, setGModel] = useState(getGeminiModel());
  const [gModels, setGModels] = useState([]);
  const [info, setInfo] = useState(null);
  const [test, setTest] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { providerInfo().then(setInfo); }, [key, gKey, provider]);
  useEffect(() => { if (gKey) listGeminiModels(gKey).then(setGModels).catch(() => setGModels([])); }, [gKey]);
  function save() {
    setProvider(provider); setKey(key); setModel(model); setGeminiKey(gKey === import.meta.env.VITE_GEMINI_API_KEY ? '' : gKey); setGeminiModel(gModel);
    providerInfo().then(setInfo); setTest('Saved.');
  }
  async function runTest() {
    save(); setBusy(true); setTest('');
    try { const t = await ask({ system: 'Reply with the single word OK.', messages: [{ role: 'user', content: 'Ping' }] }); setTest(`Connected · ${provider === 'gemini' ? 'Gemini' : 'Claude'} said: ${t.trim().slice(0, 40)}`); }
    catch (e) { setTest(describeError(e)); }
    finally { setBusy(false); }
  }
  const gSource = geminiKeySource();
  const modelOptions = gModels.length ? gModels : [{ id: DEFAULT_GEMINI_MODEL, label: DEFAULT_GEMINI_MODEL }];
  return (
    <Card title="AI" sub="Writes captions, plans weeks, critiques posts, drafts image prompts. Always scoped to one brand's brief.">
      <div className="notice info mb">
        {info?.kind === 'artifact' && <><b>Connected through your claude.ai account.</b> This page is running as a Claude artifact, so no key is needed.</>}
        {info?.kind === 'api' && <><b>Connected to the Anthropic API</b> · {getModel()}.</>}
        {info?.kind === 'gemini' && <><b>Connected to Google Gemini</b> · {getGeminiModel()}{gSource === 'env' ? ' · key pre-filled from .env.local' : ''}. Free tier: fine for captions, rate-limited when busy.</>}
        {info?.kind === 'none' && <><b>Not connected.</b> Pick a provider and paste its key. Anthropic keys come from console.anthropic.com (pay per use), Gemini keys from aistudio.google.com (free tier).</>}
      </div>
      <div className="form-grid">
        <Field label="Provider" full><select value={provider} onChange={(e) => setProviderState(e.target.value)}>{PROVIDERS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></Field>
        {provider === 'anthropic' ? (<>
          <Field label="Anthropic API key" full hint="Stored only in this browser. Never included in exports or shared data."><input className="input" type="password" value={key} onChange={(e) => setKeyState(e.target.value)} placeholder="sk-ant-…" autoComplete="off" /></Field>
          <Field label="Model" full><select value={model} onChange={(e) => setModelState(e.target.value)}>{MODELS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></Field>
        </>) : (<>
          <Field label="Gemini API key" full hint={gSource === 'env' && gKey === import.meta.env.VITE_GEMINI_API_KEY ? 'Pre-filled from .env.local on this machine. Paste a different key to override it in this browser.' : 'Stored only in this browser. Never included in exports or shared data.'}><input className="input" type="password" value={gKey} onChange={(e) => setGKey(e.target.value)} placeholder="AIza… or AQ.…" autoComplete="off" /></Field>
          <Field label="Model" full hint={gModels.length ? `${gModels.length} models available on this key` : 'Model list loads once the key is valid'}><select value={gModel} onChange={(e) => setGModel(e.target.value)}>{modelOptions.some((m) => m.id === gModel) ? null : <option value={gModel}>{gModel}</option>}{modelOptions.map((m) => <option key={m.id} value={m.id}>{m.label}{m.id !== m.label ? ` · ${m.id}` : ''}</option>)}</select></Field>
        </>)}
      </div>
      <div className="row mt" style={{ gap: 8 }}>
        <button className="btn primary" onClick={save}>Save</button>
        <button className="btn" onClick={runTest} disabled={busy}>{busy ? 'Testing…' : 'Test connection'}</button>
        {provider === 'anthropic' && key && <button className="btn" onClick={() => { setKeyState(''); setKey(''); setTest('Key removed.'); }}>Remove key</button>}
        {provider === 'gemini' && gKey && gSource === 'browser' && <button className="btn" onClick={() => { setGeminiKey(''); setGKey(getGeminiKey()); setTest('Browser key removed.'); }}>Remove key</button>}
        {test && <span className="small muted">{test}</span>}
      </div>
    </Card>
  );
}
