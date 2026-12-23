/* Pure functions for HOME (multi-user edition). No DOM, no network: everything here is unit tested
   in tests/unit/logic.test.mjs. Dates are local calendar days written as "YYYY-MM-DD". */

export const BUCKETS = ["hot", "warm", "cool"]; // 超級逼人 / 如鯁在喉 / 目前不重要
export const COLLECTIONS = ["settings", "tasks", "days", "events"];
export const LIMITS = { title: 300, note: 1000, items: 200, projects: 30, name: 40 };
export const URGENT_DAYS = 10; // a dated task moves to "hot" this many days before it is due
export const CARRY_DAYS = 14; // unfinished day items older than this are left where they are

const pad = n => String(n).padStart(2, "0");
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const isYmd = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parseYmd(s)) === s;
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5); // b − a
export const weekday = s => parseYmd(s).getDay(); // 0 = Sunday

/** Short random id, safe for Firestore document ids. */
export function uid(n = 12) {
  const a = "abcdefghijklmnopqrstuvwxyz0123456789"; let s = "";
  const r = (globalThis.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(n)) : Array.from({ length: n }, () => Math.random() * 256);
  for (let i = 0; i < n; i++) s += a[r[i] % a.length];
  return s;
}

/** Trim and cut user text so it always fits the database rules. */
export const clip = (s, max = LIMITS.title) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/* ---------- quick add: "12/7 19:00 讀書會" → { title, due, time } ---------- */
const REL = { "今天": 0, "今日": 0, today: 0, "明天": 1, "明日": 1, tomorrow: 1, "後天": 2 };
/** Reads a date (and optional time) anywhere in the text. A month/day without a year that is more
    than 60 days in the past is taken as next year (typing 1/5 in December means January). */
