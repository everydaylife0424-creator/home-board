/* ---------- finance certificates (bank MA): settings.certs {list:[{id,name,nameEn,short,shortEn,org,orgEn,date,tbd,regFrom,regTo,regDone,start,mins,plan,parts:[{n,nEn,c,u}],rev,note,noteEn,src,done}], off:[{from,to,why}]}
   defaults in CF_DEF until Adam edits one; a day's task becomes a real item {cf:id, dc:date} on the day card only when ticked (like Japanese) ---------- */
const CF_SRC="https://www.tabf.org.tw/StaticPage.aspx?id=18";
const CF_DEF={off:[{from:"2027-01-06",to:"2027-01-15",why:"清大管顧競賽"},{from:"2027-02-05",to:"2027-02-06",why:"過年"},{from:"2027-02-20",to:"2027-02-21",why:"多益"}], list:[
  {id:"fmk", name:"金融市場常識與職業道德", nameEn:"Financial Market Knowledge & Ethics", short:"金常道", shortEn:"Ethics", org:"台灣金融研訓院（每月筆試）", orgEn:"TABF (monthly paper test)",
    date:"2027-02-27", tbd:true, regFrom:null, regTo:null, start:"2026-12-28", mins:20, plan:true, rev:4,
    parts:[{n:"常識",nEn:"Knowledge",c:558,u:"題"},{n:"道德",nEn:"Ethics",c:616,u:"題"}],
    note:"銀行新人幾乎都要（金融從業人員的基本門檻），100 題 60 分鐘、70 分及格，116 年版題庫 1,174 題（常識 558、道德 616），2027 起適用。研訓院每月都有筆試場次，2 月場次 1/22 公告；考試日先填 2/27（待公告），公告後按 ✎ 改。若 2 月場在 2/21 以前，改報 3 月場，避免和多益撞。",
    noteEn:"Almost every bank asks new hires for it. 100 questions, 60 min, pass at 70; the 2027 bank has 1,174 questions. TABF holds it monthly; the February date is announced 1/22. 2/27 is a placeholder: edit it with ✎ once announced. If February falls before 2/21, take the March one.",
    src:"https://www.tabf.org.tw/License.aspx"},
  {id:"trust", name:"信託業業務人員信託業務專業測驗", nameEn:"Trust Business Professional Test", short:"信託", shortEn:"Trust", org:"台灣金融研訓院 第 64 期", orgEn:"TABF, session 64",
    date:"2027-04-11", tbd:false, regFrom:"2027-02-23", regTo:"2027-03-22", start:"2027-02-22", mins:40, plan:true, rev:6,
    parts:[{n:"信託法規",nEn:"Trust law",c:8,u:"段"},{n:"信託實務",nEn:"Trust practice",c:12,u:"段"}],
    note:"銀行理專、財管、MA 輪調常要求。法規 50 題 60 分、實務 80 題 90 分；兩科合計 140 分且每科 60 分以上才及格。多益考完才開始，開學後每天 40 分：每「段」= 讀講義一小節＋做那節題目，最後 6 天做歷屆試題。下一場 10/16（報名 8/24–9/20）。",
    noteEn:"Often required for wealth management and MA rotations. Law 50 Qs / 60 min, practice 80 Qs / 90 min; pass = 140 total and 60+ each. Starts after the TOEIC test, 40 min a day: one part = one study-guide section plus its questions; last 6 days are past papers. Next sitting 10/16.",
    src:CF_SRC},
  {id:"aml", name:"防制洗錢與打擊資恐專業人員測驗", nameEn:"AML/CFT Professional Test", short:"洗防", shortEn:"AML", org:"台灣金融研訓院等", orgEn:"TABF and others",
    date:null, tbd:true, regFrom:null, regTo:null, start:null, mins:30, plan:false, rev:5, parts:[{n:"法規與實務",nEn:"Rules & practice",c:10,u:"段"}],
    note:"銀行很看重，櫃檯、法遵、MA 都用得到。研訓院 2027 只排 4/11 一場（報名 2/23–3/22），和信託同一天；證基會、保發中心的場次待公告。建議信託考完再排，日期定了按 ✎ 填上並勾「排進每日」。",
    noteEn:"Banks value it (branch, compliance, MA). TABF has only 4/11 in 2027, the same day as Trust; other organizers' dates are not out yet. Plan it after Trust: fill in the date with ✎.",
    src:CF_SRC},
  {id:"fp", name:"理財規劃人員專業能力測驗", nameEn:"Financial Planning Test", short:"理財", shortEn:"Planning", org:"台灣金融研訓院 第 51 屆", orgEn:"TABF, session 51",
    date:"2027-11-20", tbd:false, regFrom:"2027-10-05", regTo:"2027-11-01", start:null, mins:40, plan:false, rev:6, parts:[{n:"理財工具",nEn:"Tools",c:10,u:"段"},{n:"理財規劃實務",nEn:"Practice",c:10,u:"段"}],
    note:"財富管理方向加分。3/14 那場（報名 1/19–2/22）和多益、開學撞，所以排 11/20。下學期再按 ✎ 設開始日。",
    noteEn:"A plus for wealth management. The 3/14 sitting clashes with TOEIC, so 11/20; set a start date with ✎ next semester.", src:CF_SRC},
  {id:"credit", name:"初階授信人員專業能力測驗", nameEn:"Basic Credit Officer Test", short:"授信", shortEn:"Credit", org:"台灣金融研訓院 第 50 屆", orgEn:"TABF, session 50",
    date:"2027-10-16", tbd:false, regFrom:"2027-08-24", regTo:"2027-09-20", start:null, mins:40, plan:false, rev:6, parts:[{n:"授信實務",nEn:"Credit practice",c:20,u:"段"}],
    note:"偏法金（企業放款），MA 分到法金才急。2027 另有 3/14 一場（報名 1/19–2/22）。之後再決定要不要考。",
    noteEn:"For corporate banking; only urgent if you land there. Also 3/14 in 2027. Decide later.", src:CF_SRC}]};
