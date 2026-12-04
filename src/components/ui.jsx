import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { titleCase } from '../utils/format.js';

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

export function Card({ title, sub, actions, children, className = '', style }) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || actions) && (
        <div className="card-head">
          <div><h2>{title}</h2>{sub && <div className="sub">{sub}</div>}</div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, delta, deltaDir }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {delta && <div className={`delta ${deltaDir || ''}`}>{delta}</div>}
    </div>
  );
}

const STATUS_TONE = {
  approved: 'good', active: 'good', posted: 'good', done: 'good', created: 'accent',
  pending: 'warn', warnings: 'warn', paused: '', not_created: '', in_progress: 'accent', review: 'warn',
  suspended: 'critical', disapproved: 'critical', misrep: 'critical', warning: 'warn',
  scheduled: 'accent', ready: 'accent', drafting: 'warn', idea: '', todo: '',
};

export function StatusPill({ status, label }) {
  return <span className={`pill ${STATUS_TONE[status] || ''}`}><span className="dot" />{label || titleCase(status)}</span>;
}

export function TierPill({ tier }) {
  return <span className={`pill tier ${tier === 1 ? 'accent' : ''}`}>Tier {tier}</span>;
}

export function BrandBadge({ brand, link = true, market = true }) {
  if (!brand) return <span className="faint">No brand</span>;
  const inner = (
    <span className="brand-badge">
      <span className="swatch" style={{ background: brand.color }} />
      {brand.name}
      {market && <span className="mk">{brand.market}</span>}
    </span>
  );
  return link ? <Link to={`/brands/${brand.id}`} style={{ color: 'inherit' }}>{inner}</Link> : inner;
}

/** Shown on every editor screen: the brand's market settings, so currency/spelling mistakes are hard. */
export function BrandContextBar({ brand }) {
  if (!brand) return <div className="notice warn">Select a brand. Every post, asset, and task belongs to exactly one brand.</div>;
  return (
    <div className="brand-bar" style={{ borderLeftColor: brand.color }}>
      <BrandBadge brand={brand} link={false} market={false} />
      <span className="kv"><b>Market</b> {brand.market} · {brand.country}</span>
      <span className="kv"><b>Currency</b> {brand.currency}</span>
      <span className="kv"><b>Language</b> {brand.language}</span>
      <span className="kv"><b>Spelling</b> {brand.spelling}</span>
      <span className="kv"><b>Sizing</b> {brand.sizing}</span>
      <TierPill tier={brand.tier} />
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide, className = '' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''} ${className}`} role="dialog" aria-modal="true">
        <div className="modal-head"><h2>{title}</h2><button className="btn ghost sm" onClick={onClose} aria-label="Close">✕</button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ title, children }) {
  return <div className="empty"><h3>{title}</h3><div className="small">{children}</div></div>;
}

export function Field({ label, hint, children, full }) {
  return (
    <div className={`field ${full ? 'full' : ''}`}>
      {label && <label>{label}</label>}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Check({ checked, onChange, label, disabled }) {
  return (
    <label className={`check ${checked ? 'done' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="btn-group">
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function BrandSelect({ brands, value, onChange, allowAll, disabled }) {
  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      {allowAll ? <option value="">All brands</option> : <option value="">Select a brand…</option>}
      {[1, 2].map((tier) => (
        <optgroup key={tier} label={`Tier ${tier}`}>
          {brands.filter((b) => b.tier === tier).map((b) => <option key={b.id} value={b.id}>{b.name} ({b.market})</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export function OwnerOnly({ children }) {
  return <div className="notice info">{children || 'Only Ramal (owner) can change this section. You can still read it.'}</div>;
}

export function Section({ title, count, children, actions }) {
  return (
    <div className="section">
      <h2>{title}</h2>
      {count != null && <span className="n">{count}</span>}
      <span className="spacer" />
      {actions}
      {children}
    </div>
  );
}

/** "Status: All ⌄" style filter pill wrapping a select. */
export function FilterPill({ label, value, onChange, options, allLabel = 'All' }) {
  return (
    <span className="fpill">
      <label>{label}:</label>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </span>
  );
}

export function BrandPill({ brands, value, onChange, label = 'Brand' }) {
  return (
    <span className="fpill">
      <label>{label}:</label>
      <select value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {[1, 2].map((tier) => <optgroup key={tier} label={`Tier ${tier}`}>{brands.filter((b) => b.tier === tier).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</optgroup>)}
      </select>
    </span>
  );
}

/** Pastel tint of a brand colour for folder cards. */
export function tint(hex, amount = 0.82) {
  const n = parseInt((hex || '#888888').slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (c) => Math.round(c + (255 - c) * amount);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/** Row of brand avatars; click to pick. Tier 1 first. */
export function BrandAvatarPicker({ brands, value, onChange, disabled }) {
  const list = [...brands].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  const sel = brands.find((b) => b.id === value);
  return (
    <div className={`avpick ${disabled ? 'locked' : ''}`}>
      <div className="avs">
        {list.map((b) => {
          const a = b.persona?.avatarData || b.persona?.avatarUrl || b.logoData || b.logoUrl;
          return (
            <button key={b.id} type="button" className={b.id === value ? 'on' : ''} title={`${b.name} · ${b.market}`} disabled={disabled} onClick={() => onChange(b.id)} style={{ '--c': b.color }}>
              {a ? <img src={a} alt="" /> : <span>{b.name.slice(0, 1)}</span>}
            </button>
          );
        })}
      </div>
      <div className="avname">{sel ? <><b>{sel.name}</b> <span className="faint">· {sel.persona?.name ? `${sel.persona.name} · ` : ''}{sel.market} · {sel.currency} · {sel.spelling} spelling</span></> : <span className="faint">Choose a brand</span>}</div>
    </div>
  );
}
