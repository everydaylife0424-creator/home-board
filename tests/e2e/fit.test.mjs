// Browser test of 配合忙碌程度 on Adam's HOME: a winter-break Tuesday after two days with nothing ticked.
// Same fake Firestore as home.test.mjs, with the clock moved into the winter timetable.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { extname, join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium, devices; try { ({ chromium, devices } = require("playwright")); } catch (_) { ({ chromium, devices } = require(require.resolve("playwright", { paths: ["/usr/lib/node_modules", "/opt/node22/lib/node_modules"] }))); }

const ROOT = new URL("../../", import.meta.url).pathname;
const DATA = JSON.parse(readFileSync(join(ROOT, "tests/fixtures/home-sample.json"), "utf8"));
const NOW = new Date("2027-01-05T09:00:00+08:00"); // Tue; 1/3 Sun and 1/4 Mon planned, nothing ticked
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png" };

function fakeDb(data) {
  return `(() => { const DATA=${JSON.stringify(data)}, L=[]; window.__writes=[];
  const col=n=>({metadata:{fromCache:false},docs:Object.keys(DATA[n]||{}).map(id=>({id,data:()=>structuredClone(DATA[n][id])}))});
  const one=p=>{ const [n,id]=p.split("/"), v=(DATA[n]||{})[id]; return {exists:v!==undefined,data:()=>v===undefined?undefined:structuredClone(v),metadata:{fromCache:false}}; };
  const fire=n=>{ for (const l of L) if (l.col===n) l.cb(col(n)); else if (l.doc&&l.doc.split("/")[0]===n) l.cb(one(l.doc)); };
  const listen=(l,f)=>{ L.push(l); setTimeout(()=>l.cb(f()),5); return ()=>L.splice(L.indexOf(l),1); };
  const db={ collection:n=>({onSnapshot:cb=>listen({col:n,cb},()=>col(n))}),
    doc:p=>({ set:async b=>{ const [n,id]=p.split("/"); (DATA[n]=DATA[n]||{})[id]=structuredClone(b); __writes.push("set "+p); setTimeout(()=>fire(n),0); },
      delete:async()=>{ const [n,id]=p.split("/"); if (DATA[n]) delete DATA[n][id]; __writes.push("delete "+p); setTimeout(()=>fire(n),0); },
      onSnapshot:cb=>listen({doc:p,cb},()=>one(p)) }) };
  window.claude={use:async n=>n==="db"?db:null}; })();`;
}
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
async function open(device, lang, data = DATA) {
  const ctx = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei", ...device });
  await ctx.route(/^https?:\/\/(?!home\.test)/, r => r.abort());
  await ctx.route("http://home.test/**", r => { let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith("/")) p += "index.html";
    const f = join(ROOT, p); if (!existsSync(f)) return r.fulfill({ status: 404, body: "" }); return r.fulfill({ status: 200, contentType: TYPES[extname(f)] || "application/octet-stream", body: readFileSync(f) }); });
  await ctx.addInitScript(fakeDb(data));
  await ctx.addInitScript(l => { localStorage.setItem("home.tab", "home"); localStorage.setItem("home.lang", l); }, lang);
  const page = await ctx.newPage(), errors = [];
  await page.clock.setFixedTime(NOW);
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("http://home.test/index.html"); await page.waitForSelector(".day", { timeout: 8000 }).catch(e => { throw new Error(e.message + " page errors: " + errors.join(" | ")); }); await page.waitForTimeout(500);
  return { ctx, page, errors };
}
const today = "2027-01-05";

test("after two missed days today's card is the minimum, and the buttons switch it", async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 1600, height: 1000 } }, "zh");
  const card = page.locator(`.day[data-day="${today}"], .day.today`).first();
  const banner = card.locator(".fit-b");
  assert.match(await banner.innerText(), /每個計畫只做一小份/);
  const small = await card.locator(".fit-min").allInnerTexts();
  assert.ok(small.some(t => /今天只做/.test(t)), JSON.stringify(small));
  await page.evaluate(() => { window.__writes.length = 0; });
  await banner.locator('[data-act=fit-set][data-v=full]').click(); await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => window.__writes), ["set days/" + today]);
  assert.match(await card.locator(".fit-b").innerText(), /照原計畫/);
  assert.equal(await card.locator("li:not(.fit-c) .fit-min").count(), 0); // nothing shrunk (catch-up rows may show)
  await card.locator('.fit-b [data-act=fit-set][data-v=""]').click(); await page.waitForTimeout(300);
  assert.match(await card.locator(".fit-b").innerText(), /一小份/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("the study page shows the record and the order, on phone and iPad, in both languages", async () => {
  for (const [dev, lang] of [[devices["iPhone 13"], "zh"], [devices["iPad Pro 11"], "en"]]) {
    const { ctx, page, errors } = await open(dev, lang);
    await page.evaluate(() => document.querySelector('[data-act=nav][data-tab="study"]').click()); await page.waitForTimeout(200);
    const c = page.locator("#s-fit");
    assert.equal(await c.count(), 1);
    assert.ok(await c.locator(".fit-log li").count() >= 2, "planned vs done rows");
    assert.equal(await c.locator(".fit-prio li").count(), 8);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, "no sideways scroll");
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

test("doing yesterday's plan keeps today normal", async () => {
  const data = structuredClone(DATA); data.days = data.days || {};
  data.days["2027-01-04"] = { date: "2027-01-04", items: [{ id: "x1", t: "📘", d: true, tc: "2027-01-04", dn: "2027-01-04" }], projects: [], review: {} };
  const { ctx, page, errors } = await open({ viewport: { width: 1600, height: 1000 } }, "zh", data);
  const t = await page.locator(".day.today .fit-b, .day[data-day='2027-01-05'] .fit-b").first().innerText().catch(() => "");
  assert.doesNotMatch(t, /最近兩次都沒做到/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("with room today, missed speaking and Japanese lessons come back one a day", async () => {
  const data = structuredClone(DATA); data.days = data.days || {};
  data.days[today] = { date: today, items: [], projects: [], review: {}, fitBy: "full" };
  const { ctx, page, errors } = await open({ viewport: { width: 1600, height: 1000 } }, "zh", data);
  const rows = await page.locator(".day.today .fit-c .t").allInnerTexts();
  assert.ok(rows.some(t => /^🗣 補 /.test(t)), JSON.stringify(rows));
  assert.ok(rows.some(t => /^🇯🇵 補 /.test(t)), JSON.stringify(rows));
  await page.evaluate(() => { window.__writes.length = 0; });
  const box = page.locator(".day.today .fit-c input[data-act=sk-toggle]").first(), d = await box.getAttribute("data-date");
  await box.click(); await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => window.__writes), ["set days/" + d]); // ticked on the old day's own date
  const after = await page.locator(".day.today .fit-c input[data-act=sk-toggle]").first().getAttribute("data-date");
  assert.ok(!after || after > d, "the next missed one moves up");
  assert.deepEqual(errors, []);
  await ctx.close();
});
