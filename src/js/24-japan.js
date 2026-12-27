/* ---------- Japanese (JLPT): settings.jp {start,date,target:"N3",regFrom,regTo,regDone,lightTo,minL,minF,ph:{kanji,n5,n4,n3,mock},off:[{from,to,why}],anki:[{from,to,why,m}],mocks:[{id,date,lv,s:[..]}]}
   phases: kana (from start) → kanji (Anki only) → n5 (Japan Society Japanese Language Lessons 1–24 grammar + Waku Waku Japanese 1–50 phrases; Higacchi vocab + 出口日語 grammar videos follow 大家的日本語 1–25, 26–50 in n4; Adam 2026-12-27) → n4 (総まとめ N4, 42 days) → n3 (総まとめ N3) → mock. Target is fixed at N3 (Adam, 2026-12-17).
   minutes: minL a day up to lightTo (winter break), minF after; Sunday 15 (Anki only); anki ranges = Anki-only days (e.g. a competition), off = no task.
   a study day is split into blocks (jpBlocks): Anki → new lesson (ends with a self-quiz) → break → mixed practice of earlier lessons → listening. Saturday = cumulative quiz.
   a day's task becomes a real item {jp:date} on that day's card only when it is ticked ---------- */
const JP_DEF={start:"2026-12-28", date:"2027-07-04", target:"N3", regFrom:"2027-03-15", regTo:"2027-03-31", lightTo:"2027-02-21", minL:180, minF:120,
  ph:{kanji:"2027-01-06", n5:"2027-01-16", n4:"2027-02-22", n3:"2027-05-03", mock:"2027-06-14"}, off:[], anki:[], mocks:[]};
