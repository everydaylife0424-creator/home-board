/* HOME, multi-user edition: the app shell. Pages: today (quick add, deadlines, day cards),
   board (three urgency columns), calendar, settings. Data comes from a store (store-fire.js when
   signed in, store-local.js in trial mode); pure rules live in logic.js. */
import * as L from "./logic.js";
import { I18N } from "./i18n.js";
import { localStore } from "./store-local.js";

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} } };
const touch = matchMedia("(pointer: coarse)").matches;

const S = {
  store: null, page: "today", lang: ls.get("homepu.lang") === "en" ? "en" : "zh",
  data: { settings: null, tasks: {}, days: {}, events: {} }, loaded: new Set(),
  month: null, calSel: null, carriedOn: null, pending: false, ob: null,
};
const T = new Proxy({}, { get: (_, k) => I18N[S.lang][k] ?? I18N.zh[k] ?? k });
const today = () => L.ymd(new Date());
const settings = () => S.data.settings || { projects: [] };
const projects = () => settings().projects || [];
const tasks = () => Object.entries(S.data.tasks).map(([id, t]) => ({ ...t, id }));
const events = () => Object.entries(S.data.events).map(([id, e]) => ({ ...e, id }));
const fmtDate = d => { const x = L.parseYmd(d); return `${x.getMonth() + 1}/${x.getDate()}（${T.wd[x.getDay()]}）`; };
const fmtShort = d => { const x = L.parseYmd(d); return `${x.getMonth() + 1}/${x.getDate()}`; };

function toast(msg, ms = 2600) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), ms); }
const save = (fn) => Promise.resolve().then(fn).catch(e => { console.error(e); toast(T.saved_err); });

/* ---------- render, but never while the person is typing ---------- */
function typing() { const a = document.activeElement; return a && $("#main").contains(a) && (a.matches("input[type=text],input:not([type]),textarea,[contenteditable=true]")); }
function render() {
  if (typing() && !S.force) { S.pending = true; return; }
  S.pending = false; S.force = false;
  document.documentElement.lang = S.lang === "en" ? "en" : "zh-Hant";
  renderNav();
  const m = $("#main");
  m.innerHTML = ({ today: viewToday, board: viewBoard, cal: viewCal, settings: viewSettings })[S.page]();
  if (S.page === "board" || S.page === "today") wireDrag();
}
document.addEventListener("focusout", () => setTimeout(() => { if (S.pending && !typing()) render(); }, 0));

/* ---------- navigation (left rail on wide screens, bottom bar on phones) ---------- */
const PAGES = [["today", "nav_today", "◐"], ["board", "nav_board", "▤"], ["cal", "nav_cal", "▦"], ["settings", "nav_set", "⚙"]];
function renderNav() {
  $("#nav").innerHTML = PAGES.map(([p, k, g]) => `<a href="#${p}" class="${S.page === p ? "on" : ""}" ${S.page === p ? 'aria-current="page"' : ""}><span>${T[k]}</span></a>`).join("");
  $("#who").innerHTML = S.store?.kind === "local"
    ? `<span class="demo">${T.demo_bar}</span>`
    : esc(S.store?.user?.email || "");
}
function route() {
  const p = (location.hash || "#today").slice(1);
  S.page = PAGES.some(x => x[0] === p) ? p : "today";
  render(); $("#main").focus({ preventScroll: true }); scrollTo(0, 0);
}
addEventListener("hashchange", route);

