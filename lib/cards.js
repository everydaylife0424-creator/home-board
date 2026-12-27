/* Flashcards (日文單字卡, later shared with TOEIC): pure rules, no DOM, no storage.
   A card's memory state is {s, d, due, last, n, lapse}: s = stability in days (the gap after which recall drops to 90%),
   d = difficulty 1..10, n = graded reviews, lapse = times forgotten. Grades: 1 忘了, 2 模糊, 3 記得, 4 很熟.
   Scheduling is FSRS-4.5 with its published default weights (open-spaced-repetition), aimed at a target recall
   (default 90%): a card comes back when the model says you are about to forget it, so easy cards spread out fast
   and hard ones stay close. Other learning rules the page builds on:
     retrieval first: the answer is typed (or chosen) before it is shown, never just read
     successive relearning: a miss comes back later in the same session until it is answered right once
     interleaving: due cards from different decks/lessons are mixed, new cards are spread between reviews
     discrimination: a miss on a look-alike kana (シ/ツ, ソ/ン...) is followed by a pick-the-right-one drill
     varied retrieval + sound: kana alternate between reading (type the romaji) and listening (hear it, pick it);
       words alternate between meaning (日→中) and production (中→日, type the reading) */

const DAY = 86400000;
const p = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (s, n) => new Date(p(s) + n * DAY).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((p(b) - p(a)) / DAY);

/* ---------- FSRS-4.5 ---------- */
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5, FACTOR = 19 / 81;
const clampD = d => Math.min(10, Math.max(1, d));
const d0 = g => clampD(W[4] - (g - 3) * W[5]);
export const recall = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);
const gap = (s, r) => s / FACTOR * (Math.pow(r, 1 / DECAY) - 1);
export const isNew = c => !c || !c.n;

/* the next memory state for each grade 1..4 (no date yet) */
function nextStates(c, t) {
  const out = {};
  for (const g of [1, 2, 3, 4]) {
    if (isNew(c)) { out[g] = { s: W[g - 1], d: d0(g) }; continue; }
    const el = Math.max(0, between(c.last || t, t)), r = recall(el, c.s), d = clampD(W[7] * d0(3) + (1 - W[7]) * (c.d - W[6] * (g - 3)));
    const s = g === 1
      ? Math.min(c.s, W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)))
      : c.s * (1 + Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
    out[g] = { s, d };
  }
  return out;
}
/* days until the next review for each grade; a miss is always tomorrow; 模糊 < 記得 < 很熟 */
export function intervals(c, t, opt = {}) {
  const ret = opt.ret || 0.9, max = opt.max || 365, st = nextStates(c, t), iv = {};
  for (const g of [1, 2, 3, 4]) iv[g] = g === 1 ? 1 : Math.min(max, Math.max(1, Math.round(gap(st[g].s, ret))));
  iv[3] = Math.min(max, Math.max(iv[3], iv[2] + 1)); iv[4] = Math.min(max, Math.max(iv[4], iv[3] + 1));
  return { iv, st };
}
/* grade a card on day t. A card already graded today (an extra practice round) keeps its schedule. */
export function review(c, g, t, opt = {}) {
  c = c || {};
  if (c.last === t && !isNew(c)) return { ...c, seen: (c.seen || 0) + 1 };
  const { iv, st } = intervals(c, t, opt), s = st[g];
  return { s: +s.s.toFixed(3), d: +s.d.toFixed(3), due: addDays(t, iv[g]), last: t, n: (c.n || 0) + 1, lapse: (c.lapse || 0) + (g === 1 ? 1 : 0) };
}
export const mature = c => !isNew(c) && c.s >= 21;

