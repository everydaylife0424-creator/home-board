import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "../../lib/fit.js";

/* a winter-break weekday as the 寒假課表 page plans it (wbBlocks "wk"), with each plan's minimum version */
const WK = () => [
  { key: "tcL", plan: "toeic", min: 20, kind: "practice", t: "🎧 通勤聽力" },
  { key: "jpA", plan: "japan", min: 30, kind: "practice", t: "Anki", minV: { min: 15, t: "Anki 到期卡" } },
  { key: "jpN", plan: "japan", min: 60, kind: "seq", t: "新課" },
  { key: "jpP", plan: "japan", min: 45, kind: "practice", t: "練習" },
  { key: "cf", plan: "certs", min: 20, kind: "seq", t: "金常道", minV: { min: 10, t: "重做昨天錯的題" } },
  { key: "tcM", plan: "toeic", min: 20, kind: "practice", t: "✏️ 單字", minV: { min: 15, t: "單字 20 個或 Part 5 10 題" } },
  { key: "sk", plan: "speak", min: 25, kind: "seq", t: "口說稿", minV: { min: 10, t: "跟音檔唸一次" } },
  { key: "cm", plan: "consult", min: 5, kind: "practice", t: "算數" },
  { key: "wr", plan: "write", min: 30, kind: "seq", t: "寫作" },
  { key: "jpL", plan: "japan", min: 30, kind: "practice", t: "聽力" },
  { key: "tcE", plan: "toeic", min: 20, kind: "practice", t: "🌙 聽寫", minV: { min: 15, t: "單字 20 個或 Part 5 10 題" } },
  { key: "news", plan: "news", min: 15, kind: "practice", t: "財經新聞", minV: { min: 5, t: "看 3 則標題" } },
];
const sum = bs => bs.reduce((s, b) => s + (b.v === "skip" ? 0 : b.v === "min" ? b.minV.min : b.min), 0);
const v = (r, key) => r.blocks.find(b => b.key === key).v;

test("the budget comes from what you finished, not what you planned", () => {
  const log = {};
  assert.equal(F.capacity(log, "2027-01-08"), null); // no history: keep the plan as written
  log["2027-01-05"] = { pm: 300, dm: 120, mode: "full" }; // Tue
  log["2027-01-06"] = { pm: 300, dm: 200, mode: "full" }; // Wed
  log["2027-01-02"] = { pm: 400, dm: 400, mode: "full" }; // Sat: weekend, not used for a Friday
  assert.equal(F.capacity(log, "2027-01-08"), null); // only 2 weekday samples
  log["2027-01-07"] = { pm: 300, dm: 150, mode: "full" };
  assert.equal(F.capacity(log, "2027-01-08"), 150); // median of 120, 150, 200
  const b = F.budget(log, "2027-01-08");
  assert.deepEqual([b.m, b.why], [173, "log"]); // 150 + 15%
  assert.equal(F.budget(log, "2027-01-08", { free: 90 }).m, 90); // calendar leaves 90 min: that wins
});

test("one missed day changes nothing, two switch to the minimum", () => {
  const log = { "2026-11-16": { pm: 115, dm: 115 }, "2026-11-17": { pm: 115, dm: 115 }, "2026-11-18": { pm: 115, dm: 0 } };
  assert.equal(F.budget(log, "2026-11-19").mode, "fit");
  log["2026-11-19"] = { pm: 115, dm: 0 };
  assert.deepEqual(F.budget(log, "2026-11-20"), { m: 0, mode: "min", why: "missed" });
  log["2026-11-20"] = { pm: 25, dm: 15, mode: "min" }; // did the small version
  assert.notEqual(F.budget(log, "2026-11-21").mode, "min");
  log["2026-11-20b"] = null;
  assert.equal(F.missRun({ "2026-11-18": { pm: 0, dm: 0 }, "2026-11-19": { pm: 50, dm: 0, mode: "off" } }, "2026-11-20"), 0); // paused / empty days don't count
});

