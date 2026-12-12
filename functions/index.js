/* HOME backend (Firebase Cloud Functions, asia-east1).
   A web page can only get one-hour Google tokens. This keeps the long-lived refresh token on the server
   (Firestore gcPriv/<uid>, which the app's rules never let a browser read) and hands the app a fresh
   one-hour token whenever it asks, so Google Calendar stays connected on every device.

   gcStart    (callable)  -> { url }      Google consent page for calendar.events, offline access
   gcCallback (http)      Google sends the user back here with ?code; we swap it for tokens and store them
   gcToken    (callable)  -> { token, exp } or { need: true } when there is no (valid) refresh token
   gcDisconnect (callable) forget the refresh token and revoke it at Google

   The OAuth client is the one Firebase Auth already uses for Google sign-in; its id and secret are read
   from the project's Auth settings at run time, so no secret lives in this repo. */
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const crypto = require("crypto");

admin.initializeApp();
setGlobalOptions({ region: "asia-east1", maxInstances: 3, memory: "256MiB" });
const db = admin.firestore();

const PROJECT = process.env.GCLOUD_PROJECT || "home-board-bd604";
const APP_URL = "https://everydaylife0424-creator.github.io/home-board/";
const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const CALLBACK = `https://asia-east1-${PROJECT}.cloudfunctions.net/gcCallback`;
const TOKEN_URL = "https://oauth2.googleapis.com/token";

let client = null; // { id, secret }
async function oauthClient() {
  if (client) return client;
  if (process.env.GC_CLIENT_ID && process.env.GC_CLIENT_SECRET) return (client = { id: process.env.GC_CLIENT_ID, secret: process.env.GC_CLIENT_SECRET });
  const { access_token } = await admin.app().options.credential.getAccessToken();
  const r = await fetch(`https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT}/defaultSupportedIdpConfigs/google.com`, { headers: { Authorization: "Bearer " + access_token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.clientId || !j.clientSecret) { logger.error("cannot read the Google sign-in client from Firebase Auth", r.status, j.error); throw new Error("no_client"); }
  return (client = { id: j.clientId, secret: j.clientSecret });
}

async function tokenCall(params) {
  const c = await oauthClient();
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, ...params }) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, j };
}

const need = uid => { if (!uid) throw new HttpsError("unauthenticated", "sign in first"); return uid; };
const priv = uid => db.doc(`gcPriv/${uid}`);

exports.gcStart = onCall(async req => {
  const uid = need(req.auth && req.auth.uid);
  const nonce = crypto.randomBytes(24).toString("hex");
  const mode = req.data && req.data.mode === "page" ? "page" : "popup";
  await db.doc(`gcState/${nonce}`).set({ uid, mode, exp: Date.now() + 15 * 60e3 });
  const c = await oauthClient().catch(() => { throw new HttpsError("failed-precondition", "no_client"); });
  const q = new URLSearchParams({ client_id: c.id, redirect_uri: CALLBACK, response_type: "code", scope: SCOPE,
    access_type: "offline", prompt: "consent", include_granted_scopes: "true", state: nonce });
  if (req.auth.token && req.auth.token.email) q.set("login_hint", req.auth.token.email);
  return { url: "https://accounts.google.com/o/oauth2/v2/auth?" + q };
});

const page = (title, body, script = "") => `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>body{font:16px/1.6 -apple-system,"PingFang TC",system-ui,sans-serif;background:#f7f7f5;color:#1d2124;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px;box-sizing:border-box}
.b{max-width:380px;background:#fff;border:1px solid #e3e4e1;border-radius:14px;padding:28px 24px;text-align:center}h1{font-size:20px;margin:0 0 8px}p{color:#6d747a;margin:0 0 18px}
a{display:inline-block;padding:11px 18px;border-radius:10px;background:#2f5d8a;color:#fff;text-decoration:none}</style></head>
<body><div class="b"><h1>${title}</h1><p>${body}</p><a href="${APP_URL}?gc=ok">回到 HOME</a></div>${script}</body></html>`;

exports.gcCallback = onRequest(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { code, state, error } = req.query;
  const ref = state && /^[0-9a-f]{48}$/.test(String(state)) ? db.doc(`gcState/${state}`) : null;
  const st = ref && await ref.get();
  if (ref) await ref.delete().catch(() => {});
  if (!st || !st.exists || st.data().exp < Date.now()) { res.status(400).send(page("連接逾時", "請回到 HOME 再按一次「連接 Google 日曆」。")); return; }
  if (error || !code) { res.status(200).send(page("沒有連接", "你沒有允許 HOME 使用 Google 日曆。需要的話回到 HOME 再按一次連接。")); return; }
  const { uid, mode } = st.data();
  const { ok, j } = await tokenCall({ grant_type: "authorization_code", code: String(code), redirect_uri: CALLBACK });
  if (!ok || !j.access_token) { logger.error("code exchange failed", j.error, j.error_description); res.status(500).send(page("連接失敗", "Google 沒有給 HOME 權限，請回到 HOME 再試一次。")); return; }
  const scopes = String(j.scope || "").split(" ");
  if (!scopes.includes(SCOPE)) { res.status(200).send(page("還差一步", "請在 Google 的畫面勾選「查看及編輯所有日曆上的活動」，再連接一次。")); return; }
  const upd = { at: j.access_token, atExp: Date.now() + (j.expires_in || 3600) * 1000, updated: admin.firestore.FieldValue.serverTimestamp() };
  if (j.refresh_token) upd.rt = j.refresh_token;
  await priv(uid).set(upd, { merge: true });
  const back = mode === "page" ? `<script>setTimeout(()=>location.replace(${JSON.stringify(APP_URL + "?gc=ok")}),800)</script>`
    : `<script>setTimeout(()=>window.close(),900)</script>`;
  res.status(200).send(page("已連接 Google 日曆", "以後不用再重新連接。這個視窗可以關掉了。", back));
});

exports.gcToken = onCall(async req => {
  const uid = need(req.auth && req.auth.uid);
  const snap = await priv(uid).get();
  const d = snap.exists ? snap.data() : null;
  if (!d || !d.rt) return d && d.at && d.atExp > Date.now() + 5 * 60e3 ? { token: d.at, exp: d.atExp } : { need: true };
  if (d.at && d.atExp > Date.now() + 5 * 60e3) return { token: d.at, exp: d.atExp };
  const { ok, j } = await tokenCall({ grant_type: "refresh_token", refresh_token: d.rt });
  if (!ok || !j.access_token) {
    logger.warn("refresh failed", j.error, j.error_description);
    if (j.error === "invalid_grant") { await priv(uid).delete(); return { need: true, why: "revoked" }; }
    throw new HttpsError("unavailable", "google_refresh_failed");
  }
  const exp = Date.now() + (j.expires_in || 3600) * 1000;
  await priv(uid).set({ at: j.access_token, atExp: exp, ...(j.refresh_token ? { rt: j.refresh_token } : {}) }, { merge: true });
  return { token: j.access_token, exp };
});

exports.gcDisconnect = onCall(async req => {
  const uid = need(req.auth && req.auth.uid);
  const snap = await priv(uid).get();
  const rt = snap.exists && snap.data().rt;
  if (rt) await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(rt), { method: "POST" }).catch(() => {});
  await priv(uid).delete();
  return { ok: true };
});