/* ---------- TODAY ---------- */
function viewToday() {
  const d = today(), h = new Date().getHours(), name = settings().name;
  const hi = h < 11 ? T.hi(name) : h < 18 ? T.hi_pm(name) : T.hi_eve(name);
  const p = L.dayProgress(S.data.days[d]?.items), cd = L.countdown(tasks(), events(), d);
  const soon = cd.filter(r => r.left >= 0 && r.left <= 3).length;
  return `<header class="page-h"><h1>${esc(hi)}</h1><p class="sub">${fmtDate(d)} · ${esc(T.today_sum(p.done, p.total, soon))}</p></header>
  ${viewTour()}
  <section class="quick" aria-labelledby="qh">
    <h2 id="qh">${T.quick_h}</h2>
    <form id="quick" class="quick-f" autocomplete="off"><input id="quickIn" type="text" enterkeyhint="done" placeholder="${esc(T.quick_ph)}" aria-describedby="qhint" maxlength="300"><button class="btn primary">${T.add}</button></form>
    <p class="hint" id="qhint">${T.quick_hint}</p>
    <ol class="cd">${cd.length ? cd.map(r => `<li class="${r.left < 0 ? "over" : r.left <= 3 ? "soon" : ""}" data-cmr="${r.kind}:${esc(r.id)}">
      <span class="cd-left">${esc(T.cd_left(r.left))}</span><span class="cd-t">${esc(r.title)}</span><span class="cd-d">${fmtDate(r.date)}${r.time ? " " + r.time : ""}</span></li>`).join("") : `<li class="empty">${T.cd_none}</li>`}</ol>
  </section>
  <section aria-labelledby="dh"><div class="sec-h"><h2 id="dh">${T.days_h}</h2><p class="sub">${T.days_sub}</p></div>
    <div class="days" id="days">${[-1, 0, 1, 2, 3].map(n => dayCard(L.addDays(d, n))).join("")}</div></section>`;
}
function viewTour() {
  const st = settings(); if (st.tourDone) return "";
  const s = L.tourSteps({ ...S.data, tasks: tasks(), events: events(), settings: st });
  const steps = [["task", T.tour_task, "#board"], ["tick", T.tour_tick, "#today"], ["deadline", T.tour_deadline, "#today"], ["project", T.tour_project, "#settings"]];
  const hasSample = tasks().some(t => t.sample) || events().some(e => e.sample) || Object.values(S.data.days).some(x => (x.items || []).some(i => i.sample));
  return `<section class="tour" aria-labelledby="th"><h2 id="th">${T.tour_h}</h2><p class="sub">${T.tour_sub}</p>
    <ol>${steps.map(([k, t, href]) => `<li class="${s[k] ? "ok" : ""}"><span class="tick" aria-hidden="true">${s[k] ? "✓" : ""}</span><a href="${href}">${esc(t)}</a></li>`).join("")}</ol>
    <p class="row">${hasSample ? `<button class="btn" data-act="clear-sample">${T.tour_clear}</button>` : ""}<button class="btn ghost" data-act="tour-hide">${T.tour_hide}</button></p></section>`;
}
function dayCard(d) {
  const items = S.data.days[d]?.items || [], p = L.dayProgress(items), isT = d === today();
  const groups = L.groupItems(items, projects()).filter(g => g.items.length);
  const pname = id => projects().find(x => x.id === id)?.name || T.no_proj;
  const opts = `<option value="">${esc(T.no_proj)}</option>` + projects().map(x => `<option value="${esc(x.id)}" ${ls.get("homepu.lastProj") === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("");
  return `<article class="day ${isT ? "is-today" : ""} ${d < today() ? "past" : ""}" data-day="${d}">
    <header><h3>${isT ? `<b>${T.day_today}</b> ` : ""}${fmtDate(d)}</h3><span class="prog">${p.total ? `${p.done}/${p.total}` : ""}</span></header>
    ${groups.map(g => `<div class="grp">${groups.length > 1 || g.proj ? `<h4>${esc(g.proj ? pname(g.proj) : T.no_proj)}</h4>` : ""}
      <ul>${g.items.map(i => i.k === "hr" ? `<li class="hr" data-cmr="item:${d}:${esc(i.id)}"><hr></li>` : `<li class="item ${i.done ? "done" : ""}" data-cmr="item:${d}:${esc(i.id)}">
        <label class="chk"><input type="checkbox" ${i.done ? "checked" : ""} data-act="tick" aria-label="${esc(i.t)}"><span aria-hidden="true"></span></label>
        <span class="txt" data-edit="item:${d}:${esc(i.id)}">${esc(i.t)}</span>${i.from ? `<small class="from">${esc(T.day_carry(fmtShort(i.from)))}</small>` : ""}</li>`).join("")}</ul></div>`).join("")}
    <form class="day-add" data-day="${d}" autocomplete="off"><input type="text" maxlength="300" enterkeyhint="done" placeholder="${esc(T.day_add)}" aria-label="${esc(T.day_add)} ${fmtShort(d)}">
      ${projects().length ? `<select aria-label="${esc(T.set_proj)}">${opts}</select>` : ""}</form>
  </article>`;
}

/* ---------- BOARD ---------- */
const BN = () => ({ hot: T.b_hot, warm: T.b_warm, cool: T.b_cool });
function viewBoard() {
  const d = today();
  return `<header class="page-h"><h1>${T.board_h}</h1><p class="sub">${T.board_sub}</p></header>
  <div class="board">${L.BUCKETS.map(b => {
    const list = L.columnTasks(tasks(), b, d);
    return `<section class="col col-${b}" data-bucket="${b}" aria-labelledby="bh-${b}"><header><h2 id="bh-${b}">${BN()[b]}</h2><span class="n">${list.filter(t => !t.done).length}</span></header>
      ${b === "hot" ? `<p class="hint">${T.b_auto}</p>` : ""}
      <ul class="tasks">${list.map(t => taskRow(t, d)).join("")}</ul>
      <form class="task-add" data-bucket="${b}" autocomplete="off"><input type="text" maxlength="300" enterkeyhint="done" placeholder="${esc(T.b_add)}" aria-label="${esc(T.b_add)} ${BN()[b]}"></form></section>`;
  }).join("")}</div>`;
}
function taskRow(t, d) {
  const left = t.due ? L.diffDays(d, t.due) : null;
  return `<li class="task ${t.done ? "done" : ""}" draggable="${touch ? "false" : "true"}" data-id="${esc(t.id)}" data-cmr="task:${esc(t.id)}">
    <label class="chk"><input type="checkbox" ${t.done ? "checked" : ""} data-act="task-done" aria-label="${esc(t.title)}"><span aria-hidden="true"></span></label>
    <span class="txt" data-edit="task:${esc(t.id)}">${esc(t.title)}</span>
    ${t.due ? `<span class="due ${!t.done && left < 0 ? "over" : !t.done && left <= 3 ? "soon" : ""}">${fmtDate(t.due)}${t.time ? " " + t.time : ""}</span>` : ""}</li>`;
}

/* drag between columns (mouse); touch devices use the long-press menu instead */
function wireDrag() {
  let id = null;
  $$(".task[draggable=true]").forEach(li => {
    li.addEventListener("dragstart", e => { id = li.dataset.id; e.dataTransfer.setData("text/plain", id); e.dataTransfer.effectAllowed = "move"; li.classList.add("drag"); });
    li.addEventListener("dragend", () => { li.classList.remove("drag"); $$(".col.over").forEach(c => c.classList.remove("over")); });
  });
  $$(".col").forEach(col => {
    col.addEventListener("dragover", e => { if (!id) return; e.preventDefault(); col.classList.add("over"); });
    col.addEventListener("dragleave", e => { if (!col.contains(e.relatedTarget)) col.classList.remove("over"); });
    col.addEventListener("drop", e => { e.preventDefault(); col.classList.remove("over"); const t = S.data.tasks[id]; if (t) moveTaskTo(id, col.dataset.bucket); id = null; });
  });
}
function moveTaskTo(id, b) { const t = S.data.tasks[id]; save(() => S.store.patch("tasks", id, L.moveTask(t, b, today()))); }

/* ---------- CALENDAR ---------- */
function viewCal() {
  const d = today(); if (!S.month) S.month = d.slice(0, 7);
  const [y, m] = S.month.split("-").map(Number), grid = L.monthGrid(y, m), marks = L.marksByDate(tasks(), events());
  const label = S.lang === "en" ? new Date(y, m - 1, 1).toLocaleString("en", { month: "long", year: "numeric" }) : `${y} 年 ${m} 月`;
  const wd = [1, 2, 3, 4, 5, 6, 0].map(i => `<span>${T.wd[i]}</span>`).join("");
  const doneN = x => (S.data.days[x]?.items || []).filter(i => i.done).length;
  const sel = S.calSel;
  return `<header class="page-h"><h1>${T.cal_h}</h1><p class="sub">${T.cal_sub}</p></header>
  <div class="cal-bar"><button class="btn icon" data-act="cal-prev" aria-label="${T.cal_prev}">‹</button><h2>${label}</h2><button class="btn icon" data-act="cal-next" aria-label="${T.cal_next}">›</button><button class="btn ghost" data-act="cal-this">${T.cal_this}</button></div>
  <div class="cal" role="grid"><div class="cal-wd" role="row">${wd}</div><div class="cal-g">${grid.map(x => {
    const mk = marks[x] || [], other = x.slice(0, 7) !== S.month, n = doneN(x);
    return `<button class="cell ${other ? "other" : ""} ${x === d ? "today" : ""} ${x === sel ? "sel" : ""}" data-date="${x}" data-cmr="date:${x}" aria-label="${fmtDate(x)}">
      <span class="dn">${+x.slice(8)}</span>${mk.slice(0, 3).map(r => `<span class="mk mk-${r.kind} ${r.done ? "done" : ""}">${esc(r.title)}</span>`).join("")}${mk.length > 3 ? `<span class="more">+${mk.length - 3}</span>` : ""}${n ? `<span class="dcount">✓${n}</span>` : ""}</button>`;
  }).join("")}</div></div>
  ${sel ? calPanel(sel, marks[sel] || []) : ""}`;
}
function calPanel(d, mk) {
  const done = (S.data.days[d]?.items || []).filter(i => i.done);
  return `<section class="cal-panel" aria-labelledby="cph"><h2 id="cph">${fmtDate(d)}</h2>
    ${mk.length ? `<ul class="marks">${mk.map(r => `<li data-cmr="${r.kind === "task" ? "task" : "event"}:${esc(r.id)}"><span class="k k-${r.kind}">${T["k_" + r.kind]}</span><span class="${r.done ? "done" : ""}">${esc(r.title)}</span></li>`).join("")}</ul>` : `<p class="sub">${T.cal_empty}</p>`}
    ${done.length ? `<p class="sub">${esc(T.cal_done_n(done.length))}：${done.map(i => esc(i.t)).join("、")}</p>` : ""}
    <form class="mark-f" data-date="${d}" autocomplete="off"><input type="text" maxlength="200" placeholder="${esc(T.cal_ph)}" aria-label="${esc(T.cal_ph)}" required>
      <button class="btn" name="k" value="deadline">${T.cal_add_dl}</button><button class="btn" name="k" value="event">${T.cal_add_ev}</button></form></section>`;
}

/* ---------- SETTINGS ---------- */
function viewSettings() {
  const st = settings(), th = ls.get("homepu.theme") || "auto";
  return `<header class="page-h"><h1>${T.set_h}</h1></header>
  <section class="set"><h2>${T.set_profile}</h2>
    <label class="field"><span>${T.set_name}</span><input type="text" id="setName" maxlength="40" value="${esc(st.name || "")}"></label>
    <div class="field"><span>${T.set_lang}</span><div class="seg">${[["zh", "中文"], ["en", "English"]].map(([v, l]) => `<button class="${S.lang === v ? "on" : ""}" data-act="lang" data-v="${v}" aria-pressed="${S.lang === v}">${l}</button>`).join("")}</div></div>
    <div class="field"><span>${T.set_theme}</span><div class="seg">${["auto", "light", "dark"].map(v => `<button class="${th === v ? "on" : ""}" data-act="theme" data-v="${v}" aria-pressed="${th === v}">${T["th_" + v]}</button>`).join("")}</div></div>
  </section>
  <section class="set"><h2>${T.set_proj}</h2><p class="sub">${T.set_proj_sub}</p>
    <ol class="projs">${projects().map((p, i) => `<li data-cmr="proj:${esc(p.id)}"><span class="txt" data-edit="proj:${esc(p.id)}">${esc(p.name)}</span>
      <span class="acts"><button class="btn icon" data-act="proj-up" data-i="${i}" aria-label="${T.up}" ${i ? "" : "disabled"}>↑</button><button class="btn icon" data-act="proj-down" data-i="${i}" aria-label="${T.down}" ${i < projects().length - 1 ? "" : "disabled"}>↓</button><button class="btn icon" data-act="proj-del" data-i="${i}" aria-label="${T.del}">×</button></span></li>`).join("")}</ol>
    <form id="projAdd" class="inline-f" autocomplete="off"><input type="text" maxlength="40" placeholder="${esc(T.set_proj_add)}" aria-label="${esc(T.set_proj_add)}"><button class="btn">${T.add}</button></form>
  </section>
  <section class="set"><h2>${T.set_data}</h2><p class="sub">${T.set_data_sub}</p>
    <p class="row"><button class="btn" data-act="export">${T.export}</button><label class="btn">${T.import}<input type="file" accept="application/json,.json" id="importFile" hidden></label></p>
    <p class="row">${S.store.kind === "fire" ? `<button class="btn" data-act="signout">${T.signout}</button>` : `<button class="btn primary" data-act="to-signin">${T.demo_signin}</button>`}
      <button class="btn danger" data-act="delete">${T.delete_acc}</button></p>
    <p class="links"><a href="privacy.html">${T.privacy}</a> · <a href="./">${T.about}</a> · <a href="https://github.com/everydaylife0424-creator/home-board/issues" rel="noopener" target="_blank">${T.feedback}</a></p>
  </section>`;
}
function setProjects(list) { return save(() => S.store.set("settings", "main", L.cleanSettings({ ...settings(), projects: list }))); }

/* ---------- ONBOARDING ---------- */
function viewOnboarding() {
  const o = S.ob, step = o.step;
  const dots = `<p class="ob-dots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</p>`;
  let body = "";
  if (step === 0) body = `<h1>${T.ob1_h}</h1><p class="lead">${T.ob1_p}</p>
    <label class="field"><span>${T.ob1_name}</span><input type="text" id="obName" maxlength="40" value="${esc(o.name)}" autocomplete="given-name"></label>
    <div class="field"><span>${T.set_lang}</span><div class="seg">${[["zh", "中文"], ["en", "English"]].map(([v, l]) => `<button class="${S.lang === v ? "on" : ""}" data-act="ob-lang" data-v="${v}" aria-pressed="${S.lang === v}">${l}</button>`).join("")}</div></div>`;
  if (step === 1) body = `<h1>${T.ob2_h}</h1><p class="lead">${T.ob2_p}</p>
    <div class="chips">${[...new Set([...T.ob2_presets, ...o.picks])].map(p => `<button class="chip ${o.picks.includes(p) ? "on" : ""}" data-act="ob-pick" data-v="${esc(p)}" aria-pressed="${o.picks.includes(p)}">${esc(p)}</button>`).join("")}</div>
    <form id="obAdd" class="inline-f" autocomplete="off"><input type="text" maxlength="40" placeholder="${esc(T.ob2_add)}" aria-label="${esc(T.ob2_add)}"><button class="btn">${T.add}</button></form>`;
  if (step === 2) body = `<h1>${T.ob3_h}</h1>
    <div class="ob-choice">${[["blank", T.ob3_blank, T.ob3_blank_p], ["sample", T.ob3_sample, T.ob3_sample_p]].map(([v, h, p]) => `<button class="choice ${o.start === v ? "on" : ""}" data-act="ob-start" data-v="${v}" aria-pressed="${o.start === v}"><b>${h}</b><span>${p}</span></button>`).join("")}</div>`;
  return `<div class="ob" role="dialog" aria-modal="true" aria-label="${T.ob1_h}"><div class="ob-in">${dots}${body}
    <p class="ob-nav">${step ? `<button class="btn ghost" data-act="ob-back">${T.ob_back}</button>` : `<span></span>`}
    ${step < 2 ? `<button class="btn primary" data-act="ob-next">${T.ob_next}</button>` : `<button class="btn primary" data-act="ob-done">${T.ob_done}</button>`}</p></div></div>`;
}
function showOnboarding() {
  S.ob ||= { step: 0, name: S.store.user?.name?.split(" ")[0] || "", picks: [], start: "sample" };
  $("#main").innerHTML = viewOnboarding(); $("#rail").hidden = true;
  const f = $(".ob input"); f && !touch && f.focus();
}
async function finishOnboarding() {
  const o = S.ob, d = today();
  const projs = o.picks.slice(0, L.LIMITS.projects).map(n => ({ id: L.uid(8), name: L.clip(n, L.LIMITS.name) }));
  const st = L.cleanSettings({ name: o.name, lang: S.lang, projects: projs, onboarded: true, createdAt: Date.now() });
  const ops = [["set", "settings", "main", st]];
  if (o.start === "sample") {
    const s = L.sampleData(d, projs, S.lang);
    s.tasks.forEach(t => ops.push(["set", "tasks", t.id, L.cleanTask(t)]));
    s.events.forEach(e => ops.push(["set", "events", e.id, L.cleanEvent(e)]));
    for (const [k, v] of Object.entries(s.days)) ops.push(["set", "days", k, { items: [...(S.data.days[k]?.items || []), ...v.items.map(L.cleanItem)] }]);
  }
  await save(() => S.store.batch(ops));
  S.ob = null; $("#rail").hidden = false; S.data.settings = st; location.hash = "#today"; route();
}

/* ---------- context menu: right-click on desktop, long-press on touch ---------- */
function menu(x, y, items) {
  closeMenu();
  const m = document.createElement("div"); m.className = "menu"; m.setAttribute("role", "menu");
  m.innerHTML = items.filter(Boolean).map((it, i) => it === "-" ? `<hr>` : `<button role="menuitem" data-i="${i}" class="${it.danger ? "danger" : ""}">${esc(it.label)}</button>`).join("");
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px"; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
  const list = items.filter(Boolean);
  m.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; closeMenu(); list[+b.dataset.i].run(); });
  m.querySelector("button")?.focus();
}
function closeMenu() { $$(".menu").forEach(m => m.remove()); }
addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
document.addEventListener("pointerdown", e => { if (!e.target.closest(".menu")) closeMenu(); }, true);

