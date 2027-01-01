// Browser tests of Adam's own HOME (index.html) with a fake Firestore filled from tests/fixtures/home-sample.json
// (the real data's shape with every text replaced, so nothing personal is in the repo).
// Run: npm run test:e2e   (needs Playwright; CI installs it)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { extname, join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium, devices; try { ({ chromium, devices } = require("playwright")); } catch (_) { ({ chromium, devices } = require(require.resolve("playwright", { paths: ["/usr/lib/node_modules", "/opt/node22/lib/node_modules"] }))); }

const ROOT = new URL("../../", import.meta.url).pathname;
const DATA = JSON.parse(readFileSync(join(ROOT, "tests/fixtures/home-sample.json"), "utf8"));
const NOW = new Date("2026-12-24T21:00:00+08:00");
const PAGES = ["home", "cal", "review", "gym", "papers", "news", "money", "study", "notes", "toeic", "speak", "write", "japan", "certs", "break"];
const STUDY = new Set(["study", "notes", "toeic", "speak", "write", "japan", "certs", "break"]);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const DEVICES = { iphone: devices["iPhone 13"], ipad: devices["iPad Pro 11"], mac: { viewport: { width: 1600, height: 1000 } } };

// The fake db behaves like fb.js over Firestore: each listener gets the cached copy first, then the server copy,
// and every write is echoed back to the listeners twice the same way.
function fakeDb(data) {
  return `(() => {
  const DATA = ${JSON.stringify(data)}, LAT = 120, L = []; window.__writes = [];
  const col = (n, c) => ({ metadata: { fromCache: c }, docs: Object.keys(DATA[n] || {}).map(id => ({ id, data: () => structuredClone(DATA[n][id]) })) });
  const one = (p, c) => { const [n, id] = p.split("/"), v = (DATA[n] || {})[id]; return { exists: v !== undefined, data: () => v === undefined ? undefined : structuredClone(v), metadata: { fromCache: c } }; };
  const fire = (n, c) => { for (const l of L) if (l.col === n) l.cb(col(n, c)); else if (l.doc && l.doc.split("/")[0] === n) l.cb(one(l.doc, c)); };
  const echo = n => { setTimeout(() => fire(n, true), 0); setTimeout(() => fire(n, false), LAT); };
  const listen = (l, first) => { L.push(l); setTimeout(() => l.cb(first(true)), 5); setTimeout(() => l.cb(first(false)), LAT); return () => L.splice(L.indexOf(l), 1); };
  const db = {
    collection: n => ({ onSnapshot: cb => listen({ col: n, cb }, c => col(n, c)) }),
    doc: p => ({
      set: async b => { const [n, id] = p.split("/"); (DATA[n] = DATA[n] || {})[id] = structuredClone(b); __writes.push("set " + p); echo(n); },
      delete: async () => { const [n, id] = p.split("/"); if (DATA[n]) delete DATA[n][id]; __writes.push("delete " + p); echo(n); },
      onSnapshot: cb => listen({ doc: p, cb }, c => one(p, c)),
    }),
  };
  window.claude = { use: async n => n === "db" ? db : null };
})();`;
}

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(device = "mac", ls = {}, now = NOW) {
  const ctx = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei", ...DEVICES[device] });
  await ctx.route(/^https?:\/\/(?!home\.test)/, r => r.abort());
  await ctx.route("http://home.test/**", r => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith("/")) p += "index.html";
    const f = join(ROOT, p); if (!existsSync(f)) return r.fulfill({ status: 404, body: "" });
    let body = readFileSync(f);
    // count full redraws
    if (p === "/index.html") body = body.toString().replace("function render(){\n", "function render(){ window.__renders=(window.__renders||0)+1;\n");
    // let tests read the page's internals (everything runs inside one closure)
    if (p === "/index.html") { const i = body.lastIndexOf("})();\n</script>"); body = body.slice(0, i) + "window.__T={S,today,jcToday,jcLessons,jcCard,jcMode,jcProg,jcProgAll,jcMine,JC,tvToday,tvWord,tvMode,tvProg,tcDocs,erSrs,qkParse,qkRead,qkPhrase,gcTodoWant,marksByDate,allTasks,task};\n" + body.slice(i); }
    return r.fulfill({ status: 200, contentType: TYPES[extname(f)] || "application/octet-stream", body });
  });
  await ctx.addInitScript(fakeDb(DATA));
  await ctx.addInitScript(ls => { for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v); }, { "home.tab": "home", ...ls });
  const page = await ctx.newPage(); const errors = [];
  await page.clock.setFixedTime(now);
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text()) && errors.push(m.text()));
  await page.goto("http://home.test/index.html");
  await page.waitForSelector(".day");
  await page.waitForTimeout(600);
  return { ctx, page, errors };
}
async function go(page, tab) {
  if (STUDY.has(tab) && tab !== "study") await go(page, "study");
  // pages tucked away (記帳 and 文獻 by default) sit under「收起來的頁面」: open that first
  if (await page.evaluate(t => !document.querySelector(`[data-act=nav][data-tab="${t}"]`), tab)) { await page.evaluate(() => document.querySelector("[data-act=pg-hid]")?.click()); await page.waitForTimeout(100); }
  await page.evaluate(t => { const b = document.querySelector(`[data-act=nav][data-tab="${t}"]`); if (!b) throw new Error("no nav button for " + t); b.click(); }, tab);
  await page.waitForTimeout(150);
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("opens with few redraws and no errors", async () => {
  const { ctx, page, errors } = await open("iphone");
  const n = await page.evaluate(() => window.__renders);
  assert.ok(n <= 8, `opening HOME redrew the page ${n} times (each snapshot used to redraw everything)`);
  assert.ok(await page.locator(".day").count() >= 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("ticking a day item saves once and redraws at most twice", async () => {
  const { ctx, page, errors } = await open("mac");
  const box = page.locator(".day.today input[type=checkbox]").first();
  if (await box.count()) {
    await page.evaluate(() => { window.__renders = 0; window.__writes.length = 0; });
    await box.click(); await page.waitForTimeout(500);
    const w = await page.evaluate(() => window.__writes);
    assert.ok(w.length >= 1 && w.every(x => /^set days\//.test(x)), JSON.stringify(w));
    const n = await page.evaluate(() => window.__renders);
    assert.ok(n <= 2, `one tick redrew the page ${n} times`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("phones load the small wallpaper copy", async () => {
  const { ctx, page } = await open("iphone");
  await page.waitForFunction(() => document.getElementById("heroImg").currentSrc, null, { timeout: 5000 }).catch(() => {});
  const src = await page.evaluate(() => document.getElementById("heroImg").currentSrc);
  assert.match(src, /bg\/r\/\d+-1200\.jpg$/);
  await ctx.close();
});

for (const device of Object.keys(DEVICES)) for (const lang of ["zh", "en"]) {
  test(`every page opens on ${device} (${lang}) without errors, writes or sideways scrolling`, async () => {
    const { ctx, page, errors } = await open(device, { "home.lang": lang });
    await page.evaluate(() => { window.__writes.length = 0; });
    const bad = [];
    for (const tab of PAGES) {
      await go(page, tab);
      const o = await overflow(page); if (o > 1) bad.push(`${tab} +${o}px`);
    }
    assert.deepEqual(bad, [], "pages wider than the screen");
    assert.deepEqual(await page.evaluate(() => window.__writes), [], "just looking at pages must not change data");
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test("快速加入: a span of days (1/5~1/7) goes to the countdown, both calendars and the board as one item", async () => {
  const { ctx, page, errors } = await open("mac");
  const p = await page.evaluate(() => { const q = s => { const r = window.__T.qkParse(s); return [r.date, r.until, r.time, r.end, r.title]; };
    return { a: q("1/5~1/7 日本旅行"), b: q("1/5-7 期末考"), c: q("1月5日到1月7日 研習（帶筆電）"), d: q("12/30~1/2 跨年"), e: q("1/5 9:00-17:00 營隊"),
      f: q("1/5~1/7 9:00-17:00 營隊"), g: q("2027/1/5~2027/1/7 研討會"), h: q("1/5 3-5pm 會議"), i: q("1/7~1/5 反了"), j: q("12/7 19:00 EMBA餐聚") }; });
  assert.deepEqual(p.a, ["2027-01-05", "2027-01-07", null, null, "日本旅行"]);
  assert.deepEqual(p.b, ["2027-01-05", "2027-01-07", null, null, "期末考"]);
  assert.deepEqual(p.c.slice(0, 2), ["2027-01-05", "2027-01-07"]);
  assert.deepEqual(p.d.slice(0, 2), ["2026-12-30", "2027-01-02"]);
  assert.deepEqual(p.e, ["2027-01-05", null, "09:00", "17:00", "營隊"]);
  assert.deepEqual(p.f, ["2027-01-05", "2027-01-07", "09:00", "17:00", "營隊"]);
  assert.deepEqual(p.g.slice(0, 2), ["2027-01-05", "2027-01-07"]);
  assert.equal(p.h[1], null);
  assert.equal(p.j[1], null); assert.equal(p.j[4], "EMBA餐聚");
  assert.equal(await page.evaluate(() => window.__T.qkParse("12/7 日本旅行").title), "日本旅行"); // a title starting with 日 keeps it
  // add one through the card, with the end-date picker
  await page.fill("#cd-t", "1/5 日本旅行（東京）"); await page.fill("#cd-u", "2027-01-07"); await page.waitForTimeout(100);
  assert.match(await page.textContent("#cd-pv"), /1\/5.*1\/7.*共 3 天/);
  await page.click(".cd-add button[type=submit]"); await page.waitForTimeout(400);
  const r = await page.evaluate(() => { const T = window.__T, t = T.allTasks().find(x => x.title === "日本旅行"); const g = Object.values(T.gcTodoWant()).find(w => /日本旅行/.test(w.s));
    const mk = T.marksByDate(T.allTasks()); return { t, g, days: ["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"].map(d => (mk[d] || []).some(x => x.task === t.id)), phrase: T.qkPhrase(t),
      row: [...document.querySelectorAll(".cd-list li")].map(li => li.textContent).find(x => /日本旅行/.test(x)) }; });
  assert.equal(r.t.due, "2027-01-05"); assert.equal(r.t.until, "2027-01-07"); assert.equal(r.t.note, "東京");
  assert.equal(r.g.q.until, "2027-01-07");
  assert.deepEqual(r.days, [true, true, true, false]);
  assert.equal(r.phrase, "1/5~1/7 日本旅行（東京）");
  assert.match(r.row, /1\/5.*1\/7/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("dark theme and every style open the home page cleanly", async () => {
  for (const style of ["default", "atelier", "walnut", "oak", "hinoki", "teak", "charred", "birch"]) {
    const { ctx, page, errors } = await open("ipad", { "home.style": style, "home.theme": "dark" });
    assert.ok(await overflow(page) <= 1, style);
    assert.deepEqual(errors, [], style);
    await ctx.close();
  }
});

test("日文單字卡: kana unlock with the plan, typed answers, relearning, look-alike drill, mistakes log, own words", async () => {
  const { ctx, page, errors } = await open("mac", {}, new Date("2026-12-28T10:00:00+08:00"));
  await go(page, "japan");
  assert.ok(await page.locator("#jc").count(), "flashcard block on the Japanese page");
  const k = await page.evaluate(() => { const k = __T.jcToday(__T.today()); return { due: k.due.length, fresh: k.fresh.length, open: __T.jcLessons(__T.today()) }; });
  assert.ok(k.open >= 1 && k.fresh >= 25, JSON.stringify(k));
  await page.evaluate(() => document.querySelector('#jc [data-act="jc-start"]').click()); await page.waitForTimeout(80);
  let missed = null, sawPair = false, sawRe = false;
  for (let step = 0; step < 400; step++) {
    const st = await page.evaluate(() => { const R = __T.S.jc, it = R && R.q[R.i]; if (!it) return null; const c = __T.jcCard(it.id); return { k: it.k, id: it.id, kana: c.k, r: c.r, sc: c.sc, mode: __T.jcMode(it, c), res: !!R.res, look: c.k ? __T.JC.lookAlikes(c.k) : [] }; });
    if (!st) break;
    if (st.k === "pair") sawPair = true; if (st.k === "re") sawRe = true;
    if (st.res) { await page.evaluate(() => document.querySelector("#jc-run .jc-def").click()); }
    else if (st.k === "intro") await page.evaluate(() => document.querySelector('[data-act="jc-intro"]').click());
    else if (st.mode === "read") {
      let ans = st.r;
      if (!missed && st.k === "test" && st.look.length) { const o = await page.evaluate(k => __T.JC.KANA.find(x => x.k === k).r, st.look[0]); ans = o; missed = { id: st.id, mix: st.look[0] }; }
      await page.fill("#jc-run input.jc-in", ans); await page.press("#jc-run input.jc-in", "Enter");
    } else if (st.mode === "listen" || st.mode === "pair") await page.evaluate(k => document.querySelector(`[data-act="jc-pick"][data-k="${k}"]`).click(), st.kana);
    else await page.evaluate(() => document.querySelector('[data-act="jc-show"]')?.click());
    await page.waitForTimeout(15);
  }
  assert.ok(missed, "made one look-alike mistake on purpose");
  assert.ok(sawPair && sawRe, "a miss brings a look-alike drill and a relearn in the same session");
  assert.match(await page.locator("#jc").innerText(), /這輪練完了/);
  await page.waitForTimeout(900);
  const w = await page.evaluate(() => window.__writes.join(" "));
  assert.match(w, /set jpc\/prog/); assert.match(w, /set jpc\/err/); assert.match(w, /set jpc\/stats/);
  const p = await page.evaluate(id => __T.jcProg(id), missed.id);
  assert.equal(p.due, "2026-12-29", "a missed card is due tomorrow"); assert.equal(p.lapse, 1);
  const good = await page.evaluate(() => Object.values(__T.jcProgAll()).filter(x => x.lapse === 0).map(x => x.due));
  assert.ok(good.length >= 25 && good.every(d => d > "2026-12-28"), "right answers move the card to a later day");
  await page.evaluate(() => document.querySelector('[data-act="jc-quit"]').click()); await page.waitForTimeout(80);
  if (process.env.SHOT) { await page.evaluate(() => { document.querySelector('details[data-jc="err"]').open = true; }); await page.locator("#jc").screenshot({ path: "/tmp/claude-0/jc-mac.png" }); }
  await page.evaluate(() => { document.querySelector('details[data-jc="err"]').open = true; });
  const err = await page.locator('details[data-jc="err"]').innerText();
  assert.ok(err.includes(missed.mix), "the mistakes log shows what it was mixed up with");
  // own words
  await page.evaluate(() => { document.querySelector('details[data-jc="mine"]').open = true; });
  await page.fill('.jc-add input[name=tag]', "第 1 課");
  await page.fill('.jc-add textarea', "先生｜せんせい｜老師\nがくせい｜學生\n亂寫一行");
  await page.evaluate(() => document.querySelector('.jc-add button[type=submit]').click()); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => __T.jcMine().length), 2);
  assert.equal(await page.evaluate(() => __T.jcToday(__T.today()).fresh.filter(c => c.deck === "mine").length), 2);
  // production check accepts kana or romaji, either spelling
  assert.ok(await page.evaluate(() => __T.JC.readOk("せんせい", "sensei") && __T.JC.readOk("せんせい", "センセイ") && !__T.JC.readOk("せんせい", "sense")));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("日文單字卡 fits a phone and shows on today's card", async () => {
  const { ctx, page, errors } = await open("iphone", {}, new Date("2026-12-28T10:00:00+08:00"));
  assert.ok(await page.locator('.day.today [data-act="jc-start"]').count() || await page.locator('[data-act="jc-start"]').count(), "a start row on the home page");
  await go(page, "japan");
  await page.evaluate(() => document.querySelector('#jc [data-act="jc-start"]').click()); await page.waitForTimeout(100);
  await page.evaluate(() => document.querySelector('[data-act="jc-intro"]').click()); await page.waitForTimeout(100);
  for (let i = 0; i < 6; i++) { const t = await page.evaluate(() => { const R = __T.S.jc, it = R.q[R.i]; return it.k; }); if (t !== "intro") break; await page.evaluate(() => document.querySelector('[data-act="jc-intro"]').click()); await page.waitForTimeout(60); }
  if (await page.locator("#jc-run input.jc-in").count()) { await page.fill("#jc-run input.jc-in", "zzz"); await page.press("#jc-run input.jc-in", "Enter"); await page.waitForTimeout(100); }
  assert.ok(await overflow(page) <= 1, "no sideways scroll");
  if (process.env.SHOT) await page.locator("#jc").screenshot({ path: "/tmp/claude-0/jc-phone.png" });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("多益: word cards from the daily sets, error review asks how sure, retries misses and reshuffles options", async () => {
  const { ctx, page, errors } = await open("mac", {}, new Date("2026-12-28T10:00:00+08:00"));
  await go(page, "toeic");
  assert.ok(await page.locator("#tv").count(), "word cards on the TOEIC page");
  const n0 = await page.evaluate(() => __T.tvToday(__T.today()).fresh.length); assert.equal(n0, 30, "30 new words a day");
  if (process.env.SHOT) await page.locator("#tv").screenshot({ path: "/tmp/claude-0/tv-0.png" });
  await page.evaluate(() => document.querySelector('[data-act="tv-start"]').click()); await page.waitForTimeout(80);
  if (process.env.SHOT) await page.locator("#tv").screenshot({ path: "/tmp/claude-0/tv-1.png" });
  let miss = false;
  for (let step = 0; step < 200; step++) {
    const st = await page.evaluate(() => { const R = __T.S.tv, it = R && R.q[R.i]; if (!it) return null; const w = __T.tvWord(it.id); return { k: it.k, zh: w.zh, mode: __T.tvMode(it, (__T.tvProg().p || {})[w.k]), res: !!R.res }; });
    if (!st) break;
    if (st.res) await page.evaluate(() => document.querySelector("#tv-run .jc-def").click());
    else if (st.mode === "mcq") { const pick = !miss && st.k === "test" ? await page.evaluate(zh => [...document.querySelectorAll('[data-act="tv-pick"]')].find(b => b.dataset.k !== zh).dataset.k, st.zh) : st.zh; if (pick !== st.zh) miss = true; await page.evaluate(k => [...document.querySelectorAll('[data-act="tv-pick"]')].find(b => b.dataset.k === k).click(), pick); }
    else await page.evaluate(() => document.querySelector('[data-act="tv-show"]').click());
    await page.waitForTimeout(10);
  }
  await page.waitForTimeout(700);
  const w = await page.evaluate(() => window.__writes.join(" "));
  assert.match(w, /set toeic\/vw_prog/); assert.match(w, /set toeic\/vw_err/);
  await page.evaluate(() => document.querySelector('[data-act="tv-quit"]').click()); await page.waitForTimeout(80);
  // error review
  const due = await page.evaluate(() => document.querySelectorAll('#er input[data-act="er-pick"]').length); assert.ok(due >= 4, "due errors shown");
  const first = await page.evaluate(() => { const e = __T.tcDocs("err").find(x => document.querySelector(`#er input[data-act="er-pick"][data-id="${x.id}"]`)); return { id: e.id, a: e.qd.a }; });
  await page.evaluate(({ id, a }) => { const el = document.querySelector(`#er input[data-act="er-pick"][data-id="${id}"][value="${a}"]`); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); }, first); await page.waitForTimeout(80);
  assert.ok(await page.locator(`[data-act="er-conf"][data-id="${first.id}"]`).count(), "a right answer asks how sure");
  await page.evaluate(id => document.querySelector(`[data-act="er-conf"][data-id="${id}"][data-g="2"]`).click(), first.id); await page.waitForTimeout(80);
  const s1 = await page.evaluate(id => __T.erSrs(__T.tcDocs("err").find(x => x.id === id)), first.id);
  assert.ok(s1.next > "2026-12-28" && s1.step >= 1);
  const second = await page.evaluate(id => { const e = __T.tcDocs("err").find(x => x.id !== id && document.querySelector(`#er input[data-act="er-pick"][data-id="${x.id}"]`)); return { id: e.id, a: e.qd.a, n: e.qd.opts.length }; }, first.id);
  await page.evaluate(({ id, a, n }) => { const el = document.querySelector(`#er input[data-act="er-pick"][data-id="${id}"][value="${(a + 1) % n}"]`); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); }, second); await page.waitForTimeout(80);
  const s2 = await page.evaluate(id => __T.erSrs(__T.tcDocs("err").find(x => x.id === id)), second.id);
  assert.equal(s2.next, "2026-12-29", "a miss is back tomorrow");
  assert.ok(await page.locator(`.er-again input[data-act="er-repick"][data-id="${second.id}"]`).count(), "and asked again at the bottom today");
  if (process.env.SHOT) await page.locator("#er").screenshot({ path: "/tmp/claude-0/er.png" });
  assert.ok(await page.locator(`input[data-act="er-note"][data-id="${second.id}"]`).count(), "with a box for why it was missed");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("寫作: Tue/Thu is a Chinese journal (private unless shared), the English redo moves into Monday's warm-up", async () => {
  const { ctx, page, errors } = await open("mac", { "home.tab": "home" }, new Date("2026-12-29T21:00:00+08:00"));
  const day = await page.evaluate(() => document.querySelector(".day.today").textContent);
  assert.match(day, /中文記事\s*10 分/, "the day card shows a short journal row");
  await go(page, "write");
  assert.ok(await page.locator("#wrc .jr-ta").count(), "today's journal box");
  await page.evaluate(() => { window.__writes.length = 0; const t = document.querySelector("#wrc .jr-ta"); t.value = "今天下午的光很好。"; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(500);
  const doc = await page.evaluate(() => __T.S.speak["jr_2026-12-29"]);
  assert.equal(doc.text, "今天下午的光很好。"); assert.ok(!doc.share, "not shared with Claude by default");
  await page.evaluate(() => { const c = document.querySelector('#wrc [data-act="jr-share"]'); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForTimeout(500);
  assert.equal((await page.evaluate(() => __T.S.speak["jr_2026-12-29"])).share, true);
  await page.evaluate(() => { const d = __T.S.speak["jr_2026-12-29"]; __T.S.speak["jr_2026-12-29"] = { ...d, fb: { line: "今天下午的光很好。", note: "光寫得很輕。", rh: [{ was: "很好", now: "斜斜地鋪在桌上", why: "用畫面代替形容詞" }] } }; document.querySelector('[data-act="wr-day"][data-date="2026-12-29"]').click(); });
  await page.waitForTimeout(200);
  assert.match(await page.locator("#wrc .jr-fb").textContent(), /修辭建議.*斜斜地鋪在桌上/);
  assert.equal(await overflow(page), 0);
  if (process.env.SHOT) await page.locator("#wrc").screenshot({ path: "/tmp/claude-0/jr.png" });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("gym weights show both lb and kg without widening the history table", async () => {
  for (const dev of ["mac", "iphone"]) {
    const { ctx, page, errors } = await open(dev, { "home.lang": "zh" });
    await go(page, "gym");
    const sum = page.locator("[data-act=gym-open]").first(); await sum.click(); await page.waitForTimeout(200);
    const chip = await page.locator(".ex-target").first().textContent();
    assert.match(chip, /≈ [\d.]+ (lb|kg)/, `summary chip has no converted weight: ${chip}`);
    // every exercise puts its sets · weight chip on its own line under the name (Adam's ask, 2027-01-01)
    const below = await page.evaluate(() => [...document.querySelectorAll(".ex-sum")].filter(b => b.querySelector(".ex-target")).every(b => b.querySelector(".ex-target").getBoundingClientRect().top >= b.querySelector(".ex-name").getBoundingClientRect().bottom - 1));
    assert.ok(below, dev + ": a sets/weight chip sits beside its exercise name");
    const alt = await page.locator(".gl-alt").allTextContents();
    assert.ok(alt.length && alt.every(t => /^(kg )?≈ [\d./\-]+ (lb|kg)$/.test(t)), JSON.stringify(alt));
    // the converted line stays inside its weight cell (the ✕ column's 44px tap target is a separate, older squeeze on phones)
    const wide = await page.evaluate(() => [...document.querySelectorAll(".gl-alt")].some(a => a.getBoundingClientRect().right > a.closest("td").getBoundingClientRect().right + 0.5));
    assert.equal(wide, false, dev + ": converted weight spills out of its cell");
    assert.ok(await overflow(page) <= 0);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/gym-${dev}.png`, fullPage: false });
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test("phone: the 編輯 button opens an exercise's menu; a still long-press neither opens it nor reorders", async () => {
  const { ctx, page, errors } = await open("iphone", { "home.lang": "zh" });
  await go(page, "gym");
  const order = () => page.evaluate(() => [...document.querySelectorAll("li[data-lpx] .ex-name")].map(n => n.textContent).join("|"));
  const before = await order();
  const touch = (type, x, y) => page.evaluate(([type, x, y]) => { const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 7, isPrimary: true, button: 0, clientX: x, clientY: y })); }, [type, x, y]);
  const name = page.locator("li[data-lpx] .ex-name").first(); await name.scrollIntoViewIfNeeded();
  const b = await name.boundingBox(), x = b.x + 20, y = b.y + b.height / 2;
  await touch("pointerdown", x, y); await page.waitForTimeout(600); await touch("pointerup", x, y); await page.waitForTimeout(150);
  assert.equal(await page.locator('[data-act="ex-ren-go"]').count(), 0, "a still long-press opened the menu");
  assert.equal(await order(), before, "a still long-press reordered the exercises");
  const btn = page.locator("li[data-lpx] .ex-menu").first(); assert.ok(await btn.isVisible(), "no 編輯 button on the phone");
  const bb = await btn.boundingBox(), nb = await name.boundingBox(); assert.ok(bb.height >= 44 && bb.x >= nb.x + nb.width - 1, "編輯 button too small or over the name");
  await page.waitForTimeout(350); await btn.click(); await page.waitForTimeout(150);
  assert.ok(await page.locator('[data-act="ex-ren-go"]').count(), "編輯 did not open the exercise menu");
  assert.equal(await overflow(page), 0);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/gym-edit.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("assisted machine: volume uses bodyweight − assist", async () => {
  const { ctx, page, errors } = await open("mac", { "home.lang": "zh" });
  await go(page, "gym");
  const bw = page.locator("[data-act=gym-bw]"); await bw.fill("75"); await bw.dispatchEvent("change"); await page.waitForTimeout(400);
  const sum = page.locator("li[data-lpx] .ex-sum").first(); await sum.click({ button: "right" }); await page.waitForTimeout(150);
  await page.locator('[data-act="ex-assist"]').click(); await page.waitForTimeout(400);
  const tag = await page.locator("li[data-lpx] .ex-as").first().textContent();
  const w = await page.locator("li[data-lpx] .ex-target").first().textContent();
  const kg = parseFloat((w.match(/([\d.]+)\s*kg/) || w.match(/([\d.]+)/))[1]), isLb = /^\S+\s·\s[\d.]+\s*lb/.test(w);
  const expect = Math.round((75 - (isLb ? parseFloat(w.match(/([\d.]+)\s*lb/)[1]) * 0.45359237 : kg)) * 10) / 10;
  assert.match(tag, /輔助 · 實際 [\d.]+ kg/, tag);
  assert.ok(Math.abs(parseFloat(tag.match(/實際 ([\d.]+)/)[1]) - Math.max(0, expect)) < 0.2, `${tag} vs ${w}`);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/gym-assist.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
});
