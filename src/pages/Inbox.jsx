import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead, Card, BrandContextBar, Empty } from '../components/ui.jsx';
import InboxNotes from '../components/InboxNotes.jsx';
import { useMetaIds, useMetaData, inboxSeenAt, markInboxSeen } from '../hooks/useMeta.js';
import { fetchInstagramComments, fetchFacebookComments, fetchConversations, replyToComment, sendMessage, moderateComment, invalidateMeta, describeMetaError } from '../services/meta.js';
import { relTime, fmtDateTime } from '../utils/dates.js';

const PF = { instagram: 'IG', facebook: 'FB' };
const KINDS = [['comments', 'Comments'], ['messages', 'Messages']];
const MSG_PERMS = 'pages_messaging, instagram_manage_messages';
const brandAvatar = (b) => b.persona?.avatarData || b.persona?.avatarUrl || b.logoData || b.logoUrl || '';

/** Loads and merges Instagram + Facebook comments (or conversations) for one brand. */
function useBrandInbox(brand, kind) {
  const ids = useMetaIds(brand.id);
  const key = ids.ready ? `inbox:${kind}:${brand.id}:${ids.igId}:${ids.pageId}` : '';
  const load = async () => {
    if (kind === 'messages') {
      if (!ids.pageId) return [];
      const [fb, ig] = await Promise.all([fetchConversations(ids.pageId, ids.token, 'messenger'), ids.igId ? fetchConversations(ids.pageId, ids.token, 'instagram') : []]);
      return [...fb, ...ig].sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    }
    const [ig, fb] = await Promise.all([
      ids.igId ? fetchInstagramComments(ids.igId, ids.token, { ownUsername: ids.igUsername }) : [],
      ids.pageId ? fetchFacebookComments(ids.pageId, ids.token) : [],
    ]);
    return [...ig, ...fb].sort((a, b) => b.at.localeCompare(a.at));
  };
  const q = useMetaData(key, load, { enabled: !!key });
  return { ...q, ids, key, needsPermission: !!q.errorObj?.needsPermission };
}

function useKind() {
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') === 'messages' ? 'messages' : 'comments';
  return [kind, (k) => setParams(k === 'comments' ? {} : { kind: k })];
}

/* ------------------------------------------------------------------ grid of phones */
export default function Inbox() {
  const { state } = useApp();
  const [kind, setKind] = useKind();
  const sorted = [...state.brands].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  return (
    <>
      <PageHead title="Inbox" sub={kind === 'comments' ? 'Comments on every brand\'s Instagram and Facebook posts, straight from Meta. Open a phone to read and reply as that brand.' : 'Messenger and Instagram direct messages per brand. Open a phone to read and answer as that brand.'}>
        <div className="btn-group">{KINDS.map(([v, l]) => <button key={v} className={kind === v ? 'on' : ''} onClick={() => setKind(v)}>{l}</button>)}</div>
      </PageHead>
      <div className="phones">{sorted.map((b) => <PhoneCard key={b.id} brand={b} kind={kind} />)}</div>
      <p className="small faint mt">{kind === 'comments' ? 'Unread counts are per device: comments newer than the last time you opened that brand here.' : `Direct messages need the ${MSG_PERMS} permissions on each brand's system-user token. Regenerate the token with those added and paste it in Settings → Meta publishing.`}</p>
    </>
  );
}

