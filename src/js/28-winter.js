/* ---------- winter-break plan (寒假課表) + bank-MA job prep: settings.career overrides CR_DEF (shallow per key).
   Day-card rows: résumé days, daily finance news (one-line note), Sunday notes + mixed no-notes redo, SPSS redo, competition retro,
   Excel/SQL project from March (spaced redo next day / 1 week / ~1 month), interview reviews. A ticked row becomes a real item {cr:key, dc:date}. ---------- */
const CR_DEF={
  wb:{start:"2026-12-28", end:"2027-02-21", comp:{from:"2027-01-06", to:"2027-01-15"}, retro:"2027-01-16", feb:"2027-02-01"},
  off:[{from:"2027-02-05",to:"2027-02-06",why:"過年"},{from:"2027-02-20",to:"2027-02-21",why:"多益"}],
  cv:[{id:"zh",date:"2027-01-17",mins:180},{id:"en",date:"2027-01-24",mins:180},{id:"star",date:"2027-02-14",mins:20},{id:"toeic",date:"2027-03-08",mins:15}],
  news:{start:"2026-12-28", end:"2027-08-31"},
  spss:["2027-01-31","2027-02-14"],
  xs:{start:"2027-03-01", wd:[3,6], mins:{3:50,6:80}, off:[{from:"2027-04-10",to:"2027-04-11",why:"信託考試"}], until:"2027-12-31"},
  iv:[], cheat:{}};
