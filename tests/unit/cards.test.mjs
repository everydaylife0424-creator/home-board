import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../../lib/cards.js";

test("kana decks follow the plan's six kana lessons", () => {
  const n = L => C.KANA.filter(x => x.L === L).length;
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(n), [25, 21, 58, 25, 46, 33]);
  assert.equal(C.KANA.length, 208); assert.equal(C.LOAN.length, 20);
  assert.equal(new Set(C.KANA.map(x => x.id)).size, 208);
  assert.equal(C.kanaCard("k:シ").r, "shi");
});

test("typed answers accept Hepburn and kunrei, catch look-alikes", () => {
  const shi = C.kanaCard("h:し");
  assert.ok(C.kanaOk(shi, "shi") && C.kanaOk(shi, "si") && C.kanaOk(shi, " SHI "));
  assert.ok(!C.kanaOk(shi, "chi") && !C.kanaOk(shi, ""));
  assert.equal(C.kanaMixed(C.kanaCard("k:シ"), "tsu"), "ツ");
  assert.equal(C.kanaMixed(C.kanaCard("h:を"), "o"), null, "を read as o is right, not a mix-up");
  assert.ok(C.kanaOk(C.kanaCard("h:を"), "o"));
  assert.ok(C.readOk("しゅくだい", "syukudai") && C.readOk("がっこう", "gakkō") && C.readOk("がっこう", "gakkou") && !C.readOk("がっこう", "gakko"));
  assert.equal(C.romaji("コーヒー"), "koohii"); assert.equal(C.romaji("マッチ"), "matchi"); assert.equal(C.romaji("ちょっと"), "chotto");
  assert.ok(C.lookAlikes("シ").includes("ツ"));
});

test("scheduling: right answers spread out, a miss comes back tomorrow, grades keep their order", () => {
  let c = null, t = "2026-12-28";
  const iv0 = C.intervals(c, t).iv; assert.ok(iv0[1] === 1 && iv0[2] < iv0[3] && iv0[3] < iv0[4]);
  const gaps = [];
  for (let i = 0; i < 4; i++) { c = C.review(c, 3, t); gaps.push(C.between(t, c.due)); t = c.due; }
  assert.ok(gaps.every((g, i) => i === 0 || g > gaps[i - 1]), "each right answer waits longer: " + gaps);
  const before = c.s; c = C.review(c, 1, t);
  assert.equal(c.due, C.addDays(t, 1)); assert.equal(c.lapse, 1); assert.ok(c.s < before);
  const again = C.review(c, 4, t); assert.equal(again.due, c.due, "a second grade on the same day leaves the schedule alone");
  assert.ok(C.intervals(null, t, { ret: 0.95 }).iv[3] <= C.intervals(null, t, { ret: 0.85 }).iv[3]);
});

test("session queue mixes reviews and spreads new cards", () => {
  const due = Array.from({ length: 10 }, (_, i) => ({ id: "d" + i })), fresh = Array.from({ length: 5 }, (_, i) => ({ id: "n" + i }));
  const q = C.buildQueue(due, fresh, "x");
  assert.equal(q.length, 15); assert.notEqual(q.slice(0, 5).filter(x => x[0] === "n").length, 5);
  assert.deepEqual(q.filter(x => x[0] === "n"), ["n0", "n1", "n2", "n3", "n4"], "new cards keep lesson order");
  assert.deepEqual(C.buildQueue([], fresh, "x"), ["n0", "n1", "n2", "n3", "n4"]);
});

test("shuffle really mixes, and differs by seed", () => {
  const a = Array.from({ length: 8 }, (_, i) => String(i));
  const x = C.shuffle(a, "2026-12-28"), y = C.shuffle(a, "2026-12-29");
  assert.notDeepEqual(x, a); assert.notDeepEqual(x, y); assert.deepEqual([...x].sort(), a);
});