function menuFor(key) {
  const [kind, a, b] = key.split(":"), d = today();
  if (kind === "task") {
    const t = S.data.tasks[a]; if (!t) return null;
    return [
      { label: T.m_edit, run: () => startEdit(`task:${a}`) },
      { label: t.done ? T.m_undo : T.m_done, run: () => toggleTask(a) },
      { label: T.m_due, run: () => pickDate(t.due || d, v => save(() => S.store.patch("tasks", a, { due: v, keepB: null }))) },
      t.due && { label: T.m_clear_due, run: () => save(() => S.store.patch("tasks", a, { due: null, time: null, keepB: null })) },
      "-", ...L.BUCKETS.filter(x => x !== L.bucketOf({ ...t, id: a }, d)).map(x => ({ label: T.m_move(BN()[x]), run: () => moveTaskTo(a, x) })),
      { label: T.m_today, run: () => addDayItem(d, t.title, null) },
      "-", { label: T.m_del, danger: true, run: () => save(() => S.store.del("tasks", a)) },
    ];
  }
  if (kind === "item") {
    const items = S.data.days[a]?.items || [], i = items.find(x => x.id === b); if (!i) return null;
    const put = list => save(() => S.store.set("days", a, { items: list }));
    return [
      i.k !== "hr" && { label: T.m_edit, run: () => startEdit(`item:${a}:${b}`) },
      ...projects().filter(p => p.id !== i.proj).slice(0, 8).map(p => ({ label: T.m_move(p.name), run: () => put(items.map(x => x.id === b ? { ...x, proj: p.id } : x)) })),
      i.proj && { label: T.m_move(T.no_proj), run: () => put(items.map(x => x.id === b ? { ...x, proj: null } : x)) },
      "-", { label: T.m_del, danger: true, run: () => put(items.filter(x => x.id !== b)) },
    ];
  }
  if (kind === "event") {
    const e = S.data.events[a]; if (!e) return null;
    return [{ label: T.m_edit, run: () => { const v = prompt(T.cal_ph, e.title); if (v && L.clip(v, 200)) save(() => S.store.patch("events", a, { title: L.clip(v, 200) })); } },
      { label: e.done ? T.m_undo : T.m_done, run: () => save(() => S.store.patch("events", a, { done: !e.done })) },
      { label: T.m_due, run: () => pickDate(e.date, v => v && save(() => S.store.patch("events", a, { date: v }))) },
      "-", { label: T.m_del, danger: true, run: () => save(() => S.store.del("events", a)) }];
  }
  if (kind === "date") {
    const ask = k => { const v = prompt(T.cal_ph); if (v && L.clip(v, 200)) addEvent(a, v, k); };
    return [{ label: T.m_mark_dl, run: () => ask("deadline") }, { label: T.m_mark_ev, run: () => ask("event") }];
  }
  if (kind === "proj") {
    const i = projects().findIndex(p => p.id === a);
    return [{ label: T.m_edit, run: () => startEdit(`proj:${a}`) }, { label: T.m_del, danger: true, run: () => setProjects(projects().filter((_, j) => j !== i)) }];
  }
  return null;
}
document.addEventListener("contextmenu", e => {
  const el = e.target.closest("[data-cmr]"); if (!el || e.target.closest("input,textarea,select")) return;
  const items = menuFor(el.dataset.cmr); if (!items) return;
  e.preventDefault(); menu(e.clientX, e.clientY, items);
});
// iPhone and iPad never fire contextmenu, so a 500 ms press opens the same menu
let press = null;
document.addEventListener("touchstart", e => {
  const el = e.target.closest("[data-cmr]"); if (!el || e.target.closest("input,textarea,select,button")) return;
  const t = e.touches[0];
  press = setTimeout(() => { press = null; const items = menuFor(el.dataset.cmr); if (items) { navigator.vibrate?.(10); menu(t.clientX, t.clientY, items); el.dataset.pressed = "1"; } }, 500);
}, { passive: true });
["touchend", "touchmove", "touchcancel"].forEach(ev => document.addEventListener(ev, () => { clearTimeout(press); press = null; }, { passive: true }));
document.addEventListener("click", e => { const el = e.target.closest("[data-pressed]"); if (el) { delete el.dataset.pressed; e.preventDefault(); e.stopPropagation(); } }, true);

