// Browser tests of the multi-user edition in trial mode (no network, data in localStorage).
// Run: npm run test:e2e   (serves the repo on a random port and drives Chromium with Playwright)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require("playwright")); } catch (_) { ({ chromium } = require(require.resolve("playwright", { paths: ["/usr/lib/node_modules", "/opt/node22/lib/node_modules"] }))); }

const ROOT = new URL("../../", import.meta.url).pathname;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg" };
let server, base, browser;
before(async () => {
  server = createServer(async (req, res) => {
    const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    try { const f = join(ROOT, p.endsWith("/") ? p + "index.html" : p); const body = await readFile(f); res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" }); res.end(body); }
    catch (_) { res.writeHead(404); res.end(); }
  }).listen(0);
  base = `http://127.0.0.1:${server.address().port}/app/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

async function open(opts = {}) {
  const ctx = await browser.newContext({ locale: "zh-TW", ...opts });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.goto(base + "board.html?demo=1");
  return { ctx, page, errors };
}
async function onboard(page, { sample = true } = {}) {
  await page.fill("#obName", "小明"); await page.click("[data-act=ob-next]");
  await page.click('[data-act=ob-pick][data-v="課業"]'); await page.click('[data-act=ob-pick][data-v="求職"]'); await page.click("[data-act=ob-next]");
  await page.click(`[data-act=ob-start][data-v=${sample ? "sample" : "blank"}]`); await page.click("[data-act=ob-done]");
  await page.waitForSelector(".page-h h1");
}
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

test("onboarding sets name, projects and sample content", async () => {
  const { ctx, page, errors } = await open();
  await page.waitForSelector(".ob");
  await onboard(page);
  assert.match(await page.textContent(".page-h h1"), /小明/);
  assert.equal(await page.locator(".tour li").count(), 4);
  assert.equal(await page.locator(".tour li.ok").count(), 1); // projects already chosen
  assert.ok(await page.locator(".day.is-today .item").count() >= 3);
  assert.ok(await page.locator(".cd li").count() >= 2);
  await page.click("[data-act=clear-sample]");
  await page.waitForFunction(() => !document.querySelector(".day.is-today .item"));
  assert.equal(await page.locator(".cd li.empty").count(), 1);
  assert.deepEqual(errors, []); await ctx.close();
});

test("quick add puts dated tasks on the board, countdown and calendar", async () => {
  const { ctx, page, errors } = await open(); await onboard(page, { sample: false });
  await page.fill("#quickIn", "明天 14:00 交報告"); await page.press("#quickIn", "Enter");
  await page.waitForSelector(".cd li:not(.empty)");
  assert.match(await page.textContent(".cd li"), /剩 1 天.*交報告.*14:00/s);
  assert.equal(await page.evaluate(() => document.activeElement.id), "quickIn"); // can keep typing
  await page.click('a[href="#board"]');
  assert.match(await page.textContent(".col-hot .tasks"), /交報告/);
  await page.click('a[href="#cal"]');
  assert.match(await page.textContent(".cal-g"), /交報告/);
  assert.deepEqual(errors, []); await ctx.close();
});

test("board: add, rename by double-click, tick, move with the menu, delete", async () => {
  const { ctx, page, errors } = await open(); await onboard(page, { sample: false });
  await page.goto(base + "board.html#board");
  await page.fill(".task-add[data-bucket=cool] input", "看電影"); await page.press(".task-add[data-bucket=cool] input", "Enter");
  const row = page.locator(".col-cool .task").first(); await row.waitFor();
  await row.locator(".txt").dblclick(); await page.keyboard.type("看兩部電影"); await page.keyboard.press("Enter");
  await page.waitForFunction(() => /看兩部電影/.test(document.querySelector(".col-cool .tasks").textContent));
  await page.locator(".col-cool .task .txt").click({ button: "right" });
  await page.click('.menu button:has-text("移到「超級逼人」")');
  await page.waitForSelector(".col-hot .task");
  await page.locator(".col-hot .task .chk").click();
  await page.waitForSelector(".col-hot .task.done");
  await page.locator(".col-hot .task .txt").click({ button: "right" });
  await page.click('.menu button:has-text("刪除")');
  await page.waitForFunction(() => !document.querySelector(".task"));
  assert.deepEqual(errors, []); await ctx.close();
});

test("day cards: add under a project, tick, and unfinished items carry to today", async () => {
  const { ctx, page, errors } = await open(); await onboard(page, { sample: false });
  // seed yesterday with one open and one finished item, then reload as if it were the next morning
  await page.evaluate(() => {
    const d = new Date(); d.setDate(d.getDate() - 1); const y = d.toISOString().slice(0, 10).replace(/T.*/, "");
    const p = n => String(n).padStart(2, "0"), k = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    const s = JSON.parse(localStorage.getItem("homepu.demo")); s.days[k] = { items: [{ id: "a1", t: "昨天沒做完", done: false }, { id: "a2", t: "昨天做完", done: true }] };
    localStorage.setItem("homepu.demo", JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector(".day.is-today");
  const todayCard = page.locator(".day.is-today");
  await todayCard.locator(".item", { hasText: "昨天沒做完" }).waitFor();
  assert.match(await todayCard.textContent(), /從 \d+\/\d+ 移來/);
  assert.match(await page.locator(".day.past").textContent(), /昨天做完/);
  await todayCard.locator("select").selectOption({ label: "課業" });
  await todayCard.locator(".day-add input").fill("讀第五章"); await todayCard.locator(".day-add input").press("Enter");
  await todayCard.locator("h4", { hasText: "課業" }).waitFor();
  await todayCard.locator(".item", { hasText: "讀第五章" }).locator(".chk").click();
  await page.waitForFunction(() => /1\/2/.test(document.querySelector(".day.is-today .prog").textContent));
  assert.deepEqual(errors, []); await ctx.close();
});

test("calendar: add a deadline on a chosen day", async () => {
  const { ctx, page, errors } = await open(); await onboard(page, { sample: false });
  await page.click('a[href="#cal"]');
  await page.click(".cell.today");
  await page.fill(".mark-f input", "期末考"); await page.click('.mark-f button[value=deadline]');
  await page.waitForSelector(".cell.today .mk-deadline");
  await page.click('a[href="#today"]');
  assert.match(await page.textContent(".cd"), /今天.*期末考/s);
  assert.deepEqual(errors, []); await ctx.close();
});

test("settings: projects, language, export, import and delete everything", async () => {
  const { ctx, page, errors } = await open({ acceptDownloads: true }); await onboard(page);
  await page.click('a[href="#settings"]');
  await page.fill("#projAdd input", "論文"); await page.press("#projAdd input", "Enter");
  await page.waitForFunction(() => document.querySelectorAll(".projs li").length === 3);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("[data-act=export]")]);
  const file = await dl.path(); const json = JSON.parse(await readFile(file, "utf8"));
  assert.equal(json.app, "home-board-multi"); assert.equal(json.data.settings.projects.length, 3); assert.ok(json.data.tasks.length >= 4);
  page.once("dialog", d => d.accept("刪除"));
  await page.click("[data-act=delete]");
  await page.waitForSelector(".bye");
  assert.equal(await page.evaluate(() => localStorage.getItem("homepu.demo")), null);
  // start again and restore from the export
  await page.goto(base + "board.html?demo=1"); await page.waitForSelector(".ob"); await onboard(page, { sample: false });
  await page.click('a[href="#settings"]');
  await page.setInputFiles("#importFile", file);
  await page.waitForFunction(() => document.querySelectorAll(".projs li").length === 3);
  await page.click('[data-act=lang][data-v=en]');
  await page.waitForSelector("text=Settings");
  assert.deepEqual(errors, []); await ctx.close();
});

test("text people type is never run as code", async () => {
  const { ctx, page, errors } = await open(); await onboard(page, { sample: false });
  await page.fill("#quickIn", '明天 <img src=x onerror="window.pwned=1">'); await page.press("#quickIn", "Enter");
  await page.waitForSelector(".cd li:not(.empty)");
  assert.equal(await page.evaluate(() => window.pwned), undefined);
  assert.match(await page.textContent(".cd"), /<img/);
  assert.deepEqual(errors, []); await ctx.close();
});

for (const [name, opts] of [["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["tablet", { viewport: { width: 820, height: 1180 }, hasTouch: true }], ["desktop", { viewport: { width: 1440, height: 900 } }]]) {
  test(`no sideways scrolling and big enough tap targets on ${name}`, async () => {
    const { ctx, page, errors } = await open(opts); await onboard(page);
    for (const p of ["today", "board", "cal", "settings"]) {
      await page.click(`a[href="#${p}"]`); await page.waitForTimeout(80);
      assert.ok(await noOverflow(page), `${p} overflows on ${name}`);
      if (opts.hasTouch) {
        const small = await page.evaluate(() => [...document.querySelectorAll("main button, main .chk, nav a")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 40 || r.width < 40); }).map(e => e.className + ":" + e.textContent.trim().slice(0, 12)));
        assert.deepEqual(small, [], `small tap targets on ${p}`);
      }
    }
    assert.deepEqual(errors, []); await ctx.close();
  });
}

test("landing and privacy pages load without errors", async () => {
  const ctx = await browser.newContext(); await ctx.route(/fonts\./, r => r.abort()); const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  for (const p of ["", "privacy.html"]) { const r = await page.goto(base + p); assert.equal(r.status(), 200); assert.ok((await page.textContent("h1")).length > 1); }
  assert.deepEqual(errors, []); await ctx.close();
});