const JP_PASS={N3:{max:[60,60,60], min:[19,19,19], tot:95}, N4:{max:[120,60], min:[38,19], tot:90}};
function jpCfg(){ const c=settings().jp; return c && c.start && c.date ? c : null; }
function jpOff(c, ds){ return (c.off||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function jpAnki(c, ds){ return (c.anki||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function jpPhases(c){ const p=c.ph||{}, L=[["kana",c.start],["kanji",p.kanji],["n5",p.n5],["n4",p.n4],["n3",p.n3],["mock",p.mock]]; return L.filter(x=>x[1]).sort((a,b)=>a[1]<b[1]?-1:1); }
function jpPhase(c, ds){ let k=null; for (const [n,f] of jpPhases(c)) if (ds>=f) k=n; return k; }
function jpPhRange(c, n){ const L=jpPhases(c), i=L.findIndex(x=>x[0]===n); if (i<0) return null; return [L[i][1], i<L.length-1 ? addDays(L[i+1][1],-1) : addDays(c.date,-2)]; }
const JP_MEMO=new Map();
function jpDays(c, n, wds){ const r=jpPhRange(c,n); if (!r) return []; const key=JSON.stringify([c.start,c.date,c.ph,c.off,c.anki,n,wds]); if (JP_MEMO.has(key)) return JP_MEMO.get(key);
  const out=[]; for (let d=r[0]; d<=r[1]; d=addDays(d,1)){ if (wds.includes(parse(d).getDay()) && !jpOff(c,d) && !jpAnki(c,d)) out.push(d); } JP_MEMO.set(key,out); return out; }
/* kana lesson days: weekdays, plus a Saturday that comes before any weekday lesson (a plan starting on a weekend) */
function jpKanaDays(c){ const L=jpDays(c,"kana",[0,1,2,3,4,5,6]), we=d=>parse(d).getDay()%6===0; return L.filter(d=>!we(d) || !L.some(x=>x<d && !we(x))); }
function jpMins(c, ds){ const a=jpAnki(c,ds); if (a) return +a.m||30; return parse(ds).getDay()===0 && !(jpPhase(c,ds)==="kana" && jpKanaDays(c).includes(ds)) ? 15 : (c.lightTo && ds<=c.lightTo ? (+c.minL||180) : (+c.minF||120)); }
/* blocks [Anki, new, break, practice, listening] scaled from the 3-hour day 30/60/15/45/30, in 5-minute steps; the new-lesson block takes the rounding */
function jpBlocks(m){ m=+m||0; const base=m>=90?[30,60,15,45,30]:[30,60,0,45,30], s=base.reduce((x,y)=>x+y,0), b=base.map(x=>Math.round(x*m/s/5)*5); b[1]+=m-b.reduce((x,y)=>x+y,0); return b; }
function jpRange(i, n, total){ const a=1+Math.floor(i*total/n), b=Math.max(a, Math.floor((i+1)*total/n)); return [a,b]; }
/* progress before ds: n5 = last Japan Society lesson done (of 24), n4 = last 総まとめ N4 day done (of 42); JP_LES/JP_WW/JP_N4 are the unit counts */
const JP_LES=24, JP_WW=50, JP_N4=42;
function jpUnit(ph){ return ph==="n5" ? JP_LES : JP_N4; }
function jpLessonAt(c, ds){ const ph=jpPhase(c,ds); if (ph!=="n5" && ph!=="n4") return 0;
  const L=jpDays(c,ph,[1,2,3,4,5]), k=L.filter(d=>d<ds).length; return k ? jpRange(k-1, L.length, jpUnit(ph))[1] : 0; }
function jpPosAt(c, ds){ const ph=jpPhase(c,ds), n=jpLessonAt(c,ds); return T("jp_pos")[ph==="n5"||ph==="n4"?ph:ph==="n3"||ph==="mock"?"n3":"pre"](n); }
function jpDayTxt(c, ds, n, p, l, a){ const m=jpMins(c,ds), b=jpBlocks(m), k=T("jp_blk");
  return T("jp_mins",m)+[b[0]&&k.a(b[0],a), b[1]&&k.n(b[1],n), b[2]&&k.r(b[2]), b[3]&&k.p(b[3],p), b[4]&&k.l(b[4],l)].filter(Boolean).join(" "); }
function jpTask(ds){ const c=jpCfg(); if (!c || ds<c.start || ds>c.date) return null; const t=T("jp_t");
  if (ds===c.date) return t.exam; if (ds===addDays(c.date,-1)) return t.eve; if (jpOff(c,ds)) return null;
  const w=parse(ds).getDay(), ph=jpPhase(c,ds); if (!ph) return null;
  if (jpAnki(c,ds)) return T("jp_mins", jpMins(c,ds))+(ph==="kana"||ph==="kanji" ? t.ankiKanji : t.ankiOnly);
  if (w===0 && !(ph==="kana" && jpKanaDays(c).includes(ds))) return t.sun;
  const quiz=(x,p,l)=>jpDayTxt(c, ds, t.quiz(x), p, l, "");
  if (ph==="kana"){ const K=jpKanaDays(c), i=K.indexOf(ds); if (w===6 && i<0) return quiz(t.kanaQuiz, t.kanaQuizP, t.kanaL);
    return jpDayTxt(c, ds, t.newL(i>=0 && i<t.kana.length ? t.kana[i] : t.kanaRev), i>0?t.kanaP:t.kanaP0, t.kanaL, i===0?t.ankiSetup:""); }
  if (ph==="kanji"){ if (w===6) return quiz(t.kanjiQuiz, t.kanaQuizP, t.kanjiL); return jpDayTxt(c, ds, t.newL(t.kanji), t.kanjiP, t.kanjiL, t.ankiAdd); }
  if (ph==="n5" || ph==="n4"){ const N=jpLessonAt(c,ds), U=jpUnit(ph);
    if (w===6) return quiz(N ? t[ph==="n5"?"lesQuiz":"n4Quiz"](N) : t.kanjiQuiz, t.lesQuizP, ph==="n5"?t.lesQuizL:t.n4L);
    const L=jpDays(c,ph,[1,2,3,4,5]), i=L.indexOf(ds); if (i<0) return null;
    const [a,b]=jpRange(i, L.length, U), [,pb]=i>0?jpRange(i-1, L.length, U):[0,0], cur=a===b?a:a+"–"+b;
    const [ma,mb]=jpRange(i, L.length, 25), [,mpb]=i>0?jpRange(i-1, L.length, 25):[0,0], m0=ph==="n5"?0:25, mm=ma>mpb ? (ma===mb?m0+ma:(m0+ma)+"–"+(m0+mb)) : "";  // 大家的日本語 lesson for Higacchi (vocab) + 出口日語 (grammar) videos
    const ank=mm ? t.ankiHig(mm) : t.ankiAdd;
    if (ph==="n4") return jpDayTxt(c, ds, t.newL(a>pb ? t.n4(cur, mm) : t.n4b(b)), t.n4P, t.n4L, ank);
    const [wa,wb]=jpRange(i, L.length, JP_WW), ww=wa===wb?wa:wa+"–"+wb, first=a>pb ? a : b, mix=first<=1 ? t.mix0 : t.mix(Math.max(1,first-3), first-1);
    return jpDayTxt(c, ds, t.newL(a>pb ? t.lesA(cur, ww, mm) : t.lesB(b, ww)), mix, t.lesL(ww), ank); }
  if (ph==="n3"){ if (w===6){ const S6=jpDays(c,"n3",[6]), j=S6.indexOf(ds); return quiz(t.n3sat(jpRange(Math.max(0,j), S6.length||1, 6)[0]), t.lesQuizP, t.n3L); }
    const L=jpDays(c,"n3",[1,2,3,4,5]), i=L.indexOf(ds); if (i<0) return null; const [a,b]=jpRange(i, L.length, 42);
    return jpDayTxt(c, ds, t.newL(t.n3(a===b?a:a+"–"+b)), t.n3P, t.n3L, t.ankiAdd); }
  return T("jp_mins", jpMins(c,ds))+(w===6 ? t.mockSat : t.mockWd); }
function jpItem(ds){ return (day(ds).items||[]).find(i=>i.jp); }
function jpSet(ds, on){ const d=dayCopy(ds), i=d.items.findIndex(x=>x.jp);
  if (on){ if (i<0) d.items.push({id:uid(), t:"🇯🇵 "+jpTask(ds), d:true, jp:ds, dn:today()<ds?ds:today(), dc:ds}); else { d.items[i].d=true; d.items[i].dn=today(); d.items[i].dc=ds; } }
  else if (i>=0) d.items.splice(i,1);
  save("days/"+ds,d,200); }
function jpRegLi(ds){ const c=jpCfg(); if (!c || !c.regTo || c.regDone) return ""; const f=c.regFrom||c.regTo;
  const msg = ds===f ? T("jp_reg_opens", md(c.regTo)) : (ds>=addDays(c.regTo,-3) && ds<=c.regTo && ds>=f) ? T("jp_reg_closing", md(c.regTo)) : ""; if (!msg) return "";
  return `<li class="item tc-v"><input type="checkbox" data-act="jp-reg-done" aria-label="${T("tc_reg_mark")}"><span class="t">📝 ${esc(msg)}</span><span class="acts"><button class="ghost mini" data-act="jp-go">${T("jp_go")}</button></span></li>`; }
function jpVirtualLi(ds){ const tk=jpTask(ds), reg=jpRegLi(ds); if (!tk || jpItem(ds)) return reg;
  return `<li class="item tc-v"><input type="checkbox" data-act="jp-toggle" data-date="${ds}" aria-label="${T("done")}"><span class="t">🇯🇵 ${esc(tk)}</span><span class="acts"><button class="ghost mini" data-act="jp-go">${T("jp_go")}</button></span></li>`+reg; }
function jpCount(c, from, to){ let a=0,b=0,ma=0,mb=0; for (let d=from<c.start?c.start:from; d<=to && d<=c.date; d=addDays(d,1)){ if (!jpTask(d)) continue; const m=jpMins(c,d); b++; mb+=m; const it=jpItem(d); if (it&&it.d){ a++; ma+=m; } } return {a,b,ma,mb}; }
function jpPass(m){ const P=JP_PASS[m.lv]; if (!P) return null; const s=m.s.map(Number), tot=s.reduce((x,y)=>x+y,0); return {tot, ok: tot>=P.tot && s.every((v,i)=>v>=P.min[i])}; }
function jpForm(c){ const o={...JP_DEF, ...(settings().jp||{})}, p={...JP_DEF.ph, ...(o.ph||{})}, f=(id,lab,v,ty="date",ex="")=>`<label>${lab}<input type="${ty}" id="${id}" value="${esc(String(v??""))}" ${ex}></label>`;
  return `<section class="block japan"><div class="card tc-setup"><h3>${c?T("jp_edit"):T("jp_setup")}</h3><p class="sub">${T("jp_setup_sub")}</p>
    <form class="tc-form" data-act="jp-setup">${f("jp-start",T("jp_start"),o.start)}${f("jp-date",T("jp_date"),o.date)}
      ${f("jp-reg-from",T("tc_reg_from"),o.regFrom)}${f("jp-reg-to",T("tc_reg_to"),o.regTo)}
      ${f("jp-light-to",T("jp_light_to"),o.lightTo)}${f("jp-min-l",T("jp_min_l"),o.minL,"number",'inputmode="numeric" min="10" max="240" step="5"')}${f("jp-min-f",T("jp_min_f"),o.minF,"number",'inputmode="numeric" min="10" max="240" step="5"')}
      ${["kanji","n5","n4","n3","mock"].map(k=>f("jp-ph-"+k,T("jp_ph_from",T("jp_ph_"+k)),p[k])).join("")}
      <button class="primary" type="submit">${c?T("tc_save"):T("jp_make")}</button>${c?`<button class="ghost" type="button" data-act="jp-edit-cancel">${T("tc_cancel")}</button>`:""}</form></div></section>`; }
function viewJapan(){ const c=jpCfg(), t=today(); if (!c || S.jpEdit) return jpForm(c);
  const left=daysBetween(t,c.date), ph=jpPhase(c,t), y=addDays(t,-1), all=jpCount(c,c.start,c.date), sofar=jpCount(c,c.start,t), rec=jpCount(c,addDays(t,-28),y);
  const mon=mondayOf(parse(t)), week=Array.from({length:7},(_,i)=>addDays(mon,i)), wk=jpCount(c,mon,addDays(mon,6));
  const row=ds=>{ const tk=jpTask(ds), it=jpItem(ds); if (!tk) return `<li class="tc-day rest ${ds===t?"today":""}"><span class="tc-dd">${md(ds)} ${dow(ds)}</span><span class="sub">${ds<c.start||ds>c.date?"":esc((jpOff(c,ds)||{}).why||T("tc_rest"))}</span></li>`;
    return `<li class="tc-day ${ds===t?"today":""} ${it&&it.d?"done":ds<t?"miss":""}"><span class="tc-dd">${md(ds)} ${dow(ds)}</span><label><input type="checkbox" data-act="jp-toggle" data-date="${ds}" ${it&&it.d?"checked":""}> <span>${esc(tk)}</span></label></li>`; };
  const phs=jpPhases(c).map(([n])=>{ const [a,b]=jpPhRange(c,n); return `<li class="${n===ph?"cur":""}"><span class="tc-ph">${T("jp_ph_"+n)}</span><span class="sub">${md(a)}–${md(b)}</span><span class="t">${esc(T("jp_ph_what")[n])}</span></li>`; }).join("")+`<li class="${t===c.date?"cur":""}"><span class="tc-ph mock">${T("jp_exam_lbl")}</span><span class="sub">${md(c.date)} ${dow(c.date)}</span><span class="t">${esc(T("jp_exam_note"))}</span></li>`;
  const W=Math.max(1,Math.ceil((daysBetween(mondayOf(parse(c.start)),c.date)+1)/7)), w0=mondayOf(parse(c.start));
  const weeks=Array.from({length:W},(_,i)=>{ const a=addDays(w0,i*7), b=addDays(a,6), k=jpCount(c,a,b), p=jpPhase(c,a<c.start?c.start:a);
    return `<li class="${t>=a&&t<=b?"cur":""}"><b>${md(a<c.start?c.start:a)}–${md(b>c.date?c.date:b)}</b>${k.b?`<span class="tc-ph">${p?T("jp_ph_"+p):""}</span>`:`<span class="sub">${esc((jpOff(c,a)||jpOff(c,addDays(a,1))||{}).why||T("tc_rest"))}</span>`}<span class="tc-wn">${k.a}/${k.b}</span></li>`; }).join("");
  const pct=rec.b?Math.round(rec.a/rec.b*100):null, h=m=>Math.round(m/60);
  const regL=c.regTo?jpPosAt(c,addDays(c.regTo,1)):"", bl=m=>{ const b=jpBlocks(m), k=T("jp_blk_l"); return b.map((x,i)=>x?`<li class="tc-day"><span class="tc-dd">${x} ${T("jp_min_u")}</span><span><b>${k[i][0]}</b> <span class="sub">${esc(k[i][1])}</span></span></li>`:"").join(""); };
  const lv=S.jpLv||c.target||"N3", P=JP_PASS[lv], secs=T("jp_secs")[lv], mocks=[...(c.mocks||[])].sort((a,b)=>a.date<b.date?1:-1);
  return `<section class="block japan">${jcView()}
    <div class="tc-head card"><div class="tc-big"><b>${T("tc_d",left)}</b><span class="sub">${T("jp_exam_on",md(c.date)+" "+dow(c.date))}</span></div>
      <div class="tc-st"><span class="sub">${T("jp_target")}</span><b>${esc(c.target||"N3")}</b><span class="sub">${T("jp_target_sub")}</span></div>
      <div class="tc-st"><span class="sub">${T("jp_now")}</span><b>${ph?T("jp_ph_"+ph):t<c.start?T("jp_not_yet",md(c.start)):"—"}</b></div>
      <div class="tc-st"><span class="sub">${T("tc_week")}</span><b>${T("tc_done",wk.a,wk.b)}</b></div>
      <div class="tc-st"><span class="sub">${T("jp_hours")}</span><b>${T("jp_h",h(sofar.ma),h(all.mb))}</b></div>
      ${c.regTo?`<div class="tc-st"><span class="sub">${T("tc_reg")} ${md(c.regFrom||t)}–${md(c.regTo)} ${T("jp_tbd")}</span><b class="${!c.regDone&&t>=(c.regFrom||t)&&t<=c.regTo?"tc-reg-open":""}">${c.regDone?T("tc_reg_done"):t<(c.regFrom||t)?T("tc_reg_soon",daysBetween(t,c.regFrom||t)):t<=c.regTo?T("tc_reg_left",daysBetween(t,c.regTo)):T("tc_reg_closed")}</b><label class="sub"><input type="checkbox" data-act="jp-reg-done" ${c.regDone?"checked":""}> ${T("tc_reg_mark")}</label></div>`:""}
      <button class="icon-btn tc-edit" data-act="jp-edit" title="${T("jp_edit")}">✎</button></div>
    <div class="tc-grid">
      <div class="card"><h3>${T("tc_week")}</h3><ul class="tc-week">${week.map(row).join("")}</ul><p class="sub">${T("jp_day_how")}</p></div>
      <div class="card"><h3>${T("jp_phases")}</h3><ul class="tc-week jp-phs">${phs}</ul></div>
      <div class="card"><h3>${T("jp_day_h")}</h3><p class="sub">${T("jp_day_w",c.minL||180,md(c.lightTo||c.date))}</p><ul class="tc-week">${bl(+c.minL||180)}</ul>
        <p class="sub">${T("jp_day_s",c.minF||120)}</p><ul class="tc-week">${bl(+c.minF||120)}</ul><p class="sub">${T("jp_day_wk")}</p>${[...(c.anki||[]).map(o=>T("jp_rng_anki",o.why||"",md(o.from),md(o.to),+o.m||30)), ...(c.off||[]).map(o=>T("jp_rng_off",o.why||"",md(o.from),md(o.to)))].map(x=>`<p class="sub">${esc(x)}</p>`).join("")}</div>
      <div class="card"><h3>${T("jp_dec")}</h3><p>${T("jp_dec_txt")}</p>
        <ul class="tc-week"><li class="tc-day"><span class="tc-dd">${T("jp_dec_rate")}</span><span><b>${pct==null?"—":pct+"%"}</b> <span class="sub">${T("jp_dec_rate_sub",rec.a,rec.b)}</span></span></li>
          <li class="tc-day"><span class="tc-dd">${T("jp_dec_pos")}</span><span>${T("jp_dec_pos_txt",regL)}</span></li></ul>
        <p class="sub">${T("jp_dec_change")}</p></div>
      <div class="card"><h3>${T("jp_mock")}</h3>
        <form class="tc-form" data-act="jp-mock"><select id="jpm-lv" data-act="jp-lv" aria-label="${T("jp_target")}">${["N3","N4"].map(x=>`<option ${lv===x?"selected":""}>${x}</option>`).join("")}</select><input type="date" id="jpm-date" value="${t}" aria-label="${T("tc_date")}">
          ${secs.map((s,i)=>`<input type="number" inputmode="numeric" id="jpm-s${i}" min="0" max="${P.max[i]}" placeholder="${esc(s)}" aria-label="${esc(s)}">`).join("")}<button class="primary" type="submit">${T("tc_mock_add")}</button></form>
        <p class="sub">${T("jp_pass_"+lv)}</p>
        ${mocks.length?`<table class="tc-mt"><tbody>${mocks.map(m=>{ const r=jpPass(m)||{}; return `<tr><td>${md(m.date)}</td><td>${esc(m.lv)}</td><td>${m.s.join(" / ")}</td><td><b>${r.tot??""}</b> ${r.ok?"✓":"✗"}</td><td><button class="icon-btn" data-act="jp-mock-del" data-id="${m.id}" title="${T("del")}">✕</button></td></tr>`; }).join("")}</tbody></table>`:`<p class="empty mini">${T("jp_mock_none")}</p>`}</div>
      <div class="card"><h3>${T("jp_books")}</h3><ul class="tc-basis-l">${T("jp_books_l").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>
      <details class="card tc-plan"><summary><h3>${T("tc_plan")}</h3></summary><ul class="tc-wks">${weeks}</ul></details>
      <details class="card tc-plan tc-basis"><summary><h3>${T("tc_basis")}</h3></summary><ul>${T("jp_basis").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
    </div></section>`; }

