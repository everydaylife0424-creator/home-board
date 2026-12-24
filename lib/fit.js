/* 配合忙碌程度 (plan fit): pure rules, no DOM, no storage.
   A day's plan is a list of blocks {plan, min, kind, t, minV?}:
     kind "anchor"   fixed date, never shrunk or moved (exam, competition, registration, fixed mock)
     kind "soft"     a big dated session (full mock) that may move a few days, never past its window
     kind "seq"      new material in order (lesson, script, chapter, résumé step): missed -> slips forward
     kind "practice" repeatable drill (words, Part 5, news, Anki, dictation): missed -> not carried
   minV {min, t} is the plan's 最低限度 version; a block without minV can only be kept or skipped.
   The log keeps what each finished day planned and what got done, frozen when the day ends:
     log[date] = {pm, dm, mode}   planned minutes, done minutes, "full" | "min" | "off"
   Research behind the rules (see docs in the PR):
     planning fallacy: people plan from intentions, not past actuals (Buehler, Griffin & Ross 1994) -> budget from the log
     one missed day does not undo a habit (Lally et al. 2010) -> one miss changes nothing
     a slip often turns into giving up the whole goal ("what-the-hell"; Polivy & Herman 1985) and built-in slack keeps people going
       (Sharif & Shu 2017, 2021) -> after two misses switch to the minimum version instead of the full plan */

const DAY = 86400000;
const p = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (s, n) => new Date(p(s) + n * DAY).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((p(b) - p(a)) / DAY);
const wd = s => new Date(p(s)).getUTCDay();

export const FIT_DEF = {
  on: true,            // the whole feature
  auto: true,          // shrink without asking (false: only suggest)
  look: 14,            // days of history used for the budget
  need: 3,             // samples needed before the log is trusted
  stretch: 1.15,       // allow 15% above what you usually finish
  missMin: 2,          // planned days in a row with nothing done -> minimum mode
  ramp: [0.6, 0.8],    // budget share on the first days back after minimum mode
  maxPerDay: 2,        // a sequence never packs more than 2 units into one day
  softWin: 6,          // a missed full mock may move up to 6 days
  prio: ["toeic", "japan", "certs", "break", "write", "news", "speak", "consult"], // first = shrunk last
};

/* weekday and weekend days behave differently, so they are budgeted separately */
export const group = ds => (wd(ds) === 0 || wd(ds) === 6 ? "we" : "wd");

const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

/* what you actually finish on a day like ds: median done minutes of recent planned days in the same group (null = not enough history) */
export function capacity(log, ds, cfg = FIT_DEF) {
  const g = group(ds), xs = [];
  for (let i = 1; i <= cfg.look; i++) { const d = addDays(ds, -i), r = log[d]; if (r && r.pm > 0 && r.mode !== "off" && r.mode !== "min" && group(d) === g) xs.push(r.dm); } // minimum days are a choice, not a measure
  return xs.length >= cfg.need ? median(xs) : null;
}

/* recent misses: planned days (newest first) where nothing got done, stopping at the first day with work done */
export function missRun(log, ds) {
  let n = 0;
  for (let i = 1; i <= 30; i++) { const r = log[addDays(ds, -i)]; if (!r || r.mode === "off" || !(r.pm > 0)) continue; if (r.dm > 0) break; n++; }
  return n;
}

/* how many days since minimum mode ended with a done day (for the ramp back): 0 = not coming back from it */
export function rampStep(log, ds, cfg = FIT_DEF) {
  let k = 0;
  for (let i = 1; i <= cfg.ramp.length + 1; i++) {
    const r = log[addDays(ds, -i)]; if (!r || !(r.pm > 0)) continue;
    if (r.mode === "min") return k < cfg.ramp.length ? k + 1 : 0;
    k++;
  }
  return 0;
}

