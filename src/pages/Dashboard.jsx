import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, USERS } from '../context/AppContext.jsx';
import { useDayQueue, useOrganic, useAlerts } from '../hooks/useDerived.js';
import { PageHead, Card, Stat, BrandBadge, Empty } from '../components/ui.jsx';
import PostEditor, { newPost } from '../components/PostEditor.jsx';
import { todayKey, startOfWeek, addDays, fmtDate } from '../utils/dates.js';
import { compact } from '../utils/format.js';
import { PLATFORM_SHORT } from '../data/brands.js';

const ALERT_STYLE = {
  missed: { bg: 'var(--critical-soft)', fg: 'var(--critical)', ico: '!', label: 'Missed post' },
  silent: { bg: 'var(--warn-soft)', fg: 'var(--warn)', ico: '…', label: 'Quiet account' },
  auth: { bg: 'var(--serious-soft)', fg: 'var(--serious)', ico: 'A', label: 'Authenticity' },
  mix: { bg: 'var(--neutral-soft)', fg: 'var(--text-2)', ico: '%', label: 'Content mix' },
  log: { bg: 'var(--neutral-soft)', fg: 'var(--text-2)', ico: 'L', label: 'Weekly log' },
};

export default function Dashboard() {
  const { state, user } = useApp();
  const today = todayKey();
  const queue = useDayQueue(today);
  const organic = useOrganic();
  const alerts = useAlerts();
  const [editing, setEditing] = useState(null);

  const weekEnd = addDays(startOfWeek(new Date()), 7);
  const weekTasks = state.tasks.filter((t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < weekEnd);
  const planned = queue.reduce((s, q) => s + (q.brand.slots?.length || 3), 0);
  const posted = queue.reduce((s, q) => s + q.posted, 0);
  const followers = organic.reduce((s, o) => s + o.followers, 0);
  const delta = organic.reduce((s, o) => s + o.followerDelta, 0);
  const weekPosted = organic.reduce((s, o) => s + o.weekPosted.length, 0);
  const weekPlanned = organic.reduce((s, o) => s + o.planned, 0);
  const reach = organic.reduce((s, o) => s + o.metrics.reach, 0);
  const avgAuth = organic.length ? Math.round(organic.reduce((s, o) => s + o.auth, 0) / organic.length) : 0;

  return (
    <>
      <PageHead title={`Good ${new Date().getHours() < 12 ? 'morning' : 'afternoon'}, ${user.name}`} sub={`${fmtDate(new Date(), { weekday: 'long', year: 'numeric' })} · organic social across ${state.brands.length} brands`}>
        <button className="btn primary" onClick={() => setEditing(newPost())}>+ New post</button>
        <Link className="btn" to="/reports">Weekly report</Link>
      </PageHead>

      <div className="grid grid-4 mb">
        <Stat label="Posted today" value={`${posted} / ${planned}`} delta={`${queue.reduce((s, q) => s + q.scheduled, 0)} scheduled · ${queue.reduce((s, q) => s + q.missing, 0)} slots empty`} />
        <Stat label="This week" value={`${weekPosted} / ${weekPlanned}`} delta={reach ? `${compact(reach)} reach logged` : 'posts published vs the 3-a-day plan'} />
        <Stat label="Followers, all accounts" value={compact(followers)} delta={delta ? `${delta > 0 ? '+' : ''}${delta} this week` : 'Log followers on each sub-account'} deltaDir={delta > 0 ? 'up' : delta < 0 ? 'down' : undefined} />
        <Stat label="Authenticity score" value={`${avgAuth}%`} delta={alerts.length ? `${alerts.length} open alert${alerts.length === 1 ? '' : 's'}` : 'No open alerts'} deltaDir={alerts.length ? 'down' : avgAuth >= 80 ? 'up' : undefined} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <Card title="Brands this week" sub="Today's slots, output, followers and authenticity per brand" actions={<Link className="btn sm" to="/calendar">Calendar</Link>}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Brand</th><th>Today</th><th className="num">Week</th><th className="num">Followers</th><th className="num">Reach</th><th>Mix</th><th>Auth.</th></tr></thead>
              <tbody>
                {organic.map((o) => {
                  const q = queue.find((x) => x.brand.id === o.brand.id);
                  return (
                    <tr key={o.brand.id}>
                      <td><BrandBadge brand={o.brand} /><div className="row" style={{ gap: 4, marginTop: 3 }}>{o.accounts.map((a) => <Link key={a.id} to={`/brands/${o.brand.id}/${a.platform}`} className="tag" style={{ color: a.status === 'active' ? 'var(--good)' : 'var(--text-3)' }}>{PLATFORM_SHORT[a.platform]}</Link>)}</div></td>
                      <td>
                        <div className="row" style={{ gap: 4 }}>
                          {Array.from({ length: o.brand.slots?.length || 3 }).map((_, i) => {
                            const st = i < q.posted ? 'posted' : i < q.posted + q.scheduled ? 'scheduled' : i < q.posted + q.scheduled + q.inProgress ? 'drafting' : 'missing';
                            const color = { posted: 'var(--good)', scheduled: 'var(--text)', drafting: 'var(--warn)', missing: 'var(--border-strong)' }[st];
                            return <span key={i} title={st} style={{ width: 22, height: 8, borderRadius: 4, background: color, display: 'inline-block' }} />;
                          })}
                        </div>
                      </td>
                      <td className="num">{o.weekPosted.length}/{o.planned}</td>
                      <td className="num">{o.followers ? compact(o.followers) : <span className="faint">—</span>}{o.followerDelta ? <span className="small" style={{ color: o.followerDelta > 0 ? 'var(--good)' : 'var(--critical)' }}> {o.followerDelta > 0 ? '+' : ''}{o.followerDelta}</span> : null}</td>
                      <td className="num">{o.metrics.reach ? compact(o.metrics.reach) : <span className="faint">—</span>}</td>
                      <td>{o.mix.total < 5 ? <span className="faint small">—</span> : o.mix.flags.length ? <span className="pill warn">off</span> : <span className="pill good">ok</span>}</td>
                      <td><div className="row" style={{ gap: 6 }}><div className="meter" style={{ width: 54 }}><div style={{ width: `${o.auth}%`, background: o.auth < 50 ? 'var(--critical)' : o.auth < 80 ? 'var(--warn)' : 'var(--good)' }} /></div><span className="small">{o.auth}%</span></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="stack">
          <Card title="Alerts" sub="Missed posts, quiet accounts, low authenticity, content mix">
            {alerts.length === 0 ? <Empty title="Nothing needs attention">Alerts appear for missed scheduled posts, active accounts quiet for 48 hours, authenticity scores under 50%, and product-heavy content mixes.</Empty> : (
              <div>
                {alerts.slice(0, 12).map((a) => {
                  const s = ALERT_STYLE[a.kind]; const brand = state.brands.find((b) => b.id === a.brandId);
                  return (
                    <Link to={a.link} key={a.id} className="alert-row" style={{ color: 'inherit' }}>
                      <span className="alert-ico" style={{ background: s.bg, color: s.fg }}>{s.ico}</span>
                      <div style={{ minWidth: 0 }}><div><b>{brand?.name}</b> <span className="faint small">· {s.label}</span></div><div className="small muted">{a.text}</div></div>
                    </Link>
                  );
                })}
                {alerts.length > 12 && <div className="small faint mt">+{alerts.length - 12} more</div>}
              </div>
            )}
          </Card>
          <Card title="This week's tasks" sub={`Due before ${fmtDate(weekEnd)}`} actions={<Link className="btn sm" to="/tasks">Board</Link>}>
            {Object.values(USERS).map((u) => {
              const list = weekTasks.filter((t) => t.owner === u.id);
              return (
                <div key={u.id} className="mb">
                  <div className="row small" style={{ marginBottom: 4 }}><span className="avatar">{u.initials}</span><b>{u.name}</b><span className="faint">{list.length} open</span></div>
                  {list.length === 0 ? <div className="small faint">Nothing due.</div> : list.slice(0, 5).map((t) => {
                    const b = state.brands.find((x) => x.id === t.brandId);
                    return <div key={t.id} className="row small" style={{ padding: '3px 0' }}><span style={{ color: t.dueDate < today ? 'var(--critical)' : 'var(--text-3)' }}>{fmtDate(t.dueDate)}</span><span style={{ flex: 1 }}>{t.title}</span>{b && <span className="faint">{b.name}</span>}</div>;
                  })}
                </div>
              );
            })}
          </Card>
        </div>
      </div>
      {editing && <PostEditor post={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
