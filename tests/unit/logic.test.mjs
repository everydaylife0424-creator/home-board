import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../../app/js/logic.js";

const T = "2026-12-24";

test("date helpers", () => {
  assert.equal(L.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(L.addDays("2027-03-01", -1), "2027-02-28");
  assert.equal(L.diffDays("2026-12-24", "2027-01-03"), 10);
  assert.ok(L.isYmd("2027-02-28")); assert.ok(!L.isYmd("2027-02-30")); assert.ok(!L.isYmd("12/7"));
});

test("quick add reads dates, times and titles", () => {
  assert.deepEqual(L.parseQuick("12/31 19:00 跨年聚餐", T), { title: "跨年聚餐", due: "2026-12-31", time: "19:00" });
  assert.deepEqual(L.parseQuick("交報告 1/5", T), { title: "交報告", due: "2027-01-05", time: null }); // next year
  assert.deepEqual(L.parseQuick("12月30日 期末考", T), { title: "期末考", due: "2026-12-30", time: null });
  assert.deepEqual(L.parseQuick("2027/3/1 萊雅初賽", T), { title: "萊雅初賽", due: "2027-03-01", time: null });
  assert.deepEqual(L.parseQuick("明天 9:30 晨會", T), { title: "晨會", due: "2026-12-25", time: "09:30" });
  assert.deepEqual(L.parseQuick("買牛奶", T), { title: "買牛奶", due: null, time: null });
  assert.equal(L.parseQuick("2/30 不存在的日期", T).due, null);
  assert.equal(L.parseQuick("12/20 上週的事", T).due, "2026-12-20"); // recent past stays this year
});

test("dated tasks move to the urgent column 10 days ahead", () => {
  assert.equal(L.bucketOf({ bucket: "cool", due: "2027-01-03" }, T), "hot");
  assert.equal(L.bucketOf({ bucket: "cool", due: "2027-01-04" }, T), "cool");
  assert.equal(L.bucketOf({ bucket: "cool", due: "2027-01-03", done: true }, T), "cool");
  assert.equal(L.bucketOf({ bucket: "warm", due: "2027-01-03", keepB: "2027-01-03" }, T), "warm");
  assert.equal(L.bucketOf({ bucket: "nope" }, T), "warm");
});

test("dragging a soon-due task out keeps it there until its date changes", () => {
  assert.deepEqual(L.moveTask({ due: "2026-12-26" }, "warm", T), { bucket: "warm", keepB: "2026-12-26" });
  assert.deepEqual(L.moveTask({ due: "2026-12-26" }, "hot", T), { bucket: "hot", keepB: null });
  assert.deepEqual(L.moveTask({ due: null }, "cool", T), { bucket: "cool", keepB: null });
});

test("columns list open tasks by due date, finished last", () => {
  const ts = [
    { id: "a", bucket: "warm", order: 2 }, { id: "b", bucket: "warm", due: "2027-02-01" },
    { id: "c", bucket: "warm", done: true, doneAt: 5 }, { id: "d", bucket: "warm", order: 1 }, { id: "e", bucket: "cool" },
  ];
  assert.deepEqual(L.columnTasks(ts, "warm", T).map(t => t.id), ["b", "d", "a", "c"]);
});

test("unfinished day items carry to today", () => {
  const days = {
    "2026-12-22": { items: [{ id: "1", t: "a", done: true }, { id: "2", t: "b", done: false }] },
    "2026-12-23": { items: [{ id: "3", t: "c", done: false, from: "2026-12-20" }] },
    "2026-11-01": { items: [{ id: "4", t: "old", done: false }] }, // too old
    [T]: { items: [{ id: "5", t: "today", done: false }] },
  };
  const w = L.planCarry(days, T);
  assert.deepEqual(w["2026-12-22"], [{ id: "1", t: "a", done: true }]);
  assert.deepEqual(w["2026-12-23"], []);
  assert.equal(w["2026-11-01"], undefined);
  assert.deepEqual(w[T].map(i => [i.id, i.from || null]), [["5", null], ["2", "2026-12-22"], ["3", "2026-12-20"]]);
  assert.equal(L.planCarry({ [T]: days[T] }, T), null);
});

test("day items group by project in list order", () => {
  const g = L.groupItems([{ id: 1, proj: "b" }, { id: 2 }, { id: 3, proj: "a" }, { id: 4, proj: "gone" }], [{ id: "a" }, { id: "b" }]);
  assert.deepEqual(g.map(x => [x.proj, x.items.map(i => i.id)]), [[null, [2, 4]], ["a", [3]], ["b", [1]]]);
  assert.deepEqual(L.dayProgress([{ done: true }, { done: false }, { k: "hr" }]), { done: 1, total: 2 });
});

test("countdown lists upcoming dates soonest first", () => {
  const rows = L.countdown(
    [{ id: "t1", title: "報告", due: "2026-12-30" }, { id: "t2", title: "done", due: "2026-12-25", done: true }, { id: "t3", title: "far", due: "2027-06-01" }],
    [{ id: "e1", title: "考試", date: "2026-12-26", kind: "deadline" }, { id: "e2", title: "聚餐", date: "2026-12-25", kind: "event" }], T);
  assert.deepEqual(rows.map(r => [r.id, r.left]), [["e1", 2], ["t1", 6]]);
});

test("month grid starts on Monday and covers six weeks", () => {
  const g = L.monthGrid(2027, 1);
  assert.equal(g.length, 42); assert.equal(g[0], "2026-12-28"); assert.equal(L.weekday(g[0]), 1); assert.ok(g.includes("2027-01-31"));
});

test("onboarding steps tick from the person's own data, not samples", () => {
  const s = L.sampleData(T, [{ id: "p1", name: "課業" }]);
  assert.deepEqual(L.tourSteps({ ...s, settings: { projects: [] } }), { task: false, tick: false, deadline: false, project: false });
  const mine = { tasks: [{ title: "x", due: "2027-01-01" }], days: { [T]: { items: [{ t: "a", done: true }] } }, events: [], settings: { projects: [{ id: "p" }] } };
  assert.deepEqual(L.tourSteps(mine), { task: true, tick: true, deadline: true, project: true });
});

test("export round-trips and import rejects foreign or broken files", () => {
  const data = { settings: { name: "Amy", lang: "zh", projects: [{ id: "p1", name: "課業" }], onboarded: true },
    tasks: [{ id: "t1", title: "讀書", bucket: "hot", done: false, due: "2027-01-01" }],
    days: { [T]: { items: [{ id: "i1", t: "a", done: true, proj: "p1" }] } }, events: [{ id: "e1", date: T, title: "x", kind: "event" }] };
  const back = L.parseImport(JSON.stringify(L.exportBlob(data)));
  assert.equal(back.tasks[0].title, "讀書"); assert.equal(back.days[T].items[0].proj, "p1"); assert.equal(back.settings.projects[0].name, "課業");
  assert.throws(() => L.parseImport("{oops"), /bad-json/);
  assert.throws(() => L.parseImport(JSON.stringify({ app: "other", data: {} })), /not-home/);
  const evil = L.parseImport(JSON.stringify(L.exportBlob({ tasks: [{ id: "../../x", title: "<img onerror=1>".padEnd(900, "!"), bucket: "zzz", due: "soon" }] })));
  assert.notEqual(evil.tasks[0].id, "../../x"); assert.equal(evil.tasks[0].title.length, 300); assert.equal(evil.tasks[0].bucket, "warm"); assert.equal(evil.tasks[0].due, null);
});

test("cleaned documents always fit the database rules", () => {
  const t = L.cleanTask({ title: "a".repeat(999), note: "b".repeat(5000), extra: 1 });
  assert.ok(t.title.length <= 300 && t.note.length <= 1000 && Object.keys(t).length <= 20 && !("extra" in t));
  const s = L.cleanSettings({ name: "n".repeat(99), projects: Array.from({ length: 50 }, (_, i) => ({ name: "p" + i })) });
  assert.ok(s.name.length <= 40 && s.projects.length === 30);
});
