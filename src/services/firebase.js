// Firebase bootstrap. The web config below is public by design (it identifies the project,
// it does not grant access); access is controlled by Firestore security rules + Firebase Auth.
import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

export const firebaseConfig = {
  apiKey: 'AIzaSyCnKyWM9IV9AY-CvnkaZoRaxTh27wU_uEU',
  authDomain: 'usubov-soc-med.firebaseapp.com',
  projectId: 'usubov-soc-med',
  storageBucket: 'usubov-soc-med.firebasestorage.app',
  messagingSenderId: '188209144777',
  appId: '1:188209144777:web:c75f5ab6e85c0a0b79be18',
};

// Guarded so Vite hot reloads don't initialise twice.
export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Offline-first cache shared across tabs: writes queue while offline and flush on reconnect.
function firestore() {
  try { return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch { return getFirestore(app); }
}
export const db = firestore();

export const fbAuth = getAuth(app);

/** Resolves once a Firebase user exists (anonymous sign-in; enable it in Firebase console → Authentication). */
let signInPromise = null;
export function ensureSignedIn() {
  if (!signInPromise) {
    signInPromise = new Promise((resolve, reject) => {
      const stop = onAuthStateChanged(fbAuth, (user) => {
        if (user) { stop(); resolve(user); return; }
        signInAnonymously(fbAuth).catch((e) => { stop(); reject(e); });
      }, reject);
    });
    // Retry on a later call if sign-in failed (e.g. Auth enabled in the console after load).
    signInPromise.catch(() => setTimeout(() => { signInPromise = null; }, 30000));
  }
  return signInPromise;
}