/** A one-off native date picker. */
function pickDate(v, cb) {
  const i = document.createElement("input"); i.type = "date"; i.value = v || ""; i.className = "picker";
  document.body.appendChild(i);
  i.addEventListener("change", () => { cb(L.isYmd(i.value) ? i.value : null); i.remove(); });
  i.addEventListener("blur", () => setTimeout(() => i.remove(), 300));
  try { i.showPicker(); } catch (_) { i.focus(); i.click(); }
}

/* ---------- inline rename (double-click, or 改名 in the menu) ---------- */
function startEdit(key) {
  const el = $(`[data-edit="${CSS.escape(key)}"]`); if (!el || el.isContentEditable) return;
  const old = el.textContent; el.contentEditable = "true"; el.classList.add("editing"); el.focus();
  const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  let done = false, ime = false;
  const finish = ok => {
    if (done) return; done = true; el.contentEditable = "false"; el.classList.remove("editing");
    const v = L.clip(el.textContent, key.startsWith("proj") ? L.LIMITS.name : L.LIMITS.title);
    if (!ok || !v || v === old) { el.textContent = old; if (S.pending) render(); return; }
    commitEdit(key, v);
  };
  el.addEventListener("compositionstart", () => (ime = true));
  el.addEventListener("compositionend", () => setTimeout(() => (ime = false), 0));
  el.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && !ime) { e.preventDefault(); finish(true); } else if (e.key === "Escape") finish(false); });
  el.addEventListener("blur", () => finish(true), { once: true });
}
function commitEdit(key, v) {
  const [kind, a, b] = key.split(":");
  if (kind === "task") return save(() => S.store.patch("tasks", a, { title: v }));
  if (kind === "item") return save(() => S.store.set("days", a, { items: (S.data.days[a]?.items || []).map(x => x.id === b ? { ...x, t: v } : x) }));
  if (kind === "proj") return setProjects(projects().map(p => p.id === a ? { ...p, name: v } : p));
}
document.addEventListener("dblclick", e => { const el = e.target.closest("[data-edit]"); if (el) { e.preventDefault(); startEdit(el.dataset.edit); } });