/* the day's budget in minutes, and why (shown to the person) */
export function budget(log, ds, { free = null, busy = false, cfg = FIT_DEF, load = null } = {}) {
  if (busy) return { m: 0, mode: "min", why: "busy" };
  if (missRun(log, ds) >= cfg.missMin) return { m: 0, mode: "min", why: "missed" };
  const cap = capacity(log, ds, cfg), r = rampStep(log, ds, cfg);
  if (cap === 0 && !r) return { m: 0, mode: "min", why: "low" }; // nothing finished lately: start small, not from zero
  let m = cap == null ? Infinity : Math.round(cap * cfg.stretch), why = cap == null ? "new" : "log";
  if (r) { const full = planLoad(log, ds, cfg) || load || 0; m = Math.round(full * cfg.ramp[r - 1]); why = "ramp"; } // the ramp sets the day, so coming back doesn't crawl up from the minimum
  if (free != null && free < m) { m = free; why = "free"; }
  return { m, mode: "fit", why };
}
/* typical planned load of recent same-group days (used to scale the ramp) */
function planLoad(log, ds, cfg) { const xs = []; for (let i = 1; i <= cfg.look; i++) { const d = addDays(ds, -i), r = log[d]; if (r && r.pm > 0 && r.mode !== "min" && group(d) === group(ds)) xs.push(r.full || r.pm); } return median(xs) || 0; }

const rank = (cfg, plan) => { const i = cfg.prio.indexOf(plan); return i < 0 ? cfg.prio.length : i; };
const fullMin = bs => bs.reduce((s, b) => s + (b.v === "skip" ? 0 : b.v === "min" ? b.minV.min : b.min), 0);

/* fit a day's blocks into the budget, one plan at a time, lowest priority first.
   First every plan steps down to its small version; only if that is still too much do whole plans drop.
   A plan steps down: drop its drills that have no small version (largest first) -> its small versions
   -> one small block (min) -> nothing; a plan with no small version goes straight to nothing.
   The top plan of the day never goes to nothing. Anchors and soft sessions are never touched.
   After cutting, plans are filled back from the top priority down while they still fit,
   so a big cut on one plan doesn't leave unused time.
   Minimum mode (busy / two misses): every plan at its one small block, anchors stay. */
const free = b => b.kind !== "anchor" && b.kind !== "soft";
function steps(bs, plan, isTop) {
  const own = bs.filter(b => b.plan === plan && free(b)), out = [], st = {};
  own.forEach(b => (st[b.key] = "full"));
  const push = () => out.push({ ...st });
  own.filter(b => b.kind === "practice" && !b.minV && own.some(x => x !== b && (x.kind !== "practice" || x.minV)))
    .sort((x, y) => y.min - x.min).forEach(b => { st[b.key] = "skip"; push(); });
  own.filter(b => b.minV && b.minV.min < b.min).forEach(b => (st[b.key] = "min"));
  if (own.some(b => b.minV)) { push(); const m = own.find(b => b.minV); own.forEach(b => (st[b.key] = b === m ? "min" : "skip")); push(); }
  if (!isTop) { own.forEach(b => (st[b.key] = "skip")); push(); }
  return out;
}
const setSt = (bs, plan, st) => bs.forEach(b => { if (b.plan === plan && free(b)) b.v = st ? st[b.key] : "full"; });
export function fitDay(blocks, bud, cfg = FIT_DEF) {
  const out = blocks.map(b => ({ ...b, v: "full" })), pm = fullMin(out);
  const plans = [...new Set(out.filter(free).map(b => b.plan))].sort((x, y) => rank(cfg, y) - rank(cfg, x)); // lowest first
  const top = plans[plans.length - 1], S = {};
  plans.forEach(pl => (S[pl] = steps(out, pl, pl === top)));
  if (bud.mode === "min") {
    plans.forEach(pl => { const L = S[pl], m = L.find(st => Object.values(st).includes("min") && Object.values(st).filter(x => x !== "skip").length === 1); setSt(out, pl, m || (pl === top ? L[L.length - 1] : Object.fromEntries(Object.keys(L[0] || {}).map(k => [k, "skip"])))); });
    return { blocks: out, pm, fm: fullMin(out), mode: "min", why: bud.why };
  }
  const lv = {}; plans.forEach(pl => (lv[pl] = -1));
  const isNone = st => Object.values(st).every(x => x === "skip");
  // 1) every plan down to its small version, lowest priority first (keeps each habit going); a plan with no small version drops here
  for (const pl of plans) for (let i = 0; i < S[pl].length && fullMin(out) > bud.m; i++) { if (isNone(S[pl][i]) && out.some(b => b.plan === pl && b.minV)) break; setSt(out, pl, S[pl][i]); lv[pl] = i; }
  // 2) still too much: drop whole plans, lowest priority first (never the top one)
  for (const pl of plans) { if (fullMin(out) <= bud.m) break; const i = S[pl].findIndex(isNone); if (i >= 0) { setSt(out, pl, S[pl][i]); lv[pl] = i; } }
  for (const pl of [...plans].reverse()) { // refill: top priority first
    for (let i = -1; i < lv[pl]; i++) { const keep = lv[pl]; setSt(out, pl, i < 0 ? null : S[pl][i]); if (fullMin(out) <= bud.m) { lv[pl] = i; break; } setSt(out, pl, S[pl][keep]); }
  }
  const fm = fullMin(out);
  return { blocks: out, pm, fm, mode: fm < pm ? "fit" : "full", why: bud.why, over: fm > bud.m };
}