/* ---------- kana ---------- */
const H_BASIC = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
const R_BASIC = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n".split(" ");
const H_VOICED = "がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ";
const R_VOICED = "ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po".split(" ");
const YO_HEAD = "きしちにひみりぎじびぴ", YO_R = ["ky", "sh", "ch", "ny", "hy", "my", "ry", "gy", "j", "by", "py"];
const ALT = { shi: ["si"], chi: ["ti"], tsu: ["tu"], fu: ["hu"], ji: ["zi"], wo: ["o"], n: ["nn"], sha: ["sya"], shu: ["syu"], sho: ["syo"], cha: ["tya", "cya"], chu: ["tyu", "cyu"], cho: ["tyo", "cyo"], ja: ["zya", "jya"], ju: ["zyu", "jyu"], jo: ["zyo", "jyo"] };
export const toKata = s => s.replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));
export const toHira = s => s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
/* lesson numbers follow the kana days of the 日文 plan: 0 あ–の, 1 は–ん, 2 濁音＋拗音, 3 ア–ノ, 4 ハ–ン＋濁音, 5 拗音＋外來語 */
function kanaList() {
  const out = [], add = (k, r, L, sc, extra) => out.push({ id: sc === "h" ? "h:" + k : "k:" + toKata(k), k: sc === "h" ? k : toKata(k), r, alt: extra || ALT[r] || [], L, sc, deck: sc === "h" ? "hira" : "kata" });
  for (const sc of ["h", "k"]) {
    const o = sc === "h" ? 0 : 3;
    [...H_BASIC].forEach((k, i) => add(k, R_BASIC[i], o + (i < 25 ? 0 : 1), sc));
    [...H_VOICED].forEach((k, i) => add(k, R_VOICED[i], o + (sc === "h" ? 2 : 1), sc, k === "ぢ" ? ["di"] : k === "づ" ? ["du"] : undefined));
    [...YO_HEAD].forEach((h, i) => ["ゃ", "ゅ", "ょ"].forEach((y, j) => { const v = "auo"[j], r = YO_R[i] + v; add(h + y, r, o + 2, sc); }));
  }
  return out;
}
export const KANA = kanaList();
const KANA_BY = new Map(KANA.map(x => [x.k, x]));
export const kanaCard = id => KANA.find(x => x.id === id) || null;
/* katakana words for the 外來語 day (lesson 5): reading in romaji, meaning in Chinese */
export const LOAN = [["コーヒー", "咖啡"], ["テスト", "考試"], ["テレビ", "電視"], ["パン", "麵包"], ["ホテル", "飯店"], ["タクシー", "計程車"], ["バス", "公車"], ["カメラ", "相機"], ["ノート", "筆記本"], ["ペン", "筆"],
  ["パソコン", "電腦"], ["スマホ", "智慧型手機"], ["レストラン", "餐廳"], ["コンビニ", "便利商店"], ["アイス", "冰淇淋"], ["ジュース", "果汁"], ["ケーキ", "蛋糕"], ["ゲーム", "遊戲"], ["メール", "電子郵件"], ["アルバイト", "打工"]]
  .map(([f, m], i) => ({ id: "l:" + i, f, r: f, m, L: 5, deck: "loan" }));
/* look-alike groups: a miss on one of these is followed by a pick-the-right-one drill */
export const LOOK = [["ぬ", "め"], ["ね", "れ", "わ"], ["る", "ろ"], ["は", "ほ", "け"], ["き", "さ"], ["さ", "ち"], ["い", "り"], ["あ", "お", "め"], ["た", "な"], ["こ", "い"],
  ["シ", "ツ"], ["ソ", "ン"], ["ク", "タ", "ケ"], ["ウ", "ワ", "フ"], ["ス", "ヌ"], ["チ", "テ"], ["ナ", "メ"], ["マ", "ア"], ["ユ", "コ"], ["ラ", "ヲ"], ["セ", "サ"], ["ノ", "メ"], ["ハ", "ル"]];
export function lookAlikes(k) { const s = new Set(); LOOK.forEach(g => { if (g.includes(k)) g.forEach(x => x !== k && s.add(x)); }); return [...s]; }