/* ---------- actions ---------- */
function addTask(title, bucket, due = null, time = null) {
  const id = L.uid(), order = Math.max(0, ...tasks().map(t => t.order || 0)) + 1;
  return save(() => S.store.set("tasks", id, L.cleanTask({ id, title, bucket, due, time, order, done: false, createdAt: Date.now() })));
}
function toggleTask(id) { const t = S.data.tasks[id]; return save(() => S.store.patch("tasks", id, { done: !t.done, doneAt: !t.done ? Date.now() : null })); }
function addDayItem(d, text, proj) {
  const items = S.data.days[d]?.items || [];
  const it = text.trim() === "---" ? { id: L.uid(), k: "hr", t: "" } : L.cleanItem({ t: text, proj, done: false });
  return save(() => S.store.set("days", d, { items: [...items, it].slice(0, L.LIMITS.items) }));
}
function addEvent(date, title, kind) { const id = L.uid(); return save(() => S.store.set("events", id, L.cleanEvent({ id, date, title, kind }))); }

document.addEventListener("submit", e => {
  const f = e.target; e.preventDefault();
  const inp = f.querySelector("input[type=text]"), v = inp ? L.clip(inp.value) : "";
  if (f.id === "quick") {
    if (!v) return; const q = L.parseQuick(v, today()); if (!q.title) return;
    addTask(q.title, q.due ? L.bucketOf({ bucket: "warm", due: q.due }, today()) : "warm", q.due, q.time);
    toast(T.quick_added(q.title, q.due && fmtDate(q.due))); inp.value = ""; return;
  }
  if (f.classList.contains("day-add")) { if (!v) return; const sel = f.querySelector("select"); if (sel) ls.set("homepu.lastProj", sel.value || null); addDayItem(f.dataset.day, v, sel?.value || null); inp.value = ""; return; }
  if (f.classList.contains("task-add")) { if (!v) return; addTask(v, f.dataset.bucket); inp.value = ""; return; }
  if (f.classList.contains("mark-f")) { const k = e.submitter?.value || "event"; if (!v) return; addEvent(f.dataset.date, v, k); inp.value = ""; return; }
  if (f.id === "projAdd") { if (!v || projects().length >= L.LIMITS.projects) return; setProjects([...projects(), { id: L.uid(8), name: L.clip(v, L.LIMITS.name) }]); inp.value = ""; return; }
  if (f.id === "obAdd") { const n = L.clip(v, L.LIMITS.name); if (n && !S.ob.picks.includes(n)) S.ob.picks.push(n); showOnboarding(); return; }
});
// keep focus in the input after adding, so several entries can be typed in a row
document.addEventListener("submit", e => { const f = e.target; S.force = true; const sel = f.id || (f.dataset.day ? `day-${f.dataset.day}` : f.dataset.bucket ? `b-${f.dataset.bucket}` : ""); S.refocus = sel; }, true);
function refocus() {
  const r = S.refocus; if (!r) return; S.refocus = null;
  const f = r.startsWith("day-") ? $(`.day-add[data-day="${r.slice(4)}"]`) : r.startsWith("b-") ? $(`.task-add[data-bucket="${r.slice(2)}"]`) : $("#" + r);
  f?.querySelector("input[type=text]")?.focus();
}

