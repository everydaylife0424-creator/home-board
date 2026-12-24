/* ---------- error review: err docs carry qd (full question) and srs {step,next,lapse,done}; steps come back after 1,3,7,14,30 days ---------- */
const ER_INT=[1,3,7,14,30];
function erSrs(e){ return e.srs || {step:0, next:addDays(e.date||today(),1), lapse:0}; }
/* error review rests while the TOEIC plan is paused (before start, or on a paused day) */
function erPaused(t){ const c=tcCfg(); return !!c && (t<c.start || (!!tcOff(c,t) && !(c.moves||{})[t])); }
function erDue(t){ if (erPaused(t)) return []; return tcDocs("err").filter(e=>{ const s=erSrs(e); return !s.done && s.next<=t; }).sort((a,b)=>(a.at||0)-(b.at||0)); }
function erGrade(id, ok, my){ const e=clone(tcDocs("err").find(x=>x.id===id)); if (!e) return; const s={...erSrs(e)}, t=today();
  if (ok){ s.step++; if (s.step>=ER_INT.length){ s.done=true; s.next=null; } else s.next=addDays(t,ER_INT[s.step]); } else { s.step=0; s.next=addDays(t,1); s.lapse=(s.lapse||0)+1; }
  s.last=t; e.srs=s; (S.erRes=S.erRes||{})[id]={ok, my, e}; save("toeic/"+id,e,50); }
function viewErrReview(){ const t=today(), due=erDue(t), all=tcDocs("err"), res=S.erRes||{};
  const shown=[...due.filter(e=>!res[e.id]), ...Object.values(res).map(r=>r.e)].sort((a,b)=>(a.at||0)-(b.at||0)), seen=new Set();
  const live=all.filter(e=>!erSrs(e).done), tom=live.filter(e=>erSrs(e).next===addDays(t,1)).length, wk=live.filter(e=>erSrs(e).next>t && erSrs(e).next<=addDays(t,7)).length, mast=all.length-live.length;
  const items=shown.filter(e=>!seen.has(e.id)&&seen.add(e.id)).map(e=>{ const r=res[e.id], q=e.qd, s=erSrs(r?r.e:e);
    const meta=`<div class="er-meta">${T("er_from", md(e.src||e.date), e.part)}${s.lapse?` · ${T("er_lapse",s.lapse)}`:""}</div>`;
    const after=r?`<p class="${r.ok?"er-ok":"er-bad"}"><b>${r.ok?(s.done?T("er_done_all"):T("er_right")+" "+T("er_in",daysBetween(t,s.next))):T("er_wrong")}</b></p>`:"";
    if (!q) return `<div class="er-item">${meta}<p>${esc(e.note||"")}</p>${r?after:`<div class="er-self"><button class="ghost mini" data-act="er-self" data-id="${e.id}" data-ok="1">${T("er_yes")}</button><button class="ghost mini" data-act="er-self" data-id="${e.id}" data-ok="0">${T("er_no")}</button></div>`}</div>`;
    return `<div class="er-item">${meta}${q.passage?`<details class="tq-scr"><summary>${T("er_pass")}</summary><div class="tq-pass">${esc(q.passage)}</div>${r&&q.pzh?`<div class="tq-pzh">${esc(q.pzh)}</div>`:""}</details>`:""}
      <div class="tq-q ${r?(r.ok?"ok":"bad"):""}"><p>${esc(q.q)}</p><div class="tq-opts">${q.opts.map((o,oi)=>`<label class="${r&&oi===q.a?"right":""} ${r&&oi===r.my&&!r.ok?"wrong":""}"><input type="radio" name="er-${e.id}" data-act="er-pick" data-id="${e.id}" value="${oi}" ${r&&r.my===oi?"checked":""} ${r?"disabled":""}> <span>${"ABCD"[oi]}. ${esc(o)}</span></label>`).join("")}</div>
      ${r?after+(q.why?`<p class="tq-why"><b>${T("tq_why")}</b> ${esc(q.why)}</p>`:"")+(q.zh?`<p class="tq-zh"><b>${T("tq_zh")}</b> ${esc(q.zh)}</p>`:""):""}</div></div>`; }).join("");
  return `<div class="card er" id="er"><div class="er-h"><h3>${T("er_title")}</h3><b>${T("er_due",due.length)}</b><span class="er-sched">${T("er_next",tom,wk)} · ${T("er_master",mast)} · ${T("er_total",all.length)}</span></div>
    <p class="sub">${T("er_how")}</p>${items||`<p class="empty mini">${erPaused(t)?T("er_paused", md(tcCfg().start)):T("er_none")}</p>`}</div>`; }
