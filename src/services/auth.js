// App sign-in. Passcodes are hashed (SHA-256 with a per-user salt) and kept only in this browser.
// This is a convenience lock for a shared laptop, not server-side security.
const AUTH = 'mcc_auth';
const SESSION = 'mcc_session';

function read() { try { return JSON.parse(localStorage.getItem(AUTH)) || { users: {} }; } catch { return { users: {} }; } }
function write(v) { localStorage.setItem(AUTH, JSON.stringify(v)); }
async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const auth = {
  hasPasscode: (userId) => !!read().users[userId],
  anyPasscode: () => Object.keys(read().users).length > 0,
  async setPasscode(userId, passcode) {
    const salt = crypto.getRandomValues(new Uint8Array(8)).join('-');
    const v = read(); v.users[userId] = { salt, hash: await sha(salt + passcode), setAt: new Date().toISOString() }; write(v);
  },
  async verify(userId, passcode) {
    const u = read().users[userId]; if (!u) return false;
    return (await sha(u.salt + passcode)) === u.hash;
  },
  signIn(userId, remember) { const s = JSON.stringify({ userId, at: Date.now() }); (remember ? localStorage : sessionStorage).setItem(SESSION, s); },
  signOut() { localStorage.removeItem(SESSION); sessionStorage.removeItem(SESSION); },
  session() { try { return JSON.parse(sessionStorage.getItem(SESSION) || localStorage.getItem(SESSION)); } catch { return null; } },
  resetAll() { localStorage.removeItem(AUTH); auth.signOut(); },
};