function PhoneCard({ brand, kind }) {
  const nav = useNavigate();
  const { data, loading, error, ids, needsPermission } = useBrandInbox(brand, kind);
  const seen = inboxSeenAt(brand.id, kind);
  const items = useMemo(() => (kind === 'messages' ? (data || []) : (data || []).filter((c) => !c.isOwn)), [data, kind]);
  const unread = kind === 'messages' ? items.reduce((a, c) => a + (c.unread || 0), 0) : items.filter((c) => !seen || c.at > seen).length;
  const avatar = brandAvatar(brand);
  const off = !ids.connected;
  const snippet = (c) => (kind === 'messages' ? { from: c.name, text: c.messages[c.messages.length - 1]?.text || '', at: c.updated, platform: c.platform } : { from: c.from, text: c.text || (c.platform === 'instagram' ? 'Sticker or mention' : 'Attachment'), at: c.at, platform: c.platform });
  return (
    <button className="phone-card" onClick={() => nav(`/inbox/${brand.id}${kind === 'messages' ? '?kind=messages' : ''}`)} title={off ? 'No Meta token yet' : `Open ${brand.name} inbox`}>
      <div className={`phone mini ${off ? 'off' : ''}`}>
        <div className="phone-notch"><i /></div>
        <div className="phone-top">
          <span className="ph-av">{avatar ? <img src={avatar} alt="" /> : brand.name.slice(0, 1)}</span>
          <span style={{ minWidth: 0 }}><b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{brand.name}</b><small>{ids.igUsername ? `@${ids.igUsername}` : brand.market}</small></span>
          {!off && !needsPermission && <span className={`phone-badge ${unread ? '' : 'zero'}`}>{loading && !data ? '…' : unread}</span>}
        </div>
        <div className="phone-list">
          {off ? <div className="small faint" style={{ padding: '18px 6px', textAlign: 'center' }}>{brand.id === 'oaklynwear' ? 'Manual brand, no Meta access' : 'Not connected. Add the Meta token in Settings.'}</div>
            : needsPermission ? <div className="small" style={{ padding: '14px 6px', textAlign: 'center', color: 'var(--warn)' }}>Token needs the messaging permissions</div>
            : error || ids.error ? <div className="small" style={{ color: 'var(--critical)', padding: 6 }}>{error || ids.error}</div>
            : loading && !data ? <div className="small faint" style={{ padding: 6 }}>Loading {kind}…</div>
            : items.length === 0 ? <div className="small faint" style={{ padding: '18px 6px', textAlign: 'center' }}>No {kind} yet</div>
            : items.slice(0, 4).map((c) => { const s = snippet(c); return (
              <div key={c.id} className="phone-msg">
                <span className="av">{(s.from || '?').slice(0, 1).toUpperCase()}</span>
                <span className="txt"><b>{s.from}<span className="pf">{PF[s.platform]} · {relTime(s.at)}</span></b><span>{s.text}</span></span>
              </div>
            ); })}
        </div>
        <div className="phone-foot">{off || needsPermission ? ' ' : kind === 'messages' ? `${items.length} conversation${items.length === 1 ? '' : 's'}` : `${items.length} comment${items.length === 1 ? '' : 's'} on recent posts`}</div>
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ one brand */
export function BrandInbox() {
  const { id } = useParams();
  const { state } = useApp();
  const [kind] = useKind();
  const brand = state.brands.find((b) => b.id === id);
  if (!brand) return <Empty title="Brand not found"><Link to="/inbox">Back to Inbox</Link></Empty>;
  return <BrandInboxInner key={`${brand.id}:${kind}`} brand={brand} kind={kind} />;
}

function BrandInboxInner({ brand, kind }) {
  const [, setKind] = useKind();
  const { data, loading, error, refresh, ids, key, needsPermission } = useBrandInbox(brand, kind);
  const [platform, setPlatform] = useState('all');
  const [hideOwn, setHideOwn] = useState(true);
  const [seenAtOpen] = useState(() => inboxSeenAt(brand.id, kind));
  const [draft, setDraft] = useState({}); // id → text
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [selected, setSelected] = useState('');
  const [noteDraft, setNoteDraft] = useState(null);
  const [draftKey, setDraftKey] = useState(0);
  const scrollRef = useRef(null);
  useEffect(() => { if (data && data.length) markInboxSeen(brand.id, kind); }, [data, brand.id, kind]);
  const PLAT = { instagram: 'Instagram', facebook: kind === 'messages' ? 'Messenger' : 'Facebook' };
  function noteFrom(kindOf, text, reason) { setNoteDraft({ kind: kindOf, text, reason }); setDraftKey((k) => k + 1); }

  const list = useMemo(() => (data || []).filter((c) => (platform === 'all' || c.platform === platform) && (kind === 'messages' || !hideOwn || !c.isOwn)), [data, platform, hideOwn, kind]);
  const groups = useMemo(() => {
    if (kind === 'messages') return [];
    const m = new Map();
    for (const c of list) { if (!m.has(c.post.id)) m.set(c.post.id, { post: c.post, platform: c.platform, comments: [] }); m.get(c.post.id).comments.push(c); }
    return [...m.values()].sort((a, b) => b.comments[0].at.localeCompare(a.comments[0].at));
  }, [list, kind]);

  const current = kind === 'messages' ? (list.find((c) => c.id === selected) || list[0] || null) : null;
  useEffect(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; }, [current?.id, current?.messages?.length]);

  async function send(item) {
    const text = (draft[item.id] || '').trim();
    if (!text) return;
    setBusy(item.id); setMsg('');
    try {
      if (kind === 'messages') await sendMessage({ pageId: ids.pageId, token: ids.token, recipientId: item.participantId, text });
      else await replyToComment({ platform: item.platform, commentId: item.id, message: text, token: ids.token, pageId: ids.pageId });
      setDraft((d) => ({ ...d, [item.id]: '' }));
      invalidateMeta(key); refresh();
      setMsg(kind === 'messages' ? 'Message sent.' : 'Reply posted.');
    } catch (e) { setMsg(describeMetaError(e)); }
    finally { setBusy(''); }
  }

  async function moderate(c, action) {
    if (action === 'delete' && !confirm(`Delete this comment by ${c.from} for good? This cannot be undone.`)) return;
    setBusy(c.id); setMsg('');
    try {
      await moderateComment({ platform: c.platform, commentId: c.id, action, token: ids.token, pageId: ids.pageId });
      invalidateMeta(key); refresh();
      setMsg(action === 'delete' ? 'Comment deleted.' : action === 'hide' ? 'Comment hidden. Only its author still sees it.' : 'Comment visible again.');
    } catch (e) { setMsg(describeMetaError(e)); }
    finally { setBusy(''); }
  }

  const avatar = brandAvatar(brand);
  const replyBox = (item, placeholder) => (
    <div className="inbox-replybox">
      <input className="input" value={draft[item.id] || ''} onChange={(e) => setDraft((d) => ({ ...d, [item.id]: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(item); } }} placeholder={placeholder} />
      <button className="btn sm primary" disabled={busy === item.id || !(draft[item.id] || '').trim()} onClick={() => send(item)}>{busy === item.id ? 'Sending…' : kind === 'messages' ? 'Send' : 'Reply'}</button>
    </div>
  );

  return (
    <>
      <PageHead title={`${brand.name} · Inbox`} sub={ids.connected ? `${kind === 'messages' ? 'Direct messages' : 'Comments on recent posts'} for ${[ids.igUsername && `@${ids.igUsername}`, ids.pageName].filter(Boolean).join(' and ')}. Replies go out as the brand.` : 'No Meta token for this brand yet.'}>
        <div className="btn-group">{KINDS.map(([v, l]) => <button key={v} className={kind === v ? 'on' : ''} onClick={() => setKind(v)}>{l}</button>)}</div>
        <Link className="btn" to={`/inbox${kind === 'messages' ? '?kind=messages' : ''}`}>All brands</Link>
        <button className="btn" onClick={refresh} disabled={loading || !ids.ready}>{loading ? 'Loading…' : 'Refresh'}</button>
      </PageHead>
      <BrandContextBar brand={brand} />
      {!ids.connected ? <Card><div className="notice info">Add a system-user token for {brand.name} in <Link to="/settings">Settings → Meta publishing</Link> to read and answer {kind} here.</div></Card>
        : needsPermission ? <Card><div className="notice warn"><b>Messages need two more permissions on this brand's token.</b> In Meta Business Settings → Users → System users → {brand.name} → Generate token, tick <b>{MSG_PERMS}</b> (keep the existing ones), then paste the new token in Settings → Meta publishing. Comments work already.</div></Card>
        : (
          <>
            <div className="row mb" style={{ gap: 10, flexWrap: 'wrap' }}>
              <div className="btn-group">{[['all', 'All'], ['instagram', 'Instagram'], ['facebook', 'Facebook']].map(([v, l]) => <button key={v} className={platform === v ? 'on' : ''} onClick={() => setPlatform(v)}>{l}</button>)}</div>
              {kind === 'comments' && <label className="small row" style={{ gap: 6 }}><input type="checkbox" checked={hideOwn} onChange={(e) => setHideOwn(e.target.checked)} /> hide our own comments</label>}
              {msg && <span className="small muted">{msg}</span>}
              <span className="small faint" style={{ marginLeft: 'auto' }}>{kind === 'messages' ? `${list.length} conversation${list.length === 1 ? '' : 's'}` : `${list.length} comment${list.length === 1 ? '' : 's'} · ${groups.length} post${groups.length === 1 ? '' : 's'}`}</span>
            </div>
            {(error || ids.error) && <div className="notice critical mb">{error || ids.error}</div>}
            {loading && !data && <div className="small faint">Loading {kind} from Meta…</div>}
            {data && list.length === 0 && <Card><div className="small faint">No {kind}{platform !== 'all' ? ' for this platform' : ''}.</div></Card>}

            <div className={`inbox-layout ${kind === 'messages' ? '' : 'two'}`}>
              {kind === 'messages' && (
                <aside className="chat-list">
                  {list.length === 0 && <div className="small faint" style={{ padding: 14 }}>No conversations.</div>}
                  {list.map((c) => { const last = c.messages[c.messages.length - 1]; return (
                    <button key={c.id} className={`chat-head ${current?.id === c.id ? 'on' : ''} ${c.unread ? 'unread' : ''}`} onClick={() => setSelected(c.id)}>
                      <span className="av">{c.name.slice(0, 1).toUpperCase()}<span className={`pf ${c.platform}`}>{PF[c.platform]}</span></span>
                      <span style={{ minWidth: 0 }}><b>{c.name}</b><small>{last ? `${last.isOwn ? 'You: ' : ''}${last.text || 'attachment'}` : ''}</small></span>
                      <span className="meta"><span>{relTime(c.updated)}</span>{c.unread ? <span className="badge">{c.unread}</span> : null}</span>
                    </button>
                  ); })}
                </aside>
              )}
              {kind === 'messages' ? (
                <section className="chat-pane">
                  {!current ? <div className="small faint" style={{ padding: 20 }}>{data ? 'Pick a conversation on the left.' : 'Loading…'}</div> : (<>
                    <div className="top">
                      <span className="av" style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, flex: 'none' }}>{current.name.slice(0, 1).toUpperCase()}</span>
                      <div style={{ flex: 1, minWidth: 0 }}><b>{current.name}</b><div className="small faint">{PLAT[current.platform]} · {current.messages.length} message{current.messages.length === 1 ? '' : 's'} · last {relTime(current.updated)}{current.unread ? ` · ${current.unread} unread` : ''}</div></div>
                      <button className="btn sm" title="Start a note about this conversation" onClick={() => { const last = [...current.messages].reverse().find((m) => !m.isOwn); noteFrom('order', `${current.name} (${PLAT[current.platform]}): `, (last?.text || '').replace(/\s+/g, ' ').slice(0, 140)); }}>Note this</button>
                    </div>
                    <div className="chat-scroll" ref={scrollRef}>
                      {current.messages.map((m) => <div key={m.id} className={`bubble ${m.isOwn ? 'own' : ''}`}>{m.text || <i>attachment</i>}<span className="when">{m.isOwn ? brand.name : m.from || current.name} · {relTime(m.at)}</span></div>)}
                    </div>
                    <div className="compose">
                      <textarea className="input" rows={1} value={draft[current.id] || ''} onChange={(e) => setDraft((d) => ({ ...d, [current.id]: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(current); } }} placeholder={`Message ${current.name} as ${brand.name}… (Enter sends, Shift+Enter for a new line)`} />
                      <button className="btn primary" disabled={busy === current.id || !(draft[current.id] || '').trim()} onClick={() => send(current)}>{busy === current.id ? 'Sending…' : 'Send'}</button>
                    </div>
                  </>)}
                </section>
              ) : (
              <div className="stack">
                {groups.map((g) => (
                  <div key={g.post.id} className="inbox-thread">
                    <div className="inbox-post">
                      <div className="img">{g.post.thumb && <img src={g.post.thumb} alt="" />}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="small faint">{g.platform === 'instagram' ? 'Instagram' : 'Facebook'} · posted {fmtDateTime(g.post.at)} · {g.comments.length} comment{g.comments.length === 1 ? '' : 's'}</div>
                        <div className="small" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.post.caption || <i className="faint">no caption</i>}</div>
                      </div>
                      {g.post.permalink && <a className="btn sm" href={g.post.permalink} target="_blank" rel="noreferrer">Open post ↗</a>}
                    </div>
                    {g.comments.map((c) => {
                      const isNew = !seenAtOpen || c.at > seenAtOpen;
                      return (
                        <div key={c.id} className="inbox-comment">
                          <span className="av">{c.isOwn && avatar ? <img src={avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : c.from.slice(0, 1).toUpperCase()}</span>
                          <div style={{ minWidth: 0 }}>
                            <div className="row" style={{ gap: 8 }}>
                              <b className="small">{c.from}</b><span className="small faint">{relTime(c.at)}</span>{c.likes ? <span className="small faint">♡ {c.likes}</span> : null}
                              {isNew && !c.isOwn && <span className="pill good" style={{ fontSize: 10 }}>new</span>}{c.hidden && <span className="pill warn" style={{ fontSize: 10 }}>hidden</span>}
                              {!c.isOwn && <span className="row" style={{ gap: 4, marginLeft: 'auto' }}>
                                <button className="btn sm ghost" title="Start a note about this comment" onClick={() => noteFrom('other', `${c.from} (${PLAT[c.platform]} comment): `, (c.text || '').replace(/\s+/g, ' ').slice(0, 140))}>Note</button>
                                <button className="btn sm ghost" disabled={busy === c.id} onClick={() => moderate(c, c.hidden ? 'unhide' : 'hide')}>{c.hidden ? 'Unhide' : 'Hide'}</button>
                                <button className="btn sm ghost" style={{ color: 'var(--critical)' }} disabled={busy === c.id} onClick={() => moderate(c, 'delete')}>Delete</button>
                              </span>}
                            </div>
                            <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap', marginTop: 2, opacity: c.hidden ? 0.55 : 1 }}>{c.text || <i className="faint">no text</i>}</div>
                            {c.replies.map((r) => <div key={r.id} className={`reply ${r.isOwn ? 'own' : ''}`}><b>{r.isOwn ? brand.name : r.from}</b> <span className="faint small">{relTime(r.at)}</span><div style={{ whiteSpace: 'pre-wrap' }}>{r.text}</div></div>)}
                            {!c.isOwn && replyBox(c, `Reply as ${brand.name}…`)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              )}
              <InboxNotes key={draftKey} brand={brand} draft={noteDraft} />
            </div>
          </>
        )}
    </>
  );
}