document.addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.act === "tick") {
    const li = el.closest("[data-cmr]"), [, d, id] = li.dataset.cmr.split(":");
    save(() => S.store.set("days", d, { items: (S.data.days[d]?.items || []).map(x => x.id === id ? { ...x, done: el.checked } : x) }));
  }
  if (el.dataset.act === "task-done") toggleTask(el.closest(".task").dataset.id);
  if (el.id === "setName") save(() => S.store.set("settings", "main", L.cleanSettings({ ...settings(), name: el.value })));
  if (el.id === "obName") S.ob.name = el.value;
  if (el.id === "importFile" && el.files[0]) importFile(el.files[0]);
});
document.addEventListener("input", e => { if (e.target.id === "obName") S.ob.name = e.target.value; });

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.tagName === "INPUT") return;
  const a = b.dataset.act, v = b.dataset.v;
  if (a === "cal-prev" || a === "cal-next") { const [y, m] = S.month.split("-").map(Number), dt = new Date(y, m - 1 + (a === "cal-next" ? 1 : -1), 1); S.month = L.ymd(dt).slice(0, 7); render(); }
  else if (a === "cal-this") { S.month = today().slice(0, 7); S.calSel = today(); render(); }
  else if (b.dataset.date && b.classList.contains("cell")) { /* handled below */ }
  else if (a === "lang") { S.lang = v; ls.set("homepu.lang", v); save(() => S.store.set("settings", "main", L.cleanSettings({ ...settings(), lang: v }))); render(); }
  else if (a === "theme") { ls.set("homepu.theme", v); v === "auto" ? delete document.documentElement.dataset.theme : (document.documentElement.dataset.theme = v); render(); }
  else if (a === "proj-up" || a === "proj-down") { const i = +b.dataset.i, j = a === "proj-up" ? i - 1 : i + 1, l = [...projects()]; [l[i], l[j]] = [l[j], l[i]]; setProjects(l); }
  else if (a === "proj-del") setProjects(projects().filter((_, j) => j !== +b.dataset.i));
  else if (a === "export") exportAll();
  else if (a === "signout") { await S.store.signOut(); location.reload(); }
  else if (a === "to-signin") { ls.set("homepu.mode", null); location.href = "board.html"; }
  else if (a === "delete") deleteAll();
  else if (a === "tour-hide") save(() => S.store.set("settings", "main", L.cleanSettings({ ...settings(), tourDone: true })));
  else if (a === "clear-sample") clearSamples();
  else if (a === "ob-lang") { S.lang = v; ls.set("homepu.lang", v); showOnboarding(); }
  else if (a === "ob-pick") { const i = S.ob.picks.indexOf(v); i < 0 ? S.ob.picks.push(v) : S.ob.picks.splice(i, 1); showOnboarding(); }
  else if (a === "ob-start") { S.ob.start = v; showOnboarding(); }
  else if (a === "ob-next") { if (S.ob.step === 0) S.ob.name = $("#obName")?.value || ""; S.ob.step++; showOnboarding(); }
  else if (a === "ob-back") { S.ob.step--; showOnboarding(); }
  else if (a === "ob-done") finishOnboarding();
});
document.addEventListener("click", e => { const c = e.target.closest(".cell[data-date]"); if (c) { S.calSel = S.calSel === c.dataset.date ? null : c.dataset.date; render(); } });

