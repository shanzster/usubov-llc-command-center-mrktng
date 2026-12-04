import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Login from './pages/Login.jsx';
import { auth } from './services/auth.js';

// Preview mode: the passcode screen is off and everyone lands straight in the Command Center as the owner.
// Flip PREVIEW_OPEN to false to bring the login page back.
export const PREVIEW_OPEN = true;

function RequireAuth() {
  const loc = useLocation();
  if (!auth.session()) {
    if (!PREVIEW_OPEN) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
    auth.signIn('ramal', true);
  }
  return <Outlet />;
}
import AppLayout from './layouts/AppLayout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Brands from './pages/Brands.jsx';
import BrandHub from './pages/BrandHub.jsx';
import Stores from './pages/Stores.jsx';
import Account from './pages/Account.jsx';
import Calendar from './pages/Calendar.jsx';
import Creatives from './pages/Creatives.jsx';
import Newsletter from './pages/Newsletter.jsx';
import Library from './pages/Library.jsx';
import Authenticity from './pages/Authenticity.jsx';
import Social from './pages/Social.jsx';
import Tasks from './pages/Tasks.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import Inbox, { BrandInbox } from './pages/Inbox.jsx';
import Feed from './pages/Feed.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="login" element={PREVIEW_OPEN || auth.session() ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<RequireAuth />}>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="brands" element={<Brands />} />
        <Route path="brands/:id" element={<BrandHub />} />
        <Route path="brands/:id/:platform" element={<Account />} />
        <Route path="stores" element={<Stores />} />
        <Route path="inbox" element={<Inbox />} />
        <Route path="feed" element={<Feed />} />
        <Route path="inbox/:id" element={<BrandInbox />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="creatives" element={<Creatives />} />
        <Route path="assets" element={<Navigate to="/creatives" replace />} />
        <Route path="newsletter" element={<Newsletter />} />
        <Route path="library" element={<Library />} />
        <Route path="authenticity" element={<Authenticity />} />
        <Route path="compliance" element={<Navigate to="/authenticity" replace />} />
        <Route path="social" element={<Social />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      </Route>
    </Routes>
  );
}