function cfAll(){ const s=settings().certs; return s && Array.isArray(s.list) ? s : CF_DEF; }
function cfTx(x,k){ return S.lang==="en" && x[k+"En"] ? x[k+"En"] : x[k]; }
function cfOff(ds){ return (cfAll().off||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function cfOn(x){ return x && x.plan && x.start && x.date && x.date>x.start && !x.done; }
const CF_MEMO=new Map();
function cfDays(x){ const key=JSON.stringify([x.start,x.date,cfAll().off]); if (CF_MEMO.has(key)) return CF_MEMO.get(key);
  const out=[]; for (let d=x.start; d<x.date; d=addDays(d,1)){ if (parse(d).getDay()!==0 && !cfOff(d)) out.push(d); } CF_MEMO.set(key,out); return out; }
/* split the study days: parts in order (by size), then the last rev days are past papers / mock + misses */
function cfTask(x, ds){ if (!cfOn(x) || ds<x.start || ds>x.date) return null; const t=T("cf_t");
  if (ds===x.date) return t.exam; const L=cfDays(x), i=L.indexOf(ds); if (i<0) return null;
  const rev=Math.min(+x.rev||0, Math.floor(L.length/4)), n=L.length-rev, pre=T("cf_mins", +x.mins||30);
  if (i>=n) return pre+(i===L.length-1 ? t.last : t.rev(i-n+1, rev));
  const parts=x.parts||[], tot=parts.reduce((s,p)=>s+(+p.c||0),0)||1, a=Math.floor(i*tot/n)+1, b=Math.max(a, Math.floor((i+1)*tot/n)), pb=i>0?Math.max(Math.floor((i-1)*tot/n)+1, Math.floor(i*tot/n)):0;
  const seg=[]; let off=0; for (const p of parts){ const c=+p.c||0, lo=Math.max(a,off+1)-off, hi=Math.min(b,off+c)-off; off+=c; if (lo>hi) continue; const nm=cfTx(p,"n"), r=lo===hi?lo:lo+"–"+hi;
    seg.push(p.u==="題" ? t.q(nm, r) : (a<=pb && !seg.length ? t.cont(nm, lo, c) : t.sec(nm, r, c))); }
  if (seg.length) return pre+(i>0 && parts.some(p=>p.u==="題") ? T("cf_redo") : "")+seg.join("、");
  return pre+t.rev(1,1); }
function cfItem(ds, id){ return (day(ds).items||[]).find(i=>i.cf===id); }
function cfSet(ds, id, on){ const x=cfAll().list.find(c=>c.id===id); if (!x) return; const d=dayCopy(ds), i=d.items.findIndex(it=>it.cf===id);
  if (on){ if (i<0) d.items.push({id:uid(), t:"🏦 "+cfTx(x,"short")+"｜"+cfTask(x,ds), d:true, cf:id, dc:ds, dn:today()<ds?ds:today()}); else { d.items[i].d=true; d.items[i].dn=today(); } }
  else if (i>=0) d.items.splice(i,1);
  save("days/"+ds,d,200); }
function cfRegMsg(x, ds){ if (!x.regTo || x.regDone || x.done) return ""; const f=x.regFrom||x.regTo, nm=cfTx(x,"short");
  return ds===f ? T("cf_reg_opens", nm, md(x.regTo)) : (ds>=addDays(x.regTo,-3) && ds<=x.regTo && ds>=f) ? T("cf_reg_closing", nm, md(x.regTo)) : ""; }
function cfVirtualLi(ds){ return cfAll().list.map(x=>{ let h=""; const tk=cfTask(x,ds);
    if (tk && !cfItem(ds,x.id)) h+=`<li class="item tc-v"><input type="checkbox" data-act="cf-toggle" data-id="${x.id}" data-date="${ds}" aria-label="${T("done")}"><span class="t">🏦 ${esc(cfTx(x,"short"))}｜${esc(tk)}</span><span class="acts"><button class="ghost mini" data-act="cf-go">${T("cf_go")}</button></span></li>`;
    const r=cfRegMsg(x,ds); if (r) h+=`<li class="item tc-v"><input type="checkbox" data-act="cf-reg-done" data-id="${x.id}" aria-label="${T("tc_reg_mark")}"><span class="t">📝 ${esc(r)}</span><span class="acts"><button class="ghost mini" data-act="cf-go">${T("cf_go")}</button></span></li>`;
    return h; }).join(""); }
function cfCount(x, from, to){ let a=0,b=0,m=0; if (!cfOn(x)) return {a,b,m}; for (let d=from<x.start?x.start:from; d<=to && d<x.date; d=addDays(d,1)){ if (!cfTask(x,d)) continue; b++; const it=cfItem(d,x.id); if (it&&it.d){ a++; m+=(+x.mins||30); } } return {a,b,m}; }
function cfSave(fn){ const st=clone(settings()), o=clone(cfAll()); fn(o); st.certs=o; CF_MEMO.clear(); save("settings/main",st,50); render(); }
function cfForm(x){ const f=(k,lab,v,ty="date",ex="")=>`<label>${lab}<input type="${ty}" data-k="${k}" value="${esc(String(v??""))}" ${ex}></label>`;
  return `<form class="tc-form cf-form" data-act="cf-save" data-id="${x.id}">${f("date",T("cf_date"),x.date)}<label class="cf-ck"><input type="checkbox" data-k="tbd" ${x.tbd?"checked":""}> ${T("cf_tbd")}</label>
    ${f("regFrom",T("tc_reg_from"),x.regFrom)}${f("regTo",T("tc_reg_to"),x.regTo)}${f("start",T("cf_start"),x.start)}${f("mins",T("cf_mins_l"),x.mins,"number",'inputmode="numeric" min="5" max="240" step="5"')}
    <label class="cf-ck"><input type="checkbox" data-k="plan" ${x.plan?"checked":""}> ${T("cf_plan_on")}</label><label class="cf-ck"><input type="checkbox" data-k="done" ${x.done?"checked":""}> ${T("cf_passed")}</label>
    <button class="primary" type="submit">${T("tc_save")}</button><button class="ghost" type="button" data-act="cf-edit" data-id="">${T("tc_cancel")}</button></form>`; }
function cfCard(x, t){ const on=cfOn(x), left=x.date?daysBetween(t,x.date):null, all=cfCount(x,x.start||t,x.date||t), sofar=cfCount(x,x.start||t,t);
  const mon=mondayOf(parse(t)), week=Array.from({length:7},(_,i)=>addDays(mon,i));
  const row=ds=>{ const tk=cfTask(x,ds), it=cfItem(ds,x.id); if (!tk) return `<li class="tc-day rest ${ds===t?"today":""}"><span class="tc-dd">${md(ds)} ${dow(ds)}</span><span class="sub">${x.start&&ds>=x.start&&ds<x.date?esc((cfOff(ds)||{}).why||T("tc_rest")):""}</span></li>`;
    return `<li class="tc-day ${ds===t?"today":""} ${it&&it.d?"done":ds<t?"miss":""}"><span class="tc-dd">${md(ds)} ${dow(ds)}</span><label><input type="checkbox" data-act="cf-toggle" data-id="${x.id}" data-date="${ds}" ${it&&it.d?"checked":""}> <span>${esc(tk)}</span></label></li>`; };
  const reg = x.regTo ? `<span class="cf-chip ${!x.regDone&&t>=(x.regFrom||t)&&t<=x.regTo?"tc-reg-open":""}">${T("tc_reg")} ${md(x.regFrom||x.regTo)}–${md(x.regTo)}｜${x.regDone?T("tc_reg_done"):t<(x.regFrom||t)?T("tc_reg_soon",daysBetween(t,x.regFrom||t)):t<=x.regTo?T("tc_reg_left",daysBetween(t,x.regTo)):T("tc_reg_closed")}</span><label class="sub cf-ck"><input type="checkbox" data-act="cf-reg-done" data-id="${x.id}" ${x.regDone?"checked":""}> ${T("tc_reg_mark")}</label>` : `<span class="cf-chip">${T("tc_reg")}｜${T("cf_tbd")}</span>`;
  const weeks = on ? (()=>{ const w0=mondayOf(parse(x.start)), W=Math.max(1,Math.ceil((daysBetween(w0,x.date)+1)/7));
    return Array.from({length:W},(_,i)=>{ const a=addDays(w0,i*7), b=addDays(a,6), k=cfCount(x,a,b), first=cfDays(x).find(d=>d>=a&&d<=b);
      return `<li class="${t>=a&&t<=b?"cur":""}"><b>${md(a<x.start?x.start:a)}–${md(b>x.date?x.date:b)}</b><span class="t">${first?esc(cfTask(x,first).replace(T("cf_mins",+x.mins||30),"")):esc((cfOff(a)||cfOff(addDays(a,2))||{}).why||(b>=x.date?T("cf_t").exam:T("tc_rest")))}</span><span class="tc-wn">${k.a}/${k.b}</span></li>`; }).join(""); })() : "";
  return `<div class="card cf-card ${on?"":"later"} ${x.done?"passed":""}" id="cf-${x.id}">
    <div class="cf-h"><div><h3>${esc(cfTx(x,"name"))}</h3><p class="sub">${esc(cfTx(x,"org"))}</p></div>
      <div class="cf-big"><b>${x.done?T("cf_passed_b"):x.date?T("tc_d",left):T("cf_tbd")}</b><span class="sub">${x.date?T("cf_exam_on",md(x.date)+" "+dow(x.date)):""}${x.tbd&&x.date?" · "+T("cf_tbd"):""}</span></div>
      <button class="icon-btn" data-act="cf-edit" data-id="${x.id}" title="${T("cf_edit")}">✎</button></div>
    <div class="cf-meta">${reg}${on?`<span class="cf-chip">${T("cf_daily",+x.mins||30)}</span><span class="cf-chip">${T("cf_prog",sofar.a,all.b)}</span>`:`<span class="cf-chip">${x.done?T("cf_passed_b"):T("cf_not_planned")}</span>`}</div>
    ${S.cfEdit===x.id?cfForm(x):""}
    <p class="cf-note">${esc(cfTx(x,"note")||"")} ${x.src?`<a href="${esc(safeUrl(x.src))}" target="_blank" rel="noopener">${T("cf_src")}</a>`:""}</p>
    ${on?`<h4>${T("tc_week")}</h4>${week[6]<x.start?`<p class="sub">${T("cf_starts",md(x.start)+" "+dow(x.start))}</p>`:`<ul class="tc-week">${week.map(row).join("")}</ul>`}<details class="tc-plan"><summary><h4>${T("tc_plan")}</h4></summary><ul class="tc-wks">${weeks}</ul></details>`:""}</div>`; }
function viewCerts(){ const c=cfAll(), t=today(), L=c.list, on=L.filter(cfOn), later=L.filter(x=>!cfOn(x));
  const mon=mondayOf(parse(t)), wk=on.reduce((s,x)=>{ const k=cfCount(x,mon,addDays(mon,6)); return {a:s.a+k.a,b:s.b+k.b}; },{a:0,b:0}), next=on.filter(x=>x.date>=t).sort((a,b)=>a.date<b.date?-1:1)[0];
  return `<section class="block certs">
    <div class="tc-head card"><div class="tc-big"><b>${next?T("tc_d",daysBetween(t,next.date)):"—"}</b><span class="sub">${next?esc(cfTx(next,"short"))+" "+T("cf_exam_on",md(next.date)):""}</span></div>
      <div class="tc-st"><span class="sub">${T("cf_goal")}</span><b>${T("cf_goal_v")}</b></div>
      <div class="tc-st"><span class="sub">${T("tc_week")}</span><b>${T("tc_done",wk.a,wk.b)}</b></div>
      <div class="tc-st"><span class="sub">${T("cf_order")}</span><b>${on.map(x=>esc(cfTx(x,"short"))).join(" → ")||"—"}</b></div></div>
    <div class="cf-grid">${on.map(x=>cfCard(x,t)).join("")}</div>
    <h3 class="cf-later-h">${T("cf_later")}</h3><div class="cf-grid">${later.map(x=>cfCard(x,t)).join("")}</div>
    <details class="card tc-plan tc-basis"><summary><h3>${T("tc_basis")}</h3></summary><ul>${T("cf_basis").map(x=>`<li>${esc(x)}</li>`).join("")}</ul><p class="sub"><a href="${CF_SRC}" target="_blank" rel="noopener">${T("cf_src_all")}</a></p></details>
  </section>`; }