const CR_DATA="https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients";
const CR_XS=[
  {k:"x", zh:"Excel｜下載 UCI 台灣信用卡違約資料（30,000 位持卡人），轉成表格（Ctrl+T），用 XLOOKUP 把教育、婚姻代碼換成中文。要回答：每一欄代表什麼？", en:"Excel | Download the UCI Taiwan credit-card default data (30,000 cardholders), make it a table (Ctrl+T), use XLOOKUP to turn education and marriage codes into words. Answer: what does each column mean?"},
  {k:"x", zh:"Excel｜樞紐分析：列＝教育程度，值＝人數、違約的平均（＝違約率）。要回答：哪個教育程度違約率最高？", en:"Excel | Pivot table: rows = education, values = count and average of default (= default rate). Answer: which education level defaults most?"},
  {k:"x", zh:"Excel｜樞紐分組：年齡每 10 歲一組、額度分 5 級，做年齡×額度的違約率交叉表，加性別交叉分析篩選器。要回答：哪一格風險最高？", en:"Excel | Pivot grouping: age by 10 years, credit limit in 5 bands, age × limit default-rate table, add a sex slicer. Answer: which cell is riskiest?"},
  {k:"x", zh:"Excel｜不用樞紐，用 COUNTIFS、AVERAGEIFS 重算上一次的交叉表對答案；用 IF 加一欄「上個月有沒有遲繳」。要回答：遲繳過的人違約率是沒遲繳的幾倍？", en:"Excel | Without a pivot, rebuild last session's table with COUNTIFS / AVERAGEIFS and compare; add an IF column 'paid late last month'. Answer: how many times higher is the default rate of late payers?"},
  {k:"x", zh:"Excel｜樞紐分析圖＋條件式格式（熱度圖），每張圖下面用一句話寫結論。", en:"Excel | Pivot charts + conditional-format heat map; write a one-sentence conclusion under each chart."},
  {k:"x", zh:"Excel 小考｜計時 30 分，只用樞紐回答 3 題：婚姻×性別的違約率、繳款比（PAY_AMT1 ÷ BILL_AMT2）分組、哪個年齡層額度用得最滿。", en:"Excel quiz | 30 min timed, pivots only: default rate by marriage × sex; payment ratio (PAY_AMT1 ÷ BILL_AMT2) bands; which age group uses most of its limit."},
  {k:"q", zh:"SQL｜Kaggle Intro to SQL 第 1、2 課（Getting Started With SQL and BigQuery；Select, From & Where）：註冊 Kaggle，課文看完做練習。程式框架已寫好，只要填 SQL。要回答：用 WHERE 篩出一張表的部分資料要怎麼寫？", en:"SQL | Kaggle Intro to SQL lessons 1–2 (Getting Started With SQL and BigQuery; Select, From & Where): sign up, read, do the exercises. The code around it is ready; you only fill in SQL. Answer: how do you filter part of a table with WHERE?"},
  {k:"q", zh:"SQL｜Kaggle 第 3 課 Group By, Having & Count，做完練習。要回答：GROUP BY 和 HAVING 各在做什麼？HAVING 和 WHERE 差在哪？", en:"SQL | Kaggle lesson 3 Group By, Having & Count, do the exercise. Answer: what do GROUP BY and HAVING each do, and how is HAVING different from WHERE?"},
  {k:"q", zh:"SQL｜Kaggle 第 4 課 Order By（含日期處理），做完練習；剩下時間安裝 DB Browser for SQLite（免費），匯入 UCI 信用卡 CSV，用 GROUP BY 算各教育程度的違約率，要和 Excel S2 的結果一模一樣。", en:"SQL | Kaggle lesson 4 Order By (incl. dates), do the exercise; then install DB Browser for SQLite (free), import the UCI credit-card CSV and compute default rate by education with GROUP BY; it must match your Excel S2 result."},
  {k:"q", zh:"SQL｜Kaggle 第 5 課 As & With（別名和 CTE），做完練習。要回答：WITH 先算一張暫時的表，什麼時候比一次寫完好讀？", en:"SQL | Kaggle lesson 5 As & With (aliases and CTEs), do the exercise. Answer: when does a WITH step make a query easier to read?"},
  {k:"q", zh:"SQL｜Kaggle 第 6 課 Joining Data，做完練習，6 課全部完成可以下載結業證書；回到 UCI 資料自己建教育代碼對照表，用 JOIN 換成中文，再用 CASE WHEN 重算年齡×額度的違約率交叉表。", en:"SQL | Kaggle lesson 6 Joining Data, do the exercise; with all 6 done you can download the course certificate. Back on the UCI data: build an education code table, JOIN it for names, and rebuild the age × limit default-rate table with CASE WHEN."},
  {k:"q", zh:"SQL 小考｜計時 30 分，在 DB Browser 用 SQL 回答 Excel 小考那 3 題，答案要和 Excel 一樣；剩下時間挑一題 Kaggle 練習不看提示重做。", en:"SQL quiz | 30 min timed in DB Browser: answer the 3 Excel-quiz questions in SQL; answers must match Excel. Then redo one Kaggle exercise without hints."},
  {k:"p", zh:"專案｜定題：「如果你是信用卡部 MA，哪些客群下個月最可能違約？額度要怎麼調？」寫 3 個子問題，用 SQL 算出主要數字。", en:"Project | Question: 'As a card-division MA, which customers are most likely to default next month, and how would you change their limits?' Write 3 sub-questions and get the key numbers in SQL."},
  {k:"p", zh:"專案｜用 Excel 樞紐和圖做 3 張圖，各回答一個子問題。", en:"Project | Three Excel pivot charts, one per sub-question."},
  {k:"p", zh:"專案｜寫一頁結論：風險最高的客群、你的建議、資料限制（2005 年的資料、只有 6 個月）。", en:"Project | One-page conclusion: riskiest group, your recommendation, data limits (2005 data, only 6 months)."},
  {k:"p", zh:"專案｜濃縮成履歷一條（動詞＋方法＋數字結果）和 1 分鐘口述，錄音聽一次；把 cheat sheet 整理成一頁。", en:"Project | Turn it into one résumé bullet (verb + method + number) and a 1-minute pitch; record and listen once; tidy the cheat sheet into one page."}];