function erLi(ds){ if (ds!==today()) return ""; const n=erDue(ds).length; if (!n) return "";
  return `<li class="item tc-v"><span class="t">📕 ${esc(T("er_li",n))}</span><span class="acts"><button class="ghost mini" data-act="er-go">${T("tq_go")}</button></span></li>`; }
function tqSubmit(ds){ const set=clone(tqSet(ds)); if (!set) return; const ans=set.ans||{}; let sc=0;
  set.blocks.forEach((b,bi)=>b.qs.forEach((q,qi)=>{ const my=ans[bi+"-"+qi]; if (my===q.a) sc++; else {
    const id=`e_${ds}_${bi}_${qi}`, why=TQ_WHY[q.tag]!=null?TQ_WHY[q.tag]:(String(b.part)<"5"?2:1), part=+b.part||5;
    const qd={q:q.q||"", opts:q.opts, a:q.a, why:q.why||"", zh:q.zh||""}; if (b.passage){ qd.passage=b.passage; if (b.pzh) qd.pzh=b.pzh; }
    save("toeic/"+id,{id,type:"err",date:today(),src:ds,part,why,note:(q.q||"").slice(0,80)+" → "+(q.opts[q.a]||""),qd,srs:{step:0,next:addDays(today(),1),lapse:0},at:Date.now(),auto:true},100); } }));
  set.done=true; set.score=sc; set.at=Date.now(); tqSave(set); if (tcTask(ds)) tcSet(ds,true); render(); toast(T("tq_score",sc,tqCount(set))); }