/* freeze a finished day: what was planned (after fitting) and what got done */
export function freeze(fit, doneKeys) {
  const done = new Set(doneKeys); let dm = 0;
  fit.blocks.forEach(b => { if (b.v === "skip" || !done.has(b.key)) return; dm += b.v === "min" ? b.minV.min : b.min; });
  return { pm: fit.fm, dm, mode: fit.mode === "min" ? "min" : "full", full: fit.pm };
}

/* re-place a sequence after misses.
   units: [{id, date, opt?}] in order (date = original plan date); done: Set of finished ids;
   days: plan days from today on (already without paused days), all before the end anchor.
   Nothing behind -> the original dates stay. Otherwise the units left are spread evenly over the days
   (same math as the Japanese lesson spread), at most maxPerDay a day; what still does not fit is
   returned in over, optional units first, so the end date never moves. */
export function slip(units, done, days, cfg = FIT_DEF) {
  const left = units.filter(u => !done.has(u.id)), plan = {}, over = [], t0 = days[0] || "9999";
  days.forEach(d => (plan[d] = []));
  const behind = left.filter(u => u.date < t0).length;
  if (!behind) { left.forEach(u => (plan[u.date] ? plan[u.date].push(u.id) : over.push(u))); return { plan, over, moved: [], behind }; }
  const cap = days.length * cfg.maxPerDay;
  let keep = left;
  if (left.length > cap) {
    const n = left.length - cap, drop = new Set(left.filter(u => u.opt).slice(-n).map(u => u.id));
    over.push(...left.filter(u => drop.has(u.id))); keep = left.filter(u => !drop.has(u.id));
    if (keep.length > cap) { over.push(...keep.slice(cap)); keep = keep.slice(0, cap); }
  }
  const n = keep.length, D = days.length, moved = []; let k = 0;
  for (let i = 0; i < D; i++) {
    const c = Math.floor((i + 1) * n / D) - Math.floor(i * n / D);
    for (let j = 0; j < c; j++, k++) { plan[days[i]].push(keep[k].id); if (keep[k].date !== days[i]) moved.push(keep[k].id); }
  }
  return { plan, over, moved, behind };
}

/* a missed soft session (full mock) moves to the first free day inside its window that has no soft session; else it is dropped */
export function moveSoft(date, freeDays, taken, cfg = FIT_DEF) {
  return freeDays.find(d => d > date && between(date, d) <= cfg.softWin && !taken.includes(d)) || null;
}

/* practice blocks are never carried: the spaced queues (error review, notes, Anki) already bring back what is due */
export const carries = kind => kind === "seq" || kind === "soft";