/* ---------- romaji ---------- */
const EXTRA = { "ふぁ": "fa", "ふぃ": "fi", "ふぇ": "fe", "ふぉ": "fo", "てぃ": "ti", "でぃ": "di", "とぅ": "tu", "うぃ": "wi", "うぇ": "we", "うぉ": "wo", "ゔ": "vu", "ちぇ": "che", "しぇ": "she", "じぇ": "je", "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o" };
const H2R = new Map([...KANA.filter(x => x.sc === "h").map(x => [x.k, x.r]), ...Object.entries(EXTRA)]);
H2R.set("を", "o"); H2R.set("ぢ", "ji"); H2R.set("づ", "zu");
/* hiragana or katakana -> Hepburn romaji (っ doubles the next consonant, ー repeats the vowel) */
export function romaji(s) {
  s = toHira(String(s || "")); let out = "", dbl = false;
  for (let i = 0; i < s.length;) {
    const two = s.slice(i, i + 2), one = s[i];
    let r = H2R.get(two); if (r) i += 2; else { r = H2R.get(one); i++; }
    if (one === "っ" && !r) { dbl = true; continue; }
    if (one === "ー") { const v = out.match(/[aiueo](?!.*[aiueo])/); out += v ? v[0] : ""; continue; }
    if (r == null) r = one;
    if (dbl) { out += r[0] === "c" ? "t" : r[0]; dbl = false; }
    out += r;
  }
  return out;
}
/* one spelling for comparing answers: kunrei and Hepburn agree, macrons = double vowels, ou = oo, nn = n */
export function canon(s) {
  s = String(s || "").toLowerCase().normalize("NFC");
  if (/[\u3041-\u30ff]/.test(s)) s = romaji(s);
  s = s.replace(/[āâ]/g, "aa").replace(/[īî]/g, "ii").replace(/[ūû]/g, "uu").replace(/[ēê]/g, "ee").replace(/[ōô]/g, "oo")
    .replace(/[\s'’\-・.。、,]/g, "").replace(/si/g, "shi").replace(/ti/g, "chi").replace(/tu/g, "tsu").replace(/(^|[^sc])hu/g, "$1fu").replace(/zi/g, "ji")
    .replace(/sy/g, "sh").replace(/c?ty|cy/g, "ch").replace(/[zj]y/g, "j").replace(/n'?n(?![aiueoy])/g, "n").replace(/nn/g, "n").replace(/ou/g, "oo");
  return s;
}
/* is the typed answer right for a kana card? */
export function kanaOk(card, typed) { const c = canon(typed); return !!c && [card.r, ...(card.alt || [])].some(r => canon(r) === c); }
/* the other kana of the same script whose romaji is what was typed (what it got mixed up with) */
export function kanaMixed(card, typed) {
  const c = canon(typed); if (!c || kanaOk(card, typed)) return null;
  const hit = KANA.find(x => x.sc === card.sc && x.id !== card.id && canon(x.r) === c && canon(card.r) !== c);
  return hit ? hit.k : null;
}
/* is the typed reading right for a word? (kana or romaji, either script) */
export function readOk(reading, typed) { const a = canon(reading), b = canon(typed); return !!b && a === b; }

/* ---------- session ---------- */
/* deterministic shuffle so a re-render keeps the order */
function hash(s) { let h = 0; for (const c of String(s)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; }
export const shuffle = (list, seed) => [...list].sort((a, b) => hash(seed + a) - hash(seed + b));
/* due reviews mixed across decks (interleaved), most overdue kept near the front, new cards spread between them */
export function buildQueue(due, fresh, seed) {
  const q = shuffle(due.map(x => x.id), seed), nw = fresh.map(x => x.id), out = [];
  if (!q.length) return nw;
  const every = Math.max(1, Math.floor(q.length / Math.max(1, nw.length)));
  let i = 0;
  q.forEach((id, k) => { out.push(id); if ((k + 1) % every === 0 && i < nw.length) out.push(nw[i++]); });
  while (i < nw.length) out.push(nw[i++]);
  return out;
}
/* where a missed card comes back in the same session: a few cards later, not straight away */
export const relearnAt = (pos, len) => Math.min(len, pos + 4);
