// Google-Login und geräteübergreifender Sync über Firebase (Auth + Firestore).
// Feature-geschaltet: nur aktiv, wenn firebase-config.js echte Werte enthält.
// Wer rein darf, regeln die Firestore-Regeln (nur Eugens Konto), nicht dieser Code.
//
// Daten in Firestore:
//   users/{uid}    { json: <Stand als JSON-Text>, updated, exportKey }   nur für den Besitzer
//   exports/{key}  { json, markdown, updated }                          Kopie fürs Portal; lesbar nur,
//                                                                       wer den langen Schlüssel kennt
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
export const cloudEnabled = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);

// Die Anmeldeseite liegt auf derselben Domain wie der Trainer (Repo eeugenisaev-hue.github.io,
// Ordner __/auth). Sonst blockiert Safari/iOS den Rücksprung nach der Google-Anmeldung.
const OWN_AUTH_HOST = 'eeugenisaev-hue.github.io';

let auth, db, M = {};

function standalone() {
  return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
}
function mobile() { return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent); }

// Startet Firebase und meldet den Anmeldezustand über onUser(user|null).
export async function initCloud(onUser) {
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  M = { ...authMod, ...fsMod };
  const cfg = { ...firebaseConfig };
  if (location.hostname === OWN_AUTH_HOST) cfg.authDomain = OWN_AUTH_HOST;
  const app = appMod.initializeApp(cfg);
  auth = authMod.initializeAuth(app, {
    persistence: [authMod.indexedDBLocalPersistence, authMod.browserLocalPersistence],
    popupRedirectResolver: authMod.browserPopupRedirectResolver,
  });
  db = fsMod.getFirestore(app);
  try { await authMod.getRedirectResult(auth); } catch {}
  authMod.onAuthStateChanged(auth, (user) => onUser(user || null));
}

export async function signInWithGoogle() {
  const provider = new M.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  // Handy und Home-Bildschirm-App: Weiterleitung (Popups gehen dort nicht zuverlässig).
  if (standalone() || mobile()) return M.signInWithRedirect(auth, provider);
  try {
    await M.signInWithPopup(auth, provider);
  } catch (e) {
    if (/popup|blocked|cancelled|disallowed/i.test(e.code || e.message || '')) await M.signInWithRedirect(auth, provider);
    else throw e;
  }
}

export async function signOutUser() { await M.signOut(auth); }

function randomKey() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

// Stand vom Server holen (nicht aus einem Zwischenspeicher). Wirft offline.
export async function pull(uid) {
  const snap = await M.getDocFromServer(M.doc(db, 'users', uid));
  if (!snap.exists()) return { state: null, exportKey: null };
  const d = snap.data();
  let state = null;
  if (d.json) { try { state = JSON.parse(d.json); } catch {} }
  else if (d.state) state = d.state; // Altformat aus dem ersten Gerüst
  return { state, exportKey: d.exportKey || null };
}

// Stand hochladen: privat unter users/{uid}, dazu die Kopie fürs Portal.
export async function push(uid, state, exportKey, markdown) {
  const key = exportKey || randomKey();
  const json = JSON.stringify(state);
  const updated = Date.now();
  const batch = M.writeBatch(db);
  batch.set(M.doc(db, 'users', uid), { json, updated, exportKey: key });
  batch.set(M.doc(db, 'exports', key), { json, markdown: markdown || '', updated });
  await batch.commit();
  return key;
}
