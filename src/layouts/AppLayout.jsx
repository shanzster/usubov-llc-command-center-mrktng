import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { useApp, USERS } from '../context/AppContext.jsx';
import { auth } from '../services/auth.js';
import { PREVIEW_OPEN } from '../App.jsx';
import { useAlerts } from '../hooks/useDerived.js';
import { Icons } from '../components/icons.jsx';
import SearchPalette from '../components/SearchPalette.jsx';

const NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/brands', label: 'Brands', icon: 'brands' },
  { to: '/stores', label: 'Stores', icon: 'store' },
  { to: '/inbox', label: 'Inbox', icon: 'inbox' },
  { to: '/feed', label: 'Feed', icon: 'feed' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/creatives', label: 'Creatives', icon: 'creatives' },
  { to: '/library', label: 'Templates & prompts', icon: 'templates' },
  { to: '/newsletter', label: 'Newsletter', icon: 'newsletter' },
  { divider: true },
  { to: '/authenticity', label: 'Authenticity', icon: 'compliance' },
  { to: '/social', label: 'Social accounts', icon: 'social' },
  { to: '/tasks', label: 'Tasks', icon: 'tasks' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
];

export default function AppLayout() {
  const { state, api, user } = useApp();
  const alerts = useAlerts();
  const [search, setSearch] = useState(false);
  const myOpenTasks = state.tasks.filter((t) => t.owner === user.id && t.status !== 'done').length;
  const favourites = state.brands.filter((b) => b.tier === 1);

  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <div className="frame">
        <aside className="sidebar">
          <div className="logo"><img className="mark" src="/logo.svg" alt="" /><span>Command Center<small>Usubov LLC · Nova Miami</small></span></div>
          {NAV.map((n, i) => n.divider ? <div key={i} className="nav-divider" /> : (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <span className="ico">{Icons[n.icon]()}</span>{n.label}
              {n.to === '/tasks' && myOpenTasks > 0 && <span className="count soft">{myOpenTasks}</span>}
            </NavLink>
          ))}
          <div className="nav-divider" />
          <NavLink to="/settings" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <span className="ico">{Icons.bell()}</span>Notifications
            {alerts.length > 0 && <span className="count">{alerts.length}</span>}
          </NavLink>
          <div className="nav-divider" />
          <div className="nav-section">Favourites</div>
          {favourites.map((b) => (
            <Link key={b.id} to={`/brands/${b.id}`} className="fav"><span className="tile" style={{ background: b.color }} />{b.name}<span className="star">{Icons.star()}</span></Link>
          ))}
          <div className="sidebar-footer">
            <div className="user-switch">
              {Object.values(USERS).map((u) => (
                <button key={u.id} className={state.currentUser === u.id ? 'on' : ''} onClick={() => api.setUser(u.id)} title={`Switch to ${u.name}`}>
                  <span className="avatar">{u.initials}</span>
                  <span>{u.name}<small>{u.role}</small></span>
                </button>
              ))}
            </div>
          </div>
        </aside>
        <div className="content">
          <div className="topbar">
            <div className="search" onClick={() => setSearch(true)} role="button" tabIndex={0}>
              {Icons.search()}<span>Search…</span><span className="kbd-wrap kbd">Ctrl</span><span className="kbd">K</span>
            </div>
            <div className="right">
              <NavLink to="/settings" className="btn ghost sm">{Icons.settings()}<span style={{ marginLeft: 4 }}>Settings</span></NavLink>
              <span className="avatar">{user.initials}</span><span>{user.name}</span>
              {!PREVIEW_OPEN && <button className="btn ghost sm" title="Sign out" onClick={() => { auth.signOut(); window.location.assign('/login'); }}>Sign out</button>}
            </div>
          </div>
          <main className="main"><Outlet /></main>
        </div>
      </div>
      {search && <SearchPalette onClose={() => setSearch(false)} />}
    </div>
  );
}
