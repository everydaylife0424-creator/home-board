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

const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} };
const TXS = {
  zh: {
    title: "HOME", sub: "用你的 Google 帳號登入，資料會在所有裝置同步。",
    signin: "用 Google 登入", signing: "登入中…", fail: "登入失敗：",
    firstTitle: "第一次使用", firstSub: "要把舊版網頁的資料搬過來嗎？選擇 Claude 給你的 home-data.json。",
    pick: "選擇 home-data.json", skip: "略過，從空白開始", importing: "匯入中…", imported: n => `已匯入 ${n} 筆資料`, badFile: "這不是 HOME 的資料檔",
    denied: "資料庫拒絕存取：請確認 Firestore 規則已經貼上（見說明）。",
    brandSub: "PERSONAL  BOARD", eyebrow: "EVERYDAY  LIFE", h1: "把每一天，<br>過成想要的樣子。",
    lead: "待辦、健身、記帳和讀書計畫都在這裡，<br>每台裝置同步。", tags: "待辦 · 每週回顧<br>健身 · 記帳 · 讀書",
  },
  en: {
    title: "HOME", sub: "Sign in with Google. Your data syncs across every device.",
    signin: "Sign in with Google", signing: "Signing in…", fail: "Sign-in failed: ",
    firstTitle: "First time here", firstSub: "Bring over data from the old web version? Pick the home-data.json Claude gave you.",
    pick: "Choose home-data.json", skip: "Skip and start empty", importing: "Importing…", imported: n => `Imported ${n} items`, badFile: "This is not a HOME data file",
    denied: "The database refused access: check that the Firestore rules are in place.",
    brandSub: "PERSONAL  BOARD", eyebrow: "EVERYDAY  LIFE", h1: "Make every day<br>the way you want it.",
    lead: "Tasks, workouts, spending and study plans in one place,<br>in sync on every device.", tags: "Tasks · Weekly review<br>Gym · Money · Study",
  },
};
const lang = () => (lsGet("home.lang") === "en" ? "en" : "zh");
const TX = new Proxy({}, { get: (_, k) => TXS[lang()][k] });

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

/* ---------- sign-in landing page: full-screen sea photo with glinting water ----------
   Layout after a personal "observatory" site Adam liked: brand top-left, 中/EN top-right,
   eyebrow + big two-line title + lead + button bottom-left, small tags bottom-right.
   Opens with a thin line of light that widens into the picture. */
const SCENE = { img: "bg/18.jpg", thumb: "bg/t/18.jpg", w: 6240, h: 4160, posY: 0.42,
  // outline of the sea in the photo (0..1 of the image) and the pier inside it; glints only appear on the water
  water: [[0, .427], [1, .427], [1, .45], [.85, .47], [.7, .5], [.62, .53], [.58, .6], [.5, .635], [.2, .635], [.1, .585], [0, .585]],
  pier: [.455, .515, .61, .565], horizon: .424, near: .635,
  glow: [.36, .52], // centre of the brightest stretch of water, where most glints gather
  sky: [.1, .36] }; // band where birds fly