function clearSamples() {
  const ops = [];
  tasks().filter(t => t.sample).forEach(t => ops.push(["del", "tasks", t.id]));
  events().filter(x => x.sample).forEach(x => ops.push(["del", "events", x.id]));
  for (const [d, doc] of Object.entries(S.data.days)) if ((doc.items || []).some(i => i.sample)) ops.push(["set", "days", d, { items: doc.items.filter(i => !i.sample) }]);
  save(() => S.store.batch(ops));
}

/* ---------- export, import, delete ---------- */
function snapshot() { return { settings: S.data.settings, tasks: tasks(), days: S.data.days, events: events() }; }
function exportAll() {
  const blob = new Blob([JSON.stringify(L.exportBlob(snapshot()), null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `home-${today()}.json`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
async function importFile(file) {
  let d; try { d = L.parseImport(await file.text()); } catch (_) { toast(T.import_bad); return; }
  const ops = [];
  if (d.settings) ops.push(["set", "settings", "main", { ...d.settings, onboarded: true }]);
  d.tasks.forEach(t => ops.push(["set", "tasks", t.id, t]));
  Object.entries(d.days).forEach(([k, v]) => ops.push(["set", "days", k, v]));
  d.events.forEach(x => ops.push(["set", "events", x.id, x]));
  await save(() => S.store.batch(ops)); toast(T.imported(ops.length));
}
async function deleteAll() {
  const v = prompt(T.delete_q); if (v == null || v.trim() !== T.delete_word) return;
  toast(T.deleting, 10000);
  try {
    const r = await S.store.deleteAccount();
    ls.set("homepu.mode", null);
    $("#main").innerHTML = `<section class="bye"><h1>HOME</h1><p class="lead">${esc(r === "kept" ? T.delete_kept : T.deleted)}</p><p><a class="btn" href="./">${T.about}</a></p></section>`;
    $("#rail").hidden = true; S.store = null;
  } catch (e) { console.error(e); toast(T.saved_err); }
}

/* ---------- data flow ---------- */
function onData(col, map, meta = {}) {
  if (col === "settings" && !map.main && meta.fromCache) return; // wait for the server before deciding this is a new account
  if (col === "settings") { S.data.settings = map.main || null; if (S.data.settings?.lang && !ls.get("homepu.lang")) S.lang = S.data.settings.lang; }
  else S.data[col] = map;
  S.loaded.add(col);
  if (S.loaded.size < L.COLLECTIONS.length || !S.store) return;
  if (!S.data.settings?.onboarded) { if (!S.ob) showOnboarding(); return; }
  if (S.ob) return;
  carry();
  if ($("#rail").hidden) $("#rail").hidden = false;
  render(); refocus();
}
/** Once a day, move unfinished items from earlier days to today. */
function carry() {
  const d = today(); if (S.carriedOn === d) return; S.carriedOn = d;
  const w = L.planCarry(S.data.days, d); if (!w) return;
  save(() => S.store.batch(Object.entries(w).map(([k, items]) => ["set", "days", k, { items }])));
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.store && S.carriedOn && S.carriedOn !== today()) { carry(); render(); } });

/* ---------- sign-in screen ---------- */
function showSignIn(err = "") {
  $("#rail").hidden = true;
  $("#main").innerHTML = `<section class="signin"><p class="brand-l">HOME</p><h1>${T.sign_h}</h1><p class="lead">${T.sign_p}</p>
    <p class="row"><button class="btn primary big" data-act="google">${T.sign_btn}</button></p>
    <p class="row"><button class="btn ghost" data-act="demo">${T.sign_demo}</button></p>
    <p class="err" role="alert">${esc(err)}</p>
    <p class="sub">${T.sign_terms} <a href="privacy.html">${T.privacy}</a>。</p>
    <p class="seg lang">${[["zh", "中文"], ["en", "English"]].map(([v, l]) => `<button class="${S.lang === v ? "on" : ""}" data-act="si-lang" data-v="${v}">${l}</button>`).join("")}</p></section>`;
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  if (b.dataset.act === "si-lang") { S.lang = b.dataset.v; ls.set("homepu.lang", S.lang); showSignIn(); }
  if (b.dataset.act === "demo") { ls.set("homepu.mode", "demo"); start(localStore()); }
  if (b.dataset.act === "google") {
    b.disabled = true; b.textContent = T.signing;
    try { const f = await import("./store-fire.js"); await f.signIn(); const u = await f.currentUser(); if (u) start(f.fireStore(u)); else showSignIn(); }
    catch (err) { showSignIn(T.sign_fail + (err.code || err.message || err)); }
  }
});

function start(store) {
  S.store = store; S.loaded.clear(); S.data = { settings: null, tasks: {}, days: {}, events: {} };
  if (store.status) store.status.onError = e => { console.error(e); toast(navigator.onLine ? T.saved_err : T.offline); };
  $("#main").innerHTML = `<p class="boot">${T.loading}</p>`;
  if (!location.hash) history.replaceState(null, "", "#today");
  S.page = (location.hash || "#today").slice(1);
  if (!PAGES.some(p => p[0] === S.page)) S.page = "today";
  store.subscribe(onData);
}

/* ---------- boot ---------- */
(async function boot() {
  const q = new URLSearchParams(location.search);
  if (q.has("demo")) ls.set("homepu.mode", "demo");
  if (ls.get("homepu.mode") === "demo") return start(localStore());
  try {
    const f = await import("./store-fire.js");
    const u = await f.currentUser();
    u ? start(f.fireStore(u)) : showSignIn();
  } catch (e) { console.error(e); showSignIn(navigator.onLine ? String(e.message || e) : T.offline); }
})();
if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));

// for tests
window.__home = { S, render };
