// 今天的學習: one study plan's row text cut into short steps, each sorted into a kind (聽力, 單字, 閱讀…).
// The page shows the steps grouped by kind; the full text stays on each plan's own page.
// Pure functions so node tests can import this file; the page gets it inlined as STEPS.

export const KINDS = ["vocab", "listen", "read", "speak", "write", "japan", "test", "review", "certs", "news", "consult", "other"];

const MARKS = /[①②③④⑤⑥⑦⑧⑨]/;
const LEAD_ICONS = /^[\s\p{Extended_Pictographic}\uFE0F\u200D]+/u;
const PAREN_MIN = /[（(]\s*(?:約|about\s*)?(\d+)\s*(?:分鐘|分|min)\s*[)）]/i;
const LABEL_MIN = /^(\S+?)\s+(\d+)\s*(?:分鐘|分|min)(?![A-Za-z])\s*/i;

// minutes put in front of a whole plan ("60 分｜", "60 min · ")
export function planMinutes(text) {
  const m = /^\s*(\d+)\s*(?:分|min)\s*[｜|·]\s*/i.exec(String(text || ""));
  return m ? { m: +m[1], rest: String(text).slice(m[0].length) } : { m: null, rest: String(text || "") };
}

// one step in a few words: no icons, no （…） notes, minutes taken out, and the how-to after 「：」 only
// kept (up to its first comma) when the part before it is a short name like 新課、聽力、金融新聞
export function shorten(part, keepDetail) {
  let s = String(part || "").replace(MARKS, "").replace(LEAD_ICONS, "").trim(), m = null;
  const pm = PAREN_MIN.exec(s); if (pm) { m = +pm[1]; s = s.replace(pm[0], ""); }
  const lm = LABEL_MIN.exec(s); if (lm && m == null && !/\d/.test(lm[1])) { m = +lm[2]; s = lm[1] + " " + s.slice(lm[0].length); }
  s = s.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, " ").trim();
  if (!keepDetail) {
    const c = s.search(/：|: /);
    if (c > 0) {
      const label = s.slice(0, c).trim(), det = s.slice(c).replace(/^：|^: /, "").trim();
      const short = !/\d/.test(label) && label.length <= 12;
      s = short && det ? label + "：" + det.split(/[，,；;→]/)[0].trim() : label;
    }
  }
  return { t: s.replace(/^[\s：:，,]+|[\s：:，,。]+$/g, ""), m };
}

export function kindOf(t, plan) {
  if (plan === "speak") return "speak"; if (plan === "write") return "write"; if (plan === "consult") return "consult";
  if (plan === "certs") return "certs"; if (plan === "news") return "news"; if (plan === "break") return "other";
  const s = String(t || "");
  if (plan === "japan") {
    if (/單字卡|flashcard|anki/i.test(s)) return "vocab";
    if (/聽力|listen/i.test(s)) return "listen";
    if (/小考|quiz|模考|mock/i.test(s)) return "test";
    return "japan";
  }
  if (/錯題|error/i.test(s)) return "review";
  if (/單字|vocab|words?\b/i.test(s)) return "vocab";
  if (/聽寫|dictation/i.test(s)) return "listen";
  if (/模考|測驗|mock|test/i.test(s)) return "test";
  if (/檢討|review/i.test(s)) return "review";
  if (/Part\s*[5-7]|閱讀|reading/i.test(s)) return "read";
  if (/Part\s*[1-4]|聽|listen|dictation/i.test(s)) return "listen";
  return "other";
}

// the steps of one plan's text: [{t, m, kind}]; 休息 / break steps are left out
export function split(text, plan) {
  const { rest } = planMinutes(text);
  let parts;
  if (MARKS.test(rest)) parts = rest.split(/(?=[①②③④⑤⑥⑦⑧⑨])/);
  else if (plan === "toeic" && /[｜|]/.test(rest)) parts = rest.split(/\s*[｜|]\s*/);
  else if (plan === "toeic") parts = rest.split(/＋(?=下午|review|afternoon)|\s\+\s(?=review|afternoon)/i);
  else parts = [rest];
  const keep = plan === "speak" || plan === "write" || plan === "certs";
  return parts.map(p => p.trim()).filter(p => p && !/^[①②③④⑤⑥⑦⑧⑨]?\s*(休息|break\b)/i.test(p))
    .map(p => { const x = shorten(p, keep); return { t: x.t, m: x.m, kind: kindOf(x.t, plan) }; })
    .filter(x => x.t);
}