function crCfg(){ const s=settings().career||{}; return {...CR_DEF, ...s, wb:{...CR_DEF.wb, ...(s.wb||{})}, news:{...CR_DEF.news, ...(s.news||{})}, xs:{...CR_DEF.xs, ...(s.xs||{})}}; }
function crL(o){ return S.lang==="en" && o.en ? o.en : o.zh; }
function crOff(ds, L){ return (L||crCfg().off||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
const CR_MEMO=new Map();
function crSessions(){ const x=crCfg().xs, key=JSON.stringify(x); if (CR_MEMO.has(key)) return CR_MEMO.get(key);
  const out=[]; if (x.start) for (let d=x.start, i=0; out.length<CR_XS.length && i<400; d=addDays(d,1), i++){ if ((x.wd||[]).includes(parse(d).getDay()) && !crOff(d, x.off||[])) out.push(d); }
  CR_MEMO.set(key,out); return out; }
function crInBreak(ds){ const w=crCfg().wb; return ds>=w.start && ds<=w.end; }
function crComp(ds){ const c=crCfg().wb.comp; return !!c && ds>=c.from && ds<=c.to; }
function crSunRev(ds){ if (parse(ds).getDay()!==0 || !crInBreak(ds) || crComp(ds) || crOff(ds)) return false; const tc=settings().toeic||{}; return !(tc.moves||{})[ds] && tc.date!==ds; }
/* first Sunday on or after a date */
function crSunAfter(ds){ let d=ds; while (parse(d).getDay()!==0) d=addDays(d,1); return d; }
function crNewsOn(ds){ const n=crCfg().news; return !!n.start && ds>=n.start && (!n.end || ds<=n.end) && parse(ds).getDay()!==0 && !crOff(ds); }
function crLastSat(ds){ return parse(ds).getDay()===6 && parse(addDays(ds,7)).getMonth()!==parse(ds).getMonth(); }
/* the day's rows: [{key, ic, t, go}] */
function crTasks(ds){ const c=crCfg(), t=T("cr_t"), out=[];
  (c.cv||[]).forEach(v=>{ if (v.date===ds) out.push({key:"cv_"+v.id, ic:"📄", t:t.cv[v.id]?t.cv[v.id](v.mins):v.id}); });
  if (crNewsOn(ds)) out.push({key:"news", ic:"📰", t: parse(ds).getDay()===6 ? (crLastSat(ds)?t.newsMonth:t.newsWeek) : t.news});
  if (crSunRev(ds)) out.push({key:"rev", ic:"🔁", t:t.rev});
  if (c.wb.retro===ds) out.push({key:"retro", ic:"🏆", t:t.retro});
  (c.spss||[]).forEach((d,i)=>{ if (d===ds) out.push({key:"spss"+i, ic:"📈", t:i===0?t.spss:t.spss2}); });
  const L=crSessions(), i=L.indexOf(ds), x=c.xs;
  if (i>=0){ const n=i+1, w=[n-2>=1?t.xsW(n-2,t.ago1w):"", n-8>=1?t.xsW(n-8,t.ago1m):""].filter(Boolean).join("、");
    out.push({key:"xs", ic:"📊", t:t.xs(n, L.length, (x.mins||{})[parse(ds).getDay()]||60, w, crL(CR_XS[i]))}); }
  const j=L.indexOf(addDays(ds,-1)); if (j>=0 && i<0) out.push({key:"xr", ic:"📊", t:t.xr(j+1)});
  const last=L[L.length-1]; if (last && ds>addDays(last,14) && (!x.until || ds<=x.until) && parse(ds).getDay()===6 && parse(ds).getDate()<=7){ const m=parse(ds).getMonth(), a=(m*2)%6+1, b=7+(m*2+3)%6;
    out.push({key:"xm", ic:"📊", t:t.xm(a,b)}); }
  (c.iv||[]).forEach(v=>{ if (!v.date) return; if (addDays(v.date,-3)===ds) out.push({key:"iv3_"+v.id, ic:"🎯", t:t.iv3(v.name||"")}); if (addDays(v.date,-1)===ds) out.push({key:"iv1_"+v.id, ic:"🎯", t:t.iv1(v.name||"")}); });
  return out; }
function crItem(ds, key){ return (day(ds).items||[]).find(i=>i.cr===key); }
function crSet(ds, key, on, note){ const tk=crTasks(ds).find(x=>x.key===key), d=dayCopy(ds), i=d.items.findIndex(it=>it.cr===key);
  if (on){ const txt=(tk?tk.ic+" "+tk.t:key)+(note?"｜"+note:""); if (i<0) d.items.push({id:uid(), t:txt, d:true, cr:key, dc:ds, dn:today()<ds?ds:today(), ...(note?{note}:{})}); else { d.items[i].d=true; d.items[i].dn=today(); if (note){ d.items[i].note=note; d.items[i].t=txt; } } }
  else if (i>=0) d.items.splice(i,1);
  save("days/"+ds,d,200); }
function crVirtualLi(ds){ return crTasks(ds).map(x=> crItem(ds,x.key) ? "" : `<li class="item tc-v"><input type="checkbox" data-act="cr-toggle" data-key="${x.key}" data-date="${ds}" aria-label="${T("done")}"><span class="t">${x.ic} ${esc(x.t)}</span><span class="acts"><button class="ghost mini" data-act="cr-go" data-to="${x.key==="news"?"news":x.key==="rev"?"wb-rev":x.key.startsWith("x")?"wb-xs":"wb-more"}">${T("cr_go")}</button></span></li>`).join(""); }
function crSave(fn){ const st=clone(settings()), o=clone(st.career||{}); fn(o); st.career=o; CR_MEMO.clear(); save("settings/main",st,50); }
/* the timetable: type of a break day and its blocks [time, minutes, icon, text, tab] */
function wbType(ds){ const c=crCfg(), w=c.wb; if (ds<w.start || ds>w.end) return null; const tc=settings().toeic||{};
  if (tc.date===ds) return "exam"; if (addDays(tc.date||"",-1)===ds) return "eve"; if (crOff(ds)) return "off"; if (crComp(ds)) return "comp";
  if ((c.lite||[]).some(x=>x && x.date===ds)) return "lite";
  const wd=parse(ds).getDay(); if ((tc.moves||{})[ds]) return tc.diag && ds<tc.diag ? "sat0" : "mock"; if (wd===6) return tc.diag && ds<tc.diag ? "sat0" : "sat"; if (wd===0) return "sun"; return ds>=w.feb ? "feb" : "wk"; }
function wbBlocks(type, ds){ const B=T("wb_b"), fe=type==="feb", tm=fe?30:20, extra=[];
  if (ds){ crTasks(ds).forEach(x=>{ if (x.key.startsWith("cv_")||x.key.startsWith("spss")||x.key==="retro") extra.push(["15:00", x.key==="retro"?30:x.key.startsWith("spss")?(x.key==="spss0"?90:20):(crCfg().cv.find(v=>"cv_"+v.id===x.key)||{}).mins||60, x.ic, x.t, "wb-more"]); }); }
  const wk=[["08:30",tm,"🎧",B.tcL,"toeic"],["08:50",30,"🇯🇵",B.jpA,"japan"],["09:20",60,"🇯🇵",B.jpN,"japan"],["10:20",15,"☕",B.brk,""],["10:35",45,"🇯🇵",B.jpP,"japan"],["11:20",20,"🏦",B.cf,"certs"],["11:40",0,"🍱",B.lunch,""],
    ["13:30",tm,"✏️",B.tcM,"toeic"],["13:50",25,"🗣",B.sk,"speak"],["14:15",5,"🧮",B.cm,"speak"],["14:20",0,"🏃",B.free,""],["16:30",30,"🇯🇵",B.jpL,"japan"],["20:00",tm,"🌙",B.tcE,"toeic"],["20:30",15,"📰",B.news,"news"]];
  const R={
    wk, feb:wk,
    sat:[["08:30",120,"📝",B.mock,"toeic"],["10:30",15,"☕",B.brk,""],["10:45",30,"🇯🇵",B.jpA,"japan"],["11:15",60,"🇯🇵",B.jpQ,"japan"],["12:15",0,"🍱",B.lunch,""],["13:30",60,"📝",B.mockR,"toeic"],["14:30",45,"🇯🇵",B.jpR,"japan"],["15:15",15,"☕",B.brk,""],["15:30",30,"🇯🇵",B.jpL,"japan"],["16:00",20,"🏦",B.cf,"certs"],["16:20",20,"🗣",B.skSat,"speak"],["20:30",15,"📰",B.newsSat,"news"]],
    lite:[["20:00",20,"🏦",B.cf,"certs"],["20:20",20,"🗣",B.sk,"speak"],["20:40",5,"🧮",B.cm,"speak"],["20:45",15,"📰",B.news,"news"]],
    sat0:[["08:30",45,"🎧",B.ytL,"toeic"],["09:15",45,"🎧",B.ytR,"toeic"],["10:00",15,"☕",B.brk,""],["10:15",30,"🇯🇵",B.jpA,"japan"],["10:45",60,"🇯🇵",B.jpN,"japan"],["11:45",0,"🍱",B.lunch,""],
      ["13:30",45,"🇯🇵",B.jpP,"japan"],["14:15",15,"☕",B.brk,""],["14:30",30,"🇯🇵",B.jpL,"japan"],["15:00",20,"🏦",B.cf,"certs"],["15:20",20,"🗣",B.skSat,"speak"],["20:30",15,"📰",B.newsSat,"news"]],
    mock:[["08:30",120,"📝",B.mock,"toeic"],["10:30",0,"🍱",B.lunch,""],["13:30",60,"📝",B.mockR,"toeic"],["14:30",15,"🇯🇵",B.jpSun,"japan"],["15:00",0,"🏃",B.free,""]],
    sun:[["10:00",15,"🇯🇵",B.jpSun,"japan"],["10:15",30,"📚",B.tcW,"toeic"],["10:45",15,"💼",B.cs,"speak"],["11:00",45,"🔁",B.rev,"wb-rev"],["11:45",0,"🏃",B.free,""]],
    comp:[["08:00",30,"🇯🇵",B.jpComp,"japan"],["09:00",0,"🏆",B.comp,""],["22:00",15,"📰",B.news,"news"]],
    off:[["",0,"🧧",B.off,""]], eve:[["",30,"📚",B.eve,"toeic"],["",0,"😴",B.sleep,""]], exam:[["",0,"💪",B.exam,"toeic"]]};
  const L=(R[type]||[]).slice();
  if ((type==="wk"||type==="feb") && !wrStop()){ const k=ds?wrKind(ds):"new", f=L.findIndex(b=>b[2]==="🏃"); if (k && f>=0) L.splice(f,0,["14:20",ds?wrMins(ds):wrCfg().mins,"✍️",ds?wrTaskText(ds):T("wb_wr"),"write"]); }
  if (type==="sun" && ds && !crSunRev(ds)) L.splice(L.findIndex(b=>b[4]==="wb-rev"),1);
  if (type==="sun" && ds && !cnKind(ds)) { const k=L.findIndex(b=>b[2]==="💼"); if (k>=0) L.splice(k,1); }
  if ((type==="sat"||type==="sat0") && ds && parse(ds).getDay()===6 && !crNewsOn(ds)) L.pop();
  // a plan that starts on a Sunday: that day only has the TOEIC listening test and the first Japanese lesson
  if (type==="sat0" && ds && parse(ds).getDay()===0) return L.filter(b=>!["certs","speak","news"].includes(b[4])).concat(extra).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  return L.concat(extra).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0); }
function wbMins(L){ return L.reduce((s,b)=>s+(+b[1]||0),0); }
function wbHm(m){ const h=Math.floor(m/60), r=m%60; return h ? (r?T("wb_hm",h,r):T("wb_h",h)) : T("wb_m",r); }
function wbTable(L){ return `<ol class="wb-tt">${L.map(b=>`<li class="${b[1]?"":"gap"}"><span class="wb-tm">${b[0]}</span><span class="wb-ic">${b[2]}</span><span class="wb-tx">${esc(b[3])}</span><span class="wb-mn">${b[1]?b[1]+T("wb_min"):""}</span>${b[4]?`<button class="ghost mini" data-act="cr-go" data-to="${b[4]}">${T("cr_go")}</button>`:""}</li>`).join("")}</ol>`; }
/* Sunday mixed redo: what to redo from 1 week and ~1 month ago, built from the other plans */
function crRevParts(ds){ const t=T("cr_rv"), out=[]; const fm=cfAll().list.find(x=>x.id==="fmk");
  const fmAt=d0=>{ if (!fm) return null; for (let d=d0, i=0; i<6; d=addDays(d,1), i++){ const k=cfTask(fm,d); if (k) return [d, k.replace(T("cf_mins",+fm.mins||30),"").replace(T("cf_redo"),"")]; } return null; };
  const a=fmAt(addDays(ds,-6)), b=fmAt(addDays(ds,-27)); if (a||b) out.push({ic:"🏦", t:t.cf(a?md(a[0])+" "+a[1]:"", b?md(b[0])+" "+b[1]:"")});
  let cm=null; for (let d=addDays(ds,-6); d<ds; d=addDays(d,1)) if (cnKind(d)==="cm"){ cm=d; break; }
  if (cm) out.push({ic:"🧮", t:t.cm(md(cm)), qs:cmFor(cm)});
  let sp=null; for (let d=addDays(ds,-6); d<ds; d=addDays(d,1)){ const x=spDoc(d); if (x && x.title && !String(d).startsWith("c")){ sp=[d,x.title]; break; } }
  if (sp) out.push({ic:"🗣", t:t.sk(md(sp[0]), sp[1]), go:sp[0]});
  const r=crCfg().wb.retro; if (r){ if (crSunAfter(addDays(r,7))===ds) out.push({ic:"🏆", t:t.retro1}); if (crSunAfter(addDays(r,28))===ds) out.push({ic:"🏆", t:t.retro2}); }
  out.push({ic:"📝", t:t.tc}); out.push({ic:"🇯🇵", t:t.jp});
  return out; }
function crNextSun(t){ const c=crCfg().wb; let d=t<c.start?c.start:t; for (let i=0; i<70; i++, d=addDays(d,1)){ if (d>c.end) return null; if (crSunRev(d)) return d; } return null; }
function crCheat(k, ph, rows=3){ const v=(crCfg().cheat||{})[k]||""; return `<textarea class="wb-cheat" data-act="cr-cheat" data-k="${esc(k)}" rows="${rows}" placeholder="${esc(ph)}">${esc(v)}</textarea>`; }
function crNewsLog(){ const out=[]; const t=today(); for (let d=t, i=0; i<60 && out.length<14; d=addDays(d,-1), i++){ const it=crItem(d,"news"); if (it && it.note) out.push([d,it.note]); } return out; }
function crForm(){ const c=crCfg(), f=(k,lab,v,ty="date")=>`<label>${lab}<input type="${ty}" data-k="${k}" value="${esc(String(v??""))}"></label>`, cv=k=>(c.cv.find(v=>v.id===k)||{}).date;
  return `<form class="tc-form cf-form" data-act="cr-save">${f("cv_zh",T("cr_f_cvzh"),cv("zh"))}${f("cv_en",T("cr_f_cven"),cv("en"))}${f("cv_star",T("cr_f_star"),cv("star"))}${f("cv_toeic",T("cr_f_cvtc"),cv("toeic"))}
    ${f("spss0",T("cr_f_spss"),(c.spss||[])[0])}${f("spss1",T("cr_f_spss2"),(c.spss||[])[1])}${f("news_start",T("cr_f_ns"),c.news.start)}${f("news_end",T("cr_f_ne"),c.news.end)}${f("xs_start",T("cr_f_xs"),c.xs.start)}
    <button class="primary" type="submit">${T("tc_save")}</button><button class="ghost" type="button" data-act="cr-edit">${T("tc_cancel")}</button></form>`; }