test("coming back after a minimum day ramps up 60% → 80% → normal", () => {
  const log = {};
  for (let d = "2027-01-04"; d <= "2027-01-08"; d = F.addDays(d, 1)) log[d] = { pm: 300, dm: 250, mode: "full" };
  log["2027-01-11"] = { pm: 70, dm: 70, mode: "min" };
  assert.deepEqual([F.budget(log, "2027-01-12").m, F.budget(log, "2027-01-12").why], [180, "ramp"]);
  log["2027-01-12"] = { pm: 180, dm: 180, mode: "full" };
  assert.equal(F.budget(log, "2027-01-13").m, 240);
  log["2027-01-13"] = { pm: 240, dm: 240, mode: "full" };
  assert.equal(F.budget(log, "2027-01-14").why, "log");
});

test("a tight day shrinks the lowest-priority plans first and keeps TOEIC", () => {
  const r = F.fitDay(WK(), { m: 150, mode: "fit" });
  assert.equal(r.pm, 320);
  assert.ok(r.fm <= 150, `fits: ${r.fm}`);
  assert.equal(v(r, "cm"), "skip"); // consulting goes first
  assert.equal(v(r, "sk"), "min"); // speaking becomes read-aloud once
  assert.equal(v(r, "tcE"), "full"); // TOEIC evening untouched at 150
  assert.notEqual(v(r, "jpA"), "skip"); // the Anki chain survives
  const r2 = F.fitDay(WK(), { m: 60, mode: "fit" });
  assert.ok(r2.fm <= 60, `fits: ${r2.fm}`);
  assert.ok(r2.blocks.some(b => b.plan === "toeic" && b.v !== "skip"), "TOEIC always keeps one block");
  const full = F.fitDay(WK(), { m: Infinity, mode: "fit" });
  assert.equal(full.mode, "full"); assert.equal(full.fm, 320);
});

test("minimum mode: one small block per plan, fixed dates untouched", () => {
  const bs = [...WK(), { key: "exam", plan: "toeic", min: 120, kind: "anchor", t: "多益考試" }];
  const r = F.fitDay(bs, { m: 0, mode: "min", why: "busy" });
  assert.equal(v(r, "exam"), "full");
  assert.deepEqual(r.blocks.filter(b => b.v === "min").map(b => b.plan).sort(), ["certs", "japan", "news", "speak", "toeic"]);
  assert.equal(r.fm - 120, 15 + 15 + 10 + 10 + 5); // 55 minutes besides the exam
});

test("freezing a day records the fitted plan and what got done", () => {
  const r = F.fitDay(WK(), { m: 0, mode: "min" });
  assert.deepEqual(F.freeze(r, ["tcM", "jpA", "sk"]), { pm: 55, dm: 40, mode: "min", full: 320 });
  assert.deepEqual(F.freeze(r, ["jpN"]), { pm: 55, dm: 0, mode: "min", full: 320 }); // skipped blocks don't count
});

test("missed lessons slip forward, spread evenly, and the end date stays", () => {
  const days = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"];
  const units = ["2026-12-21", "2026-12-22", "2026-12-23", ...days].map((d, i) => ({ id: "L" + (i + 1), date: d }));
  const on = F.slip(units, new Set(["L1", "L2", "L3"]), days);
  assert.deepEqual([on.behind, on.moved.length], [0, 0]); // on schedule: nothing moves
  const r = F.slip(units, new Set(["L1"]), days); // missed 12/22 and 12/23
  assert.equal(r.behind, 2);
  assert.deepEqual(Object.values(r.plan).map(x => x.length), [1, 1, 2, 1, 2]); // 7 units in 5 days: the first day back stays normal, never 3 in one day
  assert.deepEqual(Object.values(r.plan).flat(), ["L2", "L3", "L4", "L5", "L6", "L7", "L8"]); // order kept
  const many = units.map((u, i) => ({ ...u, opt: i === 7 }));
  const r2 = F.slip(many, new Set(), days.slice(0, 3)); // 8 units, 3 days -> max 6
  assert.deepEqual(r2.over.map(u => u.id), ["L8", "L7"]); // optional first, then the last ones
  assert.equal(Object.values(r2.plan).flat().length, 6);
});