function viewToeic(){
  const c=tcCfg(), t=today();
  if (!c || S.tcEdit){ const o=settings().toeic||{};
    return `<section class="block toeic"><div class="card tc-setup"><h3>${c?T("tc_edit"):T("tc_setup")}</h3><p class="sub">${T("tc_setup_sub")}</p>
      <form class="tc-form" data-act="tc-setup"><label>${T("tc_date")}<input type="date" id="tc-date" value="${esc(o.date||"")}" min="${addDays(t,7)}" required></label>
      <label>${T("tc_base")}<input type="number" inputmode="numeric" id="tc-base" min="10" max="990" step="5" value="${o.base||780}"></label>
      <label>${T("tc_target")}<input type="number" inputmode="numeric" id="tc-target" min="10" max="990" step="5" value="${o.target||950}"></label>
      <label>${T("tc_reg_from")}<input type="date" id="tc-reg-from" value="${esc(o.regFrom||"")}"></label><label>${T("tc_reg_to")}<input type="date" id="tc-reg-to" value="${esc(o.regTo||"")}"></label>
      <button class="primary" type="submit">${c?T("tc_save"):T("tc_make")}</button>${c?`<button class="ghost" type="button" data-act="tc-edit-cancel">${T("tc_cancel")}</button>`:""}</form></div></section>`; }
  const left=daysBetween(t,c.date), mocks=tcDocs("mock").sort((a,b)=>a.date<b.date?-1:1), best=mocks.reduce((m,x)=>Math.max(m,(+x.L||0)+(+x.R||0)),0);
  const todayIt=tcItem(t), [da,db0]=tcDoneCount(c, t), db=db0-(tcTask(t)&&!(todayIt&&todayIt.d)?1:0), W=Math.max(1,Math.ceil(daysBetween(c.start,c.date)/7)), wk=Math.floor(daysBetween(c.start,t)/7)+1;
  const mon=mondayOf(parse(t)), week=Array.from({length:7},(_,i)=>addDays(mon,i));
  const wkRow=ds=>{ const tk=tcTask(ds), it=tcItem(ds), past=ds<t; if (!tk) return `<li class="tc-day rest ${ds===t?"today":""}"><span class="tc-dd">${md(ds)} ${dow(ds)}</span><span class="sub">${ds<c.start||ds>c.date?"":esc((tcOff(c,ds)||{}).why||T("tc_rest"))}</span></li>`;
    return `<li class="tc-day ${ds===t?"today":""} ${it&&it.d?"done":past?"miss":""} ${(S.tcDay||t)===ds?"sel":""}"><button class="linkish tc-dd" data-act="tc-day" data-date="${ds}">${md(ds)} ${dow(ds)}</button><label><input type="checkbox" data-act="tc-toggle" data-date="${ds}" ${it&&it.d?"checked":""}> <span>${esc(tk)}</span></label></li>`; };
  const weeks=Array.from({length:W},(_,i)=>{ const a=addDays(c.start,i*7), b=addDays(a,6)<c.date?addDays(a,6):c.date; let n=0,k=0; for (let d=a; d<=b; d=addDays(d,1)){ if (tcTask(d)){ n++; const it=tcItem(d); if (it&&it.d) k++; } }
    return `<li class="${i+1===wk?"cur":""}"><b>${T("tc_wk",i+1,W)}</b><span class="sub">${md(a)}–${md(b)}</span>${n?`<span class="tc-ph ${tcPhase(c,a)}">${T("tc_ph_"+tcPhase(c,a))}</span>`:`<span class="sub">${esc((tcOff(c,a)||tcOff(c,b)||{}).why||T("tc_rest"))}</span>`}<span class="tc-wn">${k}/${n}</span></li>`; }).join("");
  // mock curve
  const curve=(()=>{ if (mocks.length<2) return `<p class="empty mini">${T("tc_mock_need")}</p>`;
    const Wd=520,H=160,L0=40,R0=12,Tp=14,B=24, tot=mocks.map(m=>(+m.L||0)+(+m.R||0)), mn=Math.min(...tot, c.base||990)-20, mx=Math.max(...tot, c.target)+20;
    const d0=parse(mocks[0].date).getTime(), d1=Math.max(d0+1, parse(mocks[mocks.length-1].date).getTime()), X=d=>L0+(parse(d).getTime()-d0)/(d1-d0)*(Wd-L0-R0), Y=v=>Tp+(1-(v-mn)/(mx-mn))*(H-Tp-B);
    return `<svg class="tc-curve" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${T("tc_mock")}"><line class="tgt" x1="${L0}" x2="${Wd-R0}" y1="${Y(c.target)}" y2="${Y(c.target)}"/><text class="ax" x="${L0-6}" y="${Y(c.target)+4}" text-anchor="end">${c.target}</text>
      <polyline class="ln" points="${mocks.map((m,i)=>X(m.date)+","+Y(tot[i])).join(" ")}"/>${mocks.map((m,i)=>`<circle class="pt" cx="${X(m.date)}" cy="${Y(tot[i])}" r="3.5"><title>${md(m.date)} ${tot[i]}（${T("tc_l")} ${m.L} / ${T("tc_r")} ${m.R}）</title></circle><text class="ax" x="${X(m.date)}" y="${Y(tot[i])-8}" text-anchor="middle">${tot[i]}</text>`).join("")}
      <text class="ax" x="${L0}" y="${H-6}">${md(mocks[0].date)}</text><text class="ax" x="${Wd-R0}" y="${H-6}" text-anchor="end">${md(mocks[mocks.length-1].date)}</text></svg>`; })();
  // errors
  const errs=tcDocs("err").sort((a,b)=>(b.at||0)-(a.at||0)), since=addDays(t,-13), whys=T("tc_whys");
  const bars=(keys,label,get)=>{ const all=keys.map(k=>[k, errs.filter(e=>get(e)===k).length, errs.filter(e=>get(e)===k && e.date>=since).length]), mx=Math.max(1,...all.map(x=>x[1]));
    return `<div class="tc-bars"><h4>${label}</h4>${all.map(([k,n,r])=>`<div class="tc-bar"><span>${esc(String(k))}</span><i><b style="width:${n/mx*100}%"></b></i><em>${n}${r?` <small>(${T("tc_14")} ${r})</small>`:""}</em></div>`).join("")}</div>`; };
  return `<section class="block toeic">
    <div class="tc-head card"><div class="tc-big"><b>${T("tc_d",left)}</b><span class="sub">${T("tc_exam",md(c.date)+" "+dow(c.date))}</span></div>
      <div class="tc-st"><span class="sub">${T("tc_base")}</span><b>${c.base||"—"}</b></div><div class="tc-st"><span class="sub">${T("tc_target")}</span><b>${c.target}</b></div>
      <div class="tc-st"><span class="sub">${T("tc_best")}</span><b>${best||"—"}</b>${best?`<span class="sub">${T("tc_gap",c.target-best)}</span>`:""}</div>
      <div class="tc-st"><span class="sub">${wk>=1&&wk<=W?T("tc_wk",wk,W):""}</span><b>${T("tc_done",da,db)}</b></div>
      ${c.regTo?`<div class="tc-st"><span class="sub">${T("tc_reg")} ${md(c.regFrom||t)}–${md(c.regTo)}</span><b class="${!c.regDone&&t>=(c.regFrom||t)&&t<=c.regTo?"tc-reg-open":""}">${c.regDone?T("tc_reg_done"):t<(c.regFrom||t)?T("tc_reg_soon",daysBetween(t,c.regFrom)):t<=c.regTo?T("tc_reg_left",daysBetween(t,c.regTo)):T("tc_reg_closed")}</b><label class="sub"><input type="checkbox" data-act="tc-reg-done" ${c.regDone?"checked":""}> ${T("tc_reg_mark")}</label></div>`:""}
      <button class="icon-btn tc-edit" data-act="tc-edit" title="${T("tc_edit")}">✎</button></div>
    ${viewErrReview()}
    <div class="card tq" id="tq">${viewQuiz(S.tcDay||t)}</div>
    <div class="tc-grid">
      <div class="card"><h3>${T("tc_week")}</h3><ul class="tc-week">${week.map(wkRow).join("")}</ul></div>
      <div class="card"><h3>${T("tc_mock")}</h3>${curve}
        <form class="tc-form" data-act="tc-mock"><input type="date" id="tcm-date" value="${t}" aria-label="${T("tc_date")}"><input type="number" inputmode="numeric" id="tcm-l" min="5" max="495" step="5" placeholder="${T("tc_l")}" aria-label="${T("tc_l")}"><input type="number" inputmode="numeric" id="tcm-r" min="5" max="495" step="5" placeholder="${T("tc_r")}" aria-label="${T("tc_r")}"><button class="primary" type="submit">${T("tc_mock_add")}</button></form>
        ${mocks.length?`<table class="tc-mt"><tbody>${[...mocks].reverse().map(m=>`<tr><td>${md(m.date)}</td><td>${T("tc_l")} ${m.L}</td><td>${T("tc_r")} ${m.R}</td><td><b>${(+m.L||0)+(+m.R||0)}</b></td><td><button class="icon-btn" data-act="tc-del" data-id="${m.id}" title="${T("del")}">✕</button></td></tr>`).join("")}</tbody></table>`:""}</div>
      <div class="card tc-errs"><h3>${T("tc_err")}</h3>
        <form class="tc-form" data-act="tc-err"><select id="tce-part" aria-label="${T("tc_part")}">${[1,2,3,4,5,6,7].map(n=>`<option value="${n}" ${String(S.tcLastPart||7)===String(n)?"selected":""}>Part ${n}</option>`).join("")}</select>
          <select id="tce-why" aria-label="${T("tc_why")}">${whys.map((w,i)=>`<option value="${i}">${esc(w)}</option>`).join("")}</select>
          <input type="text" id="tce-note" placeholder="${T("tc_note_ph")}" autocomplete="off" aria-label="${T("tc_note_ph")}"><button class="primary" type="submit">${T("tc_err_add")}</button></form>
        ${errs.length?`<div class="tc-stats">${bars([1,2,3,4,5,6,7].map(n=>"Part "+n),T("tc_by_part"),e=>"Part "+e.part)}${bars(whys,T("tc_by_why"),e=>whys[+e.why])}</div>
          <h4>${T("tc_recent")}</h4><ul class="tc-el">${errs.slice(0,10).map(e=>`<li><span class="tc-ep">P${e.part}</span><span class="tc-ew">${esc(whys[+e.why]||"")}</span><span class="t" data-cmr="${esc(JSON.stringify({k:"tcerr",id:e.id}))}">${esc(e.note||"")}</span><span class="sub">${md(e.date)}</span><button class="icon-btn" data-act="tc-del" data-id="${e.id}" title="${T("del")}">✕</button></li>`).join("")}</ul>`
          :`<p class="empty mini">${T("tc_err_none")}</p>`}</div>
      <details class="card tc-plan"><summary><h3>${T("tc_plan")}</h3></summary><ul class="tc-wks">${weeks}</ul></details>
      <details class="card tc-plan tc-basis"><summary><h3>${T("tc_basis")}</h3></summary><ul>${T("tc_basis_txt").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
    </div></section>`;
}


