/* ---------- GYM ---------- */
/* copy / cut an exercise row and paste it into any group of any routine (keeps the id across routines so history follows) */
function exClip(gid, xid, cut){ const r=gymPlan().routines.find(x=>x.id===S.gymR), x=r&&r.groups.find(g=>g.id===gid)?.ex.find(x=>x.id===xid); if (!x) return;
  S.exClip={cut:!!cut, r:S.gymR, g:gid, x:xid, name:x.name, data:clone(x)}; toast(T(cut?"exc_cut_ok":"exc_copy_ok", x.name)); render(); }
function exPaste(gid, anchor){ const c=S.exClip; if (!c) return; const pl=clone(gymPlan()), r=pl.routines.find(x=>x.id===S.gymR), tg=r&&r.groups.find(g=>g.id===gid); if (!tg) return;
  const sr=pl.routines.find(x=>x.id===c.r), sg=sr&&sr.groups.find(g=>g.id===c.g), si=sg?sg.ex.findIndex(x=>x.id===c.x):-1; let x;
  if (c.cut){ if (si<0){ S.exClip=null; toast(T("exc_gone")); render(); return; } if (anchor===c.x) return; x=sg.ex.splice(si,1)[0]; }
  else x=clone(si>=0?sg.ex[si]:c.data);
  if (r.groups.some(g=>g.ex.some(e=>e.id===x.id))) x.id=uid();
  const at=anchor?tg.ex.findIndex(e=>e.id===anchor):-1; if (at<0) tg.ex.push(x); else tg.ex.splice(at+1,0,x);
  if (c.cut) S.exClip=null; savePlan(pl); toast(T("exc_paste_ok", x.name, tg.name)); render(); }
function exRename(gid, xid, name){ const v=(name||"").replace(/\s+/g," ").trim(); S.exEdit=null;
  const r0=gymPlan().routines.find(x=>x.id===S.gymR), x0=r0&&r0.groups.find(g=>g.id===gid)?.ex.find(x=>x.id===xid);
  if (v && x0 && v!==x0.name){ planEdit((pl,r)=>{ const x=r.groups.find(g=>g.id===gid).ex.find(x=>x.id===xid); x.name=v; pl.routines.forEach(rt=>rt.groups.forEach(g=>g.ex.forEach(e=>{ if (e.id===xid && e.name===x0.name) e.name=v; }))); });
    Object.keys(S.gymlog).forEach(k=>{ const m=gymMonth(k); if ((m.entries||[]).some(e=>e.exId===xid)){ const c=clone(m); c.month=k; c.entries.forEach(e=>{ if (e.exId===xid) e.exName=v; }); save("gymlog/"+k,c,200); } });
    toast(T("edit_done")); }
  render(); }
// short date label (11/21, or 25/10/20 for another year) over a transparent native date input
function glD(d){ if(!d) return ""; const [y,m,dd]=d.split("-"); return (y===today().slice(0,4)?"":y.slice(2)+"/")+(+m)+"/"+(+dd); }
function glDate(v, attrs){ return `<span class="gl-d"><span class="gl-dv">${glD(v)}</span><input type="date" class="mv" value="${v}" ${attrs}></span>`; }
document.addEventListener("click", e=>{ const i=e.target.closest?.(".gl-d input"); if (i && i.showPicker){ try{ i.showPicker(); }catch(_){} } });
document.addEventListener("input", e=>{ const i=e.target; if (i.closest?.(".gl-d")){ const v=i.parentNode.querySelector(".gl-dv"); if (v) v.textContent=glD(i.value); } });
function glN(v){ return Math.max(3,[...String(v||"")].reduce((n,c)=>n+(/[\u2e80-\uffff]/.test(c)?2:1),0)); }
/* right-click edit for named things: elements carry data-cmr={k,id}; CMR[k] knows how to read, save and delete */
const itFind=a=>{ const d=day(a.date); const L_=+a.pi<0?(d.items||[]):((d.projects||[])[+a.pi]?.items||[]); return L_.find(i=>i.id===a.id); };
const itEdit=(a,fn)=>{ const d=dayCopy(a.date), L_=+a.pi<0?d.items:(d.projects[+a.pi]||{}).items; if (!L_) return; const i=L_.findIndex(x=>x.id===a.id); if (i<0) return; fn(L_,i); save("days/"+a.date,d,100); };
const CMR={
  task:{get:a=>{ const t=task(a.id); return t&&t.qk ? qkPhrase(t) : t?.title; }, set:(a,v)=>{ const t=task(a.id); if (!t) return;
    if (!t.qk) return save("tasks/"+t.id,tAdopt({...t,title:v})||{...t,title:v},50);
    const r=qkParse(v), n={...t, title:r.title||t.title, due:r.date||t.due}; delete n.time; delete n.end; delete n.note; delete n.until; if (r.until && r.until>n.due) n.until=r.until; if (r.time) n.time=r.time; if (r.end) n.end=r.end; if (r.note) n.note=r.note; save("tasks/"+t.id,n,50); }, del:a=>remove("tasks/"+a.id)},
  it:{get:a=>itFind(a)?.t, set:(a,v)=>itEdit(a,(L_,i)=>{ L_[i]={...L_[i],t:v}; }), del:a=>itEdit(a,(L_,i)=>{ L_.splice(i,1); })},
  routine:{get:a=>gymPlan().routines.find(r=>r.id===a.id)?.name, set:(a,v)=>{ const pl=clone(gymPlan()), r=pl.routines.find(r=>r.id===a.id); if (r){ r.name=v; savePlan(pl); } }},
  group:{get:a=>gymPlan().routines.find(r=>r.id===S.gymR)?.groups.find(g=>g.id===a.id)?.name, set:(a,v)=>planEdit((pl,r)=>{ const g=r.groups.find(g=>g.id===a.id); if (g) g.name=v; }), del:a=>planEdit((pl,r)=>{ r.groups=r.groups.filter(g=>g.id!==a.id); })},
  ev:{get:a=>ev(a.id)?.title, set:(a,v)=>{ const e=ev(a.id); if (e) save("events/"+e.id,{...e,title:v},50); }, del:a=>remove("events/"+a.id)},
  exp:{get:a=>month(S.month).entries.find(x=>x.id===a.id)?.note||"", set:(a,v)=>{ const m=clone(month(S.month)), x=m.entries.find(x=>x.id===a.id); if (x){ x.note=v; save("expenses/"+S.month,m,50); } }, del:a=>{ const m=clone(month(S.month)); m.entries=m.entries.filter(x=>x.id!==a.id); save("expenses/"+S.month,m,50); }, empty:true},
  vol:{get:a=>{ const n=volDay(a).length; return `${md(a.d)} · ${T("vol_n",n)}`; }, del:a=>{ const ids=new Set(volDay(a).map(e=>e.id)), m=clone(gymMonth(a.d.slice(0,7))); m.entries=m.entries.filter(e=>!ids.has(e.id)); save("gymlog/"+a.d.slice(0,7),m,50); if (S.volFix===a.g+"|"+a.d) S.volFix=null; }},
  nbq:{get:a=>{ const [n,c]=a.id.split("|"); return nbCard(n,c)?.q; }, set:(a,v)=>{ const [n,c]=a.id.split("|"), x=clone(nbNote(n)), k=x&&x.cards.find(k=>k.id===c); if (k){ k.q=v; if (k.by==="auto") k.by="me"; save("notes/"+n,x,50); } }, del:a=>{ const [n,c]=a.id.split("|"), x=clone(nbNote(n)); if (x){ x.cards=x.cards.filter(k=>k.id!==c); save("notes/"+n,x,50); } }},
  nba:{get:a=>{ const [n,c]=a.id.split("|"); return nbCard(n,c)?.a; }, set:(a,v)=>{ const [n,c]=a.id.split("|"), x=clone(nbNote(n)), k=x&&x.cards.find(k=>k.id===c); if (k){ k.a=v; if (k.by==="auto") k.by="me"; save("notes/"+n,x,50); } }, del:a=>{ const [n,c]=a.id.split("|"), x=clone(nbNote(n)); if (x){ x.cards=x.cards.filter(k=>k.id!==c); save("notes/"+n,x,50); } }},
  nbn:{get:a=>nbNote(a.id)?.title, set:(a,v)=>{ const x=nbNote(a.id); if (x) save("notes/"+a.id,{...x,title:v},50); }, del:a=>remove("notes/"+a.id)},
  tcerr:{get:a=>tcDocs("err").find(e=>e.id===a.id)?.note||"", set:(a,v)=>{ const e=tcDocs("err").find(e=>e.id===a.id); if (e) save("toeic/"+e.id,{...e,note:v},50); }, del:a=>remove("toeic/"+a.id), empty:true},
};
CMR.jcw=JC_CMR;
/* one group's real gym entries on one day (a row of the 訓練量 table) */
function volDay(a){ const g=gymPlan().routines.flatMap(r=>r.groups).find(g=>g.id===a.g), exs=new Set((g?.ex||[]).map(x=>x.id)); return gymMonth(a.d.slice(0,7)).entries.filter(e=>real(e) && exs.has(e.exId) && e.date===a.d); }
const cmrSame=key=>[...document.querySelectorAll("[data-cmr]")].filter(e=>e.dataset.cmr===key);
function cmrEdit(key, idx){ const els=cmrSame(key), el=els[idx??cmrEdit.idx??0]||els[0]; cmrEdit.idx=null; let a; try{ a=JSON.parse(key); }catch(_){ return; } const h=CMR[a.k]; if (!el || !h) return;
  const inp=document.createElement("input"); inp.type="text"; inp.className="cmr-in"; inp.value=h.get(a)||""; inp.setAttribute("autocomplete","off"); el.style.display="none"; el.after(inp); inp.focus(); inp.select();
  let done=false; const fin=keep=>{ if (done) return; done=true; const v=inp.value.replace(/\s+/g," ").trim(); if (keep && (v||h.empty) && v!==(h.get(a)||"")){ h.set(a,v); toast(T("edit_done")); } inp.remove(); el.style.display=""; render(); };
  inp.addEventListener("keydown",e=>{ if (e.isComposing) return; if (e.key==="Enter"){ e.preventDefault(); fin(true); } else if (e.key==="Escape"){ e.preventDefault(); fin(false); } });
  inp.addEventListener("blur",()=>fin(true)); inp.addEventListener("click",e=>e.stopPropagation()); inp.addEventListener("pointerdown",e=>e.stopPropagation()); }
