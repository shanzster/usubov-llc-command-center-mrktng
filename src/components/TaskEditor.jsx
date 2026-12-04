import { useState } from 'react';
import { useApp, USERS } from '../context/AppContext.jsx';
import { Modal, Field, BrandSelect, BrandContextBar } from './ui.jsx';
import { uid } from '../utils/ids.js';
import { todayKey } from '../utils/dates.js';

export const TASK_COLUMNS = [
  { key: 'todo', label: 'To do' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'review', label: 'Review' },
  { key: 'done', label: 'Done' },
];

export function newTask(user, overrides = {}) {
  return { id: uid('task'), title: '', description: '', owner: user === 'ramal' ? 'sean' : user, requestedBy: user, brandId: '', status: 'todo', dueDate: todayKey(), createdAt: new Date().toISOString(), ...overrides };
}

export default function TaskEditor({ task, onClose }) {
  const { state, api, user } = useApp();
  const isNew = !state.tasks.some((t) => t.id === task.id);
  const [form, setForm] = useState({ ...task });
  const [error, setError] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const brand = state.brands.find((b) => b.id === form.brandId);

  function save() {
    if (!form.title.trim()) return setError('Give the task a title.');
    const next = { ...form, sample: false, requestedBy: form.requestedBy || user.id };
    const isRequest = next.requestedBy !== next.owner;
    const summary = `${isNew ? (isRequest ? 'Requested' : 'Created') : 'Updated'} task "${next.title}" for ${USERS[next.owner].name}${brand ? ` · ${brand.name}` : ''}`;
    if (isNew) api.add('tasks', next, summary); else api.update('tasks', form.id, next, summary);
    onClose();
  }

  function remove() {
    if (!confirm('Delete this task?')) return;
    api.remove('tasks', form.id, `Deleted task "${form.title}"`);
    onClose();
  }

  return (
    <Modal title={isNew ? 'New task / request' : 'Edit task'} onClose={onClose} footer={
      <>
        {!isNew && <button className="btn danger" onClick={remove}>Delete</button>}
        <span className="spacer" />
        {error && <span className="small" style={{ color: 'var(--critical)' }}>{error}</span>}
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save}>Save</button>
      </>
    }>
      {brand && <BrandContextBar brand={brand} />}
      <div className="form-grid">
        <Field label="Title" full><input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder='e.g. "Launch content for Nova Noir boots"' autoFocus /></Field>
        <Field label="Details" full><textarea value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <Field label="Assigned to">
          <select value={form.owner} onChange={(e) => set('owner', e.target.value)}>
            {Object.values(USERS).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={(e) => set('status', e.target.value)}>
            {TASK_COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Brand (optional)"><BrandSelect brands={state.brands} value={form.brandId} onChange={(v) => set('brandId', v)} allowAll={false} /></Field>
        <Field label="Due date"><input className="input" type="date" value={form.dueDate || ''} onChange={(e) => set('dueDate', e.target.value)} /></Field>
      </div>
      {form.requestedBy && form.requestedBy !== form.owner && (
        <div className="notice info">This is a request from {USERS[form.requestedBy]?.name} to {USERS[form.owner]?.name}. It will show in {USERS[form.owner]?.name}'s queue.</div>
      )}
    </Modal>
  );
}
