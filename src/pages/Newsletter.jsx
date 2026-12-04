import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, FilterPill, Modal, Field, Empty } from '../components/ui.jsx';
import { BRIEFS, ISSUES, TOPICS } from '../data/briefs.js';
import { DEFAULT_SOURCES, fetchAll } from '../services/feeds.js';
import { uid } from '../utils/ids.js';
import { relTime, todayKey } from '../utils/dates.js';

const TABS = ['Operator briefs', 'Live feed', 'Saved'];
const REFRESH_MS = 6 * 3600 * 1000; // auto-refresh feeds every 6 hours

export default function Newsletter() {
  const { state, api, user } = useApp();
  const nl = state.newsletter;
  const [tab, setTab] = useState(TABS[0]);
  const [topic, setTopic] = useState('');
  const [issue, setIssue] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState([]);
  const [addSource, setAddSource] = useState(false);
  const [src, setSrc] = useState({ name: '', url: '', topic: 'E-commerce' });

  const sources = nl.sources?.length ? nl.sources : DEFAULT_SOURCES;
  const setNl = (patch, summary) => api.setField('newsletter', { ...nl, ...patch }, summary);

  async function refresh(force) {
    if (!force && nl.fetchedAt && Date.now() - nl.fetchedAt < REFRESH_MS && nl.items?.length) return;
    setLoading(true);
    const { items, errors } = await fetchAll(sources);
    setErrors(errors);
    // Keep saved items even if they drop off the feed.
    const keep = (nl.items || []).filter((i) => nl.saved.includes(i.id) && !items.some((x) => x.id === i.id));
    api.setField('newsletter', { ...nl, items: [...items, ...keep].slice(0, 400), fetchedAt: Date.now() });
    setLoading(false);
  }

  useEffect(() => { refresh(false); /* eslint-disable-next-line */ }, []);
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) { const el = document.getElementById(hash); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }, [tab]);

  const briefs = BRIEFS.filter((b) => (!topic || b.topic === topic) && (!issue || b.issue === issue));
  const unread = BRIEFS.filter((b) => !nl.read.includes(b.id)).length;
  const items = useMemo(() => (nl.items || []).filter((i) => !sourceFilter || i.sourceId === sourceFilter), [nl.items, sourceFilter]);

  const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const markRead = (id) => !nl.read.includes(id) && setNl({ read: [...nl.read, id] });
  const toggleSaved = (id) => setNl({ saved: toggle(nl.saved, id) });
  const makeTask = (title, brief) => {
    api.add('tasks', { id: uid('task'), title, description: `From newsletter brief: ${brief.title}`, owner: user.id, requestedBy: user.id, brandId: '', status: 'todo', dueDate: todayKey(), createdAt: new Date().toISOString() }, `Created task from brief "${brief.title}"`);
  };

  return (
    <>
      <PageHead title="Newsletter" sub="How to market the stores. Operator briefs distilled from 48,000+ messages in the AB Inner Circle, plus a live feed of e-commerce and ads news. Save what matters, turn actions into tasks.">
        {tab === 'Live feed' && <><button className="btn" onClick={() => setAddSource(true)}>+ Source</button><button className="btn primary" disabled={loading} onClick={() => refresh(true)}>{loading ? 'Refreshing…' : 'Refresh now'}</button></>}
      </PageHead>
      <div className="tabs">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}{t === 'Operator briefs' && unread > 0 ? ` · ${unread} unread` : ''}{t === 'Saved' && nl.saved.length ? ` · ${nl.saved.length}` : ''}</button>)}</div>

      {tab === 'Operator briefs' && (
        <>
          <div className="filters mb-lg">
            <FilterPill label="Issue" value={issue} onChange={setIssue} options={ISSUES.map((i) => ({ value: i.id, label: i.kicker }))} />
            <FilterPill label="Topic" value={topic} onChange={setTopic} options={TOPICS} />
            <span className="spacer" />
            <span className="small faint">{BRIEFS.length} briefs · {unread} unread</span>
          </div>
          <div className="stack" style={{ gap: 20 }}>
            {ISSUES.filter((i) => briefs.some((b) => b.issue === i.id)).map((i) => (
              <article key={i.id} className="issue" id={i.id}>
                <div className="kicker">{i.kicker}</div>
                <h2>{i.title}</h2>
                <p className="lede">{i.lede}</p>
                <div className="mt" />
                {briefs.filter((b) => b.issue === i.id).map((b) => {
                  const read = nl.read.includes(b.id); const saved = nl.saved.includes(b.id);
                  return (
                    <div key={b.id} id={b.id} className={`brief ${read ? 'read' : ''}`}>
                      <div>
                        <div className="row small mb" style={{ gap: 6 }}><span className="pill">{b.topic}</span>{read && <span className="pill good">Read</span>}{saved && <span className="pill accent">Saved</span>}</div>
                        <h3>{b.title}</h3>
                        <p className="muted">{b.summary}</p>
                        <ul>{b.takeaways.map((t, k) => <li key={k}>{t}</li>)}</ul>
                        <div className="src">Sources: {b.sources.join(', ')}</div>
                        <div className="row mt" style={{ gap: 6 }}>
                          <button className="btn sm" onClick={() => markRead(b.id)} disabled={read}>{read ? 'Read ✓' : 'Mark read'}</button>
                          <button className="btn sm" onClick={() => toggleSaved(b.id)}>{saved ? 'Unsave' : 'Save'}</button>
                        </div>
                      </div>
                      <div className="apply">
                        <h4>Apply it to our brands</h4>
                        {b.apply.map((a, k) => (
                          <div key={k} className="row" style={{ alignItems: 'flex-start', gap: 8, padding: '4px 0' }}>
                            <span style={{ flex: 1 }}>{a}</span>
                            <button className="btn ghost sm" title="Create a task from this" onClick={() => makeTask(a.length > 80 ? `${a.slice(0, 77)}…` : a, b)}>+ task</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </article>
            ))}
          </div>
        </>
      )}

      {tab === 'Live feed' && (
        <>
          <div className="filters mb">
            <FilterPill label="Source" value={sourceFilter} onChange={setSourceFilter} options={sources.map((s) => ({ value: s.id, label: s.name }))} />
            <span className="spacer" />
            <span className="small faint">{nl.fetchedAt ? `Updated ${relTime(new Date(nl.fetchedAt).toISOString())} · auto-refreshes every 6h` : 'Not fetched yet'}</span>
          </div>
          {errors.length > 0 && <div className="notice warn mb">Could not load: {errors.map((e) => e.source).join(', ')}. Feeds load through the dev server proxy; some publishers block readers. Try again later or remove the source.</div>}
          <div className="grid" style={{ gridTemplateColumns: '1fr 280px' }}>
            <Card>
              {loading && items.length === 0 ? <div className="faint">Fetching feeds…</div> : items.length === 0 ? <Empty title="No articles yet">Click “Refresh now” to pull the latest from your sources.</Empty> : items.slice(0, 80).map((i) => {
                const read = nl.read.includes(i.id); const saved = nl.saved.includes(i.id);
                return (
                  <div key={i.id} className={`article ${read ? 'read' : ''}`}>
                    <span className="src-tile">{i.source.slice(0, 2).toUpperCase()}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4><a href={i.link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }} onClick={() => markRead(i.id)}>{i.title}</a></h4>
                      <p>{i.summary}</p>
                      <div className="meta row"><span>{i.source}</span><span>·</span><span className="pill">{i.topic}</span><span>·</span><span>{i.ts ? relTime(new Date(i.ts).toISOString()) : ''}</span><span className="spacer" /><button className="btn ghost sm" onClick={() => toggleSaved(i.id)}>{saved ? '★ Saved' : '☆ Save'}</button></div>
                    </div>
                  </div>
                );
              })}
            </Card>
            <Card title="Sources" sub="RSS feeds this page reads">
              {sources.map((s) => (
                <div key={s.id} className="row small" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ flex: 1 }}><b>{s.name}</b><br /><span className="faint">{s.topic}</span></span>
                  <button className="btn ghost sm" onClick={() => setNl({ sources: sources.filter((x) => x.id !== s.id) }, `Removed newsletter source ${s.name}`)}>✕</button>
                </div>
              ))}
              <button className="btn sm mt" onClick={() => setAddSource(true)}>+ Add RSS source</button>
            </Card>
          </div>
        </>
      )}

      {tab === 'Saved' && (
        <div className="stack">
          {nl.saved.length === 0 && <Empty title="Nothing saved yet">Save briefs or articles to keep a reading list here.</Empty>}
          {BRIEFS.filter((b) => nl.saved.includes(b.id)).map((b) => <Card key={b.id} title={b.title} sub={b.topic} actions={<button className="btn sm" onClick={() => toggleSaved(b.id)}>Unsave</button>}><p className="muted">{b.summary}</p><ul className="muted" style={{ paddingLeft: 18 }}>{b.takeaways.slice(0, 3).map((t, k) => <li key={k}>{t}</li>)}</ul></Card>)}
          {(nl.items || []).filter((i) => nl.saved.includes(i.id)).map((i) => <Card key={i.id} title={<a href={i.link} target="_blank" rel="noreferrer">{i.title}</a>} sub={i.source} actions={<button className="btn sm" onClick={() => toggleSaved(i.id)}>Unsave</button>}><p className="muted">{i.summary}</p></Card>)}
        </div>
      )}

      {addSource && (
        <Modal title="Add RSS source" onClose={() => setAddSource(false)} footer={<><button className="btn" onClick={() => setAddSource(false)}>Cancel</button><button className="btn primary" disabled={!src.name || !/^https?:\/\//.test(src.url)} onClick={() => { setNl({ sources: [...sources, { id: uid('src'), ...src }] }, `Added newsletter source ${src.name}`); setAddSource(false); }}>Add</button></>}>
          <div className="form-grid">
            <Field label="Name"><input className="input" value={src.name} onChange={(e) => setSrc({ ...src, name: e.target.value })} /></Field>
            <Field label="Topic"><input className="input" value={src.topic} onChange={(e) => setSrc({ ...src, topic: e.target.value })} /></Field>
            <Field label="Feed URL" full hint="RSS or Atom URL. Newsletter archives (Substack, Beehiiv) usually expose /feed."><input className="input" value={src.url} onChange={(e) => setSrc({ ...src, url: e.target.value })} placeholder="https://example.com/feed" /></Field>
          </div>
        </Modal>
      )}
    </>
  );
}