const scss = document.createElement("style");
scss.textContent = `#fbScene *{box-sizing:border-box}#fbScene div,#fbScene p,#fbScene h1,#fbScene h2{background:none;border:0;box-shadow:none}
#fbScene{position:fixed;inset:0;z-index:101;background:#05080c;color:#f3f5f7;overflow:hidden;font-family:inherit;-webkit-font-smoothing:antialiased}
#fbScene .fbs-pic{position:absolute;transform-origin:50% 50%;filter:brightness(.78) saturate(.86) contrast(1.04)}
#fbScene .fbs-ph{position:absolute;inset:0;background:#0b1016 center/100% 100% no-repeat}
#fbScene .fbs-ph.fbs-full{opacity:0;transition:opacity 1.2s ease}#fbScene .fbs-ph.fbs-full.fbs-ok{opacity:1}
#fbScene canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#fbScene canvas.fbs-sea{mix-blend-mode:screen}
#fbScene .fbs-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(4,7,11,.55) 0%,rgba(4,7,11,.12) 22%,rgba(4,7,11,0) 42%,rgba(4,7,11,.35) 62%,rgba(4,7,11,.86) 100%),radial-gradient(120% 90% at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.45) 100%)}
#fbScene .fbs-stage{position:absolute;inset:0}
#fbScene .fbs-top{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:flex-start;padding:max(28px,env(safe-area-inset-top)) clamp(20px,4vw,48px) 0}
#fbScene .fbs-brand b{display:block;font-weight:600;font-size:19px;letter-spacing:.02em}
#fbScene .fbs-brand small{display:block;margin-top:7px;font-size:10.5px;letter-spacing:.42em;color:rgba(243,245,247,.62);white-space:pre}
#fbScene .fbs-lng{display:flex;align-items:center;gap:2px;font-size:13px}
#fbScene .fbs-lng button{background:none;border:0;color:rgba(243,245,247,.45);font:inherit;cursor:pointer;min-width:44px;min-height:44px;padding:0 6px;margin:-12px 0}
#fbScene .fbs-lng button.on{color:#f3f5f7;font-weight:600}#fbScene .fbs-lng i{width:1px;height:12px;background:rgba(243,245,247,.3)}
#fbScene .fbs-hero{position:absolute;left:clamp(20px,4vw,48px);bottom:max(40px,calc(env(safe-area-inset-bottom) + 28px));width:min(520px,calc(100% - 40px))}
#fbScene .fbs-eb{font-size:11px;letter-spacing:.42em;color:rgba(243,245,247,.7);margin:0 0 16px;white-space:pre}
#fbScene h1{font-family:inherit;font-weight:400;font-size:clamp(30px,4.2vw,46px);line-height:1.32;letter-spacing:.03em;margin:0 0 18px;color:#fff;text-shadow:0 2px 24px rgba(0,0,0,.35)}
#fbScene .fbs-lead{font-size:14px;line-height:1.85;color:rgba(243,245,247,.78);margin:0 0 26px}
#fbScene .fbs-act button,#fbScene .fbs-act label.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:46px;padding:0 22px;border-radius:999px;border:1px solid rgba(255,255,255,.34);background:rgba(255,255,255,.1);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);color:#fff;font:500 15px/1 inherit;cursor:pointer;margin:0 10px 10px 0;transition:background .25s,border-color .25s}
#fbScene .fbs-act button:hover,#fbScene .fbs-act label.btn:hover{background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.6)}
#fbScene .fbs-act button:disabled{opacity:.6;cursor:default}
#fbScene .fbs-act .primary{background:#fff;color:#0d1318;border-color:#fff}#fbScene .fbs-act .primary:hover{background:#e9edf0}
#fbScene .fbs-act .g{width:18px;height:18px;flex:none}
#fbScene .fbs-act p{font-size:14px;line-height:1.7;color:rgba(243,245,247,.82);margin:0 0 14px}
#fbScene .fbs-act h2{font-weight:500;font-size:18px;margin:0 0 6px}
#fbScene .err{color:#ffb4a2;font-size:13px;min-height:1em;margin-top:4px}
#fbScene input[type=file]{display:none}
#fbScene .fbs-tags{position:absolute;right:clamp(20px,4vw,48px);bottom:max(44px,calc(env(safe-area-inset-bottom) + 32px));text-align:right;font-size:12px;line-height:2;letter-spacing:.14em;color:rgba(243,245,247,.72)}
#fbScene .fbs-line{position:absolute;left:0;right:0;top:50%;margin:0 auto;width:min(160px,30vw);height:1px;background:linear-gradient(90deg,transparent,#fff,transparent);box-shadow:0 0 18px 2px rgba(255,255,255,.55);opacity:0;pointer-events:none}
#fbScene.fbs-intro .fbs-line{animation:fbLine 1.7s cubic-bezier(.6,0,.2,1) forwards}
#fbScene.fbs-intro .fbs-pic{animation:fbOpen 1.9s .75s cubic-bezier(.5,0,.15,1) both}
#fbScene.fbs-intro canvas{animation:fbFade 1.6s 1.5s both}
#fbScene.fbs-intro .fbs-shade{animation:fbFade 1.2s .9s both}
#fbScene.fbs-intro .fbs-top{animation:fbUp 1s 1.7s both}
#fbScene.fbs-intro .fbs-hero>*,#fbScene.fbs-intro .fbs-tags{animation:fbUp 1s both}
#fbScene.fbs-intro .fbs-hero>:nth-child(1){animation-delay:1.85s}#fbScene.fbs-intro .fbs-hero>:nth-child(2){animation-delay:1.97s}#fbScene.fbs-intro .fbs-hero>:nth-child(3){animation-delay:2.09s}#fbScene.fbs-intro .fbs-hero>:nth-child(4){animation-delay:2.21s}#fbScene.fbs-intro .fbs-tags{animation-delay:2.2s}
#fbScene .fbs-pic.fbs-drift{animation:fbDrift 40s ease-in-out infinite alternate}
#fbScene.fbs-out{transition:opacity .7s ease;opacity:0;pointer-events:none}
@keyframes fbLine{0%{opacity:0;transform:scaleX(.1)}30%{opacity:1;transform:scaleX(1)}70%{opacity:1;transform:scaleX(1.4)}100%{opacity:0;transform:scaleX(9)}}
@keyframes fbOpen{0%{clip-path:inset(50% 0 50% 0);transform:scale(1.12);opacity:.4}100%{clip-path:inset(0 0 0 0);transform:scale(1.04);opacity:1}}
@keyframes fbDrift{0%{transform:scale(1.04)}100%{transform:scale(1.09) translate(-1%,-.6%)}}
@keyframes fbFade{from{opacity:0}to{opacity:1}}
@keyframes fbUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media (max-width:640px){#fbScene .fbs-tags{display:none}#fbScene .fbs-hero{bottom:max(34px,calc(env(safe-area-inset-bottom) + 22px))}#fbScene .fbs-act button,#fbScene .fbs-act label.btn{width:100%;margin-right:0}}
@media (prefers-reduced-motion:reduce){#fbScene *{animation:none!important}#fbScene .fbs-pic{transform:scale(1.04)}}`;
document.head.appendChild(scss);
const GLOGO = `<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>`;
let sceneRedraw = null; // re-renders the current card after a language switch
function scene(body, redraw) {
  let s = document.getElementById("fbScene");
  if (!body) { if (s) { s.classList.add("fbs-out"); setTimeout(() => { s.remove(); seaStop(); }, 720); } sceneRedraw = null; return null; }
  sceneRedraw = redraw || null;
  if (!s) {
    s = document.createElement("div"); s.id = "fbScene"; s.className = "fbs-intro";
    s.innerHTML = `<div class="fbs-pic"><div class="fbs-ph fbs-lo" style="background-image:url(${SCENE.thumb})"></div><div class="fbs-ph fbs-full"></div></div>
      <canvas class="fbs-sea"></canvas><canvas class="fbs-sky"></canvas><div class="fbs-shade"></div><div class="fbs-line"></div><div class="fbs-stage"></div>`;
    document.body.appendChild(s);
    const pic = s.querySelector(".fbs-pic"), full = s.querySelector(".fbs-ph.fbs-full"), im = new Image();
    // the picture keeps the photo's own shape and covers the screen, so layers and glints can use photo coordinates
    const fitPic = () => { const W = innerWidth, H = innerHeight, k = Math.max(W / SCENE.w, H / SCENE.h), iw = SCENE.w * k, ih = SCENE.h * k;
      Object.assign(pic.style, { width: iw + "px", height: ih + "px", left: (W - iw) / 2 + "px", top: (H - ih) * SCENE.posY + "px" }); };
    fitPic(); addEventListener("resize", fitPic);
    im.onload = () => { full.style.backgroundImage = `url(${SCENE.img})`; full.classList.add("fbs-ok"); s.classList.add("fbs-live"); }; im.src = SCENE.img;
    setTimeout(() => { s.classList.remove("fbs-intro"); pic.classList.add("fbs-drift"); }, 3400);
    s.addEventListener("click", e => { const b = e.target.closest("[data-lng]"); if (!b || b.dataset.lng === lang()) return; lsSet("home.lang", b.dataset.lng); sceneRedraw && sceneRedraw(); });
    seaStart(s);
  }
  const L = lang();
  s.querySelector(".fbs-stage").innerHTML = `<div class="fbs-top"><div class="fbs-brand"><b>HOME</b><small>${TX.brandSub}</small></div>
    <div class="fbs-lng"><button data-lng="zh" class="${L === "zh" ? "on" : ""}">中</button><i></i><button data-lng="en" class="${L === "en" ? "on" : ""}">EN</button></div></div>
    <div class="fbs-hero"><p class="fbs-eb">${TX.eyebrow}</p><h1>${TX.h1}</h1><p class="fbs-lead">${TX.lead}</p><div class="fbs-act">${body}</div></div>
    <div class="fbs-tags">${TX.tags}</div>`;
  document.documentElement.lang = L === "en" ? "en" : "zh-Hant";
  return s;
}
// Live sea, drawn on canvases over the photo (the photo itself never bends):
//  - glints that sparkle and drift with the water, gathered in the bright stretch,
//  - swell lines: faint highlights that roll from the horizon toward the shore, wider and faster up close,
//  - now and then a few birds gliding across the sky.
// Kept on with reduced motion: Adam asked for moving water; only the intro and the zoom stop.
let seaRaf = 0;
function seaStop() { cancelAnimationFrame(seaRaf); seaRaf = 0; }
function seaStart(sc) {
  const cv = sc.querySelector(".fbs-sea"), bv = sc.querySelector(".fbs-sky"), pic = sc.querySelector(".fbs-pic");
  const ctx = cv.getContext("2d"), btx = bv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
  const H0 = SCENE.horizon, H1 = SCENE.near, rnd = Math.random;
  let W = 0, H = 0, R = null, pts = [], swells = [], birds = [], nextBird = 2.5;
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const onPier = (x, y) => x > SCENE.pier[0] && x < SCENE.pier[2] && y > SCENE.pier[1] && y < SCENE.pier[3];
  const yAt = u => H0 + (H1 - H0) * u * u; // perspective: rows bunch up near the horizon
  function spawn(age) {
    let fx, fy, n = 0;
    do { const lane = rnd() < .55; fx = lane ? SCENE.glow[0] + (rnd() + rnd() + rnd() - 1.5) * .16 : rnd(); fy = yAt(Math.pow(rnd(), .8)); n++; }
    while (n < 40 && (!inPoly(fx, fy, SCENE.water) || onPier(fx, fy)));
    const d = (fy - H0) / (H1 - H0); // 0 at the horizon, 1 near the shore
    return { fx, fy, d, len: 1.2 + d * 7 + rnd() * 2.5, life: .5 + rnd() * 1.3, t: age * 1.5, sp: .7 + rnd() * .7,
      vx: (.002 + rnd() * .004) * (rnd() < .5 ? -1 : 1), a: (.4 + rnd() * .6) * (.55 + d * .45) * (Math.abs(fx - SCENE.glow[0]) < .14 ? 1.25 : .8) };
  }
  const fit = () => {
    W = cv.clientWidth; H = cv.clientHeight;
    for (const [c, x] of [[cv, ctx], [bv, btx]]) { c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    pts = []; const n = Math.round(Math.min(380, W * H / 3600));
    for (let i = 0; i < n; i++) pts.push(spawn(rnd()));
    swells = []; for (let i = 0; i < 26; i++) swells.push({ u: i / 26, ph: rnd() * 6.3, k: 3 + rnd() * 4 });
  };
  let mT = 0; const readR = () => { const b = pic.getBoundingClientRect(); R = { x: b.left, y: b.top, w: b.width, h: b.height }; }; readR();
  addEventListener("resize", fit); fit();
  const X = fx => R.x + fx * R.w, Y = fy => R.y + fy * R.h;
  function bird() { // a small flock enters from one side
    const dir = rnd() < .5 ? 1 : -1, y = SCENE.sky[0] + rnd() * (SCENE.sky[1] - SCENE.sky[0]), n = 1 + Math.floor(rnd() * 3), sz = 5 + rnd() * 4;
    for (let i = 0; i < n; i++) birds.push({ fx: dir > 0 ? -.03 - i * .02 : 1.03 + i * .02, fy: y + (rnd() - .5) * .03, v: dir * (.018 + rnd() * .01), sz: sz * (.8 + rnd() * .4), fl: rnd() * 6.3, fr: 6 + rnd() * 3, bob: rnd() * 6.3 });
  }
  let last = performance.now();
  const frame = now => {
    if (!cv.isConnected) return;
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    if (now - mT > 120) { readR(); mT = now; }
    ctx.clearRect(0, 0, W, H); btx.clearRect(0, 0, W, H);
    // sea only: clip to the outline of the water
    ctx.save(); ctx.beginPath(); SCENE.water.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); ctx.clip();
    { // soft sheen that breathes slowly
      const gx = X(SCENE.glow[0]), gy = Y(SCENE.glow[1]), rw = R.w * .22, pulse = .1 + .03 * Math.sin(t / 1.9);
      ctx.save(); ctx.translate(gx, gy); ctx.scale(1, .28);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rw); rg.addColorStop(0, `rgba(255,246,225,${pulse})`); rg.addColorStop(1, "rgba(255,246,225,0)");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, rw, 0, 7); ctx.fill(); ctx.restore();
    }
    // swell lines rolling toward the shore
    for (const w of swells) {
      w.u += dt * .022; if (w.u >= 1) { w.u -= 1; w.ph = rnd() * 6.3; w.k = 3 + rnd() * 4; }
      const fy = yAt(w.u), y0 = Y(fy), fade = Math.sin(Math.PI * w.u), al = .09 + .11 * w.u;
      const amp = (.6 + 3.2 * w.u) * R.h / 1000, th = (.5 + 1.8 * w.u) * R.h / 1000;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 14) { const y = y0 + Math.sin(x / W * w.k * 6.3 + w.ph + t * .35) * amp; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = `rgba(225,235,245,${al * fade})`; ctx.lineWidth = th; ctx.stroke();
    }
    // glints: sparkle while drifting sideways and a little toward the shore
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]; p.t += dt * p.sp; p.fx += p.vx * dt; p.fy += dt * .0012 * (.3 + p.d);
      if (p.t > p.life || onPier(p.fx, p.fy)) { pts[i] = spawn(0); continue; }
      const f = Math.sin(Math.PI * p.t / p.life), al = p.a * f * f, x = X(p.fx), y = Y(p.fy);
      const len = p.len * R.w / 1440, g = ctx.createLinearGradient(x - len, y, x + len, y);
      g.addColorStop(0, "rgba(255,250,235,0)"); g.addColorStop(.5, `rgba(255,250,235,${al})`); g.addColorStop(1, "rgba(255,250,235,0)");
      ctx.fillStyle = g; ctx.fillRect(x - len, y - .7, len * 2, 1.4 + len * .08);
      if (al > .55 && p.len > 6) { ctx.fillStyle = `rgba(255,255,255,${(al - .55) * 1.6})`; ctx.beginPath(); ctx.arc(x, y, 1.2, 0, 7); ctx.fill(); }
    }
    ctx.restore();
    // birds
    nextBird -= dt; if (nextBird <= 0) { bird(); nextBird = 9 + rnd() * 12; }
    btx.strokeStyle = "rgba(20,26,34,.75)"; btx.lineCap = "round";
    birds = birds.filter(b => b.fx > -.1 && b.fx < 1.1);
    for (const b of birds) {
      b.fx += b.v * dt; b.fl += dt * b.fr;
      const x = X(b.fx), y = Y(b.fy) + Math.sin(t * .8 + b.bob) * 3, s = b.sz * R.w / 1440, wing = Math.sin(b.fl) * .9;
      btx.lineWidth = Math.max(1, s * .22); btx.beginPath();
      btx.moveTo(x - s, y - wing * s * .7); btx.quadraticCurveTo(x - s * .45, y - s * .1 - wing * s * .3, x, y);
      btx.quadraticCurveTo(x + s * .45, y - s * .1 - wing * s * .3, x + s, y - wing * s * .7); btx.stroke();
    }
    seaRaf = requestAnimationFrame(frame);
  };
  seaRaf = requestAnimationFrame(frame);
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
    const g = scene(`<h2>${TX.firstTitle}</h2><p>${TX.firstSub}</p>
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
  const g = scene(`<button class="primary" data-in>${GLOGO}<span>${TX.signin}</span></button><div class="err">${msg}</div>`, () => showSignIn(msg));
  g.querySelector("[data-in]").onclick = async ev => {
    const b = ev.currentTarget; b.querySelector("span").textContent = TX.signing; b.disabled = true;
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
  const fresh = !!document.getElementById("fbScene"); // just signed in on the landing page: stay there while loading
  if (fresh) scene(`<button class="primary" disabled>${GLOGO}<span>${TX.signing}</span></button>`); else gate(`<p>${TX.signing}</p>`);
  try {
    const s = await getDoc(doc(fs, "users", user.uid, "settings", "main"));
    if (!s.exists()) await firstRun(user.uid);
  } catch (e) {
    if (e && e.code === "permission-denied") { scene(`<p>${TX.denied}</p>`); return; }
    // offline on first open: carry on with the local cache
  }
  gate(null); scene(null);
  const db = dbFor(user.uid);
  window.claude = { use: async n => (n === "db" ? db : n === "mcp" ? gcMcpObj : null) };
  window.HOME_ACCOUNT = { email: user.email, signOut: () => signOut(auth) };
  window.HOME_RESOLVE && window.HOME_RESOLVE();
  // the bridge may have been set up on another device: pick up a token from it
  if (!gcTok()) gcRefresh(true).then(t => t && gcKick());
});
