// Google-Login und geräteübergreifender Sync über Firebase (Auth + Firestore).
// Feature-geschaltet: nur aktiv, wenn firebase-config.js echte Werte enthält.
import { firebaseConfig, ALLOWED_EMAILS } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
export const cloudEnabled = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);

let auth, db, M = {};

// Startet Firebase und meldet Anmeldezustand über onUser(user|null, reason).
export async function initCloud(onUser) {
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  M = { ...authMod, ...fsMod };
  const app = appMod.initializeApp(firebaseConfig);
  auth = authMod.getAuth(app);
  db = fsMod.getFirestore(app);
  // Falls ein Redirect-Login zurückkommt, abschließen (robust auf Mobilgeräten).
  try { await authMod.getRedirectResult(auth); } catch {}
  authMod.onAuthStateChanged(auth, (user) => {
    if (user && ALLOWED_EMAILS.length && !ALLOWED_EMAILS.includes(user.email)) {
      authMod.signOut(auth);
      onUser(null, 'denied');
      return;
    }
    onUser(user || null);
  });
}

export async function signInWithGoogle() {
  const provider = new M.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await M.signInWithPopup(auth, provider);
  } catch (e) {
    // Popup blockiert (häufig mobil) -> Redirect-Variante
    if (/popup|blocked|cancelled|disallowed/i.test(e.message || '')) await M.signInWithRedirect(auth, provider);
    else throw e;
  }
}

export async function signOutUser() { await M.signOut(auth); }

export async function loadState(uid) {
  const snap = await M.getDoc(M.doc(db, 'users', uid));
  return snap.exists() ? (snap.data().state || null) : null;
}

export async function saveState(uid, state) {
  await M.setDoc(M.doc(db, 'users', uid), { state, updated: Date.now() }, { merge: true });
}
