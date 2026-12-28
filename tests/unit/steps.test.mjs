// 今天的學習: plan text → short steps by kind (lib/steps.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../../lib/steps.js";

test("TOEIC weekday splits into listening / words / listening, notes dropped", () => {
  const r = S.split("60 分｜🎧 Part 2 二十題（注意同音陷阱、間接回答）｜✏️ 單字 20｜🌙 Part 3 聽寫一段：寫下→對稿→再聽→跟讀", "toeic");
  assert.deepEqual(r.map(x => [x.t, x.kind]), [["Part 2 二十題", "listen"], ["單字 20", "vocab"], ["Part 3 聽寫一段", "listen"]]);
  assert.deepEqual(S.split("🎧 Part 3 兩組｜✏️ Part 5 十題｜🌙 Part 7 多篇 2 組（計時）", "toeic").map(x => x.kind), ["listen", "read", "read"]);
  assert.deepEqual(S.split("官方題本整份模考（起點，早上計時 2 小時）＋下午檢討錯題、記下分數", "toeic").map(x => x.kind), ["test", "review"]);
});
test("Japanese five blocks: rest left out, minutes kept, cards are words", () => {
  const r = S.split("180 分｜① 單字卡 30 分（打開日文頁的單字卡，50 音已經內建） ② 新課 60 分：平假名 あ–な行 25 字，看記憶圖像、寫 3 遍、加進單字卡 ③ 休息 15 分 ④ 練習 45 分：寫一遍今天的假名，看字念出來 ⑤ 聽力 30 分：五十音發音音檔跟讀", "japan");
  assert.deepEqual(r.map(x => [x.t, x.m, x.kind]), [["單字卡", 30, "vocab"], ["新課：平假名 あ–な行 25 字", 60, "japan"], ["練習：寫一遍今天的假名", 45, "japan"], ["聽力：五十音發音音檔跟讀", 30, "listen"]]);
});
test("one-step plans keep their title", () => {
  assert.deepEqual(S.split("寫作 S1：Ask an agency for a quote（30 分）", "write"), [{ t: "寫作 S1：Ask an agency for a quote", m: 30, kind: "write" }]);
  assert.equal(S.split("金融新聞：挑 1 則，寫一句「發生什麼＋對銀行有什麼影響」", "news")[0].t, "金融新聞：挑 1 則");
});