export function parseQuick(text, today) {
  let s = " " + String(text ?? "") + " ", due = null, time = null;
  const take = (re, fn) => { const m = s.match(re); if (!m) return false; const r = fn(m); if (r === false) return false; s = s.replace(m[0], " "); return true; };
  const mk = (y, m, d) => { const v = `${y}-${pad(m)}-${pad(d)}`; return isYmd(v) ? v : null; };
  take(/(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?/, m => (due = mk(+m[1], +m[2], +m[3])) ? true : false) ||
  take(/(?<![\d:])(\d{1,2})(?:\/|月)(\d{1,2})日?(?![\d\/])/, m => {
    const y = +today.slice(0, 4); let v = mk(y, +m[1], +m[2]); if (!v) return false;
    if (diffDays(today, v) < -60) v = mk(y + 1, +m[1], +m[2]);
    due = v; return true;
  }) ||
  take(/(今天|今日|明天|明日|後天|\btoday\b|\btomorrow\b)/i, m => { due = addDays(today, REL[m[1].toLowerCase()]); return true; });
  take(/(?<!\d)([01]?\d|2[0-3])[:：]([0-5]\d)(?!\d)/, m => { time = `${pad(+m[1])}:${m[2]}`; return true; });
  return { title: clip(s), due, time };
}

/* ---------- task board ---------- */
/** Which column a task shows in today. A dated open task due within URGENT_DAYS moves to "hot",
    unless the person dragged it out for this same due date (keepB). */
export function bucketOf(t, today) {
  const b = BUCKETS.includes(t.bucket) ? t.bucket : "warm";
  if (!t.done && t.due && t.keepB !== t.due && diffDays(today, t.due) <= URGENT_DAYS) return "hot";
  return b;
}

/** Tasks for one column: open ones first by due date then order, finished ones last (newest first). */
export function columnTasks(tasks, bucket, today) {
  const col = tasks.filter(t => bucketOf(t, today) === bucket);
  const open = col.filter(t => !t.done).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || (a.order ?? 0) - (b.order ?? 0));
  const done = col.filter(t => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  return [...open, ...done];
}

/** Changes to write when a task is dropped on a column. */
export function moveTask(t, bucket, today) {
  const patch = { bucket };
  if (t.due && bucket !== "hot" && diffDays(today, t.due) <= URGENT_DAYS) patch.keepB = t.due; // stays where it was put
  else patch.keepB = null;
  return patch;
}

/* ---------- deadlines ---------- */
/** Everything with a date from today on (open tasks and calendar marks), soonest first. */
export function countdown(tasks, events, today, horizon = 60) {
  const rows = [];
  for (const t of tasks) if (!t.done && t.due) rows.push({ kind: "task", id: t.id, title: t.title, date: t.due, time: t.time || null });
  for (const e of events) if (e.kind === "deadline" && !e.done) rows.push({ kind: "event", id: e.id, title: e.title, date: e.date, time: e.time || null });
  return rows.map(r => ({ ...r, left: diffDays(today, r.date) }))
    .filter(r => r.left >= -7 && r.left <= horizon)
    .sort((a, b) => a.left - b.left || (a.time || "").localeCompare(b.time || ""));
}

/* ---------- day cards ---------- */
/** Unfinished items from the last CARRY_DAYS days move to today. Returns the writes to make:
    { [date]: items } with the old days losing those items and today gaining them (marked `from`). */
export function planCarry(days, today) {
  const moved = [], writes = {};
  for (const [date, doc] of Object.entries(days)) {
    if (!isYmd(date) || date >= today || diffDays(date, today) > CARRY_DAYS) continue;
    const items = doc.items || [];
    const keep = items.filter(i => i.done || i.k === "hr"), go = items.filter(i => !i.done && i.k !== "hr" && clip(i.t));
    if (!go.length) continue;
    writes[date] = keep;
    for (const i of go) moved.push({ ...i, from: i.from || date });
  }
  if (!moved.length) return null;
  const have = new Set((days[today]?.items || []).map(i => i.id));
  writes[today] = [...(days[today]?.items || []), ...moved.filter(i => !have.has(i.id))];
  return writes;
}

/** Items of one day grouped by project, in the order of the person's project list; items without a project first. */
export function groupItems(items, projects) {
  const names = projects.map(p => p.id), groups = [{ proj: null, items: [] }, ...projects.map(p => ({ proj: p.id, items: [] }))];
  for (const i of items || []) { const g = groups[names.indexOf(i.proj) + 1] || groups[0]; g.items.push(i); }
  return groups;
}

/** How much of a day is done, for the small progress line. */
export function dayProgress(items) {
  const real = (items || []).filter(i => i.k !== "hr");
  return { done: real.filter(i => i.done).length, total: real.length };
}

/* ---------- month calendar ---------- */
/** 6 weeks × 7 days starting on Monday, covering the given month (m is 1–12). */
export function monthGrid(y, m) {
  const first = new Date(y, m - 1, 1), shift = (first.getDay() + 6) % 7;
  const start = ymd(new Date(y, m - 1, 1 - shift));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** Marks for each date: calendar marks plus open tasks with a due date. */
export function marksByDate(tasks, events) {
  const out = {};
  const add = (d, r) => { if (isYmd(d)) (out[d] ||= []).push(r); };
  for (const e of events) add(e.date, { kind: e.kind === "deadline" ? "deadline" : "event", id: e.id, title: e.title, done: !!e.done });
  for (const t of tasks) if (t.due) add(t.due, { kind: "task", id: t.id, title: t.title, done: !!t.done });
  return out;
}

/* ---------- onboarding ---------- */
/** Starter checklist on the home page; each step ticks itself from the person's data. */
export function tourSteps(data) {
  const days = Object.values(data.days || {});
  return {
    task: (data.tasks || []).some(t => !t.sample),
    tick: days.some(d => (d.items || []).some(i => i.done && !i.sample)),
    deadline: (data.tasks || []).some(t => t.due && !t.sample) || (data.events || []).some(e => !e.sample),
    project: (data.settings?.projects || []).length > 0,
  };
}

/** Sample content for the "start with an example" choice. Everything is marked sample:true so it can be cleared at once. */
export function sampleData(today, projects, L = "zh") {
  const p = id => (projects[id] || projects[0] || {}).id || null;
  const zh = L !== "en";
  const tasks = [
    { title: zh ? "繳交期末報告（雙擊可以改名）" : "Hand in the term paper (double-click to rename)", bucket: "hot", due: addDays(today, 5) },
    { title: zh ? "整理履歷第一版" : "First draft of my résumé", bucket: "warm", due: null },
    { title: zh ? "右鍵或長按任務，可以移動或刪除" : "Right-click or long-press a task to move or delete it", bucket: "warm", due: null },
    { title: zh ? "想看的電影清單" : "Films to watch someday", bucket: "cool", due: null },
  ].map((t, i) => ({ id: "s" + uid(10), ...t, done: false, order: i, createdAt: Date.now(), sample: true }));
  const items = [
    { t: zh ? "讀第 3 章" : "Read chapter 3", proj: p(0) },
    { t: zh ? "勾掉這一項試試看" : "Tick this one off", proj: null },
    { t: zh ? "沒做完的事，明天會自動移過去" : "Unfinished items move to tomorrow by themselves", proj: null },
  ].map(i => ({ id: "s" + uid(10), ...i, done: false, sample: true }));
  const events = [{ id: "s" + uid(10), date: addDays(today, 12), title: zh ? "期中考" : "Midterm", kind: "deadline", sample: true }];
  return { tasks, days: { [today]: { items } }, events };
}

/* ---------- export / import ---------- */
export const EXPORT_APP = "home-board-multi";
export function exportBlob(data, now = new Date()) {
  return { app: EXPORT_APP, version: 1, exportedAt: now.toISOString(), data };
}
/** Checks an uploaded export and returns { settings, tasks, days, events } ready to write, or throws. */
export function parseImport(text) {
  let o; try { o = typeof text === "string" ? JSON.parse(text) : text; } catch (_) { throw new Error("bad-json"); }
  if (!o || o.app !== EXPORT_APP || !o.data) throw new Error("not-home");
  const d = o.data, out = { settings: null, tasks: [], days: {}, events: [] };
  if (d.settings && typeof d.settings === "object") out.settings = cleanSettings(d.settings);
  for (const t of Array.isArray(d.tasks) ? d.tasks : []) if (t && clip(t.title)) out.tasks.push(cleanTask(t));
  for (const [k, v] of Object.entries(d.days || {})) if (isYmd(k) && v && Array.isArray(v.items)) out.days[k] = { items: v.items.slice(0, LIMITS.items).map(cleanItem).filter(i => i.t || i.k === "hr") };
  for (const e of Array.isArray(d.events) ? d.events : []) if (e && isYmd(e.date) && clip(e.title)) out.events.push(cleanEvent(e));
  return out;
}
const idOk = s => typeof s === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(s);
export function cleanTask(t) {
  return { id: idOk(t.id) ? t.id : uid(), title: clip(t.title), bucket: BUCKETS.includes(t.bucket) ? t.bucket : "warm",
    done: !!t.done, doneAt: t.done ? Number(t.doneAt) || Date.now() : null, due: isYmd(t.due) ? t.due : null,
    time: /^\d{2}:\d{2}$/.test(t.time || "") ? t.time : null, note: clip(t.note, LIMITS.note), order: Number(t.order) || 0,
    createdAt: Number(t.createdAt) || Date.now(), keepB: isYmd(t.keepB) ? t.keepB : null, ...(t.sample ? { sample: true } : {}) };
}
export function cleanItem(i) {
  if (i && i.k === "hr") return { id: idOk(i.id) ? i.id : uid(), k: "hr", t: "" };
  return { id: idOk(i?.id) ? i.id : uid(), t: clip(i?.t), done: !!i?.done, proj: idOk(i?.proj) ? i.proj : null,
    ...(isYmd(i?.from) ? { from: i.from } : {}), ...(i?.sample ? { sample: true } : {}) };
}
export function cleanEvent(e) {
  return { id: idOk(e.id) ? e.id : uid(), date: e.date, title: clip(e.title, 200), kind: e.kind === "deadline" ? "deadline" : "event",
    done: !!e.done, ...(/^\d{2}:\d{2}$/.test(e.time || "") ? { time: e.time } : {}), ...(e.sample ? { sample: true } : {}) };
}
export function cleanSettings(s) {
  const projects = (Array.isArray(s.projects) ? s.projects : []).slice(0, LIMITS.projects)
    .map(p => ({ id: idOk(p?.id) ? p.id : uid(8), name: clip(p?.name, LIMITS.name) })).filter(p => p.name);
  return { name: clip(s.name, LIMITS.name), lang: s.lang === "en" ? "en" : "zh", projects, onboarded: !!s.onboarded,
    tourDone: !!s.tourDone, createdAt: Number(s.createdAt) || Date.now() };
}
