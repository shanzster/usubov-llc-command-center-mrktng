import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { PageHead } from '../components/ui.jsx';
import { useMetaIds, useMetaFeed, FEED_LIMIT } from '../hooks/useMeta.js';
import { metaReady, invalidateMeta } from '../services/meta.js';
import { relTime } from '../utils/dates.js';

const IG_FMT = { VIDEO: '▶', CAROUSEL_ALBUM: '⧉' };

/** One phone per brand with a Meta token: the real profile header and its latest nine posts. */
export default function Feed() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams();
  const platform = params.get('platform') === 'facebook' ? 'facebook' : 'instagram';
  const brands = [...state.brands].filter((b) => metaReady(b.id)).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  const [tick, setTick] = useState(0);
  return (
    <>
      <PageHead title="Feed" sub={`The latest ${FEED_LIMIT} posts on every connected brand, live from Meta. Brands without a token are not shown.`}>
        <div className="btn-group"><button className={platform === 'instagram' ? 'on' : ''} onClick={() => setParams({})}>Instagram</button><button className={platform === 'facebook' ? 'on' : ''} onClick={() => setParams({ platform: 'facebook' })}>Facebook</button></div>
        <button className="btn" onClick={() => { invalidateMeta('feed:'); setTick(tick + 1); }}>Refresh all</button>
      </PageHead>
      {brands.length === 0 ? <div className="notice info">No brand is connected to Meta yet. Add a system-user token in <Link to="/settings">Settings → Meta publishing</Link>.</div>
        : <div className="feed-phones">{brands.map((b) => <FeedPhone key={`${b.id}:${tick}`} brand={b} platform={platform} />)}</div>}
    </>
  );
}

function FeedPhone({ brand, platform }) {
  const ids = useMetaIds(brand.id);
  const q = useMetaFeed(brand.id, ids, platform);
  const isIg = platform === 'instagram';
  const p = q.data?.profile;
  const items = q.data?.items || [];
  const cells = items.slice(0, FEED_LIMIT); while (isIg && cells.length < FEED_LIMIT) cells.push(null);
  const avatar = (isIg ? p?.profile_picture_url : p?.picture_url) || brand.persona?.avatarData || brand.persona?.avatarUrl || brand.logoData || brand.logoUrl;
  const missing = ids.ready && !(isIg ? ids.igId : ids.pageId);
  return (
    <div className="phone feedphone">
      <div className="phone-notch"><i /></div>
      <div className="feed">
        <div className="feed-head">
          <div className="top">
            <div className="feed-avatar">{avatar ? <img src={avatar} alt="" /> : brand.name.slice(0, 1)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{isIg ? (p ? `@${p.username}` : ids.igUsername ? `@${ids.igUsername}` : brand.name) : (p?.name || ids.pageName || brand.name)}</div>
              <div className="feed-stats" style={{ marginTop: 4 }}>
                {isIg ? <><span><b>{p?.media_count ?? '—'}</b> posts</span><span><b>{p?.followers_count ?? '—'}</b> followers</span><span><b>{p?.follows_count ?? '—'}</b> following</span></>
                  : <><span><b>{p?.followers_count ?? p?.fan_count ?? '—'}</b> followers</span><span><b>{p?.fan_count ?? '—'}</b> likes</span></>}
              </div>
            </div>
          </div>
          <div className="feed-bio"><b>{isIg ? (p?.name || brand.name) : brand.name}</b>{'\n'}{(isIg ? p?.biography : p?.about) || <span className="faint">no bio set</span>}{'\n'}<span style={{ color: 'var(--link)' }}>{((isIg ? p?.website : p?.link) || '').replace(/^https?:\/\//, '')}</span></div>
        </div>
        {(q.error || ids.error) && <div className="notice critical" style={{ margin: '0 12px 10px' }}>{q.error || ids.error}</div>}
        {missing && <div className="small faint" style={{ padding: '14px' }}>No {isIg ? 'Instagram account linked to this Page' : 'Facebook Page'} on this token.</div>}
        {isIg ? (
          <div className="feed-grid">{cells.map((m, i) => {
            if (!m) return <div key={`e${i}`} className="feed-cell empty">{q.loading ? '…' : ''}</div>;
            const src = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
            return <div key={m.id} className="feed-cell" title={m.caption || ''}><a href={m.permalink} target="_blank" rel="noreferrer">{src ? <img src={src} alt="" loading="lazy" /> : <span className="small faint">no preview</span>}</a>{IG_FMT[m.media_type] && <span className="fmt">{IG_FMT[m.media_type]}</span>}<div className="stats" style={{ pointerEvents: 'none' }}><span>♡ {m.like_count ?? 0}</span><span>💬 {m.comments_count ?? 0}</span></div></div>;
          })}</div>
        ) : (
          <div className="feed-list">{items.length === 0 ? <div className="small faint" style={{ padding: 16 }}>{q.loading ? 'Loading…' : 'No posts on this Page yet.'}</div> : items.map((x) => (
            <div key={x.id} className="feed-post"><div className="img">{x.full_picture && <a href={x.permalink_url} target="_blank" rel="noreferrer"><img src={x.full_picture} alt="" loading="lazy" /></a>}</div><div style={{ minWidth: 0 }}><div className="small faint">{relTime(x.created_time)} · 👍 {x.likes} · 💬 {x.comments}</div><div className="small" style={{ marginTop: 3, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{x.message || <i className="faint">no text</i>}</div></div></div>
          ))}</div>
        )}
      </div>
      <div className="feedphone-foot">
        <span className="tile" style={{ width: 10, height: 10, borderRadius: 3, background: brand.color, display: 'inline-block' }} />
        <b style={{ color: 'var(--text-2)' }}>{brand.name}</b>
        <span className="spacer" style={{ flex: 1 }} />
        <Link to={`/stores?brand=${brand.id}`}>Store</Link>
        <Link to={`/inbox/${brand.id}`}>Inbox</Link>
        {q.loading && <span>· loading</span>}
      </div>
    </div>
  );
}