document.addEventListener("contextmenu", e=>{ const el=e.target.closest && (e.target.closest("[data-cmr]") || e.target.closest("li.item")?.querySelector(":scope > [data-cmr]")); if (!el || S.edit) return; cmrEdit.idx=cmrSame(el.dataset.cmr).indexOf(el); let a; try{ a=JSON.parse(el.dataset.cmr); }catch(_){ return; } if (!CMR[a.k]) return;
  e.preventDefault(); e.stopImmediatePropagation(); S.cm={row:"cmr", key:el.dataset.cmr, k:a.k, title:(CMR[a.k].get(a)||""), x:e.clientX, y:e.clientY}; renderCm(); }, true);
let cmrLp=null;
document.addEventListener("pointerdown", e=>{ if (e.pointerType!=="touch" || S.edit) return; const el=e.target.closest && e.target.closest("[data-cmr],[data-lpm]"); if (!el || el.closest("li[data-lp],li[data-lpx],input,textarea,[contenteditable]")) return;
  clearTimeout(cmrLp?.t); const x=e.clientX, y=e.clientY; cmrLp={x,y,id:e.pointerId,t:setTimeout(()=>{ cmrLp.fired=true; getSelection()?.removeAllRanges(); const t=el.isConnected?el:document.elementFromPoint(x,y)?.closest("[data-cmr],[data-lpm]"); t && t.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:x,clientY:y})); window.__lpBlock=performance.now(); },500)}; }, true);
const cmrLpOff=e=>{ if (cmrLp && (!e || e.pointerId===cmrLp.id || !cmrLp.fired)){ clearTimeout(cmrLp.t); if (cmrLp.fired && e?.type==="pointerup") window.__lpBlock=performance.now(); cmrLp=null; } };
document.addEventListener("pointerup", cmrLpOff, true); document.addEventListener("pointercancel", cmrLpOff, true);
document.addEventListener("pointermove", e=>{ if (cmrLp && !cmrLp.fired && Math.hypot(e.clientX-cmrLp.x,e.clientY-cmrLp.y)>8) cmrLpOff(); }, true);
function gymPlan(){ return pending.get("gym/plan") || S.gymPlan || {routines:[]}; }
function gymMonth(m){ return pending.get("gymlog/"+m) || S.gymlog[m] || {month:m, entries:[]}; }
/* base:true rows are cycle start weights (the baseline), not workouts: keep them out of curves, volume, adherence and the calendar */
const real=e=>!e.base;
function gymEntries(){ const ks=new Set(Object.keys(S.gymlog)); for (const p of pending.keys()) if (p.startsWith("gymlog/")) ks.add(p.slice(7)); return [...ks].flatMap(k=>gymMonth(k).entries); }
function savePlan(pl){ save("gym/plan", pl, 300); }

/* weight per training day for one exercise: heaviest set that day, in the unit used most recently */
/* per-exercise curve = training volume per day (sets × reps × weight, same maths as the muscle-group volume curves); bodyweight-only moves fall back to total reps */
function exSeries(h){ const by={}, rp={}, how={}; let unit="kg";
  [...h].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0)).forEach(e=>{ const sr=parseSR(e.sets), w=parseW(e.weight); if (!sr) return;
    rp[e.date]=(rp[e.date]||0)+sr.sets*sr.reps; const v=entryVol(e); if (!v) return; if (w.unit) unit=assistIds().has(e.exId)?"kg":w.unit;
    by[e.date]=(by[e.date]||0)+v; (how[e.date]=how[e.date]||[]).push(`${sr.sets}×${sr.reps}×${w.raw}`); });
  const lb=unit==="lb", useReps=!Object.keys(by).length, src=useReps?rp:by;
  const pts=Object.keys(src).sort().map(d=>({d, v:useReps?src[d]:Math.round(lb?src[d]/0.4536:src[d]), how:useReps?"":(how[d]||[]).join(" + ")}));
  let best=0; pts.forEach((p,i)=>{ p.pr = i>0 && p.v>best; best=Math.max(best,p.v); });
  return {pts, reps:useReps, unit:useReps?T("gc_reps"):lb?"lb":"kg"}; }
function exSpark(h){ const {pts}=exSeries(h); if (pts.length<2) return ""; const W=56,H=16, mn=Math.min(...pts.map(p=>p.v)), mx=Math.max(...pts.map(p=>p.v)), r=mx-mn||1;
  const xy=pts.map((p,i)=>[i/(pts.length-1)*(W-4)+2, H-2-(p.v-mn)/r*(H-4)]);
  return `<svg class="ex-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline points="${xy.map(a=>a.join(",")).join(" ")}"/>${pts.map((p,i)=>p.pr?`<circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="1.8"/>`:"").join("")}</svg>`; }
