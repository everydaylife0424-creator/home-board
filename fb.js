/* HOME as a standalone app: Google sign-in + Firestore.
   index.html calls window.claude.use("db") just like inside claude.ai; this file supplies
   that object, backed by Firestore under users/<uid>/..., once Adam has signed in. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, reauthenticateWithPopup, reauthenticateWithRedirect } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, deleteDoc, getDoc, writeBatch } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCXDKyIVgIHCKCcdGbLQQvcvtdFBQcaKVE",
  authDomain: "home-board-bd604.firebaseapp.com",
  projectId: "home-board-bd604",
  storageBucket: "home-board-bd604.firebasestorage.app",
  messagingSenderId: "841192426427",
  appId: "1:841192426427:web:b3ca0f1310e4805896d29e",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let fs;
try { fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (e) { fs = initializeFirestore(app, { ignoreUndefinedProperties: true }); }

const TX = {
  title: "HOME", sub: "用你的 Google 帳號登入，資料會在所有裝置同步。",
  signin: "用 Google 登入", signing: "登入中…", fail: "登入失敗：",
  firstTitle: "第一次使用", firstSub: "要把舊版網頁的資料搬過來嗎？選擇 Claude 給你的 home-data.json。",
  pick: "選擇 home-data.json", skip: "略過，從空白開始", importing: "匯入中…", imported: n => `已匯入 ${n} 筆資料`, badFile: "這不是 HOME 的資料檔",
  denied: "資料庫拒絕存取：請確認 Firestore 規則已經貼上（見說明）。",
};

/* ---------- small overlay UI ---------- */
const css = document.createElement("style");
css.textContent = `#fbGate{position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:var(--bg,#f7f7f5);padding:16px}
#fbGate .box{width:min(380px,100%);background:var(--surface,#fff);border:1px solid var(--line,#e3e4e1);border-radius:14px;padding:28px 24px;text-align:center;box-shadow:0 12px 36px rgba(0,0,0,.08)}
#fbGate .logo{width:52px;height:52px;border-radius:12px;background:#1d2124;color:#fff;display:grid;place-items:center;font:700 26px/1 system-ui;margin:0 auto 14px}
#fbGate h1{font-size:22px;margin:0 0 6px}#fbGate p{color:var(--muted,#6d747a);font-size:14px;margin:0 0 18px;line-height:1.6}
#fbGate button,#fbGate label.btn{display:block;width:100%;padding:11px 14px;border-radius:10px;border:1px solid var(--line,#e3e4e1);background:var(--surface,#fff);color:var(--fg,#1d2124);font:500 15px/1.2 inherit;cursor:pointer;margin-top:8px}
#fbGate .primary{background:var(--accent,#2f5d8a);border-color:var(--accent,#2f5d8a);color:#fff}
#fbGate .err{color:var(--hot,#c2412d);font-size:13px;margin-top:12px;min-height:1em}
#fbGate input[type=file]{display:none}`;
document.head.appendChild(css);
function gate(html) {
  let g = document.getElementById("fbGate");
  if (!html) { g && g.remove(); return null; }
  if (!g) { g = document.createElement("div"); g.id = "fbGate"; document.body.appendChild(g); }
  g.innerHTML = `<div class="box"><div class="logo">H</div>${html}</div>`;
  return g;
}

/* ---------- the db object index.html expects ---------- */
function dbFor(uid) {
  const ref = p => doc(fs, "users", uid, ...p.split("/"));
  return {
    collection: name => ({
      onSnapshot: (cb, err) => onSnapshot(collection(fs, "users", uid, name), { includeMetadataChanges: true },
        s => cb({ metadata: { fromCache: s.metadata.fromCache }, docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })) }),
        e => err && err(e)),
    }),
    doc: p => ({
      // offline: the write lands in the local cache now and syncs later, so don't wait for the server
      set: b => { const w = setDoc(ref(p), b); return navigator.onLine ? w : (w.catch(() => {}), Promise.resolve()); },
      delete: () => { const w = deleteDoc(ref(p)); return navigator.onLine ? w : (w.catch(() => {}), Promise.resolve()); },
      onSnapshot: (cb, err) => onSnapshot(ref(p), { includeMetadataChanges: true },
        s => cb({ exists: s.exists(), data: () => s.data(), metadata: { fromCache: s.metadata.fromCache } }),
        e => err && err(e)),
    }),
  };
}

