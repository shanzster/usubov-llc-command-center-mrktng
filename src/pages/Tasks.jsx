import { useState } from 'react';
import { useApp, USERS } from '../context/AppContext.jsx';
import { PageHead, Segmented } from '../components/ui.jsx';
import { BrandPill } from '../components/ui.jsx';
import TaskEditor, { TASK_COLUMNS, newTask } from '../components/TaskEditor.jsx';
import { todayKey, fmtDate } from '../utils/dates.js';

export default function Tasks() {
  const { state, api, user } = useApp();
  const [editing, setEditing] = useState(null);
  const [owner, setOwner] = useState('all');
  const [brandId, setBrandId] = useState('');
  const [drag, setDrag] = useState(null);
  const today = todayKey();

  const tasks = state.tasks.filter((t) => (owner === 'all' || t.owner === owner) && (!brandId || t.brandId === brandId));
  const requestsForMe = state.tasks.filter((t) => t.owner === user.id && t.requestedBy && t.requestedBy !== user.id && t.status !== 'done');

  function drop(status) {
    if (!drag) return;
    const t = state.tasks.find((x) => x.id === drag);
    if (t && t.status !== status) api.update('tasks', t.id, { status, sample: false }, `Moved task "${t.title}" to ${TASK_COLUMNS.find((c) => c.key === status).label}`);
    setDrag(null);
  }

  return (
    <>
      <PageHead title="Tasks & requests" sub="Assign to Sean or Ramal, link to a brand, set a due date. Requests from one person to the other show up in the other's queue.">
        <button className="btn primary" onClick={() => setEditing(newTask(user.id))}>+ New task / request</button>
      </PageHead>
      {requestsForMe.length > 0 && <div className="notice info mb"><b>{requestsForMe.length} request{requestsForMe.length > 1 ? 's' : ''} for you</b> from {USERS[requestsForMe[0].requestedBy]?.name}: {requestsForMe.slice(0, 3).map((t) => `“${t.title}”`).join(', ')}{requestsForMe.length > 3 ? '…' : ''}</div>}
      <div className="cal-toolbar">
        <Segmented value={owner} onChange={setOwner} options={[{ value: 'all', label: 'Everyone' }, { value: 'sean', label: 'Sean' }, { value: 'ramal', label: 'Ramal' }]} />
        <BrandPill brands={state.brands} value={brandId} onChange={setBrandId} />
        <span className="small faint">Drag cards between columns.</span>
      </div>
      <div className="kanban">
        {TASK_COLUMNS.map((col) => {
          const list = tasks.filter((t) => t.status === col.key).sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
          return (
            <div key={col.key} className="kcol" onDragOver={(e) => e.preventDefault()} onDrop={() => drop(col.key)}>
              <h3>{col.label}<span>{list.length}</span></h3>
              <div className="cards">
                {list.map((t) => {
                  const b = state.brands.find((x) => x.id === t.brandId);
                  const u = USERS[t.owner];
                  const overdue = t.status !== 'done' && t.dueDate && t.dueDate < today;
                  const isRequest = t.requestedBy && t.requestedBy !== t.owner;
                  return (
                    <div key={t.id} className={`task-card ${overdue ? 'overdue' : isRequest ? 'request' : ''}`} draggable onDragStart={() => setDrag(t.id)} onClick={() => setEditing(t)}>
                      <div className="t">{t.title}</div>
                      {t.description && <div className="small muted" style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{t.description}</div>}
                      <div className="row small between">
                        <span className="row" style={{ gap: 6 }}><span className="avatar" title={u?.name}>{u?.initials}</span>{isRequest && <span className="faint">from {USERS[t.requestedBy]?.name}</span>}</span>
                        <span style={{ color: overdue ? 'var(--critical)' : 'var(--text-3)' }}>{t.dueDate ? fmtDate(t.dueDate) : ''}</span>
                      </div>
                      {b && <span className="brand-badge small"><span className="swatch" style={{ background: b.color }} />{b.name}</span>}
                    </div>
                  );
                })}
                <button className="btn ghost sm" onClick={() => setEditing(newTask(user.id, { status: col.key, brandId }))}>+ add</button>
              </div>
            </div>
          );
        })}
      </div>
      {editing && <TaskEditor task={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
