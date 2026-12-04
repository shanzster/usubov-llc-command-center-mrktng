import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { uid } from '../utils/ids.js';
import { fmtDate } from '../utils/dates.js';

export const NOTE_KINDS = [
  ['order', 'Order follow-up', 'Orders to follow up'],
  ['email', 'Email to send', 'Emails to send'],
  ['other', 'Other', 'Other'],
];
const KIND_LABEL = Object.fromEntries(NOTE_KINDS.map(([k, l]) => [k, l]));

/** Plain text for WhatsApp: one block per kind, numbered, with the reason on the same line. */
export function notesAsText(brand, notes) {
  const open = notes.filter((n) => !n.done);
  if (!open.length) return `*${brand.name}* — nothing open.`;
  const lines = [`*${brand.name}* — follow-ups, ${fmtDate(new Date(), { year: 'numeric' })}`];
  for (const [k, , heading] of NOTE_KINDS) {
    const list = open.filter((n) => n.kind === k);
    if (!list.length) continue;
    lines.push('', `*${heading}:*`);
    list.forEach((n, i) => lines.push(`${i + 1}. ${n.text.trim()}${n.reason ? ` — ${n.reason.trim()}` : ''}`));
  }
  return lines.join('\n');
}

/**
 * Side panel of follow-ups for one brand: orders to chase, emails to send (with the reason), anything else.
 * `draft` is an optional prefill ({ kind, text, reason }); pass a new `key` with it so the form picks it up.
 */
export default function InboxNotes({ brand, draft }) {
  const { state, api } = useApp();
  const notes = state.inboxNotes.filter((n) => n.brandId === brand.id).sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt.localeCompare(a.createdAt));
  const [form, setForm] = useState(() => ({ kind: draft?.kind || 'order', text: draft?.text || '', reason: draft?.reason || '' })); // remounted with a new key per draft
  const [copied, setCopied] = useState(false);
  const [showDone, setShowDone] = useState(false);

  function add() {
    if (!form.text.trim()) return;
    api.add('inboxNotes', { id: uid('note'), brandId: brand.id, kind: form.kind, text: form.text.trim(), reason: form.reason.trim(), done: false, createdAt: new Date().toISOString() }, `Added ${KIND_LABEL[form.kind].toLowerCase()} note for ${brand.name}`);
    setForm({ kind: form.kind, text: '', reason: '' });
  }
  const copy = () => navigator.clipboard?.writeText(notesAsText(brand, notes)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  const open = notes.filter((n) => !n.done);
  const shown = showDone ? notes : open;

  return (
    <div className="notes-panel">
      <div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Notes</h3>
        <span className="small faint">{open.length} open</span>
        <span className="spacer" style={{ flex: 1 }} />
        <button className="btn sm" onClick={copy} disabled={!open.length} title="Copies the open notes as a WhatsApp-ready list">{copied ? 'Copied ✓' : 'Copy for WhatsApp'}</button>
      </div>
      <div className="stack" style={{ gap: 6, marginBottom: 10 }}>
        <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{NOTE_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <textarea className="input" rows={2} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder={form.kind === 'order' ? 'Order 1989 — Shannen L.: refund + return instructions' : form.kind === 'email' ? 'Email Shannen L. (shannen@…) about order 1989' : 'What needs doing'} style={{ minHeight: 48 }} />
        <input className="input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} placeholder="Reason / context (optional)" />
        <button className="btn sm primary" onClick={add} disabled={!form.text.trim()}>Add note</button>
      </div>
      {shown.length === 0 ? <div className="small faint">No notes yet. Add one above, or press “Note this” on a conversation.</div> : shown.map((n) => (
        <div key={n.id} className={`note ${n.done ? 'done' : ''}`}>
          <input type="checkbox" checked={!!n.done} onChange={(e) => api.update('inboxNotes', n.id, { done: e.target.checked, doneAt: e.target.checked ? new Date().toISOString() : null })} title={n.done ? 'Reopen' : 'Mark done'} />
          <div><div className="kind">{KIND_LABEL[n.kind] || n.kind}</div><div className="txt">{n.text}</div>{n.reason && <div className="small muted">{n.reason}</div>}</div>
          <button className="x" title="Delete note" onClick={() => api.remove('inboxNotes', n.id)}>×</button>
        </div>
      ))}
      {notes.length > open.length && <button className="btn ghost sm mt" onClick={() => setShowDone(!showDone)}>{showDone ? 'Hide done' : `Show ${notes.length - open.length} done`}</button>}
    </div>
  );
}