/* ---------- one-time import of the old claude.ai data ---------- */
function cleanSettings(s) {
  s = JSON.parse(JSON.stringify(s));
  const blob = v => typeof v === "string" && v.startsWith("/_blob/");
  if (s.customWps) { s.customWps = s.customWps.filter(w => !blob(w.url)); if (!s.customWps.length) delete s.customWps; }
  if (s.wp) for (const k in s.wp) if (blob(s.wp[k])) delete s.wp[k];
  if (s.wpPos) for (const k in s.wpPos) if (blob(k)) delete s.wpPos[k];
  return s;
}
async function importFile(uid, file) {
  const j = JSON.parse(await file.text());
  const data = j && j.app === "home-board" && j.data;
  if (!data) throw new Error(TX.badFile);
  let n = 0, batch = writeBatch(fs), inBatch = 0;
  for (const [col, docs] of Object.entries(data)) for (const [id, body] of Object.entries(docs)) {
    const b = col === "settings" && id === "main" ? cleanSettings(body) : body;
    batch.set(doc(fs, "users", uid, col, id), b); n++; inBatch++;
    if (inBatch >= 400) { await batch.commit(); batch = writeBatch(fs); inBatch = 0; }
  }
  if (inBatch) await batch.commit();
  return n;
}
function firstRun(uid) {
  return new Promise(resolve => {
    const g = gate(`<h1>${TX.firstTitle}</h1><p>${TX.firstSub}</p>
      <label class="btn primary">${TX.pick}<input type="file" accept=".json,application/json"></label>
      <button data-skip>${TX.skip}</button><div class="err"></div>`);
    g.querySelector("[data-skip]").onclick = () => resolve();
    g.querySelector("input").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const er = g.querySelector(".err"); er.textContent = TX.importing;
      try { const n = await importFile(uid, f); er.textContent = TX.imported(n); setTimeout(resolve, 600); }
      catch (x) { er.textContent = (x && x.message) || String(x); }
    };
  });
}

/* ---------- sign-in flow ---------- */
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
function showSignIn(msg = "") {
  const g = gate(`<h1>${TX.title}</h1><p>${TX.sub}</p><button class="primary" data-in>${TX.signin}</button><div class="err">${msg}</div>`);
  g.querySelector("[data-in]").onclick = async ev => {
    ev.target.textContent = TX.signing; ev.target.disabled = true;
    try { await signInWithPopup(auth, provider); }
    catch (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) { await signInWithRedirect(auth, provider); return; }
      if (e && e.code === "auth/popup-closed-by-user") { showSignIn(); return; }
      showSignIn(TX.fail + ((e && e.code) || e));
    }
  };
}
getRedirectResult(auth).then(r => { const c = r && GoogleAuthProvider.credentialFromResult(r); if (c && c.accessToken && sessionStorage.getItem("home.gcWant")) { sessionStorage.removeItem("home.gcWant"); gcSaveTok(c.accessToken); } })
  .catch(e => showSignIn(TX.fail + ((e && e.code) || e)));

/* ---------- Google Calendar ----------
   index.html talks to Google Calendar through window.claude.use("mcp") (callTool / watchTool / invalidate),
   the same shape it used inside claude.ai. Here that object calls the Calendar REST API with an OAuth token.
   A web page only ever gets one-hour tokens, so a small Google Apps Script in Adam's own account (gas/Code.gs,
   deployed as a web app) hands out fresh ones: it checks the Firebase sign-in, then returns its own token.
   Its address is kept in Firestore users/<uid>/private/gc, so every device uses it once it is pasted on one.
   Without it, connecting falls back to the old one-hour token from Google sign-in. */
