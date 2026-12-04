import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { BRIEFS } from '../data/briefs.js';

export default function SearchPalette({ onClose }) {
  const { state } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const hit = (t) => String(t || '').toLowerCase().includes(s);
    const out = [];
    state.brands.filter((b) => hit(b.name) || hit(b.market) || hit(b.focus)).slice(0, 5).forEach((b) => out.push({ group: 'Brands', label: b.name, sub: `${b.market} · Tier ${b.tier}`, to: `/brands/${b.id}` }));
    state.assets.filter((a) => hit(a.name) || hit(a.tags?.product) || hit(a.tags?.collection)).slice(0, 5).forEach((a) => out.push({ group: 'Creatives', label: a.name, sub: state.brands.find((b) => b.id === a.brandId)?.name, to: `/creatives?brand=${a.brandId}` }));
    state.posts.filter((p) => hit(p.caption) || hit(p.productRef)).slice(0, 5).forEach((p) => out.push({ group: 'Posts', label: (p.caption || 'Untitled post').slice(0, 70), sub: state.brands.find((b) => b.id === p.brandId)?.name, to: '/calendar' }));
    state.tasks.filter((t) => hit(t.title) || hit(t.description)).slice(0, 5).forEach((t) => out.push({ group: 'Tasks', label: t.title, sub: t.status.replace('_', ' '), to: '/tasks' }));
    BRIEFS.filter((b) => hit(b.title) || hit(b.summary) || b.takeaways.some(hit)).slice(0, 5).forEach((b) => out.push({ group: 'Newsletter', label: b.title, sub: b.topic, to: `/newsletter#${b.id}` }));
    state.prompts.filter((p) => hit(p.name) || hit(p.body)).slice(0, 3).forEach((p) => out.push({ group: 'Prompts', label: p.name, to: '/library' }));
    return out;
  }, [q, state]);

  useEffect(() => { setIdx(0); }, [q]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(results.length - 1, i + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
      if (e.key === 'Enter' && results[idx]) { nav(results[idx].to); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [results, idx, nav, onClose]);

  let lastGroup = null;
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal palette">
        <input className="search-input" autoFocus placeholder="Search brands, creatives, posts, tasks, newsletter…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="results">
          {q && results.length === 0 && <div className="faint" style={{ padding: 16 }}>No matches.</div>}
          {!q && <div className="faint small" style={{ padding: '12px 14px' }}>Type to search everything. ↑↓ to move, Enter to open.</div>}
          {results.map((r, i) => {
            const header = r.group !== lastGroup; lastGroup = r.group;
            return (
              <div key={i}>
                {header && <div className="group">{r.group}</div>}
                <div className={`item ${i === idx ? 'on' : ''}`} onMouseEnter={() => setIdx(i)} onClick={() => { nav(r.to); onClose(); }}>
                  <span>{r.label}</span>{r.sub && <span className="sub">{r.sub}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