test("a missed full mock moves to a free day in its window, never past it", () => {
  assert.equal(F.moveSoft("2027-01-09", ["2027-01-10", "2027-01-11"], []), "2027-01-10");
  assert.equal(F.moveSoft("2027-01-09", ["2027-01-10", "2027-01-16"], ["2027-01-10"]), null); // 1/16 is 7 days later and is the next mock
  assert.equal(F.carries("practice"), false); assert.equal(F.carries("seq"), true);
});

/* what November would have looked like: TOEIC + speaking from 11/16, done 11/16–11/17, then nothing */
test("November replay: the plan shrinks instead of being dropped", () => {
  const day = () => [
    { key: "tc", plan: "toeic", min: 90, kind: "practice", minV: { min: 15, t: "單字 20 個" } },
    { key: "sk", plan: "speak", min: 25, kind: "seq", minV: { min: 10, t: "唸一次" } },
  ];
  const did = { "2026-11-16": ["tc", "sk"], "2026-11-17": ["tc", "sk"] }, log = {}, seen = [];
  for (let d = "2026-11-16"; d <= "2026-11-24"; d = F.addDays(d, 1)) {
    const r = F.fitDay(day(), F.budget(log, d));
    seen.push([d.slice(5), r.mode, r.fm]);
    log[d] = F.freeze(r, did[d] || (d >= "2026-11-20" ? ["tc"] : [])); // from 11/20 he does the small TOEIC block
  }
  assert.deepEqual(seen.slice(0, 5), [["11-16", "full", 115], ["11-17", "full", 115], ["11-18", "full", 115], ["11-19", "full", 115], ["11-20", "min", 25]]);
  assert.ok(seen.slice(5).every(([, m]) => m !== "min"), "doing the small version keeps him out of minimum mode");
  assert.ok(seen[5][2] < 115, "and the next days ramp back up instead of jumping to the full plan");
});

test("minimum days don't drag the budget down afterwards", () => {
  const log = {};
  for (let d = "2027-01-04"; d <= "2027-01-08"; d = F.addDays(d, 1)) log[d] = { pm: 300, dm: 200, mode: "full", full: 300 };
  for (let d = "2027-01-11"; d <= "2027-01-13"; d = F.addDays(d, 1)) log[d] = { pm: 55, dm: 55, mode: "min", full: 300 };
  assert.equal(F.budget(log, "2027-01-14").m, 180); // ramp: 60% of the real plan, not 115% of 55
  log["2027-01-14"] = { pm: 180, dm: 180, mode: "full", full: 300 };
  log["2027-01-15"] = { pm: 240, dm: 240, mode: "full", full: 300 };
  assert.equal(F.capacity(log, "2027-01-18"), 200); // the min days are left out
  assert.equal(F.budget({ "2027-01-11": { pm: 55, dm: 55, mode: "min" } }, "2027-01-12", { load: 300 }).m, 180); // only min days so far: scale from today's plan
  assert.equal(F.budget({ "2027-01-11": { pm: 300, dm: 0 }, "2027-01-12": { pm: 300, dm: 30 }, "2027-01-13": { pm: 300, dm: 0 }, "2027-01-14": { pm: 300, dm: 0 }, "2027-01-08": { pm: 300, dm: 30 } }, "2027-01-15").why, "missed");
  assert.deepEqual(F.budget({ "2027-01-08": { pm: 300, dm: 0 }, "2027-01-11": { pm: 300, dm: 10 }, "2027-01-12": { pm: 300, dm: 0 }, "2027-01-13": { pm: 300, dm: 10 }, "2027-01-14": { pm: 300, dm: 0 } }, "2027-01-15"), { m: 0, mode: "min", why: "low" }); // median 0 without two misses in a row
});
