/* Signed-in mode: Google sign-in + Firestore. Each person's data lives in pu/<uid>/<collection>/<id>,
   and firestore.rules lets only that person read or write it. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, reauthenticateWithPopup, deleteUser } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, deleteDoc, getDoc, getDocs, writeBatch } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { COLLECTIONS } from "./logic.js";

const app = initializeApp({
  apiKey: "AIzaSyCXDKyIVgIHCKCcdGbLQQvcvtdFBQcaKVE",
  authDomain: "home-board-bd604.firebaseapp.com",
  projectId: "home-board-bd604",
  storageBucket: "home-board-bd604.firebasestorage.app",
  messagingSenderId: "841192426427",
  appId: "1:841192426427:web:b3ca0f1310e4805896d29e",
});
const auth = getAuth(app);
let fs;
try { fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (_) { fs = initializeFirestore(app, { ignoreUndefinedProperties: true }); }

const provider = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return p; };
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;

/** Resolves with the signed-in user, or null when nobody is signed in. */
export function currentUser() {
  return new Promise(res => { getRedirectResult(auth).catch(() => {}); const off = onAuthStateChanged(auth, u => { off(); res(u); }); });
}
export async function signIn() {
  // Home-screen apps on iPhone can't open popups reliably, so they use a full-page redirect.
  if (standalone()) return signInWithRedirect(auth, provider());
  try { await signInWithPopup(auth, provider()); }
  catch (e) { if (/popup-blocked|operation-not-supported/.test(e.code || "")) return signInWithRedirect(auth, provider()); throw e; }
}

export function fireStore(user) {
  const col = c => collection(fs, "pu", user.uid, c), ref = (c, id) => doc(fs, "pu", user.uid, c, id);
  const status = { pending: 0, onError: null };
  const wrap = p => p.catch(e => { status.onError && status.onError(e); throw e; });
  return {
    kind: "fire", user: { email: user.email, name: user.displayName || "" }, status,
    subscribe(fn) {
      // fromCache tells the app the answer may be stale: on a new device the local cache is empty
      // until the server answers, and an empty settings list must not look like a brand-new account.
      const offs = COLLECTIONS.map(c => onSnapshot(col(c), { includeMetadataChanges: true }, s => { const m = {}; s.forEach(d => (m[d.id] = d.data())); fn(c, m, { fromCache: s.metadata.fromCache }); }, e => status.onError && status.onError(e)));
      return () => offs.forEach(o => o());
    },
    set: (c, id, d) => wrap(setDoc(ref(c, id), d)),
    patch: (c, id, d) => wrap(setDoc(ref(c, id), d, { merge: true })),
    del: (c, id) => wrap(deleteDoc(ref(c, id))),
    async batch(ops) {
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(fs);
        for (const [op, c, id, d] of ops.slice(i, i + 400)) op === "del" ? b.delete(ref(c, id)) : b.set(ref(c, id), d);
        await wrap(b.commit());
      }
    },
    /** Deletes every document in pu/<uid>. The sign-in record is deleted too, unless the same Google
        account also uses the author's personal HOME (users/<uid>), which must keep working. */
    async deleteAccount() {
      for (const c of COLLECTIONS) {
        const snap = await getDocs(col(c)); const ids = []; snap.forEach(d => ids.push(d.id));
        await this.batch(ids.map(id => ["del", c, id]));
      }
      let personal = false;
      try { personal = (await getDoc(doc(fs, "users", user.uid, "settings", "main"))).exists(); } catch (_) { personal = true; }
      if (personal) { await signOut(auth); return "kept"; }
      try { await deleteUser(auth.currentUser); }
      catch (e) { if (e.code !== "auth/requires-recent-login") throw e; await reauthenticateWithPopup(auth.currentUser, provider()); await deleteUser(auth.currentUser); }
      return "deleted";
    },
    signOut: () => signOut(auth),
  };
}