function exCurve(h){ const {pts,unit,reps}=exSeries(h); if (pts.length<2) return `<p class="empty mini">${T("gc_need")}</p>`;
  const W=520,H=150,L=58,R=12,Tp=14,B=24, vs=pts.map(p=>p.v), mn0=Math.min(...vs), mx0=Math.max(...vs), pad=Math.max(1,(mx0-mn0)*0.15,mx0*0.04), mn=Math.max(0,mn0-pad), mx=mx0+pad;
  const d0=parse(pts[0].d).getTime(), d1=parse(pts[pts.length-1].d).getTime(), span=Math.max(1,d1-d0);
  const X=d=>L+(parse(d).getTime()-d0)/span*(W-L-R), Y=v=>Tp+(1-(v-mn)/(mx-mn))*(H-Tp-B);
  const ticks=[mn0, (mn0+mx0)/2, mx0].filter((v,i,a)=>a.indexOf(v)===i);
  const nf=v=>Math.round(v).toLocaleString(), prs=pts.filter(p=>p.pr).length, first=pts[0].v, last=pts[pts.length-1].v, ch=last-first, chP=first?Math.round(ch/first*100):0, chS=(ch>=0?"+":"−")+nf(Math.abs(ch))+" "+unit+(first?` · ${ch>=0?"+":"−"}${Math.abs(chP)}%`:"");
  const xl=[pts[0], pts[Math.floor((pts.length-1)/2)], pts[pts.length-1]].filter((p,i,a)=>a.indexOf(p)===i);
  return `<div class="ex-curve"><div class="eh-h"><h4>${T("gc_curve")}</h4><span class="sub">${T(reps?"gc_sum_r":"gc_sum", nf(first)+" "+unit, nf(last)+" "+unit, chS, prs)}</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T("gc_curve")}">
      ${ticks.map(v=>`<line class="gl" x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L-6}" y="${Y(v)+4}" text-anchor="end">${v>=10000?(Math.round(v/100)/10)+"k":nf(v)}</text>`).join("")}
      ${xl.map(p=>`<text class="ax" x="${X(p.d)}" y="${H-6}" text-anchor="${p===pts[0]?"start":p===pts[pts.length-1]?"end":"middle"}">${md(p.d)}</text>`).join("")}
      <polyline class="ln" points="${pts.map(p=>X(p.d)+","+Y(p.v)).join(" ")}"/>
      ${pts.map(p=>`<circle class="${p.pr?"pr":"pt"}" cx="${X(p.d)}" cy="${Y(p.v)}" r="${p.pr?4.5:3}"><title>${md(p.d)} ${nf(p.v)} ${unit}${p.how?" = "+p.how:""}${p.pr?" · "+T("gc_pr"):""}</title></circle>${p.pr?`<text class="prl" x="${Math.min(X(p.d), W-R-14)}" y="${Y(p.v)-8}" text-anchor="middle">${T("gc_pr")}</text>`:""}`).join("")}
    </svg></div>`; }
function viewGym(){
  const pl=gymPlan(), rs=pl.routines;
  if (!S.gymR || !rs.some(r=>r.id===S.gymR)) S.gymR = rs[0]?.id || null;
  const r=rs.find(x=>x.id===S.gymR);
  const all=gymEntries(), t=today();
  const hist=exId=>all.filter(e=>e.exId===exId).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.ts||0)-(a.ts||0));
  const todayN=all.filter(e=>real(e) && e.date===t).length, issues=gymIssues(all);
  const chips=rs.map(x=>`<button class="chip" data-act="gym-r" data-id="${x.id}" data-rt="${x.id}" data-cmr="${esc(JSON.stringify({k:"routine",id:x.id}))}" draggable="true" aria-pressed="${x.id===S.gymR}">${esc(x.name)}</button>`).join("");
  const exRow=(g,x)=>{ const h=hist(x.id), last=h[0], open=!!S.gymOpen[x.id], gl=x.goal&&(x.goal.sets||x.goal.weight)?x.goal:null, nxS=gl?.sets||last?.sets||"", nxW=gl?.weight||last?.weight||"";
    return `<li class="ex ${open?"open":""}" data-lpx="${esc(JSON.stringify({g:g.id,x:x.id}))}">
      ${S.exEdit===x.id?`<form class="ex-sum ex-ren" data-act="ex-ren" data-g="${g.id}" data-x="${x.id}"><input type="text" id="ex-ren-${x.id}" value="${esc(x.name)}" autocomplete="off" aria-label="${T("ex_ren")}"></form>`:`<button class="ex-sum" data-act="gym-open" data-id="${x.id}" aria-expanded="${open}"><span class="tw">▸</span><span class="ex-name">${esc(x.name)}</span>${exSpark(h.filter(real))}<span class="ex-br"></span>${x.assist?`<span class="ex-as" title="${T("as_tip")}">${T("as_tag")}${gymBw()&&last&&parseW(last.weight)&&!parseW(last.weight).bad?" · "+T("as_eff",Math.round(entryKg(last)*10)/10):""}</span>`:""}
        ${gl?`<span class="ex-target goal" title="${T("goal_tip")}">${T("goal_tag")} ${esc([nxS,wBoth(nxW)].filter(Boolean).join(" · "))}</span>`:last?`<span class="ex-target" title="${T("gym_last")} ${md(last.date)}">${esc([last.sets,wBoth(last.weight)].filter(Boolean).join(" · "))}</span>`:""}</button><button class="ex-menu" data-act="ex-menu" data-g="${g.id}" data-x="${x.id}" aria-label="${T("ex_menu")} ${esc(x.name)}">${T("ex_menu")}</button>`}
      ${open?`<div class="ex-body">
        ${exCurve(h.filter(real))}
        <form class="ex-log" id="glf-${x.id}" data-act="gym-log" data-x="${x.id}" data-name="${esc(x.name)}" hidden></form>
        <div class="ex-hist"><div class="eh-h"><h4>${T("gym_history")}</h4>${h.length>1?`<button class="icon-btn sort-btn" data-act="gym-sort" title="${S.gymAsc?T("gym_sort_asc"):T("gym_sort_desc")}" aria-label="${S.gymAsc?T("gym_sort_asc"):T("gym_sort_desc")}">${S.gymAsc?"↑ "+T("gym_old"):"↓ "+T("gym_new")}</button>`:""}</div>
          <table class="gl-t"><colgroup><col style="width:19%"><col style="width:17%"><col style="width:21%"><col style="width:11%"><col style="width:22%"><col style="width:10%"></colgroup><thead><tr><th>${T("gym_date")}</th><th>${T("gym_sets_h")}</th><th>${T("gym_weight")}</th><th>${T("gym_rpe")}</th><th>${T("gym_rest_h")}</th><th></th></tr></thead><tbody><tr class="gl-new-h"><td colspan="6">${T("gl_new_h")}</td></tr><tr class="gl-new-w"><td colspan="6"><div class="gl-new"><div class="gl-c" data-l="${T("gym_date")}">${glDate(t,`form="glf-${x.id}" id="gld-${x.id}" aria-label="${T("gym_date")}"`)}</div><div class="gl-c" data-l="${T("gym_sets")}"><input type="text" form="glf-${x.id}" id="gls-${x.id}" placeholder="${esc(nxS)}" data-last="${esc(nxS)}" value="" size="${glN(nxS)}" autocomplete="off"></div><div class="gl-c" data-l="${T("gym_weight")}"><input type="text" form="glf-${x.id}" id="glw-${x.id}" placeholder="${esc(nxW)}" data-last="${esc(nxW)}" value="" size="${glN(nxW)}" autocomplete="off"></div><div class="gl-c" data-l="${T("gym_rpe")}"><input type="text" form="glf-${x.id}" id="glr-${x.id}" placeholder="${esc(last?.rpe||"")}" data-last="${esc(last?.rpe||"")}" value="" size="${glN(last?.rpe||"")}" autocomplete="off"></div><div class="gl-c" data-l="${T("gym_rest")}"><input type="text" form="glf-${x.id}" id="glt-${x.id}" placeholder="${REST_NEW}" data-last="${REST_NEW}" value="" size="${glN(REST_NEW)}" autocomplete="off"></div><div class="gl-c" data-add="1"><button class="icon-btn gl-add" type="submit" form="glf-${x.id}" title="${T("gym_save")}" aria-label="${T("gym_save")}">＋</button></div></div></td></tr>${(S.gymAsc?[...h].reverse():h).map(e=>`<tr class="${issues[e.id]?"bad":""} ${e.base?"gl-base":""}" ${issues[e.id]?`title="${esc(issues[e.id].join("、"))}"`:e.base?`title="${T("gl_base_tip")}"`:""}><td>${glDate(e.date,`data-act="mv-date" data-drag="${esc(JSON.stringify({k:"gl",month:e.date.slice(0,7),id:e.id}))}" aria-label="${T("move_date")}"`)}${e.base?`<span class="gl-bt">${T("gl_base")}</span>`:""}</td><td><span class="gl-cell" contenteditable="plaintext-only" spellcheck="false" data-act="gl-edit" data-month="${e.date.slice(0,7)}" data-id="${e.id}" data-k="sets" title="${T("gl_edit")}">${esc(e.sets||"")}</span></td><td><span class="gl-cell" contenteditable="plaintext-only" spellcheck="false" data-act="gl-edit" data-month="${e.date.slice(0,7)}" data-id="${e.id}" data-k="weight" title="${T("gl_edit")}">${esc(e.weight||"")}</span>${(()=>{ const a=issues[e.id]&&issues[e.id].includes(T("chk_unit"))?"":wAlt(e.weight); return a?`<span class="gl-alt">${esc(a)}</span>`:""; })()}</td><td><span class="gl-cell" contenteditable="plaintext-only" spellcheck="false" data-act="gl-edit" data-month="${e.date.slice(0,7)}" data-id="${e.id}" data-k="rpe" title="${T("gl_edit")}">${esc(e.rpe||"")}</span></td><td><span class="gl-cell" contenteditable="plaintext-only" spellcheck="false" data-act="gl-edit" data-month="${e.date.slice(0,7)}" data-id="${e.id}" data-k="rest" title="${T("gl_edit")}">${esc(e.rest||"")}</span>${issues[e.id]?` <span class="warn-i" title="${esc(issues[e.id].join("、"))}">⚠</span>`:""}</td><td><button class="icon-btn" data-act="gym-log-del" data-month="${e.date.slice(0,7)}" data-id="${e.id}" title="${T("del")}">✕</button></td></tr>`).join("")}</tbody></table>${h.length?"":`<p class="empty mini">${T("gym_no_history")}</p>`}
        </div>
        <div class="ex-rest ex-goal"><span>${T("goal_lbl")}</span><input type="text" data-act="ex-goal" data-k="sets" data-g="${g.id}" data-x="${x.id}" value="${esc(gl?.sets||"")}" placeholder="${esc(last?.sets||T("gym_sets"))}" autocomplete="off" aria-label="${T("goal_lbl")} ${T("gym_sets")}"><input type="text" data-act="ex-goal" data-k="weight" data-g="${g.id}" data-x="${x.id}" value="${esc(gl?.weight||"")}" placeholder="${esc(last?.weight||T("gym_weight"))}" autocomplete="off" aria-label="${T("goal_lbl")} ${T("gym_weight")}"><span class="sub">${T("goal_hint")}</span></div>
        <button class="ghost mini" data-act="gym-ex-del" data-g="${g.id}" data-x="${x.id}">${T("gym_del_ex")}</button>
      </div>`:""}
    </li>`; };
  const fixForm=e=>`<form class="vfix ${issues[e.id]?"bad":""}" data-act="gl-fix" data-month="${e.date.slice(0,7)}" data-id="${e.id}">
      <span class="vf-n">${esc(e.exName||"")}${issues[e.id]?` <span class="warn-i">⚠</span>`:""}</span>
      <input name="sets" value="${esc(e.sets||"")}" placeholder="${T("gym_sets")}" aria-label="${T("gym_sets")}" autocomplete="off">
      <input name="weight" value="${esc(e.weight||"")}" placeholder="${T("gym_weight")}" aria-label="${T("gym_weight")}" autocomplete="off">
      <input name="rpe" value="${esc(e.rpe||"")}" placeholder="${T("gym_rpe")}" aria-label="${T("gym_rpe")}" autocomplete="off">
      <input name="rest" value="${esc(e.rest||"")}" placeholder="${T("gym_rest")}" aria-label="${T("gym_rest")}" autocomplete="off">
      <button class="primary mini" type="submit">${T("fix_save")}</button>
      ${issues[e.id]?`<span class="vf-err">${esc(issues[e.id].join("、"))}</span>`:""}</form>`;
  const volBlock=(g, all, issues)=>{ const exs=new Set(g.ex.map(x=>x.id)), by={};
    all.filter(e=>real(e) && exs.has(e.exId) && isStrength(e)).forEach(e=>{ const o=(by[e.date]=by[e.date]||{v:0,bad:false}); o.v+=entryVol(e); if (issues[e.id]) o.bad=true; });
    const ds=Object.keys(by).sort(); if (!ds.length) return "";
    const rows=ds.map((d,i)=>{ const o=by[d], p=i?by[ds[i-1]]:null, ch=p&&p.v&&o.v?(o.v/p.v-1)*100:null; return {d,o,ch}; }).reverse(), showAll=!!S.volAll[g.id], list=showAll?rows:rows.slice(0,5);
    return `<div class="vol"><div class="eh-h"><h4>${T("vol_title")} <span class="sub">${T("vol_sub")}</span></h4></div>
      <table><tbody>${list.map(({d,o,ch})=>{ const k=g.id+"|"+d, op=S.volFix===k; return `<tr class="vrow ${o.bad?"bad":""} ${op?"op":""}" data-act="vol-fix" data-k="${k}" data-cmr="${esc(JSON.stringify({k:"vol",g:g.id,d}))}" title="${T("vol_tip")}" tabindex="0"><td>${md(d)} ${dow(d)}</td><td class="num">${Math.round(o.v).toLocaleString()}${o.bad?` <span class="warn-i" title="${T("vol_bad")}">⚠</span>`:""}</td><td class="${ch==null?"":ch>=0?"up":"down"}">${ch==null?"":(ch>=0?"▲ ":"▼ ")+Math.abs(ch).toFixed(0)+"%"}</td></tr>${op?`<tr class="vfix-row"><td colspan="3">${all.filter(e=>exs.has(e.exId)&&e.date===d).sort((a,b)=>(issues[b.id]?1:0)-(issues[a.id]?1:0)).map(fixForm).join("")}</td></tr>`:""}`; }).join("")}</tbody></table>
      ${rows.length>5?`<button class="ghost mini" data-act="vol-all" data-g="${g.id}">${showAll?T("vol_less"):T("vol_more",rows.length)}</button>`:""}</div>`; };
  const ibad=Object.keys(issues), exInfo={}; rs.forEach(rt=>rt.groups.forEach(g=>g.ex.forEach(x=>exInfo[x.id]={r:rt,g,x})));
  const issueBox = ibad.length ? `<div class="chk card"><div class="sec-h"><b>${T("chk_title",ibad.length)}</b><span class="sp"></span><button class="ghost mini" data-act="chk-toggle">${S.chkOpen?T("chk_close"):T("chk_open")}</button></div>
    ${S.chkOpen?`<ul class="list">${all.filter(e=>issues[e.id]).sort((a,b)=>a.date<b.date?1:-1).map(e=>{ const inf=exInfo[e.exId]; return `<li class="item"><button class="linkish" data-act="chk-go" data-r="${inf?inf.r.id:""}" data-x="${e.exId}">${esc(T("chk_where", inf?inf.r.name:"?", inf?inf.g.name:"?", inf?inf.x.name:e.exName, md(e.date)))}</button>${fixForm(e)}</li>`; }).join("")}</ul>`:""}</div>` : "";
  const clip=S.exClip;
  const groups = r ? r.groups.map(g=>`<div class="card gcard">
      <div class="g-h"><h3 data-cmr="${esc(JSON.stringify({k:"group",id:g.id}))}">${esc(g.name)}</h3><span class="cnt">${g.ex.length}</span><span class="sp"></span><button class="${S.confirmDel==="g:"+g.id?"ghost mini":"icon-btn"}" data-act="gym-g-del" data-g="${g.id}" title="${T("del")}">${S.confirmDel==="g:"+g.id?T("confirm_del"):"✕"}</button></div>
      <ul class="exl">${g.ex.map(x=>exRow(g,x)).join("")}</ul>
      ${volBlock(g, all, issues)}
      <form class="add" data-act="gym-ex-add" data-g="${g.id}"><input type="text" id="gx-${g.id}" placeholder="${T("gym_add_ex")}" autocomplete="off"></form>
      ${clip?`<button class="ghost mini exc-paste" data-act="exc-paste" data-g="${g.id}">⎘ ${T("exc_paste_here")}</button>`:""}
    </div>`).join("") : "";
  const clipBar = clip ? `<div class="exc-bar"><span>${T(clip.cut?"exc_cut_on":"exc_copy_on", esc(clip.name))}</span><span class="sp"></span><button class="ghost mini" data-act="exc-clear">${T("exc_clear")}</button></div>` : "";
  return `<div class="gym-top">
      <div class="chips">${chips}<form class="add chip-add" data-act="gym-r-add"><input type="text" id="gym-r-new" placeholder="${T("gym_add_routine")}" autocomplete="off"></form></div>
      <span class="sub">${T("gym_today_count",todayN)}</span>
      <label class="gym-bw">${T("as_bw")}<input type="text" inputmode="decimal" data-act="gym-bw" value="${gymBw()||""}" placeholder="kg" size="4" autocomplete="off" aria-label="${T("as_bw")} kg"><span class="sub">kg</span></label>
    </div>
    ${issueBox}${clipBar}
    ${r?`<div class="sec-h"><h2 data-cmr="${esc(JSON.stringify({k:"routine",id:r.id}))}">${esc(r.name)}</h2><span class="sub">${L("gym_sub")}</span><span class="sp"></span>
        <button class="ghost mini" data-act="gym-r-del" data-id="${r.id}">${S.confirmDel===r.id?T("confirm_del"):T("gym_del_routine")}</button></div>
      <div class="gym-grid">${groups}
        <div class="card gcard ghost-card"><form class="add" data-act="gym-g-add"><input type="text" id="gym-g-new" placeholder="${T("gym_add_group")}" autocomplete="off"></form>
        ${r.groups.length?"":`<p class="empty mini">${T("gym_empty")}</p>`}</div>
      </div>`:`<p class="empty">${T("gym_none")}</p>`}
    <section class="block" id="s-vol">${viewVolTotal(all)}</section>
    <section class="block" id="s-prog">${viewProgram(rs, all)}</section>
    ${viewGymCal(rs, all.filter(real))}`;
}
/* total training volume across every exercise: per session (day) or per week (weeks aligned to the program start, else Monday) */
function viewVolTotal(all){ const wk=S.volWeek===true, pgS=gymPlan().program?.start, gOf={}, order=[];
  gymPlan().routines.forEach(r=>r.groups.forEach(g=>g.ex.forEach(x=>{ const n=g.name.trim(); gOf[x.id]=n; if (!order.includes(n)) order.push(n); })));
  const wkKey=d=>{ if (!pgS) return mondayOf(parse(d)); const n=Math.floor(daysBetween(pgS,d)/7); return addDays(pgS,n*7); };
  const by={}; all.filter(e=>real(e) && isStrength(e) && gOf[e.exId]).forEach(e=>{ const v=entryVol(e); if (!v) return; const g=gOf[e.exId], k=wk?wkKey(e.date):e.date; (by[g]=by[g]||{})[k]=(by[g][k]||0)+v; });
  const gs=order.filter(g=>by[g]), fmt=v=>v>=10000?(Math.round(v/100)/10)+"k":Math.round(v).toLocaleString(), lab=k=>wk?T("vt_wk_of",md(k)):md(k)+" "+dow(k);
  const tg=`<span class="sp"></span><div class="seg"><button class="ghost mini" data-act="vol-mode" data-w="0" aria-pressed="${!wk}">${T("vt_day")}</button><button class="ghost mini" data-act="vol-mode" data-w="1" aria-pressed="${wk}">${T("vt_week")}</button></div>`;
  const head=`<div class="sec-h"><h3>${L("vt_title")}</h3><span class="sub">${T("vt_sub")}</span>${tg}</div>`;
  if (!gs.length) return `<div class="card vt">${head}<p class="empty mini">${T("vol_none")}</p></div>`;
  const mini=g=>{ const d=by[g], ks=Object.keys(d).sort(), vs=ks.map(k=>d[k]), last=vs[vs.length-1], prev=vs.length>1?vs[vs.length-2]:null, ch=prev?(last/prev-1)*100:null;
    const top=`<div class="vt-g-h"><b>${esc(g)}</b><span class="vt-v">${fmt(last)} kg</span>${ch==null?"":`<span class="${ch>=0?"up":"down"}">${ch>=0?"▲":"▼"} ${Math.abs(ch).toFixed(0)}%</span>`}<span class="sp"></span><span class="sub">${lab(ks[ks.length-1])}</span></div>`;
    if (ks.length<2) return `<div class="vt-g">${top}<p class="empty mini">${T("vt_need")}</p></div>`;
    const W=340,H=130,Lf=44,R=10,Tp=10,B=20, v0=Math.min(...vs), v1=Math.max(...vs), pad=Math.max((v1-v0)*0.25, v1*0.05), lo=Math.max(0,v0-pad), hi=v1+pad, X=i=>Lf+i/(ks.length-1)*(W-Lf-R), Y=v=>Tp+(1-(v-lo)/(hi-lo))*(H-Tp-B), step=Math.max(1,Math.ceil(ks.length/5));
    return `<div class="vt-g">${top}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(g)} ${T("vt_title")}">
      ${[v0,(v0+v1)/2,v1].filter((v,i,x)=>x.indexOf(v)===i).map(v=>`<line class="gl" x1="${Lf}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${Lf-5}" y="${Y(v)+4}" text-anchor="end">${fmt(v)}</text>`).join("")}
      <polyline class="ln" points="${ks.map((k,i)=>X(i)+","+Y(d[k])).join(" ")}"/>
      ${ks.map((k,i)=>`<circle class="pt" cx="${X(i)}" cy="${Y(d[k])}" r="3"><title>${lab(k)}：${Math.round(d[k]).toLocaleString()} kg</title></circle>`).join("")}
      ${ks.map((k,i)=>i%step===0||i===ks.length-1?`<text class="ax" x="${X(i)}" y="${H-5}" text-anchor="${i===0?"start":i===ks.length-1?"end":"middle"}">${md(k)}</text>`:"").join("")}
    </svg></div>`; };
  return `<div class="card vt">${head}<div class="vt-grid">${gs.map(mini).join("")}</div><p class="sub vt-how">${T(wk?"vt_how_wk":"vt_how")}</p></div>`; }
/* training calendar: gym records only, its own month, not tied to the main calendar */
const GHUES=[212,145,28,330,265,180,52,0];
/* workouts grouped by date and routine, with the coloured routine chip; shared by the gym calendar and the home calendar */
function gymKit(rs, all){
  const exR={}; rs.forEach(r=>(r.groups||[]).forEach(g=>(g.ex||[]).forEach(x=>exR[x.id]=r.id)));
  const rid=e=>rs.some(r=>r.id===e.routineId)?e.routineId:(exR[e.exId]||"_");
  const hue=id=>{ const i=rs.findIndex(r=>r.id===id); return i<0?null:GHUES[i%GHUES.length]; };
  const rname=id=>rs.find(r=>r.id===id)?.name||T("gcal_other");
  const by={}; all.forEach(e=>{ if (!e.date) return; const d=(by[e.date]=by[e.date]||{}); const k=rid(e); (d[k]=d[k]||[]).push(e); });
  const chip=(k,n,dt)=>{ const h=hue(k); return `<span class="gchip" ${h==null?"":`style="--h:${h}"`} ${dt?dragAttr({k:"gr",date:dt,r:k}):""} title="${esc(rname(k))} · ${n}${dt?" · "+T("gdrag_hint"):""}">${esc(rname(k))}<b>${n}</b></span>`; };
  return {by, hue, rname, chip};
}
function viewGymCal(rs, all){
  const [y,m]=S.gcalMonth.split("-").map(Number), t=today();
  const cells=[]; let ds=mondayOf(new Date(y,m-1,1));
  do { for (let i=0;i<7;i++){ cells.push(ds); ds=addDays(ds,1); } } while (parse(ds).getMonth()===m-1);
  const {by, hue, rname, chip}=gymKit(rs, all);
  const mine=Object.keys(by).filter(d=>d.startsWith(S.gcalMonth)), mN=mine.reduce((s,d)=>s+Object.values(by[d]).flat().length,0);
  const days=Object.keys(by).filter(d=>d<=t).sort(), lastAny=days[days.length-1];
  const sum=rs.map(r=>{ const ds=Object.keys(by).filter(d=>by[d][r.id]&&d<=t).sort(), last=ds[ds.length-1], n=mine.filter(d=>by[d][r.id]).length;
    return `<div class="gsum" style="--h:${hue(r.id)}"><span class="dot"></span><b>${esc(r.name)}</b><span class="sub">${last?`${T("gcal_last")} ${md(last)} · ${T("gcal_ago",daysBetween(last,t))}`:T("gcal_never")}</span><span class="sub">${T("gcal_times",n)}</span></div>`; }).join("");
  const sel=S.gcalSel, sd=sel&&by[sel];
  return `<section class="block" id="s-gcal">
    <div class="sec-h"><h2>${L("gcal_title")} · ${T("cal_title",y,m)}</h2><span class="sub">${T("gcal_month",mN,mine.length)}${lastAny&&lastAny<t?` · ${T("gcal_rest",daysBetween(lastAny,t))}`:""}</span><span class="sp"></span>
      <button class="ghost" data-act="gcalmonth" data-n="-1" aria-label="${T("prev_month")}">←</button><button class="ghost" data-act="gcalmonth" data-n="0">${T("this_month")}</button><button class="ghost" data-act="gcalmonth" data-n="1" aria-label="${T("next_month")}">→</button></div>
    ${rs.length?`<div class="gsums">${sum}</div>`:""}
    <div class="cal gcal">${T("wd_mon_first").map(w=>`<div class="wh">${w}</div>`).join("")}
    ${cells.map(c=>{ const d=by[c]||{}, ks=Object.keys(d), n=ks.reduce((s,k)=>s+d[k].length,0), pg=program(), prs=progList(pg,c).filter(x=>!d[x.r]), wkN=pg&&c>=pg.start&&c<=progEnd(pg)&&daysBetween(pg.start,c)%7===0?daysBetween(pg.start,c)/7+1:0;
      const plan = prs.map(({r:pr,orig})=>`<span class="gchip plan ${c<t?"miss":""} ${orig!==c?"moved":""}" ${hue(pr)==null?"":`style="--h:${hue(pr)}"`} ${dragAttr({k:"gp",orig,date:c})} title="${c<t?T("pg_missed"):T("pg_planned")} · ${esc(rname(pr))}${orig!==c?` · ${T("pg_moved_from",md(orig))}`:""} · ${T("gdrag_hint")}">${esc(rname(pr))}</span>`).join(""), np=prs.length;
      return `<div role="button" tabindex="0" class="cell gcell ${pg&&c>=pg.start&&c<=progEnd(pg)?"inprog":""} ${parse(c).getMonth()!==m-1?"out":""} ${c===t?"today":""} ${n?"trained":""} ${c===sel?"sel":""}" data-act="gcal-sel" data-date="${c}" data-drop-date="${c}" aria-label="${c}">
        <span class="n"><span>${parse(c).getDate()}${ks.length+np>3?`<span class="more">+${ks.length+np-3}</span>`:""}</span>${wkN?`<em class="wk-n">W${wkN}</em>`:""}</span>
        ${ks.slice(0,Math.max(1,3-np)).map(k=>chip(k,d[k].length,c)).join("")}${plan}
      </div>`; }).join("")}
    </div>
    ${sel?`<div class="gday"><div class="pop-h"><b>${md(sel)} ${dow(sel)}</b><span class="sp"></span><button class="icon-btn" data-act="gcal-sel" data-date="${sel}" aria-label="close">✕</button></div>
      ${sd?Object.keys(sd).map(k=>`<h4>${chip(k,sd[k].length)}</h4><table><tbody>${sd[k].map(e=>`<tr><td>${esc(e.exName)}</td><td>${esc(e.sets||"")}</td><td>${esc(wBoth(e.weight))}</td><td>${esc(e.rpe?"RPE "+e.rpe:"")}</td><td>${esc(e.rest||"")}</td><td><input type="date" class="mv" value="${e.date}" data-act="mv-date" data-drag="${esc(JSON.stringify({k:"gl",month:e.date.slice(0,7),id:e.id}))}" aria-label="${T("move_date")}"></td></tr>`).join("")}</tbody></table>`).join(""):`<p class="empty mini">${T("gcal_day_empty")}</p>`}
    </div>`:""}
    <p class="sub" style="margin-top:8px">${L("gcal_sub")}</p>
  </section>`;
}
/* ---------- gym numbers: parse records, check them, volume and e1RM ---------- */
function parseSR(v){ const m=String(v||"").match(/(\d+(?:\.\d+)?)\s*[x×X*＊]\s*(\d+(?:\.\d+)?)/); return m?{sets:+m[1],reps:+m[2]}:null; }
function parseW(v){ const s=String(v||"").trim(); if (!s) return null; if (/自重|bw|body\s*weight/i.test(s)) return {kg:0, bw:true, unit:"kg"};
  const m=s.match(/(\d+(?:\.\d+)?)\s*(kg|公斤|lbs?|磅)?/i); if (!m) return {bad:true}; const num=+m[1], u=(m[2]||"").toLowerCase();
  return /lb|磅/.test(u) ? {kg:num*0.4536, unit:"lb", raw:num} : {kg:num, unit:u?"kg":"", raw:num}; }
function parseRpe(v){ const s=String(v||"").trim(); if (!s) return null; const m=s.match(/(\d+(?:\.\d+)?)\s*$/); return m?+m[1]:NaN; }
function parseRest(v){ const s=String(v||"").trim().toLowerCase(); if (!s) return null;
  let m=s.match(/^(\d+)\s*[:：]\s*(\d{1,2})$/); if (m) return +m[1]*60+ +m[2];
  m=s.match(/^(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|秒)?$/); if (m) return +m[1]*(+m[1]<=10 && !m[2] ? 60 : 1);
  m=s.match(/^(\d+(?:\.\d+)?)\s*(m|mins?|minutes?|分鐘?)\s*(?:(\d+)\s*(s|secs?|seconds?|秒)?)?$/); if (m) return +m[1]*60+(+m[3]||0);
  return NaN; }
function fmtRest(sec){ return sec==null||isNaN(sec) ? "" : sec>=60 ? `${Math.floor(sec/60)}:${String(Math.round(sec%60)).padStart(2,"0")}` : `${Math.round(sec)}s`; }
function isStrength(e){ return !!parseSR(e.sets) || !!String(e.weight||"").trim(); }
/* the same weight in the other unit, for gyms that label plates/stacks differently: "120lb" → "54.4 kg", "17.5kg" → "38.6 lb".
   A bare number counts as kg (as parseW does), so it says so: "42.5" → "kg ≈ 93.7 lb". Ranges like 20/25kg convert every number. */
function wAlt(v){ const w=parseW(v); if (!w || w.bad || w.bw || w.raw==null) return ""; const isLb=/lb|磅/i.test(v), named=isLb||/kg|公斤/i.test(v), toLb=!isLb, f=n=>String(n>=100?Math.round(n):Math.round(n*10)/10);
  const nums=String(v).replace(/(kg|公斤|lbs?|磅)/gi," ").match(/\d+(?:\.\d+)?(?:\s*[\/\-~–]\s*\d+(?:\.\d+)?)*/); if (!nums) return "";
  const alt=nums[0].replace(/\d+(?:\.\d+)?/g, n=>f(toLb?n/0.45359237:n*0.45359237)).replace(/\s+/g,"");
  return (named?"":"kg ")+"≈ "+alt+(toLb?" lb":" kg"); }
/* original weight text plus its conversion, for read-only lists: "120lb ≈ 54.4 kg" */
function wBoth(v){ const a=wAlt(v); return v ? String(v).trim()+(a?" "+a:"") : ""; }
/* assisted machines (dips, pull-ups): the weight logged is the help, so the load moved is bodyweight − assist (less help = progress).
   "+10kg" on such a move means weighted: bodyweight + 10. Bodyweight is gym/plan.bw (kg), set on the gym page; without it these rows count 0. */
let _asP=null, _asS=null;
function assistIds(){ const pl=gymPlan(); if (pl!==_asP){ _asP=pl; _asS=new Set(); (pl.routines||[]).forEach(r=>(r.groups||[]).forEach(g=>(g.ex||[]).forEach(x=>{ if (x.assist) _asS.add(x.id); }))); } return _asS; }
function gymBw(){ const v=+gymPlan().bw; return v>0 ? v : 0; }
function entryKg(e, w){ w=w||parseW(e.weight); if (!w || w.bad) return 0; if (!assistIds().has(e.exId)) return w.kg; const bw=gymBw(); if (!bw) return 0;
  return /^\s*\+/.test(String(e.weight||"")) ? bw+w.kg : Math.max(0, bw-w.kg); }
function entryVol(e){ const sr=parseSR(e.sets), w=parseW(e.weight); return sr && w && !w.bad ? sr.sets*sr.reps*entryKg(e,w) : 0; }
function entryE1rm(e){ const sr=parseSR(e.sets), w=parseW(e.weight); if (!sr || !w || w.bad || !entryKg(e,w)) return 0; const r=parseRpe(e.rpe), rir=isNaN(r)||r==null?0:Math.max(0,Math.min(5,10-r)); return entryKg(e,w)*(1+(sr.reps+rir)/30); }
function entryIssues(e, prev){
  if (!isStrength(e)) return [];
  const out=[], sr=parseSR(e.sets), w=parseW(e.weight), r=parseRpe(e.rpe), rest=parseRest(e.rest);
  if (!sr) out.push(T("chk_sets"));
  else { if (!sr.sets || !sr.reps) out.push(T("chk_zero")); if (sr.sets>12) out.push(T("chk_sets_big",sr.sets)); if (sr.reps>50) out.push(T("chk_reps_big",sr.reps)); }
  if (!w) out.push(T("chk_no_w"));
  else if (w.bad) out.push(T("chk_no_w"));
  else if (!w.bw){ if (!w.kg) out.push(T("chk_w_zero")); else if (w.kg>400) out.push(T("chk_w_big",Math.round(w.kg))); 
    const pw=prev && parseW(prev.weight); if (!w.unit && pw && pw.unit==="lb") out.push(T("chk_unit")); if (pw && !pw.bad && pw.kg && w.kg && (w.kg/pw.kg>2.5 || w.kg/pw.kg<0.4)) out.push(T("chk_jump",prev.weight,e.weight)); }
  if (r!=null && (isNaN(r) || r<1 || r>10)) out.push(T("chk_rpe"));
  if (rest!=null){ if (isNaN(rest)) out.push(T("chk_rest")); else if (rest>900) out.push(T("chk_rest_big")); }
  return out; }
/* issues for every record, keyed by entry id (compares each record with the one before it for the same exercise) */
function gymIssues(all){ const by={}, res={}; [...all].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0)).forEach(e=>{ const prev=by[e.exId]; const is=entryIssues(e, prev); if (is.length) res[e.id]=is; if (isStrength(e)) by[e.exId]=e; }); return res; }
function kgFmt(v){ return v>=1000 ? (v/1000).toFixed(v>=10000?0:1)+"k" : String(Math.round(v)); }

/* ---------- 10-week program ---------- */
function program(){ return gymPlan().program || null; }
function progDefault(rs){ const find=k=>rs.find(r=>r.name.toLowerCase().includes(k))?.id||""; const push=find("push"), pull=find("pull"), leg=find("leg");
  let st=today(); while (parse(st).getDay()!==2) st=addDays(st,1);
  return {start:st, weeks:10, days:{"2":push,"3":pull,"5":leg,"6":push,"0":pull}}; }
function progEnd(pg){ return addDays(pg.start, pg.weeks*7-1); }
/* planned sessions on a date: the weekly schedule, minus sessions dragged away (pg.mv = {fromDate: toDate}), plus sessions dragged in */
function progList(pg, ds){ if (!pg) return []; const mv=pg.mv||{}, out=[], end=progEnd(pg);
  const base=ds>=pg.start && ds<=end ? pg.days[String(parse(ds).getDay())] : null; if (base && !mv[ds]) out.push({r:base, orig:ds});
  for (const [from,to] of Object.entries(mv)) if (to===ds && from>=pg.start && from<=end){ const r=pg.days[String(parse(from).getDay())]; if (r) out.push({r, orig:from}); }
  return out; }
function progPlanned(pg, ds){ const l=progList(pg,ds); return l.length ? l[0].r : null; }
/* 順延: push the whole program back n days. Moved sessions from today on, the cycle's starting (base) records and the
   dated week labels of running routines (W1（11/23、11/26）) all move with it; real records stay where they are. */
function progShift(n){ const pl=clone(gymPlan()), pg=pl.program; if (!pg || !n) return; const t=today(), old=pg.start;
  pg.start=addDays(old,n);
  if (pg.mv) pg.mv=Object.fromEntries(Object.entries(pg.mv).map(([f,to])=>f>=t?[addDays(f,n),addDays(to,n)]:[f,to]));
  const fmt=d=>+d.slice(5,7)+"/"+(+d.slice(8,10));
  pl.routines.forEach(r=>{ if (!r.groups.some(g=>/^W\d+（.*）$/.test(g.name))) return;
    r.groups.forEach(g=>{ const m=g.name.match(/^W(\d+)（/); if (!m) return; const i=+m[1]-1, ds=[]; for (let k=0;k<7;k++){ const d=addDays(pg.start,i*7+k); if (pg.days[String(parse(d).getDay())]===r.id) ds.push(d); }
      if (ds.length) g.name=g.name.replace(/（.*）/,"（"+ds.map(fmt).join("、")+"）"); }); });
  savePlan(pl);
  const moves=gymEntries().filter(e=>e.base && e.date>=old && !gymEntries().some(x=>!x.base && x.exId===e.exId && x.date>=e.date));
  if (moves.length){ const docs={}; const get=k=>docs[k]||(docs[k]=clone(gymMonth(k)));
    moves.forEach(e=>{ const a=get(e.date.slice(0,7)); a.month=e.date.slice(0,7); a.entries=a.entries.filter(x=>x.id!==e.id); const nd=addDays(e.date,n), b=get(nd.slice(0,7)); b.month=nd.slice(0,7); b.entries=[...(b.entries||[]).filter(x=>x.id!==e.id), {...e, date:nd}]; });
    Object.entries(docs).forEach(([k,d])=>save("gymlog/"+k,d,200)); }
  toast(T("pg_shift_ok", md(pg.start))); render(); }
function viewProgram(rs, all){
  const pg=program(), t=today(), ed=S.pgEdit;
  if (ed){ const days=[1,2,3,4,5,6,0];
    return `<div class="card prog"><form data-act="pg-save"><div class="sec-h"><h3>${T("pg_title")}</h3></div>
      <div class="pg-row"><label>${T("pg_start")}<input type="date" id="pg-start" value="${ed.start}"></label><label>${T("pg_weeks")}<input type="number" id="pg-weeks" min="1" max="52" value="${ed.weeks}"></label></div>
      <div class="pg-days">${days.map((d,i)=>`<label><span>${T("wd_mon_first")[i]}</span><select id="pg-d${d}"><option value="">${T("pg_rest_day")}</option>${rs.map(r=>`<option value="${r.id}" ${ed.days[String(d)]===r.id?"selected":""}>${esc(r.name)}</option>`).join("")}</select></label>`).join("")}</div>
      <div class="dlg-foot">${pg?`<button type="button" class="ghost" data-act="pg-del">${S.confirmDel==="pg"?T("confirm_del"):T("pg_del")}</button><span class="sp"></span>`:""}<button type="button" class="ghost" data-act="pg-cancel">${T("pg_cancel")}</button><button class="primary" type="submit">${T("pg_save")}</button></div></form></div>`; }
  if (!pg) return `<div class="card prog"><div class="sec-h"><h3>${T("pg_title")}</h3><span class="sub">${T("pg_none")}</span><span class="sp"></span><button class="primary" data-act="pg-new">${T("pg_make")}</button></div></div>`;
  const end=progEnd(pg), wk=Math.floor(daysBetween(pg.start, t)/7)+1;
  let plan=0, done=0; for (let d=pg.start; d<=end && d<=t; d=addDays(d,1)) progList(pg,d).forEach(({r})=>{ plan++; if (all.some(e=>real(e) && e.date===d && e.routineId===r)) done++; });
  const status = t<pg.start ? T("pg_before") : t>end ? T("pg_after") : T("pg_week", wk, pg.weeks);
  const sched=[1,2,3,4,5,6,0].map((d,i)=>{ const r=rs.find(x=>x.id===pg.days[String(d)]); return `<span class="pg-d ${r?"on":""}" data-pgd="${d}" title="${esc(T("pgd_tip"))}"><b>${T("wd_mon_first")[i]}</b>${r?esc(r.name.replace(/[（(].*$/,"").trim()):"–"}</span>`; }).join("");
  return `<div class="card prog"><div class="sec-h"><h3>${T("pg_title")}</h3><span class="sub">${T("pg_range",md(pg.start),md(end))} · ${status}${plan?` · ${T("pg_adherence",done,plan)}`:""}</span><span class="sp"></span><select class="pg-shift" data-act="pg-shift" aria-label="${T("pg_shift")}"><option value="">${T("pg_shift")}</option>${[1,2,3,7,14].map(n=>`<option value="${n}">${T("pg_shift_n",n)}</option>`).join("")}</select><button class="ghost mini" data-act="pg-edit">${T("pg_edit")}</button></div>
    ${t>=pg.start&&t<=end?`<div class="progress"><i style="width:${Math.min(100,daysBetween(pg.start,t)/(pg.weeks*7)*100)}%"></i></div>`:""}
    <div class="pg-sched">${sched}</div>
    ${viewCompare(rs, all, pg)}</div>`; }
function viewCompare(rs, all, pg){
  const t=today(), end=progEnd(pg), upto=t<end?t:end;
  const baseFrom=addDays(pg.start,-28), baseTo=addDays(pg.start,13), nowFrom=addDays(upto,-13);
  const ids=new Set(Object.values(pg.days).filter(Boolean)), issues=gymIssues(all), ok=e=>!issues[e.id];
  const rows=[]; rs.filter(r=>ids.has(r.id)).forEach(r=>r.groups.forEach(g=>g.ex.forEach(x=>{
    const es=all.filter(e=>e.exId===x.id && ok(e)), best=(a,b)=>Math.max(0,...es.filter(e=>e.date>=a && e.date<=b).map(entryE1rm));
    const b0=best(baseFrom,baseTo), b1= upto>=addDays(pg.start,14) ? best(nowFrom,upto) : 0;
    if (b0 || b1) rows.push({name:x.name, b0, b1}); })));
  const weeks=Array.from({length:pg.weeks},(_,i)=>addDays(pg.start,i*7)), groups=[];
  rs.filter(r=>ids.has(r.id)).forEach(r=>r.groups.forEach(g=>{ const exs=new Set(g.ex.map(x=>x.id)); const v=weeks.map(w=>all.filter(e=>real(e) && exs.has(e.exId) && ok(e) && e.date>=w && e.date<=addDays(w,6)).reduce((s,e)=>s+entryVol(e),0)); if (v.some(Boolean)) groups.push({name:g.name, v}); }));
  const mx=Math.max(1,...groups.flatMap(g=>g.v));
  return `<div class="cmp"><h4>${T("cmp_title")} <span class="sub">${T("cmp_sub")}</span></h4>
    ${rows.length?`<table class="cmp-t"><thead><tr><th>${T("cmp_ex")}</th><th>${T("cmp_base")}</th><th>${T("cmp_now")}</th><th>${T("cmp_chg")}</th></tr></thead><tbody>${rows.map(o=>{ const ch=o.b0&&o.b1?(o.b1/o.b0-1)*100:null; return `<tr><td>${esc(o.name)}</td><td>${o.b0?o.b0.toFixed(1):"–"}</td><td>${o.b1?o.b1.toFixed(1):"–"}</td><td class="${ch==null?"":ch>=0?"up":"down"}">${ch==null?"–":(ch>=0?"▲ ":"▼ ")+Math.abs(ch).toFixed(1)+"%"}</td></tr>`; }).join("")}</tbody></table>`:`<p class="empty mini">${T("cmp_none")}</p>`}
    ${groups.length?`<h4>${T("cmp_wk")}</h4><div class="wkvol">${groups.map(g=>`<div class="wv"><span class="wv-n">${esc(g.name)}</span><div class="wv-bars">${g.v.map((v,i)=>`<i style="height:${v/mx*100}%" title="W${i+1} · ${Math.round(v)} kg"></i>`).join("")}</div></div>`).join("")}</div>`:""}
    <p class="sub cmp-how">${T("cmp_how")}</p></div>`; }

/* one-time fixes on Adam's data: keep only the last RPE number; bring back the sitting lateral raises */
let migrated=false;
const REST_DEFAULT="1 min", REST_COMPOUND="2 min", REST_NEW="2 min"; // new entries default to 2 min; whatever Adam types wins
const isCompound=n=>/press|squat|dead\s*lift|\brdl\b|row|lat\s*pull\s*-?\s*down|lat\s*pulldown|pull-?up|chin-?up|\bdips?\b|lunge|thrust|臥推|推舉|胸推|肩推|深蹲|硬舉|划船|下拉|引體/i.test(String(n||""));
const isIso=n=>/upright\s*row|straight[- ]?arm|直臂|\bfly|flye|raise|curl|extension/i.test(String(n||""));
const restDefault=n=>isCompound(n)&&!isIso(n)?REST_COMPOUND:REST_DEFAULT;
/* rest times are written in English units: 2分鐘 → 2 min, 90秒 → 90s, 2mins → 2 min */
function restEn(v){ const t=String(v||"").trim(); let m=t.match(/^(\d+(?:\.\d+)?)\s*(?:分鐘?|mins?|minutes?)\s*(?:(\d+)\s*(?:秒|s|secs?|seconds?)?)?$/i); if (m) return m[2]?`${m[1]} min ${m[2]}s`:`${m[1]} min`;
  m=t.match(/^(\d+(?:\.\d+)?)\s*(?:秒|secs?|seconds?)$/i); if (m) return `${m[1]}s`; return t; }
function migrateGym(){
  if (migrated) return; migrated=true; undoMute=true;
  try {
    for (const k of Object.keys(S.gymlog)){ const m=gymMonth(k); if (m.entries.some(e=>e.rest && restEn(e.rest)!==e.rest)){ const c=clone(m); c.entries.forEach(e=>{ if (e.rest) e.rest=restEn(e.rest); }); save("gymlog/"+k,c,200); } }
    for (const k of Object.keys(S.gymlog)){ const m=gymMonth(k); if (m.entries.some(e=>/[\/／]/.test(String(e.rpe||"")))){ const c=clone(m); c.entries.forEach(e=>{ if (/[\/／]/.test(String(e.rpe||""))) e.rpe=String(e.rpe).split(/[\/／]/).pop().trim(); }); save("gymlog/"+k,c,200); } }
    const pl=gymPlan(); if (pl.routines && pl.routines.length && !pl.fix2){
      for (const k of Object.keys(S.gymlog)){ const m=pending.get("gymlog/"+k)||gymMonth(k); if (m.entries.some(e=>!e.rest && isStrength(e))){ const c=clone(m); c.entries.forEach(e=>{ if (!e.rest && isStrength(e)) e.rest=restDefault(e.exName); }); save("gymlog/"+k,c,200); } }
      if (pl.fix1){ save("gym/plan",{...clone(pl), fix2:true, fix3:true, fix4:true},200); } }
    else if (pl.routines && pl.routines.length && !pl.fix3){
      for (const k of Object.keys(S.gymlog)){ const m=gymMonth(k); if (m.entries.some(e=>e.rest===REST_DEFAULT && restDefault(e.exName)===REST_COMPOUND)){ const c=clone(m); c.entries.forEach(e=>{ if (e.rest===REST_DEFAULT && restDefault(e.exName)===REST_COMPOUND) e.rest=REST_COMPOUND; }); save("gymlog/"+k,c,200); } }
      save("gym/plan",{...clone(pl), fix3:true, fix4:true},200); }
    else if (pl.routines && pl.routines.length && !pl.fix4){
      const iso=e=>e.rest===REST_COMPOUND && restDefault(e.exName)===REST_DEFAULT;
      for (const k of Object.keys(S.gymlog)){ const m=gymMonth(k); if (m.entries.some(iso)){ const c=clone(m); c.entries.forEach(e=>{ if (iso(e)) e.rest=REST_DEFAULT; }); save("gymlog/"+k,c,200); } }
      save("gym/plan",{...clone(pl), fix4:true},200); }
    if (pl.routines && pl.routines.length && !pl.fix1){
      const c=clone(pl), push=c.routines.find(r=>r.id==="push"), names=new Set(c.routines.flatMap(r=>r.groups.flatMap(g=>g.ex.map(x=>x.name.toLowerCase()))));
      const sh=push && (push.groups.find(g=>g.id==="pg2") || push.groups.find(g=>g.name==="肩"));
      if (sh){ [["e7","Sitting DB lateral raises",2],["e8","Sitting machine lateral raise",3]].forEach(([id,name,at])=>{ if (!c.routines.some(r=>r.groups.some(g=>g.ex.some(x=>x.id===id))) && !names.has(name.toLowerCase())) sh.ex.splice(Math.min(at,sh.ex.length),0,{id,name}); }); }
      c.fix1=true; c.fix2=true; c.fix3=true; c.fix4=true; save("gym/plan",c,200);
      const oct=clone(pending.get("gymlog/2026-10")||gymMonth("2026-10")); let add=false;
      [{id:"ne7",date:"2026-10-20",routineId:"push",exId:"e7",exName:"Sitting DB lateral raises",sets:"3×12",weight:"60 lbs",rpe:"10",rest:REST_DEFAULT,ts:1793974319475},
       {id:"ne8",date:"2026-10-20",routineId:"push",exId:"e8",exName:"Sitting machine lateral raise",sets:"3×10",weight:"110 lbs",rpe:"9",rest:REST_DEFAULT,ts:1793974319476}].forEach(e=>{ if (!gymEntries().some(x=>x.id===e.id || (x.exId===e.exId && x.date===e.date))){ oct.entries.push(e); add=true; } });
      if (add){ oct.month="2026-10"; save("gymlog/2026-10",oct,200); } }
    // 2026-11-11: Adam restarted the 10-week program from Sat 11/14
    { const p2=pending.get("gym/plan")||gymPlan(); if (p2.program && p2.program.start==="2026-11-10" && !p2.fix5) save("gym/plan",{...clone(p2), program:{...p2.program, start:"2026-11-14"}, fix5:true},200); }
    // 2026-11-11: new cycle. Old records are backed up to gym/backup-20261111, then replaced by one starting record per exercise
    // (its latest record, 5 lb / 2.5 kg lighter), dated 11/13, the day before the program starts.
    { const p3=pending.get("gym/plan")||gymPlan(); if (p3.routines && p3.routines.length && !p3.fix6){
      const ks=[...new Set([...Object.keys(S.gymlog), ...[...pending.keys()].filter(k=>k.startsWith("gymlog/")).map(k=>k.slice(7))])], months={};
      ks.forEach(k=>{ months[k]=clone(gymMonth(k).entries||[]); });
      const all=Object.values(months).flat();
      if (all.length){
        save("gym/backup-20261111",{at:Date.now(), note:"records before the 11/14 cycle", months},200);
        const lighter=w=>{ const q=parseW(w); if (!q || q.bad || q.bw || q.raw==null) return w; const nv=Math.round((q.raw-(q.unit==="lb"?5:2.5))*100)/100; return nv>0 ? String(w).replace(/\d+(?:\.\d+)?/, String(nv)) : w; };
        const latest={}; all.forEach(e=>{ const c=latest[e.exId]; if (!c || e.date>c.date || (e.date===c.date && (e.ts||0)>(c.ts||0))) latest[e.exId]=e; });
        const fresh=Object.values(latest).map((e,i)=>({...e, id:uid()+i, date:"2026-11-14", weight:lighter(e.weight||""), ts:Date.now()+i, base:true}));
        ks.forEach(k=>{ if (k!=="2026-11") remove("gymlog/"+k); });
        save("gymlog/2026-11",{month:"2026-11", entries:fresh},200);
      }
      save("gym/plan",{...clone(p3), fix6:true},200); } }
    // Adam: the starting records belong on 11/14 (day 1 of the cycle), not 11/13
    { const p4=pending.get("gym/plan")||gymPlan(); if (p4.routines && p4.routines.length && p4.fix6 && !p4.fix7){
      const m=clone(gymMonth("2026-11")); let ch=false; (m.entries||[]).forEach(e=>{ if (e.base && e.date==="2026-11-13"){ e.date="2026-11-14"; ch=true; } });
      if (ch) save("gymlog/2026-11",{...m, month:"2026-11"},200);
      save("gym/plan",{...clone(p4), fix7:true},200); } }
    // 2026-11-11: more natural English exercise names (Adam asked for a wording check)
    { const p8=pending.get("gym/plan")||gymPlan(); if (p8.routines && p8.routines.length && !p8.fix11){ const RN={"Chest fly, machine": "Machine chest fly", "Sitting machine chest press": "Seated machine chest press", "Sitting DB lateral raises": "Seated dumbbell lateral raise", "Sitting machine lateral raise": "Seated machine lateral raise", "Incline chest press (dumbbell)": "Incline dumbbell press", "Flat chest press (dumbbell)": "Flat dumbbell press", "W bar triceps extension": "EZ-bar triceps extension", "Rope triceps extension": "Rope triceps pushdown", "Barbell bent over row": "Barbell bent-over row", "Cable lat pull down, straight bar": "Lat pulldown (straight bar)", "Cable lat pull down, V bar": "Lat pulldown (V-bar)", "Cable pull down (straight bar)": "Straight-arm pulldown", "Bar biceps curls": "Barbell curl", "Rope biceps curls (hammer)": "Rope hammer curl", "RDL": "Romanian deadlift (RDL)", "LEG DAY": "Leg day（腿）"};
      const c=clone(p8); c.routines.forEach(r=>{ if (RN[r.name]) r.name=RN[r.name]; r.groups.forEach(g=>g.ex.forEach(x=>{ if (RN[x.name]) x.name=RN[x.name]; })); }); c.fix11=true; save("gym/plan",c,200);
      const ks=[...new Set([...Object.keys(S.gymlog), ...[...pending.keys()].filter(k=>k.startsWith("gymlog/")).map(k=>k.slice(7))])];
      ks.forEach(k=>{ const m=gymMonth(k); if ((m.entries||[]).some(e=>RN[e.exName])){ const mm=clone(m); mm.month=k; mm.entries.forEach(e=>{ if (RN[e.exName]) e.exName=RN[e.exName]; }); save("gymlog/"+k,mm,200); } }); } }
    // Adam: "Bar lateral raises" is a side-delt raise with a W (EZ) bar, which in English is an upright row
    { const p9=pending.get("gym/plan")||gymPlan(); if (p9.routines && p9.routines.length && p9.fix11 && !p9.fix12){ const RN={"Bar lateral raises":"EZ-bar upright row"};
      const c=clone(p9); c.routines.forEach(r=>r.groups.forEach(g=>g.ex.forEach(x=>{ if (RN[x.name]) x.name=RN[x.name]; }))); c.fix12=true; save("gym/plan",c,200);
      const ks=[...new Set([...Object.keys(S.gymlog), ...[...pending.keys()].filter(k=>k.startsWith("gymlog/")).map(k=>k.slice(7))])];
      ks.forEach(k=>{ const m=gymMonth(k); if ((m.entries||[]).some(e=>RN[e.exName])){ const mm=clone(m); mm.month=k; mm.entries.forEach(e=>{ if (RN[e.exName]) e.exName=RN[e.exName]; }); save("gymlog/"+k,mm,200); } }); } }
    // Adam: each routine's starting record goes on that routine's first scheduled day of the cycle (11/14 push, 11/15 pull, 11/20 legs).
    // Routines not in the weekly schedule (Cardio) go back to their original dates, read from the backup.
    { const p5=pending.get("gym/plan")||gymPlan(), pg=p5.program; if (p5.routines && p5.routines.length && p5.fix6 && !p5.fix8 && pg){
      const first={}; for (let i=0;i<7;i++){ const d=addDays(pg.start,i), r=pg.days[String(parse(d).getDay())]; if (r && !first[r]) first[r]=d; }
      const m=clone(gymMonth("2026-11")); let ch=false, other=[];
      (m.entries||[]).forEach(e=>{ if (!e.base) return; if (first[e.routineId]){ if (e.date!==first[e.routineId]){ e.date=first[e.routineId]; ch=true; } } else other.push(e); });
      if (ch) save("gymlog/2026-11",{...m, month:"2026-11"},200);
      save("gym/plan",{...clone(p5), fix8:true},200);
      if (other.length) (async()=>{ try{ const db=await window.claude.use("db"); let done=false, un=null;
        un=db.doc("gym/backup-20261111").onSnapshot(sn=>{ if (done || !sn.exists) return; done=true; try{ un && un(); }catch(_){}
          const old=Object.values((sn.data()||{}).months||{}).flat(), orig={};
          old.forEach(e=>{ const c=orig[e.exId]; if (!c || e.date>c.date || (e.date===c.date && (e.ts||0)>(c.ts||0))) orig[e.exId]=e; });
          const moves=other.filter(e=>orig[e.exId] && orig[e.exId].date!==e.date); if (!moves.length) return;
          undoMute=true; try {
            const cur=clone(gymMonth("2026-11")), ids=new Set(moves.map(e=>e.id)), byM={};
            cur.entries=cur.entries.filter(e=>{ if (!ids.has(e.id)) return true; const o=orig[e.exId]; const k=o.date.slice(0,7); if (k==="2026-11"){ e.date=o.date; return true; } (byM[k]=byM[k]||[]).push({...e, date:o.date}); return false; });
            save("gymlog/2026-11",{...cur, month:"2026-11"},50);
            Object.entries(byM).forEach(([k,es])=>{ const mm=clone(gymMonth(k)); mm.month=k; mm.entries=[...(mm.entries||[]), ...es]; save("gymlog/"+k,mm,50); });
          } finally { undoMute=false; } render(); }); }catch(_){} })();
    } }
    // 2026-11-11: Adam added running on the non-lifting days: Monday (intervals) and Thursday (easy run), using his Cardio routine
    { const p6=pending.get("gym/plan")||gymPlan(), pg6=p6.program, cr=(p6.routines||[]).find(r=>/cardio|有氧|跑/i.test(r.name));
      if (pg6 && cr && !p6.fix9){ const days={...pg6.days}; if (!days["1"]) days["1"]=cr.id; if (!days["4"]) days["4"]=cr.id; save("gym/plan",{...clone(p6), program:{...pg6, days}, fix9:true},200); } }
    // 2026-11-11: Adam's 10-week running plan (Mon quality session, Thu easy run), built from his Cardio plan; his old Cardio routine is kept
    { const p7=pending.get("gym/plan")||gymPlan(); if (p7.routines && p7.routines.length && p7.program && p7.fix9 && !p7.fix10){
      const c=clone(p7); if (!c.routines.some(r=>r.id==="run10")) c.routines.push({"id": "run10", "name": "跑步 10 週", "groups": [{"id": "rw1", "name": "W1（11/16、11/19）", "ex": [{"id": "r1m", "name": "週一｜快走 5 分 → 5 km 測驗（記下時間，當作起點）→ 緩和走 5 分"}, {"id": "r1t", "name": "週四｜慢跑 20 分（速度 9）"}]}, {"id": "rw2", "name": "W2（11/23、11/26）", "ex": [{"id": "r2m", "name": "週一｜快走 8 分 → 400m × 6（速度 10.5），休 2 分 → 緩和走 5 分"}, {"id": "r2t", "name": "週四｜慢跑 20 分（速度 9）"}]}, {"id": "rw3", "name": "W3（11/30、12/3）", "ex": [{"id": "r3m", "name": "週一｜快走 8 分 → 800m × 3（速度 10.5），休 3 分 → 緩和走 5 分"}, {"id": "r3t", "name": "週四｜慢跑 25 分（速度 9）"}]}, {"id": "rw4", "name": "W4（12/7、12/10）", "ex": [{"id": "r4m", "name": "週一｜快走 8 分 → 800m × 4（速度 10.5），休 2.5 分 → 緩和走 5 分"}, {"id": "r4t", "name": "週四｜慢跑 25 分（速度 9）"}]}, {"id": "rw5", "name": "W5（12/14、12/17）", "ex": [{"id": "r5m", "name": "週一｜減量週：慢跑 20 分（速度 9）+ 4 × 20 秒加速"}, {"id": "r5t", "name": "週四｜慢跑 20 分（速度 9）"}]}, {"id": "rw6", "name": "W6（12/21、12/24）", "ex": [{"id": "r6m", "name": "週一｜快走 8 分 → 1200m × 3（速度 10.5），休 3 分 → 緩和走 5 分"}, {"id": "r6t", "name": "週四｜慢跑 30 分（速度 9）"}]}, {"id": "rw7", "name": "W7（12/28、12/31）", "ex": [{"id": "r7m", "name": "週一｜快走 8 分 → 1200m × 3（速度 11），休 2.5 分 → 緩和走 5 分"}, {"id": "r7t", "name": "週四｜慢跑 30 分（速度 9）"}]}, {"id": "rw8", "name": "W8（1/4、1/7）", "ex": [{"id": "r8m", "name": "週一｜快走 5 分 → 2000m × 2（速度 10.5），休 3 分 → 緩和走 5 分"}, {"id": "r8t", "name": "週四｜慢跑 30 分（速度 9）"}]}, {"id": "rw9", "name": "W9（1/11、1/14）", "ex": [{"id": "r9m", "name": "週一｜快走 8 分 → 節奏跑 15 分（速度 10.5～11）→ 緩和走 5 分"}, {"id": "r9t", "name": "週四｜慢跑 30 分（速度 9）"}]}, {"id": "rw10", "name": "W10（1/18、1/21）", "ex": [{"id": "r10m", "name": "週一｜快走 5 分 → 5 km 測驗（和第 1 週比）→ 緩和走 5 分"}, {"id": "r10t", "name": "週四｜輕鬆跑 20 分（速度 9），準備週五腿日"}]}]});
      c.program={...c.program, days:{...c.program.days, "1":"run10", "4":"run10"}}; c.fix10=true; save("gym/plan",c,200); } }
    // 2026-11-15: Adam moved the 10-week cycle to start Tue 11/17 (weeks now run Tue–Mon, ending Mon 1/25).
    // Backs up the plan and November records to gym/backup-20261115 first. Each starting record (base) moves to its routine's
    // first scheduled day in the new cycle, unless Adam already logged that exercise on or after the starting record's date.
    { const pa=pending.get("gym/plan")||gymPlan(), pga=pa.program; if (pa.routines && pa.routines.length && pga && pga.start==="2026-11-14" && !pa.fix13){
      const nov=clone(gymMonth("2026-11"));
      save("gym/backup-20261115",{at:Date.now(), note:"before moving the cycle start from 11/14 to 11/17", plan:clone(pa), nov:clone(nov.entries||[])},200);
      const npg={...pga, start:"2026-11-17"}, c=clone(pa); c.program=npg;
      const run=c.routines.find(r=>r.id==="run10");
      if (run){ const lab=["11/19、11/23","11/26、11/30","12/3、12/7","12/10、12/14","12/17、12/21","12/24、12/28","12/31、1/4","1/7、1/11","1/14、1/18","1/21、1/25"];
        run.groups.forEach((g,i)=>{ if (lab[i] && /^W\d+（/.test(g.name)) g.name=g.name.replace(/（.*）/,"（"+lab[i]+"）");
          const th=g.ex.filter(x=>/^週四/.test(x.name)), mo=g.ex.filter(x=>!/^週四/.test(x.name)); g.ex=[...th, ...mo]; });
        const w10=run.groups.find(g=>/^W10/.test(g.name)); if (w10) w10.ex.forEach(x=>{ x.name=x.name.replace("，準備週五腿日",""); }); }
      c.fix13=true; save("gym/plan",c,200);
      const first={}; for (let i=0;i<7;i++){ const d=addDays(npg.start,i), r=npg.days[String(parse(d).getDay())]; if (r && !first[r]) first[r]=d; }
      let ch=false; (nov.entries||[]).forEach(e=>{ if (!e.base || !first[e.routineId] || e.date===first[e.routineId]) return;
        if (gymEntries().some(x=>!x.base && x.exId===e.exId && x.date>=e.date)) return;
        e.date=first[e.routineId]; ch=true; });
      if (ch) save("gymlog/2026-11",{...nov, month:"2026-11"},200); } }
    // 2026-11-20: Adam was busy and moved the cycle again, to start Sat 11/21 (weeks Sat–Fri, ends Fri 1/29).
    // Same steps as fix13: back up to gym/backup-20261120, keep real records as they are (e.g. the 11/17 push session stays as a
    // pre-cycle record), move each remaining starting record to its routine's first day in the new cycle, relabel the running weeks.
    { const pa=pending.get("gym/plan")||gymPlan(), pga=pa.program; if (pa.routines && pa.routines.length && pga && pga.start==="2026-11-17" && !pa.fix14){
      const nov=clone(gymMonth("2026-11"));
      save("gym/backup-20261120",{at:Date.now(), note:"before moving the cycle start from 11/17 to 11/21", plan:clone(pa), nov:clone(nov.entries||[])},200);
      const npg={...pga, start:"2026-11-21"}, c=clone(pa); c.program=npg;
      if (npg.mv) npg.mv=Object.fromEntries(Object.entries(npg.mv).filter(([from])=>from>=npg.start));
      const run=c.routines.find(r=>r.id==="run10");
      if (run){ const WD={"週日":0,"週一":1,"週二":2,"週三":3,"週四":4,"週五":5,"週六":6}, fmt=d=>+d.slice(5,7)+"/"+(+d.slice(8,10));
        run.groups.forEach((g,i)=>{ const ds=[]; for (let k=0;k<7;k++){ const d=addDays(npg.start,i*7+k); if (npg.days[String(parse(d).getDay())]==="run10") ds.push(d); }
          if (ds.length && /^W\d+（/.test(g.name)) g.name=g.name.replace(/（.*）/,"（"+ds.map(fmt).join("、")+"）");
          const pos=x=>{ const w=WD[(x.name.match(/^週./)||[""])[0]]; const j=ds.findIndex(d=>parse(d).getDay()===w); return j<0?99:j; };
          g.ex=[...g.ex].sort((a,b)=>pos(a)-pos(b)); }); }
      c.fix14=true; save("gym/plan",c,200);
      const first={}; for (let i=0;i<7;i++){ const d=addDays(npg.start,i), r=npg.days[String(parse(d).getDay())]; if (r && !first[r]) first[r]=d; }
      let ch=false; (nov.entries||[]).forEach(e=>{ if (!e.base || !first[e.routineId] || e.date===first[e.routineId]) return;
        if (gymEntries().some(x=>!x.base && x.exId===e.exId && x.date>=e.date)) return;
        e.date=first[e.routineId]; ch=true; });
      if (ch) save("gymlog/2026-11",{...nov, month:"2026-11"},200); } }
  } finally { undoMute=false; } }

function planEdit(fn){ const pl=clone(gymPlan()); const r=pl.routines.find(x=>x.id===S.gymR); fn(pl,r); savePlan(pl); render(); }