const GC_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const GC_API = "https://www.googleapis.com/calendar/v3";
const GC_SRV = "home.gcSrv"; // "1": this account has a working Apps Script bridge
const GC_HELP = "https://github.com/everydaylife0424-creator/home-board#google-日曆不用一直重連";
const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} };
function gcStore(t, exp) { lsSet("home.gcTok", JSON.stringify({ t, exp: exp ? exp - 60e3 : Date.now() + 55 * 60e3 })); lsSet("home.gcEver", "1"); }
function gcSaveTok(t) { gcStore(t); gcKick(); }
function gcTok() { try { const o = JSON.parse(lsGet("home.gcTok") || "null"); return o && o.exp > Date.now() ? o.t : null; } catch (_) { return null; } }
function gcDropTok() { lsSet("home.gcTok", null); }
const gcErr = code => Object.assign(new Error(code), { code });
const gcDoc = () => doc(fs, "users", auth.currentUser.uid, "private", "gc");
let gcUrl; // undefined: not read yet, "": none
async function gcBridge() {
  if (gcUrl !== undefined) return gcUrl;
  try { const s = await getDoc(gcDoc()); gcUrl = (s.exists() && s.data().url) || ""; } catch (_) { gcUrl = ""; }
  return gcUrl;
}
// ask the bridge for a fresh token; one request at a time, and wait a while after a failure
let gcRefP = null, gcRefWait = 0, gcLastErr = "";
function gcRefresh(force, url) {
  if (gcRefP) return gcRefP;
  if (!auth.currentUser || (!force && Date.now() < gcRefWait)) return Promise.resolve(null);
  gcRefP = (async () => {
    try {
      const u = url || await gcBridge(); if (!u) { lsSet(GC_SRV, null); return null; }
      const idToken = await auth.currentUser.getIdToken();
      const r = await fetch(u, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ idToken }) });
      const j = await r.json().catch(() => ({}));
      if (j.token) { gcStore(j.token, j.exp); lsSet(GC_SRV, "1"); gcLastErr = ""; return j.token; }
      gcLastErr = j.error || "fail"; console.warn("[HOME] Apps Script", j); gcRefWait = Date.now() + 5 * 60e3; return null;
    } catch (e) { gcLastErr = "net"; console.warn("[HOME] Apps Script", e); gcRefWait = Date.now() + 5 * 60e3; return null; }
    finally { setTimeout(() => { gcRefP = null; }, 0); }
  })();
  return gcRefP;
}
// old way: a one-hour token straight from Google sign-in
async function gcConnectOld() {
  const u = auth.currentUser; if (!u) throw gcErr("needs_reauth");
  const p = new GoogleAuthProvider(); p.addScope(GC_SCOPE); p.setCustomParameters({ login_hint: u.email || "" });
  try { const r = await reauthenticateWithPopup(u, p); const c = GoogleAuthProvider.credentialFromResult(r); if (!c || !c.accessToken) throw gcErr("fail"); gcSaveTok(c.accessToken); }
  catch (e) {
    if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) { sessionStorage.setItem("home.gcWant", "1"); await reauthenticateWithRedirect(u, p); return; }
    throw e && e.code && e.code.startsWith("auth/popup-closed") ? gcErr("approval_required") : e;
  }
}
const GX = {
  h: "讓 Google 日曆不用一直重連",
  p: `照<a href="${GC_HELP}" target="_blank" rel="noopener">設定說明</a>建好 Apps Script 後，把「網頁應用程式」的網址貼在這裡。只要在一台裝置貼一次。`,
  ph: "https://script.google.com/macros/s/…/exec", save: "儲存並連接", old: "先用舊方式連接（1 小時）", cancel: "取消", trying: "連接中…",
  bad: "網址要是 https://script.google.com/macros/s/…/exec", denied: "Apps Script 不認得這個帳號：建 Apps Script 的 Google 帳號要和登入 HOME 的一樣。",
  fail: "連不到 Apps Script：確認部署時「誰可以存取」選了「所有人」，再試一次。",
};
// connect: use the bridge if there is one, else ask for its address (or fall back to the old way)
async function gcConnect() {
  if (!auth.currentUser) throw gcErr("needs_reauth");
  if (await gcBridge() && await gcRefresh(true)) { gcKick(); return; }
  return new Promise((ok, no) => {
    const g = gate(`<h1 style="font-size:19px">${GX.h}</h1><p>${GX.p}</p>
      <input data-u type="url" inputmode="url" autocomplete="off" placeholder="${GX.ph}" value="${(gcUrl || "").replace(/"/g, "")}" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid var(--line,#e3e4e1);border-radius:10px;font:16px/1.3 inherit;background:var(--surface,#fff);color:var(--fg,#1d2124)">
      <button class="primary" data-save>${GX.save}</button><button data-old>${GX.old}</button><button data-x>${GX.cancel}</button><div class="err">${gcLastErr === "denied" ? GX.denied : gcLastErr ? GX.fail : ""}</div>`);
    const er = g.querySelector(".err"), inp = g.querySelector("[data-u]");
    g.querySelector("[data-x]").onclick = () => { gate(null); no(gcErr("approval_required")); };
    g.querySelector("[data-old]").onclick = () => { gate(null); gcConnectOld().then(ok, no); };
    g.querySelector("[data-save]").onclick = async ev => {
      const u = inp.value.trim();
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) { er.textContent = GX.bad; return; }
      ev.target.disabled = true; er.textContent = GX.trying;
      const t = await gcRefresh(true, u); ev.target.disabled = false;
      if (!t) { er.textContent = gcLastErr === "denied" ? GX.denied : GX.fail; return; }
      try { await setDoc(gcDoc(), { url: u }); } catch (_) {}
      gcUrl = u; gate(null); gcKick(); ok();
    };
  });
}
async function gcFetch(path, opt = {}, again) {
  const t = gcTok() || await gcRefresh(); if (!t) throw gcErr("approval_required");
  const r = await fetch(GC_API + path, { ...opt, headers: { Authorization: "Bearer " + t, "Content-Type": "application/json", ...(opt.headers || {}) } });
  if (r.status === 401) { gcDropTok(); if (!again && lsGet(GC_SRV) === "1") return gcFetch(path, opt, true); throw gcErr("approval_required"); }
  if (r.status === 204) return {};
  if (r.status === 404 || r.status === 410) throw gcErr("gone");
  if (r.status === 409) throw gcErr("exists");
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.warn("[HOME] Google Calendar", r.status, j); const reason = j && j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason;
    throw gcErr(reason === "accessNotConfigured" ? "api_off" : r.status === 403 && reason === "insufficientPermissions" ? "approval_required" : "fail"); }
  return j;
}
const enc = encodeURIComponent, cal = id => "/calendars/" + enc(id || "primary");
function evBody(i) { return { ...(i.id ? { id: i.id } : {}), ...(i.status ? { status: i.status } : {}), ...(i.quiet ? { reminders: { useDefault: false, overrides: [] } } : i.alerts ? { reminders: { useDefault: false, overrides: i.alerts.map(minutes => ({ method: "popup", minutes })) } } : {}), summary: i.summary, description: i.description || "HOME",
  start: i.allDay ? { date: i.startTime.slice(0, 10) } : { dateTime: withTz(i.startTime) }, end: i.allDay ? { date: i.endTime.slice(0, 10) } : { dateTime: withTz(i.endTime) } }; }
