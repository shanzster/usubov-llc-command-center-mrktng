import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp, USERS } from '../context/AppContext.jsx';
import { auth } from '../services/auth.js';

export default function Login() {
  const { api } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [userId, setUserId] = useState('ramal');
  const [pass, setPass] = useState('');
  const [confirm, setConfirm] = useState('');
  const [remember, setRemember] = useState(true);
  const [mode, setMode] = useState(auth.hasPasscode('ramal') ? 'login' : 'create');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [heroOk, setHeroOk] = useState(true);
  const from = loc.state?.from || '/';

  useEffect(() => { setMode(auth.hasPasscode(userId) ? 'login' : 'create'); setErr(''); }, [userId]);

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (mode === 'create') {
        if (pass.length < 4) return setErr('Use at least 4 characters.');
        if (pass !== confirm) return setErr('The two passcodes do not match.');
        await auth.setPasscode(userId, pass);
      } else if (!(await auth.verify(userId, pass))) return setErr('That passcode is not right.');
      auth.signIn(userId, remember); api.setUser(userId); nav(from, { replace: true });
    } finally { setBusy(false); }
  }

  return (
    <div className="login">
      <div className="login-hero">{heroOk && <img src="/login-hero.jpg" alt="" onError={() => setHeroOk(false)} />}</div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><img className="mark" src="/logo.svg" alt="" /><span>Command Center</span></div>
        <h1>{mode === 'create' ? 'Create your passcode' : 'Log in to the account'}</h1>
        <p>Organic social for fifteen independent labels. Plan the week, publish by hand, keep every brand looking real, report every Friday.</p>
        <label className="login-label">Who is signing in</label>
        <div className="login-users">
          {Object.values(USERS).map((u) => <button type="button" key={u.id} className={userId === u.id ? 'on' : ''} onClick={() => setUserId(u.id)}><span className="avatar">{u.initials}</span><span>{u.name}<small>{u.role}</small></span></button>)}
        </div>
        <label className="login-label" htmlFor="pass">Passcode</label>
        <input id="pass" className="login-input" type="password" autoComplete={mode === 'create' ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value)} placeholder={mode === 'create' ? 'Choose a passcode' : 'Enter your passcode'} autoFocus />
        {mode === 'create' && <><label className="login-label" htmlFor="confirm">Confirm passcode</label><input id="confirm" className="login-input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Type it again" /></>}
        <div className="login-row">
          <label><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me on this device</label>
          {mode === 'login' && <span className="muted" title="Passcodes live only in this browser. An owner can reset them under Settings.">Forgot passcode?</span>}
        </div>
        {err && <div className="login-err">{err}</div>}
        <button className="login-btn" disabled={busy || !pass}>{mode === 'create' ? 'Create and sign in' : 'Sign in'}</button>
        <div className="login-foot">{mode === 'login' ? <>First time on this device? <button type="button" className="link" onClick={() => { if (!auth.hasPasscode(userId)) setMode('create'); else setErr(`${USERS[userId].name} already has a passcode here. Ask the owner to reset it in Settings.`); }}>Create a passcode</button></> : auth.hasPasscode(userId) ? <button type="button" className="link" onClick={() => setMode('login')}>Back to sign in</button> : <span>Passcodes are stored only in this browser, hashed.</span>}</div>
        <div className="login-small">Usubov LLC · Nova Miami</div>
      </form>
    </div>
  );
}