// a PATCH merges start/end, so clear the other kind when an event switches between all-day and timed
function patchBody(i) { const b = evBody(i); for (const k of ["start", "end"]) b[k] = i.allDay ? { ...b[k], dateTime: null } : { ...b[k], date: null }; return b; }
const withTz = t => /([+-]\d\d:\d\d|Z)$/.test(t) ? t : t + tz;
const tz = (() => { const o = -new Date().getTimezoneOffset(), a = Math.abs(o); return (o >= 0 ? "+" : "-") + String(Math.floor(a / 60)).padStart(2, "0") + ":" + String(a % 60).padStart(2, "0"); })();
const TOOLS = {
  async list_events(i) {
    const q = new URLSearchParams({ singleEvents: "true", orderBy: "startTime", maxResults: String(i.pageSize || 250) });
    if (i.startTime) q.set("timeMin", i.startTime + tz); if (i.endTime) q.set("timeMax", i.endTime + tz);
    const j = await gcFetch(cal(i.calendarId) + "/events?" + q); return { events: j.items || [] };
  },
  async create_event(i) { return await gcFetch(cal(i.calendarId) + "/events", { method: "POST", body: JSON.stringify(evBody(i)) }); },
  async update_event(i) { return await gcFetch(cal(i.calendarId) + "/events/" + enc(i.eventId), { method: "PATCH", body: JSON.stringify(patchBody(i)) }); },
  async delete_event(i) { return await gcFetch(cal(i.calendarId) + "/events/" + enc(i.eventId), { method: "DELETE" }); },
};
const watchers = new Set();
function gcKick(tool) { watchers.forEach(w => (!tool || w.tool === tool) && w.run()); }
window.addEventListener("focus", () => (gcTok() || lsGet(GC_SRV) === "1") && gcKick());
const gcMcpObj = {
  connect: gcConnect,
  ready: () => !!gcTok() || lsGet(GC_SRV) === "1",
  disconnect: async () => { try { await deleteDoc(gcDoc()); } catch (_) {} gcUrl = ""; lsSet(GC_SRV, null); gcDropTok(); },
  everConnected: () => { try { return localStorage.getItem("home.gcEver") === "1"; } catch (_) { return false; } },
  async callTool(_server, name, input) { const f = TOOLS[name]; if (!f) throw gcErr("not_in_manifest"); return { payload: await f(input || {}) }; },
  watchTool(_server, name, input, cb, opt = {}) {
    const w = { tool: name, run: async () => { try { cb({ type: "data", result: { payload: await TOOLS[name](input || {}) } }); } catch (e) { cb({ type: "error", error: { code: e.code || "fail" } }); } } };
    watchers.add(w); w.run(); const iv = setInterval(w.run, opt.refetchInterval || 300000);
    return () => { clearInterval(iv); watchers.delete(w); };
  },
  async invalidate(_server, name) { gcKick(name); },
};

let started = false;
onAuthStateChanged(auth, async user => {
  if (!user) { if (started) location.reload(); else showSignIn(); return; }
  if (started) return;
  started = true;
  gate(`<p>${TX.signing}</p>`);
  try {
    const s = await getDoc(doc(fs, "users", user.uid, "settings", "main"));
    if (!s.exists()) await firstRun(user.uid);
  } catch (e) {
    if (e && e.code === "permission-denied") { gate(`<h1>${TX.title}</h1><p>${TX.denied}</p>`); return; }
    // offline on first open: carry on with the local cache
  }
  gate(null);
  const db = dbFor(user.uid);
  window.claude = { use: async n => (n === "db" ? db : n === "mcp" ? gcMcpObj : null) };
  window.HOME_ACCOUNT = { email: user.email, signOut: () => signOut(auth) };
  window.HOME_RESOLVE && window.HOME_RESOLVE();
  // the bridge may have been set up on another device: pick up a token from it
  if (!gcTok()) gcRefresh(true).then(t => t && gcKick());
});
