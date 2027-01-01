/* ---------- mutations ---------- */
function dayCopy(date){ const d=clone(day(date)); d.date=date; d.items=d.items||[]; d.projects=d.projects||[]; d.review=d.review||{}; return d; }
function listOf(d,pi){ return pi<0 ? d.items : d.projects[pi].items; }
function setTab(t){ FX.enter=true; S.tab=t; lsSet("home.tab",t); render._scrolled=false; setSide(false); window.scrollTo({top:0}); render(); window.scrollTo({top:0}); }

// "---" + Enter on its own line makes a divider
const QK_HR=/^\s*(-{3,}|—{2,}|_{3,})\s*$/;
/* Enter that only confirms an IME candidate (Chinese/Japanese input) must not also submit or finish the edit.
   Safari sends that Enter after compositionend with isComposing=false but keyCode 229, so check both and a short window after composition ends. */
let imeEnd=0; window.addEventListener("compositionend", ()=>{ imeEnd=performance.now(); }, true);
window.addEventListener("keydown", e=>{ if (e.key!=="Enter" && e.keyCode!==229) return; if (e.key==="Enter" && (e.isComposing || e.keyCode===229 || performance.now()-imeEnd<80)){ e.stopImmediatePropagation(); if (!e.isComposing) e.preventDefault(); } }, true);
document.addEventListener("submit", e=>{
  const f=e.target; e.preventDefault(); const act=f.dataset.act;
  if (act==="tv-ans"){ tvAnswer(String(new FormData(f).get("a")||"").trim(), null); return; }
  if (act==="jc-ans"){ jcAnswer(String(new FormData(f).get("a")||"").trim(), null); return; }
  if (act==="jc-add"){ const fd=new FormData(f), tag=String(fd.get("tag")||"").trim(), n=jcAdd(fd.get("txt"), tag); if (n){ S.jcTag=tag; S.jcOpen="mine"; toast(T("jc_added", n)); render(); } return; }
  if (act==="jc-set"){ const fd=new FormData(f), st=clone(settings()); st.jpc={...jcCfg(), newDay:Math.max(0,Math.min(200,+fd.get("newDay")||0)), newKana:Math.max(0,Math.min(208,+fd.get("newKana")||0)), ret:+fd.get("ret")||0.9, auto:!!fd.get("auto")}; save("settings/main",st,50); toast(T("jc_saved")); render(); return; }
  if (act==="dl-add"){ const inp=f.querySelector("input"); if (QK_HR.test(inp.value)){ dlSave([...dlList(), {id:uid(), t:"", k:"hr"}]); inp.value=""; clearSlash(f); render(); setTimeout(()=>document.getElementById(inp.id)?.focus(),0); return; } const sc=[[/^\[\s?\]\s+/,"td"],[/^[-*•]\s+/,"ul"],[/^\d+[.)]\s+/,"ol"]].find(([re])=>re.test(inp.value)); if (sc) inp.value=inp.value.replace(sc[0],"");
    const m=slashMode(f), v=inp.value.trim(); if (!v) return; const k=sc?sc[1]:(m.k||"ul");
    S.dlLast=k; dlSave([...dlList(), {id:uid(), t:v, ...(k!=="ul"?{k}:{})}]); inp.value=""; render(); if (inp.id==="add-dl") setTimeout(()=>{ const i=document.getElementById("add-dl"); if (!i) return; const L={ol:"1. "+T("sl_numbered"),td:"☐ "+T("sl_todo")}; if (L[S.dlLast]) setSlash(i.form,{k:S.dlLast},L[S.dlLast]); i.focus(); },0); else { S.cm=null; renderCm(); } return; }
  if (act==="cd-add"){ const ti=document.getElementById("cd-t"), di=document.getElementById("cd-d"), ui=document.getElementById("cd-u"), r=qkRead(ti.value, di.value, ui&&ui.value);
    if (!r.title || !r.date){ toast(T(r.title?"qk_need_d":"cd_need")); (r.title?di:ti).focus(); return; }
    const id=uid(), tk={id,title:r.title,bucket:urgSoon(r.date)?urgBucket():nagBucket(),done:false,due:r.date,cal:true,qk:true,createdAt:Date.now()}; if (r.until) tk.until=r.until; if (r.time) tk.time=r.time; if (r.end) tk.end=r.end; if (r.note) tk.note=r.note;
    save("tasks/"+id,tk,50); ti.value=""; di.value=""; if (ui) ui.value=""; toast(T("cd_ok",md(r.date)+(r.until?"~"+md(r.until):"")+(r.time?" "+r.time:""),bName(bucketList().find(b=>b.id===tk.bucket)||{id:tk.bucket}))); render();
    clearTimeout(timers.get("tasks/"+id)); flush("tasks/"+id); S.qkLast=document.getElementById("cd-rem")?.checked ? id : null; render(); return; }
  if (act==="task-add"){
    const inp=f.querySelector("input[type=text]"), due=f.querySelector("input[type=date]");
    if (QK_HR.test(inp.value)){ const id=uid(); save("tasks/"+id,{id,title:"",k:"hr",bucket:f.dataset.bucket,done:false,due:null,createdAt:Date.now()},50); inp.value=""; clearSlash(f); render(); setTimeout(()=>document.getElementById(inp.id)?.focus(),0); return; } const sc=[[/^\[\s?\]\s+/,""],[/^[-*•]\s+/,"ul"],[/^\d+[.)]\s+/,"ol"],[/^>\s+/,"tg"]].find(([re])=>re.test(inp.value)); if (sc){ inp.value=inp.value.replace(sc[0],""); clearSlash(f); if (sc[1]) f.dataset.mode=JSON.stringify({k:sc[1]}); }
    const title=inp.value.trim(), m=slashMode(f); if (!title && m.k!=="tb") return;
    if (m.mark){ const id=uid(); save("events/"+id,{id,date:due.value||today(),title,kind:m.mark},50); inp.value=""; due.value=""; clearSlash(f); render(); toast(T("sl_marked")); return; }
    const id=uid(), tk={id, title:inp.value.trim()||title, bucket:m.bucket||f.dataset.bucket, done:false, due:due.value||null, createdAt:Date.now()}; if (m.k){ tk.k=m.k; tk.due=null; if (m.k==="tb") tk.rows=newRows(); } const ad=tAdopt(tk); save("tasks/"+id, ad||tk, 50); if (ad) toast(T("td_found", md(ad.due))); clearSlash(f);
    inp.value=""; due.value=""; const bk=f.dataset.bucket, keepK=["ul","ol"].includes(m.k)?m.k:null; render();
    if (keepK && inp.id==="add-task-"+bk) setTimeout(()=>{ const i=document.getElementById("add-task-"+bk); if (!i) return; setSlash(i.form,{k:keepK},keepK==="ol"?"1. "+T("sl_numbered"):"• "+T("sl_bullet")); i.focus(); },0);
  } else if (act==="split-go"){
    const sp=S.split, t=sp&&task(sp.id); if(!t) return; const steps=sp.steps.split("\n").map(x=>x.trim()).filter(Boolean); if(!steps.length) return;
    const ds=splitDates(steps.length, sp.start, t.due), byDay={};
    steps.forEach((x,i)=>{ (byDay[ds[i]]=byDay[ds[i]]||[]).push({id:uid(), t:`${t.title}：${x}`, d:false, from:t.id}); });
    Object.entries(byDay).forEach(([dt,its])=>{ const d=dayCopy(dt); d.items.push(...its); save("days/"+dt,d,100); });
    S.split=null; render(); toast(T("sp_done",Object.keys(byDay).length));
  } else if (act==="pg-save"){
    const pg={start:document.getElementById("pg-start").value||today(), weeks:Math.max(1,Math.min(52,+document.getElementById("pg-weeks").value||10)), days:{}};
    [0,1,2,3,4,5,6].forEach(d=>{ const v=document.getElementById("pg-d"+d)?.value; if (v) pg.days[String(d)]=v; });
    const pl=clone(gymPlan()); pl.program=pg; savePlan(pl); S.pgEdit=null; S.gcalMonth=pg.start.slice(0,7); render();
  } else if (act==="kid-add"){
    const inp=f.querySelector("input"), v=inp.value.trim(), ref=blkRef(f); if(!v||!ref) return; inp.value="";
    blkEdit(ref, x=>{ x.kids=[...(x.kids||[]), {id:uid(), t:v}]; x.o=true; });
  } else if (act==="cm-sec-ren"){ const to=(f.querySelector("input").value||"").trim(); S.cm=null; renameProject(f.dataset.name, to); render();
  } else if (act==="it-add"){
    const inp=f.querySelector("input"), isHr=QK_HR.test(inp.value), t=isHr?"":inp.value.trim(), m=isHr?{k:"hr"}:slashMode(f); if (!t && m.k!=="hr" && m.k!=="tb") return;
    if (m.mark){ const id=uid(); save("events/"+id,{id,date:m.date||f.dataset.date,title:t,kind:m.mark},50); inp.value=""; clearSlash(f); render(); toast(T("sl_marked")); return; }
    if (m.bucket){ const id=uid(); save("tasks/"+id,{id,title:t,bucket:m.bucket,done:false,due:f.dataset.date,createdAt:Date.now()},50); inp.value=""; clearSlash(f); render(); toast(T("sl_to_board")); return; }
    const d=dayCopy(m.date||f.dataset.date), name=f.dataset.proj; let list=d.items;
    if (name){ let p=d.projects.find(x=>x.name===name); if(!p){ p={name,open:true,items:[]}; d.projects.push(p); } list=p.items; }
    const it={id:uid(), t:isHr?"":(inp.value.trim()||t), d:false}; if (m.k) it.k=m.k; if (m.k==="tb") it.rows=newRows(); list.push(it); save("days/"+d.date, d, 300); inp.value=""; if (m.date) toast(T("sl_added_to", md(m.date))); clearSlash(f); render();
  } else if (act==="tc-setup"){
    const date=document.getElementById("tc-date").value; if (!date) return; const st=clone(settings()), o=st.toeic||{};
    st.toeic={...o, date, base:+document.getElementById("tc-base").value||null, target:+document.getElementById("tc-target").value||950, regFrom:document.getElementById("tc-reg-from").value||null, regTo:document.getElementById("tc-reg-to").value||null, start:o.start||today()}; S.tcEdit=false; save("settings/main",st,50); render();
  } else if (act==="jp-setup"){
    const g=id=>document.getElementById(id).value, start=g("jp-start"), date=g("jp-date"); if (!start || !date || date<=start) return; const st=clone(settings()), o=st.jp||{};
    st.jp={...JP_DEF, ...o, start, date, target:"N3", regFrom:g("jp-reg-from")||null, regTo:g("jp-reg-to")||null, lightTo:g("jp-light-to")||null, minL:+g("jp-min-l")||180, minF:+g("jp-min-f")||120,
      ph:{kanji:g("jp-ph-kanji")||null, n5:g("jp-ph-n5"), n4:g("jp-ph-n4"), n3:g("jp-ph-n3"), mock:g("jp-ph-mock")}, off:o.off||[], anki:o.anki||[], mocks:o.mocks||[]}; S.jpEdit=false; save("settings/main",st,50); render();
  } else if (act==="cr-news"){ const v=(document.getElementById("cr-news-in").value||"").trim(); if (!v) return; crSet(f.dataset.date, "news", true, v); render();
  } else if (act==="cr-iv"){ const d=document.getElementById("cr-iv-d").value, n=(document.getElementById("cr-iv-n").value||"").trim(); if (!d) return; crSave(o=>{ o.iv=[...(o.iv||[]), {id:uid(), date:d, name:n}]; }); render();
  } else if (act==="wr-save"){ const g=k=>f.querySelector(`[data-k="${k}"]`), st=clone(settings()), o=st.write||{};
    st.write={...o, start:g("start").value||WR_DEF.start, end:g("end").value||null, mins:+g("mins").value||WR_DEF.mins, rmins:+g("rmins").value||WR_DEF.rmins, jmins:+g("jmins").value||WR_DEF.jmins, zh:g("zh").checked, stop:g("stop").checked}; WR.memo.clear(); S.wrEdit=false; save("settings/main",st,50); render();
  } else if (act==="cr-save"){ const g=k=>(f.querySelector(`[data-k="${k}"]`)||{}).value||null, c=crCfg();
    crSave(o=>{ o.cv=c.cv.map(v=>({...v, date:g("cv_"+v.id)||v.date})); o.spss=[g("spss0"),g("spss1")].filter(Boolean); o.news={...c.news, start:g("news_start"), end:g("news_end")}; o.xs={...c.xs, start:g("xs_start")}; }); S.crEdit=false; render();
  } else if (act==="nb-save"){
    const fd=new FormData(f), id=f.dataset.id, old=id?nbNote(id):null; let text=String(fd.get("text")||"").trim(); if (text.length>200000){ text=text.slice(0,200000); toast(T("nb_too_long")); }
    const x=nbRegen({...(old?clone(old):{id:uid(), createdAt:Date.now(), cards:[]}), title:String(fd.get("title")||"").trim(), subj:String(fd.get("subj")||"").trim()||T("nb_other"), exam:fd.get("exam")||null, text, upd:Date.now(),
      ask: !!fd.get("ask") && (!old || old.text!==text || !old.gen || old.ask) });
    if (old && !fd.get("ask")) x.ask=false; S.nbLastSubj=x.subj; save("notes/"+x.id, x, 50); S.nbEdit=null; if (!old) S.nbAdd=false; (S.nbOpen=S.nbOpen||{})[x.id]=true;
    if (!old) f.reset(); toast(T("nb_saved", x.cards.filter(c=>c.by==="auto").length)); render();
  } else if (act==="nb-cadd"){ const fd=new FormData(f), x=clone(nbNote(f.dataset.id)); if (!x) return; const q=String(fd.get("q")||"").trim(), a=String(fd.get("a")||"").trim(); if (!q||!a) return;
    x.cards=[...(x.cards||[]), {id:uid(), t:"qa", q, a, by:"me", n:0}]; save("notes/"+x.id,x,50); f.reset(); render(); setTimeout(()=>document.querySelector(".nb-cf input")?.focus(),0);
  } else if (act==="nb-set"){ const fd=new FormData(f), st=clone(settings()); st.notes={newDay:Math.max(0,Math.min(200,+fd.get("newDay")||0)), max:Math.max(7,Math.min(365,+fd.get("max")||90))}; save("settings/main",st,50); S.nbCfg=false; render();
  } else if (act==="cf-save"){
    const id=f.dataset.id, g=k=>f.querySelector(`[data-k="${k}"]`); cfSave(o=>{ const x=o.list.find(c=>c.id===id); if (!x) return;
      x.date=g("date").value||null; x.tbd=g("tbd").checked; x.regFrom=g("regFrom").value||null; x.regTo=g("regTo").value||null; x.start=g("start").value||null; x.mins=+g("mins").value||30; x.plan=g("plan").checked; x.done=g("done").checked; }); S.cfEdit=null; render();
  } else if (act==="jp-mock"){
    const lv=document.getElementById("jpm-lv").value, P=JP_PASS[lv], sc=P.max.map((_,i)=>document.getElementById("jpm-s"+i).value); if (sc.some(v=>v==="")) return;
    const st=clone(settings()), date=document.getElementById("jpm-date").value||today(); st.jp={...st.jp, mocks:[...((st.jp||{}).mocks||[]), {id:uid(), date, lv, s:sc.map(v=>Math.max(0,+v||0))}]}; save("settings/main",st,50); render();
  } else if (act==="tc-mock"){
    const L=+document.getElementById("tcm-l").value, R=+document.getElementById("tcm-r").value, date=document.getElementById("tcm-date").value||today(); if (!L||!R) return;
    const id=uid(); save("toeic/"+id,{id,type:"mock",date,L,R,at:Date.now()},50); render();
  } else if (act==="tc-err"){
    const part=+document.getElementById("tce-part").value, why=+document.getElementById("tce-why").value, n=document.getElementById("tce-note"); S.tcLastPart=part;
    const id=uid(); save("toeic/"+id,{id,type:"err",date:today(),part,why,note:n.value.trim(),at:Date.now()},50); n.value=""; render(); document.getElementById("tce-note")?.focus();
  } else if (act==="pp-add"){
    const ti=document.getElementById("pp-title"), title=ti.value.trim(); if (!title) return; const au=document.getElementById("pp-author"), pj=document.getElementById("pp-proj").value;
    const id=uid(); S.ppLast=pj; save("papers/"+id, {id, title, author:au.value.trim(), proj:pj, status:"todo", note:"", link:"", createdAt:Date.now()}, 50); ti.value=""; au.value=""; render(); document.getElementById("pp-title")?.focus();
  } else if (act==="proj-new"){
    const inp=f.querySelector("input"), n=inp.value.trim(); if(!n) return;
    const st=clone(settings()); st.pinned=[...pinned()];
    if(!st.projects.includes(n)){ st.projects.push(n); st.pinned.push(n); save("settings/main",st,50); }
    inp.value=""; render();
  } else if (act==="cm-col-add"){
    const inp=f.querySelector("input"), n=inp.value.trim(); if(!n) return; const st=clone(settings()); st.buckets=[...bucketList(), {id:uid(), name:n}]; S.cm=null; save("settings/main",st,50); render();
  } else if (act==="cm-day-pick"){
    const v=f.querySelector("input").value; if(!v) return; S.cm=null; saveDayCards([...dayCards(), v]);
  } else if (act==="bz-apply"){
    const from=f.elements.from.value, to=f.elements.to.value, ks=[...f.querySelectorAll('input[name="k"]:checked')].map(x=>x.value), gym=!!f.querySelector('input[name="gym"]:checked');
    if (!from || !to || to<from){ toast(T("bz_bad")); return; }
    if (f.querySelector('input[name="min"]:checked')){ fitBusyAdd(from, to, f.elements.why.value.trim()); if (gym) progShift(daysBetween(from,to)+1); S.bzOpen=false; render(); toast(T("fit_bz_done", md(from), md(to))); return; }
    if (!ks.length && !gym){ toast(T("bz_pick")); return; }
    bzApply(from, to, f.elements.why.value.trim(), ks, gym); S.bzOpen=false; render(); toast(T("bz_done", md(from), md(to)));
  } else if (act==="busy-add"){
    const date=f.elements.date.value, title=f.elements.title.value.trim(); if (!date || !title) return;
    const id=uid(); save("events/"+id,{id,date,title,kind:"busy"},50); f.elements.title.value=""; render(); toast(T("busy_done", md(date)));
  } else if (act==="ev-add"){
    const inp=document.getElementById("ev-title"), title=inp.value.trim(); if(!title) return;
    const id=uid(), kind=f.dataset.kind||"deadline", date=f.dataset.date;
    save("events/"+id,{id,date,title,kind},50); inp.value=""; S.ctx=null; render();
  } else if (act==="gym-r-add"){
    const inp=f.querySelector("input"), n=inp.value.trim(); if(!n) return;
    const pl=clone(gymPlan()), id=uid(); pl.routines.push({id,name:n,groups:[]}); savePlan(pl); S.gymR=id; inp.value=""; render();
  } else if (act==="gym-g-add"){
    const inp=f.querySelector("input"), n=inp.value.trim(); if(!n) return; inp.value="";
    planEdit((pl,r)=>r.groups.push({id:uid(),name:n,ex:[]}));
  } else if (act==="ex-ren"){ exRename(f.dataset.g, f.dataset.x, f.querySelector("input").value);
  } else if (act==="gym-ex-add"){
    const inp=f.querySelector("input"), n=inp.value.trim(); if(!n) return; inp.value="";
    planEdit((pl,r)=>r.groups.find(g=>g.id===f.dataset.g).ex.push({id:uid(),name:n,target:"",note:""}));
  } else if (act==="gl-fix"){
    const mk=f.dataset.month, m=clone(gymMonth(mk)), e=m.entries.find(x=>x.id===f.dataset.id); if (!e) return;
    ["sets","weight","rpe","rest"].forEach(k=>{ e[k]=f.elements[k].value.trim(); }); e.rpe=e.rpe.includes("/")?e.rpe.split("/").pop().trim():e.rpe;
    save("gymlog/"+mk, m, 50); document.activeElement && document.activeElement.blur();
    const prev=gymEntries().filter(x=>x.exId===e.exId && x.id!==e.id && isStrength(x) && x.date<e.date).sort((a,b)=>a.date<b.date?1:-1)[0], is=entryIssues(e, prev);
    if (!is.length && S.volFix) S.volFix=null;
    toast(is.length ? "⚠ "+T("fix_still")+is.join("、") : T("fix_ok")); render();
  } else if (act==="gym-log"){
    const x=f.dataset.x, v=k=>{ const i=document.getElementById(k+x); return i ? (i.value.trim()||i.dataset.last||"") : ""; };
    const sets=v("gls-"), weight=v("glw-"), rpe=v("glr-"), rest=restEn(v("glt-")); if(!sets && !weight){ toast(T("gym_need")); return; }
    const t=document.getElementById("gld-"+x)?.value||today(), m=clone(gymMonth(t.slice(0,7)));
    m.entries.push({id:uid(),date:t,routineId:S.gymR,exId:x,exName:f.dataset.name,sets,weight,rpe,rest,ts:Date.now()});
    { const prev=gymEntries().filter(e=>e.exId===x && isStrength(e)).sort((a,b)=>a.date<b.date?1:-1)[0], is=entryIssues({sets,weight,rpe,rest}, prev); if (is.length) setTimeout(()=>toast("⚠ "+is.join("、")),1900); }
    save("gymlog/"+t.slice(0,7),m,50); if (t>=today() && gymPlan().routines.some(rr=>rr.groups.some(g=>g.ex.some(ex=>ex.id===x && ex.goal)))) planEdit((pl,r)=>{ for (const rr of pl.routines) for (const g of rr.groups) for (const ex of g.ex) if (ex.id===x) delete ex.goal; }); document.activeElement && document.activeElement.blur(); toast(T("gym_logged")); render();
  } else if (act==="sub-save"){
    const v=k=>f.elements[k].value.trim(), name=v("name"), amount=parseFloat(v("amount")); if (!name || !(amount>=0) || v("amount")===""){ toast(T("sub_need")); return; }
    const body={name, amount, cur:v("cur"), cycle:v("cycle"), start:v("start")||today(), note:v("note")};
    const id=S.subEdit; S.subEdit=null;
    saveSubs(l=> id ? l.map(x=>x.id===id?{...x,...body}:x) : [...l, {id:uid(), ...body}]);
  } else if (act==="exp-add"){
    const amt=parseFloat(document.getElementById("exp-amt").value); if (!(amt>0)) { toast(T("need_amt")); return; }
    const date=document.getElementById("exp-date").value || today(), mkey=date.slice(0,7), m=clone(month(mkey));
    m.entries.push({id:uid(), date, amount:amt, type:S.expType, cat:document.getElementById("exp-cat").value, note:document.getElementById("exp-note").value.trim(), ts:Date.now()});
    save("expenses/"+mkey, m, 50); S.month=mkey;
    toast(T("added_exp", S.expType==="in", money(amt))); document.activeElement && document.activeElement.blur(); render();
  }
});
// Enter during IME composition must not submit
document.addEventListener("keydown", e=>{ if (e.key==="Enter" && (e.isComposing || e.keyCode===229)) e.preventDefault(); if (e.key==="Escape") setSide(false); }, true);

document.addEventListener("click", e=>{
  if (S.edit && e.target.closest("[data-tk]")) { e.preventDefault(); return; } // editing a label, not pressing its button
  const b=e.target.closest("[data-act]"); if (!b) return;
  const act=b.dataset.act;
  if (act==="nav") setTab(b.dataset.tab);
  else if (hbAct(act,b)) {}
  else if (rdAct(act,b)) {}
  else if (act==="pg-hid"){ S.pgHid=!S.pgHid; renderSide(); }
  else if (act==="pg-hide"||act==="pg-show"){ const k=b.dataset.k, st=clone(settings()), l=(st.hidePages||PG_HIDE0).filter(x=>x!==k); if (act==="pg-hide") l.push(k); st.hidePages=l; save("settings/main",st,50); render(); if (act==="pg-hide") toast(T("pg_hidden", T("nav_"+k))); }
  else if (act==="mb-go"){ const to=b.dataset.to; if (S.tab!=="home") setTab("home"); if (to==="s-tasks" && !hbShown("tasks")) hbSave(c=>{ c.hide=c.hide.filter(x=>x!=="tasks"); c.mhide=c.mhide.filter(x=>x!=="tasks"); }); setTimeout(()=>{ const el=document.getElementById(to); el && el.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth", block:"start"}); },60); }
  else if (act==="mb-more") setSide(true);
  else if (act==="wg-wk"){ const n=+b.dataset.n; S.wgOff = n===0 ? 0 : (S.wgOff||0)+n; render(); }
  else if (act==="wg-go"){ const g=b.dataset.go, ds=b.dataset.date; if (b.classList.contains("s-none")) return;
    if (g==="day"){ if (hbCfg().top && ds===today() && hbShown("today")){ document.getElementById("s-today")?.scrollIntoView({behavior:"smooth",block:"start"}); return; } const dc=dayCards(); if (!dc.includes(ds)){ const off=daysBetween(dc[Math.min(1,dc.length-1)], ds); saveDayCards(dc.map(d=>addDays(d,off))); } render._scrolled=true; render(); setTimeout(()=>{ const el=document.querySelector(`.week .day[data-day="${ds}"]`), w=document.querySelector(".week"); if (el&&w){ w.scrollLeft=Math.max(0,el.offsetLeft-w.offsetLeft-8); el.scrollIntoView({behavior:"smooth",block:"nearest"}); } },60); }
    else setTab(g); }
  else if (act.startsWith("fit-") && fitAct(act, b)){}
  else if (act==="bz-open"){ S.bzOpen=!S.bzOpen; render(); }
  else if (act==="bz-drop"){ bzDrop(b.dataset.from, b.dataset.to); render(); toast(T("bz_dropped")); }
  else if (act==="jump"){ const el=document.getElementById(b.dataset.to); setSide(false); el && el.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth", block:"start"}); }
  else if (act==="pop-mark"){ const pop=document.getElementById("calPop"); S.ctx={date:b.dataset.date, kind:b.dataset.kind, x:pop?pop.offsetLeft+12:0, y:pop?pop.offsetTop+pop.offsetHeight-60:0}; S.calSel=null; render(); }
  else if (act==="ctx-kind"){ S.ctx={...S.ctx, kind:b.dataset.kind}; render(); }
  else if (act==="ev-del"){ remove("events/"+b.dataset.id); render(); toast(T("deleted")); }
  else if (act==="gym-r"){ S.gymR=b.dataset.id; S.confirmDel=null; render(); }
  else if (act==="gym-open"){ S.gymOpen[b.dataset.id]=!S.gymOpen[b.dataset.id]; render(); }
  else if (act==="gym-r-del"){ if (S.confirmDel!==b.dataset.id){ S.confirmDel=b.dataset.id; render(); return; } S.confirmDel=null; const pl=clone(gymPlan()); pl.routines=pl.routines.filter(r=>r.id!==b.dataset.id); savePlan(pl); S.gymR=null; render(); toast(T("deleted")); }
  else if (act==="gym-g-del"){ const k="g:"+b.dataset.g, n=gymPlan().routines.find(r=>r.id===S.gymR)?.groups.find(g=>g.id===b.dataset.g)?.ex.length;
    if (n && S.confirmDel!==k){ S.confirmDel=k; toast(T("confirm_del")); setTimeout(()=>{ if (S.confirmDel===k){ S.confirmDel=null; render(); } },3000); render(); }
    else { S.confirmDel=null; planEdit((pl,r)=>{ r.groups=r.groups.filter(g=>g.id!==b.dataset.g); }); } }
  else if (act==="qk-done"){ if (b.tagName==="A" && S.qkLast) remMark(S.qkLast); setTimeout(()=>{ S.qkLast=null; render(); },300); }
  else if (act==="qk-rem"){ const x=task(b.dataset.id); S.cm=null; renderCm(); if (x) qkRemind(x); }
  else if (act==="cmr-edit"){ const k=b.dataset.key; setTimeout(()=>cmrEdit(k),0); }
  else if (act==="cmr-del"){ let a; try{ a=JSON.parse(b.dataset.key); }catch(_){ return; }
    if (((a.k==="group" && gymPlan().routines.find(r=>r.id===S.gymR)?.groups.find(g=>g.id===a.id)?.ex.length) || a.k==="vol") && S.confirmDel!=="cm:"+b.dataset.key){ const keep=S.cm; S.confirmDel="cm:"+b.dataset.key; setTimeout(()=>{ S.cm=keep; renderCm(); },10); return; }
    S.confirmDel=null; CMR[a.k]?.del?.(a); render(); toast(T("deleted")); }
  else if (act==="vol-mode"){ S.volWeek=b.dataset.w==="1"; render(); }
  else if (act==="ex-menu"){ const r=b.getBoundingClientRect(); S.cm={row:"ex", g:b.dataset.g, xid:b.dataset.x, x:r.right, y:r.bottom}; renderCm(); }
  else if (act==="ex-ren-go"){ S.exEdit=b.dataset.x; render(); setTimeout(()=>{ const i=document.getElementById("ex-ren-"+b.dataset.x); if (i){ i.focus(); i.select(); } },0); }
  else if (act==="ex-assist"){ const xid=b.dataset.x; let on=false; planEdit(pl=>{ pl.routines.forEach(r=>r.groups.forEach(g=>g.ex.forEach(x=>{ if (x.id===xid){ on=!x.assist; if (on) x.assist=true; else delete x.assist; } }))); }); S.cm=null; renderCm(); toast(T(on?(gymBw()?"as_on":"as_on_bw"):"as_off")); }
  else if (act==="exc-copy" || act==="exc-cut"){ exClip(b.dataset.g, b.dataset.x, act==="exc-cut"); }
  else if (act==="exc-paste"){ exPaste(b.dataset.g, b.dataset.x||null); }
  else if (act==="gym-ex-del"){ planEdit((pl,r)=>{ const g=r.groups.find(g=>g.id===b.dataset.g); g.ex=g.ex.filter(x=>x.id!==b.dataset.x); }); }
  else if (act==="gym-log-del"){ const m=clone(gymMonth(b.dataset.month)); m.entries=m.entries.filter(e=>e.id!==b.dataset.id); save("gymlog/"+b.dataset.month,m,50); render(); }
  else if (act==="gc-allow"){ gcAllow(); }
  else if (act==="tc-day"){ S.tcDay=b.dataset.date; render(); document.getElementById("tq")?.scrollIntoView({block:"start"}); }
  else if (act==="task-kind"){ const t0=task(b.dataset.id); if (t0){ const y={...t0}; if (b.dataset.k){ y.k=b.dataset.k; y.done=false; } else delete y.k; save("tasks/"+y.id,y,50); render(); } }
  else if (act==="dl-kind"){ dlSave(dlList().map(x=>{ if (x.id!==b.dataset.id) return x; const y={...x}; delete y.c; if (b.dataset.k==="ul") delete y.k; else y.k=b.dataset.k; return y; })); render(); }
  else if (act==="dl-del"){ dlSave(dlList().filter(x=>x.id!==b.dataset.id)); render(); }
  else if (act==="dl-move"){ const a=[...dlList()], i=a.findIndex(x=>x.id===b.dataset.id), j=i+(+b.dataset.n); if (i<0||j<0||j>=a.length) return; [a[i],a[j]]=[a[j],a[i]]; dlSave(a); render(); }
  else if (act==="tc-go"){ S.tcDay=b.dataset.date; setTab("toeic"); }
  else if (act==="er-go"){ setTab("toeic"); setTimeout(()=>document.getElementById("er")?.scrollIntoView({block:"start",behavior:"smooth"}),50); }
  else if (act==="er-self"){ erGrade(b.dataset.id, b.dataset.ok==="1"?3:1, null); render(); }
  else if (act==="er-conf"){ const r=(S.erRes||{})[b.dataset.id]; if (r && r.g==null) erGrade(b.dataset.id, +b.dataset.g, r.my); render(); }
  else if (act==="er-again"){ const x=(S.erRe||{})[b.dataset.id]; if (x){ x.n=(x.n||0)+1; x.r=null; render(); } }
  else if (act==="sk-go"){ S.spDay=b.dataset.date; setTab("speak"); }
  else if (act==="cn-go"){ S.cnDay=b.dataset.date; setTab("speak"); setTimeout(()=>document.getElementById("cnc")?.scrollIntoView({block:"start",behavior:"smooth"}),60); }
  else if (act==="cn-day"){ S.cnDay=b.dataset.date; render(); }
  else if (act==="wr-day"){ S.wrDay=b.dataset.date; render(); }
  else if (act==="wr-go"){ S.wrDay=b.dataset.date; setTab("write"); }
  else if (act==="wr-edit"){ S.wrEdit=!S.wrEdit; render(); }
  else if (act==="wr-sub"){ wrSubmit(b.dataset.d); }
  else if (act==="wr-unsub"){ const ds=b.dataset.d, id="wr_"+ds; wrSave({...(wrDoc(id)||{}), id, sub:false}); render(); }
  else if (act==="wr-keys-show"||act==="wr-keys-hide"){ const ds=b.dataset.d, f=b.dataset.f, id=f+ds, show=act==="wr-keys-show", a=((wrDoc(id)||{}).ans||[]).slice();
    document.querySelectorAll(`.wr-key[data-d="${ds}"][data-f="${f}"]`).forEach(e=>{ a[+e.dataset.j]=e.value.trim(); });
    wrSave({...(wrDoc(id)||{}), id, type:f==="wrr_"?"wrr":"wrb", date:ds, k:wrIdx(ds), shown:show, ans:show?a:[], ...(show&&f==="wrr_"?{done:true}:{})}); render(); }
  else if (act==="cm-check"){ cmCheck(b.dataset.date); }
  else if (act==="cm-redo"){ const x=cnSaved("cm_"+b.dataset.date); if (x){ save("speak/cm_"+b.dataset.date, {...x, ans:null}, 200); delete CN.t0[b.dataset.date]; render(); } }
  else if (act==="jp-go"){ setTab("japan"); }
  else if (act==="cf-go"){ setTab("certs"); }
  else if (act==="tv-start"){ tvStart(); }
  else if (act==="tv-quit"){ S.tv=null; render(); }
  else if (act==="tv-pick"){ tvAnswer("", b.dataset.k); }
  else if (act==="tv-show"){ tvAnswer("", null); }
  else if (act==="tv-g"){ tvGrade(+b.dataset.g); }
  else if (act==="jc-start"){ jcStart(b.dataset.m||null); }
  else if (act==="jc-quit"){ S.jc=null; render(); }
  else if (act==="jc-intro"){ jcIntroDone(); }
  else if (act==="jc-show"){ jcAnswer("", null); }
  else if (act==="jc-pick"){ jcAnswer("", b.dataset.k); }
  else if (act==="jc-g"){ jcGrade(+b.dataset.g); }
  else if (act==="jc-say"){ jcSay(b.dataset.t); }
  else if (act==="jc-unl"){ const st=clone(settings()); st.jpc={...jcCfg(), unl:jcLessons(today())}; save("settings/main",st,50); render(); }
  else if (act==="jc-wdel"){ const k="jcw:"+b.dataset.id; if (S.confirmDel===k){ S.confirmDel=null; jcWordEdit(b.dataset.id,(L_,i)=>{ L_.splice(i,1); }); } else { S.confirmDel=k; toast(T("confirm_del")); setTimeout(()=>{ if (S.confirmDel===k){ S.confirmDel=null; render(); } },3000); } render(); }
  else if (act==="nb-start"){ nbStart(b.dataset.id||null); }
  else if (act==="nb-quit"){ S.nbRev=null; render(); }
  else if (act==="nb-show"){ if (S.nbRev){ S.nbRev.show=true; render(); } }
  else if (act==="nb-pick"){ const R=S.nbRev; if (R && R.pick==null){ R.pick=+b.dataset.i; render(); } }
  else if (act==="nb-g"){ nbAct(+b.dataset.g); }
  else if (act==="nb-cfg"){ S.nbCfg=!S.nbCfg; render(); }
  else if (act==="nb-f"){ S.nbF=b.dataset.s; render(); }
  else if (act==="nb-edit"){ const id=b.dataset.id||null; S.nbEdit=S.nbEdit===id?null:id; if (id) (S.nbOpen=S.nbOpen||{})[id]=true; render(); }
  else if (act==="nb-addc"){ const id=b.dataset.id; S.nbAddC=S.nbAddC===id?null:id; (S.nbOpen=S.nbOpen||{})[id]=true; render(); setTimeout(()=>document.querySelector(".nb-cf input")?.focus(),0); }
  else if (act==="nb-ask"){ const x=clone(nbNote(b.dataset.id)); if (x){ x.ask=!x.ask; save("notes/"+x.id,x,50); render(); } }
  else if (act==="nb-off"){ const x=clone(nbNote(b.dataset.id)), c=x&&x.cards.find(c=>c.id===b.dataset.c); if (c){ c.off=!c.off; save("notes/"+x.id,x,50); render(); } }
  else if (act==="nb-cdel"){ const x=clone(nbNote(b.dataset.id)); if (x){ x.cards=x.cards.filter(c=>c.id!==b.dataset.c); save("notes/"+x.id,x,50); render(); } }
  else if (act==="nb-del"){ const k="nb:"+b.dataset.id; if (S.confirmDel===k){ S.confirmDel=null; remove("notes/"+b.dataset.id); } else { S.confirmDel=k; setTimeout(()=>{ if (S.confirmDel===k){ S.confirmDel=null; render(); } },3000); } render(); }
  else if (act==="nw-star"){ nwToggle(b.dataset.date, b.dataset.id); render(); }
  else if (act==="nw-day"){ if (b.dataset.d){ S.nwDay=b.dataset.d===today()?null:b.dataset.d; render(); } }
  else if (act==="nw-tag"){ S.nwTag=b.dataset.v; render(); }
  else if (act==="cr-go"){ const to=b.dataset.to||""; if (!to.startsWith("wb-")){ setTab(to); return; } if (S.tab!=="break") setTab("break"); setTimeout(()=>{ const el=document.getElementById(to); el && el.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth", block:"start"}); },60); }
  else if (act==="cr-edit"){ S.crEdit=!S.crEdit; render(); }
  else if (act==="cr-iv-del"){ const id=b.dataset.id; crSave(o=>{ o.iv=(o.iv||crCfg().iv||[]).filter(v=>v.id!==id); }); render(); }
  else if (act==="cf-edit"){ const id=b.dataset.id||null; S.cfEdit=S.cfEdit===id?null:id; render(); }
  else if (act==="jp-edit"){ S.jpEdit=true; render(); }
  else if (act==="jp-edit-cancel"){ S.jpEdit=false; render(); }
  else if (act==="jp-mock-del"){ const k="jpm:"+b.dataset.id; if (S.confirmDel===k){ S.confirmDel=null; const st=clone(settings()); st.jp={...st.jp, mocks:(st.jp.mocks||[]).filter(m=>m.id!==b.dataset.id)}; save("settings/main",st,50); } else { S.confirmDel=k; toast(T("confirm_del")); setTimeout(()=>{ if (S.confirmDel===k) S.confirmDel=null; },3000); } render(); }
  else if (act==="sk-day"){ S.spDay=b.dataset.date; render(); document.getElementById("spc")?.scrollIntoView({block:"start"}); }
  else if (act==="sk-start"){ const st=clone(settings()); st.speak={start:today(), stage:1}; save("settings/main",st,50); render(); }
  else if (act==="sk-stage"){ const st=clone(settings()); st.speak={...st.speak, stage:Math.min(3,Math.max(1,(st.speak.stage||1)+(+b.dataset.d))), since:today()}; save("settings/main",st,50); render(); }
  else if (act==="sk-play"){ spPlay(b.dataset.date, !!b.dataset.slow, null, b); }
  else if (act==="sk-sen"){ const src=spSrcDate(S.spDay||today()); if (src) { spStopAll(); spPlay(src, false, +b.dataset.i); } }
  else if (act==="sk-turn"){ const x=spDoc(b.dataset.date); const turns=(x&&x.turns)||[]; if (!turns.length) return; let i=SP.turn&&SP.turn.date===b.dataset.date?SP.turn.i:0; if (i>=turns.length) i=turns.length-1; const t=turns[i]; SP.turn={date:b.dataset.date,i:i+1}; spStopAll(); const au=spAudio(b.dataset.date); if (au && au.turns && au.turns[i]) spClip(au.turns[i]); else ttsPlay([[t.who&&/^(w|f|she|sarah|emma|anna|lisa|kate|amy)/i.test(t.who)?"W":"M",t.say]]); if (!SP.rec) render(); else { const n=document.querySelector('[data-act=sk-turn]+.sub'); if (n) n.textContent=T("sk_partner_n",Math.min(i+2,turns.length),turns.length); } }
  else if (act==="sk-show"){ S.spShow=!S.spShow; render(); }
  else if (act==="sk-len"){ S.spLen=+b.dataset.m; render(); }
  else if (act==="sk-rec"){ spRec(b.dataset.date, b.dataset.day); }
  else if (act==="sk-stop"){ spStop(); }
  else if (act==="sk-say"){ ttsPlay([["W",b.dataset.w]], null, 0.8); }
  else if (act==="sk-voice-try"){ ttsPlay([["W","Hi, I'm glad we could meet today. How's your week going so far?"]]); }
  else if (act==="sk-replay"){ if (SP.url){ new Audio(SP.url).play().catch(()=>{}); } }
  else if (act==="tq-jump"){ document.querySelector("#tq .tq-b")?.scrollIntoView({block:"start",behavior:"smooth"}); }
  else if (act==="tq-zh"){ S.tqHideZh=!S.tqHideZh; render(); }
  else if (act==="tq-say"){ ttsPlay([["W",b.dataset.w]]); }
  else if (act==="tq-play"){ if (TTS.on){ speechSynthesis.cancel(); TTS.on=false; b.textContent=T("tq_play"); return; } const set=tqSet(S.tcDay||today()); const bl=set&&set.blocks[+b.dataset.b]; if (bl) ttsPlay(bl.script,b); }
  else if (act==="tq-submit"){ tqSubmit(b.dataset.date); }
  else if (act==="tq-redo"){ const set=clone(tqSet(b.dataset.date)); set.done=false; set.ans={}; delete set.score; tqSave(set); render(); }
  else if (act==="tc-edit"){ S.tcEdit=true; render(); }
  else if (act==="tc-edit-cancel"){ S.tcEdit=false; render(); }
  else if (act==="tc-del"){ const k="tc:"+b.dataset.id; if (S.confirmDel===k){ S.confirmDel=null; remove("toeic/"+b.dataset.id); } else { S.confirmDel=k; toast(T("confirm_del")); setTimeout(()=>{ if (S.confirmDel===k) S.confirmDel=null; },3000); } render(); }
  else if (act==="pp-today"){ if (ppAddToDay(b.dataset.id, today())) toast(T("pp_today_ok")); render(); }
  else if (act==="pp-f"){ S.ppF={...S.ppF, [b.dataset.k]:b.dataset.v}; render(); }
  else if (act==="pp-st"){ ppSave(b.dataset.id, x=>{ x.status=PP_ST[(PP_ST.indexOf(x.status||"todo")+1)%PP_ST.length]; }); render(); }
  else if (act==="pp-open"){ S.ppOpen[b.dataset.id]=!S.ppOpen[b.dataset.id]; render(); if (S.ppOpen[b.dataset.id]) setTimeout(()=>{ const t=document.getElementById("ppn-"+b.dataset.id); if (t){ t.focus({preventScroll:true}); t.setSelectionRange(t.value.length,t.value.length); } },0); }
  else if (act==="pp-del"){ const k="pp:"+b.dataset.id; if (S.confirmDel===k){ S.confirmDel=null; remove("papers/"+b.dataset.id); } else { S.confirmDel=k; setTimeout(()=>{ if (S.confirmDel===k){ S.confirmDel=null; render(); } },3000); } render(); }
  else if (act==="cls-edit"){ S.clsEdit=true; render(); }
  else if (act==="cls-done"){ S.clsEdit=false; render(); toast(T("cls_saved")); }
  else if (act==="cls-add"){ S.clsEdit=true; clsEdit(st=>{ const last=st.classes[st.classes.length-1]; st.classes.push({id:uid(), name:"", dow:last?last.dow:1, s:"09:10", e:"12:00"}); }); render(); }
  else if (act==="cls-del"){ clsEdit(st=>{ st.classes=st.classes.filter(c=>c.id!==b.dataset.id); }); render(); }
  else if (act==="gym-sort"){ S.gymAsc=!S.gymAsc; try{ localStorage.setItem("home.gymAsc", S.gymAsc?"1":"0"); }catch(_){} render(); }
  else if (act==="cm-ov-del"){ const st=clone(settings()); st.ovCards=ovCards().filter(x=>x!==b.dataset.id); S.cm=null; save("settings/main",st,50); render(); }
  else if (act==="cm-ov-add"){ const st=clone(settings()); st.ovCards=[...ovCards().filter(x=>x!==b.dataset.id), b.dataset.id]; S.cm=null; save("settings/main",st,50); render(); }
  else if (act==="cm-ov-reset"){ const st=clone(settings()); delete st.ovCards; S.cm=null; save("settings/main",st,50); render(); }
  else if (act==="cm-col-del"){ const bl=bucketList(); if (bl.length<=1){ toast(T("cm_last_col")); return; }
    const rest=bl.filter(x=>x.id!==b.dataset.id), to=rest[0].id; allTasks().filter(t=>t.bucket===b.dataset.id).forEach(t=>{ const x={...t,bucket:to}; delete x.ord; save("tasks/"+t.id,x,50); });
    const st=clone(settings()); st.buckets=rest; S.cm=null; save("settings/main",st,50); render(); toast(T("cm_col_deleted", bName(rest[0]))); }
  else if (act==="cm-day-del"){ const list=dayCards(), d=b.dataset.date; let next=list.filter(x=>x!==d); if (d===list[0] && list.length) next.push(addDays(list[list.length-1],1)); S.cm=null; saveDayCards(next.length?next:dayDefault()); }
  else if (act==="cm-sec-add"){ addProj(b.dataset.date, b.dataset.name); }
  else if (act==="cm-pin"){ const n=b.dataset.name, st=clone(settings()); st.projects=[...(st.projects||[])]; if(!st.projects.includes(n)) st.projects.push(n); st.pinned=[...pinned().filter(p=>p!==n), n]; save("settings/main",st,50); render(); toast(T("cm_pinned")); }
  else if (act==="cm-unpin"){ const st=clone(settings()); st.pinned=pinned().filter(p=>p!==b.dataset.name); save("settings/main",st,50); render(); toast(T("cm_unpinned")); }
  else if (act==="tx-hide"){ const st=clone(settings()); st.hideTk={...(st.hideTk||{}), [b.dataset.key]:true}; S.cm=null; save("settings/main",st,50); render(); toast(T("tx_deleted")); }
  else if (act==="tx-unhide"){ const st=clone(settings()); st.hideTk={...(st.hideTk||{})}; delete st.hideTk[b.dataset.key]; S.cm=null; save("settings/main",st,50); render(); }
  else if (act==="tx-note-del"){ const st=clone(settings()); st.notes=(st.notes||[]).filter(n=>n.id!==b.dataset.id); S.cm=null; save("settings/main",st,50); render(); }
  else if (act==="tx-add"){ const c=S.cm; if(!c) return; const id=uid(); const st=clone(settings()); st.notes=[...(st.notes||[]), {id, tab:S.tab, at:c.at, text:""}]; S.cm=null; save("settings/main",st,0); render();
    setTimeout(()=>{ const el=document.querySelector(`.unote[data-note="${id}"]`); if (el) el.focus(); },30); }
  else if (act==="cm-day-add"){ S.cm=null; saveDayCards([...dayCards(), b.dataset.date]); }
  else if (act==="wp-adj"){ S.wpAdj={pos:[...wpPos(wpFor(S.tab))]}; render(); }
  else if (act==="wp-adj-cancel"){ S.wpAdj=null; render(); }
  else if (act==="wp-adj-save"){ const w=wpFor(S.tab), st=clone(settings()); st.wpPos={...(st.wpPos||{}), [w.file]:S.wpAdj.pos.map(v=>Math.round(v*10)/10)}; S.wpAdj=null; save("settings/main",st,50); render(); }
  else if (act==="wp-open"){ S.wpOpen=true; render(); }
  else if (act==="wp-close"){ S.wpOpen=false; render(); }
  else if (act==="wp-pick"){ S.wpOpen=false; setWp(b.dataset.file); }
  else if (act==="wp-next"){ const l=wpList(), cur=wpFor(S.tab).file, opts=l.filter(w=>w.file!==cur); setWp(opts[Math.floor(Math.random()*opts.length)].file); }
  else if (act==="wp-del"){ const st=clone(settings()); const w=(st.customWps||[]).find(x=>x.url===b.dataset.file); st.customWps=(st.customWps||[]).filter(x=>x.url!==b.dataset.file); for (const k in (st.wp||{})) if (st.wp[k]===b.dataset.file) delete st.wp[k]; save("settings/main",st,50); render();
    (async()=>{ try{ const a=await window.claude?.use?.("assets"); if(a && w && w.id) await a.delete(w.id); }catch(e){} })(); }
  else if (act==="signout"){ if (window.HOME_ACCOUNT) window.HOME_ACCOUNT.signOut(); }
  else if (act==="edit"){ S.edit=!S.edit; render(); }
  else if (act==="lang"){ S.lang = S.lang==="zh"?"en":"zh"; lsSet("home.lang",S.lang); render(); }
  else if (act==="style"){ S.styleOpen=!S.styleOpen; if (S.styleOpen && !side.classList.contains("open") && !matchMedia("(hover:hover)").matches) setSide(true); render(); }
  else if (act==="style-set"){ const v=b.dataset.v; if (STYLES.includes(v) && v!==S.style){ S.style=v; lsSet("home.style",S.style); fxTheme(b, ()=>{ applyStyle(); render(); }); } }
  else if (act==="hb-hid"){ S.hbHid=!S.hbHid; render(); }
  else if (act==="glass"){ lsSet("home.glass", glassOn()?"0":"1"); fxTheme(b, ()=>{ applyGlass(); if (!glassOn()) S.insp=null; render(); }); }
  else if (act==="theme"){ S.theme = {system:"light", light:"dark", dark:"system"}[S.theme]; lsSet("home.theme",S.theme); fxTheme(b, ()=>{ applyTheme(); render(); }); }
  else if (act==="toggle-settings"){ S.showSettings=!S.showSettings; if (S.tab!=="home"){ S.showSettings=true; S.tab="home"; lsSet("home.tab","home"); } render(); if (S.showSettings){ const el=document.getElementById("s-settings"); el && el.scrollIntoView({block:"start"}); } }
  else if (act==="task-ord"){ const t=task(b.dataset.id); if (t){ const i=colOpen(t.bucket).indexOf(t.id); if (i>=0){ tPlace(t.id, t.bucket, i+(+b.dataset.n)); render(); } } }
  else if (act==="task-sortdate"){ tSortDate(b.dataset.id); toast(T("t_sorted")); render(); }
  else if (act==="task-move"){ const t=mvB(task(b.dataset.id), b.dataset.to); save("tasks/"+t.id,t,50); render(); }
  else if (act==="task-del"){ remove("tasks/"+b.dataset.id); render(); toast(T("deleted")); }
  else if (act==="show-done"){ S.showDone[b.dataset.bucket]=!S.showDone[b.dataset.bucket]; render(); }
  else if (act==="tb-addrow"){ const ref=blkRef(b); if(ref) blkEdit(ref, x=>{ const n=x.rows?.[0]?.c.length||3; x.rows=[...(x.rows||[]), {id:uid(), c:Array(n).fill("")}]; }); }
  else if (act==="tb-addcol"){ const ref=blkRef(b); if(ref) blkEdit(ref, x=>{ x.rows=(x.rows||newRows()).map(r=>({...r, c:[...r.c, ""]})); }); }
  else if (act==="tb-delcol"){ const ref=blkRef(b); if(ref) blkEdit(ref, x=>{ x.rows=(x.rows||[]).map(r=>({...r, c:r.c.slice(0,-1)})); }); }
  else if (act==="tb-delrow"){ const ref=blkRef(b); if(ref) blkEdit(ref, x=>{ x.rows=(x.rows||[]).filter((_,i)=>i!==+b.dataset.ri); }); }
  else if (act==="cm-edit" && b.dataset.dl){ const el=(b.dataset.date&&document.querySelector(`.day[data-day="${b.dataset.date}"] li[data-dlv="${b.dataset.dl}"] .t`))||document.querySelector(`li[data-dl="${b.dataset.dl}"] .t`); if (el){ if (el.dataset.dlday) el.textContent=(dlList().find(x=>x.id===b.dataset.dl)||{}).t||el.textContent; setTimeout(()=>startInlineEdit(el,{dl:b.dataset.dl}),0); } }
  else if (act==="dl-day-edit"){ const el=document.querySelector(`.day[data-day="${b.dataset.date}"] li[data-dlv="${b.dataset.dl}"] .t`); if (el) setTimeout(()=>dlDayEdit(el),0); }
  else if (act==="dl-day-reset"){ dlDaySet(b.dataset.date, b.dataset.dl, null); render(); toast(T("dl_day_reset_ok")); }
  else if (act==="cm-edit"){ const ds=b.dataset, li = ds.task ? document.querySelector(`li[data-task="${ds.task}"]`) : document.querySelector(`[data-act="it-del"][data-date="${ds.date}"][data-pi="${ds.pi}"][data-id="${ds.id}"]`)?.closest("li");
    const el=li && li.querySelector(".t"); if (!el) return;
    setTimeout(()=>startInlineEdit(el, ds.task?{task:ds.task}:{date:ds.date,pi:ds.pi,id:ds.id}),0); }
  else if (act==="undo"){ undo(); }
  else if (act==="tr-open"){ trOpen(); }
  else if (act==="pgd-set"){ const pl=clone(gymPlan()); if (pl.program){ if (b.dataset.r) pl.program.days[b.dataset.d]=b.dataset.r; else delete pl.program.days[b.dataset.d]; savePlan(pl); render(); } }
  else if (act==="pl-more"){ S.plOpen=S.plOpen||{}; S.plOpen[b.dataset.key]=!S.plOpen[b.dataset.key]; render(); }
  else if (act==="pl-open"){ plOpenFor(b.dataset.key); }
  else if (act==="sw-open"){ swOpen(); }
  else if (act==="sw-skip"){ lsSet("home.sweep", mondayOf(today())); render(); }
  else if (act==="vol-fix"){ S.volFix = S.volFix===b.dataset.k ? null : b.dataset.k; render(); }
  else if (act==="vol-all"){ S.volAll[b.dataset.g]=!S.volAll[b.dataset.g]; render(); }
  else if (act==="chk-toggle"){ S.chkOpen=!S.chkOpen; render(); }
  else if (act==="chk-go"){ if (b.dataset.r) S.gymR=b.dataset.r; S.gymOpen[b.dataset.x]=true; render(); setTimeout(()=>{ const el=document.querySelector(`[data-act="gym-open"][data-id="${b.dataset.x}"]`); el && el.scrollIntoView({block:"center"}); },30); }
  else if (act==="pg-new"){ S.pgEdit=progDefault(gymPlan().routines); render(); }
  else if (act==="pg-edit"){ S.pgEdit=clone(program()); render(); }
  else if (act==="pg-cancel"){ S.pgEdit=null; S.confirmDel=null; render(); }
  else if (act==="pg-del"){ if (S.confirmDel!=="pg"){ S.confirmDel="pg"; render(); return; } S.confirmDel=null; const pl=clone(gymPlan()); delete pl.program; savePlan(pl); S.pgEdit=null; render(); }
  else if (act==="split-open"){ const t=task(b.dataset.id); if (!t||!t.due){ toast(T("sp_need_due")); return; } const st=today()<t.due?today():t.due; S.split={id:t.id, steps:T("sp_default"), start:st}; render(); setTimeout(()=>document.getElementById("sp-steps")?.focus(),0); }
  else if (act==="split-cancel"){ S.split=null; render(); }
  else if (act==="sk-open"){ skOpen(); }
  else if (act==="bell"){ const ns=notifs(), seen=seenSet(); S.bell=!S.bell; if (S.bell){ S.bellNew=ns.filter(x=>!seen.has(x.k)).map(x=>x.k); lsSet("home.seen", JSON.stringify([...new Set([...seen, ...ns.map(x=>x.k)])].slice(-300))); } renderHdr(); }
  else if (act==="nf-go"){ S.bell=false; const g=b.dataset.go; if (g==="cd"){ if (S.tab!=="home") setTab("home"); else renderHdr(); setTimeout(()=>document.getElementById("s-today")?.scrollIntoView({behavior:"smooth",block:"start"}),60); } else if (g==="review"){ S.wkRev=mondayOf(new Date()); setTab("review"); } else setTab(g); }
  else if (act==="ld-go"){ const ds=b.dataset.date, dc=dayCards(); if (!dc.includes(ds)){ const off=daysBetween(dc[Math.min(1,dc.length-1)], ds); saveDayCards(dc.map(d=>addDays(d,off))); }
    setTimeout(()=>{ const c=document.querySelector(`.day[data-day="${ds}"]`), w=document.querySelector(".week"); if (c&&w){ w.scrollTo({left:Math.max(0,c.offsetLeft-w.offsetLeft-8), behavior:RM.matches?"auto":"smooth"}); c.classList.add("sk-flash"); setTimeout(()=>c.classList.remove("sk-flash"),1400); } },60); }
  else if (act==="wk-open"){ S.wkRev=mondayOf(addDays(today(), new Date().getDay()===1?-7:0)); setTab("review"); }
  else if (act==="wk-nav"){ const n=+b.dataset.n; S.wkRev = n===0 ? mondayOf(new Date()) : addDays(S.wkRev, 7*n); render(); }
  else if (act==="kid-del"){ const ref=blkRef(b); if(ref) blkEdit(ref, x=>{ x.kids=(x.kids||[]).filter(c=>c.id!==b.dataset.kid); }); }
  else if (act==="it-del"){ e.preventDefault(); const d=dayCopy(b.dataset.date), l=listOf(d,+b.dataset.pi); l.splice(l.findIndex(i=>i.id===b.dataset.id),1); save("days/"+d.date,d,300); render(); }
  else if (act==="proj-del"){ e.preventDefault(); const d=dayCopy(b.dataset.date); d.projects.splice(+b.dataset.pi,1); save("days/"+d.date,d,300); render(); }
  else if (act==="days"){ const n=+b.dataset.n; render._scrolled=false; saveDayCards(n===0 ? dayDefault() : dayCards().map(d=>addDays(d,n))); }
  else if (act==="week"){ const n=+b.dataset.n; S.weekStart=n===0?mondayOf(new Date()):addDays(S.weekStart,n); render._scrolled=n!==0; render(); }
  else if (act==="gcalmonth"){ const n=+b.dataset.n; if(n===0) S.gcalMonth=today().slice(0,7); else { const d=parse(S.gcalMonth+"-01"); d.setMonth(d.getMonth()+n); S.gcalMonth=ymd(d).slice(0,7); } S.gcalSel=null; render(); }
  else if (act==="gcal-sel"){ S.gcalSel = S.gcalSel===b.dataset.date ? null : b.dataset.date; render(); }
  else if (act==="calmonth"){ const n=+b.dataset.n; if(n===0) S.calMonth=today().slice(0,7); else { const d=parse(S.calMonth+"-01"); d.setMonth(d.getMonth()+n); S.calMonth=ymd(d).slice(0,7); } S.calSel=null; render(); }
  else if (act==="cal-sel"){ if (e.target.closest("#calPop") && !e.target.closest(".icon-btn")) return; S.ctx=null; S.calSel = S.calSel===b.dataset.date ? null : b.dataset.date; render(); }
  else if (act==="proj-move"){ const st=clone(settings()), a=[...st.projects], i=a.indexOf(b.dataset.name), j=i+(+b.dataset.n); if (i<0||j<0||j>=a.length) return; [a[i],a[j]]=[a[j],a[i]]; st.projects=a; st.pinned=a.filter(p=>pinned().includes(p)); save("settings/main",st,50); render(); }
  else if (act==="proj-remove"){ const st=clone(settings()); st.projects=st.projects.filter(p=>p!==b.dataset.name); st.pinned=pinned().filter(p=>p!==b.dataset.name); save("settings/main",st,50); render(); }
  else if (act==="go-review"){ S.reviewDate=b.dataset.date; setTab("review"); }
  else if (act==="rv-day"){ const n=+b.dataset.n; S.reviewDate=n===0?today():addDays(S.reviewDate,n); render(); }
  else if (act==="rv-open"){ S.reviewDate=b.dataset.date; render(); window.scrollTo({top:0}); }
  else if (act==="mood"){ const d=dayCopy(S.reviewDate); d.mood = d.mood===+b.dataset.n?0:+b.dataset.n; save("days/"+d.date,d,300); render(); }
  else if (act==="push-tomorrow"){
    const lines=(day(S.reviewDate).review?.tomorrow||"").split(/\n/).map(s=>s.replace(/^\s*(?:[-*•]|\d+[.、)])\s*/,"").trim()).filter(Boolean);
    if(!lines.length){ toast(T("push_none")); return; }
    const t=addDays(S.reviewDate,1), d=dayCopy(t), have=new Set(d.items.map(i=>i.t)); let n=0;
    lines.forEach(l=>{ if(!have.has(l)){ d.items.push({id:uid(),t:l,d:false}); n++; } });
    save("days/"+t,d,50); toast(n?T("push_done",md(t),n):T("push_dup"));
  }
  else if (act==="month"){ const n=+b.dataset.n; if(n===0) S.month=today().slice(0,7); else { const d=parse(S.month+"-01"); d.setMonth(d.getMonth()+n); S.month=ymd(d).slice(0,7); } render(); }
  else if (act==="exp-type"){ S.expType=b.dataset.t; render(); }
  else if (act==="sub-edit"){ S.subEdit=b.dataset.id; render(); setTimeout(()=>{ const i=document.querySelector(".sub-form input[name=name]"); i && (i.scrollIntoView({block:"center"}), i.focus()); },30); }
  else if (act==="sub-cancel"){ S.subEdit=null; render(); }
  else if (act==="sub-pause"){ saveSubs(l=>l.map(x=>x.id===b.dataset.id?{...x,paused:!x.paused}:x)); }
  else if (act==="sub-del"){ const k="sub:"+b.dataset.id; if (S.confirmDel!==k){ S.confirmDel=k; render(); return; } S.confirmDel=null; if (S.subEdit===b.dataset.id) S.subEdit=null; saveSubs(l=>l.filter(x=>x.id!==b.dataset.id)); toast(T("deleted")); }
  else if (act==="sub-log"){ const sb=subs().find(x=>x.id===b.dataset.id); if (!sb) return; const d=today(), mk=d.slice(0,7), m=clone(month(mk));
    const tw=Math.round((+sb.amount||0)*(SUB_RATE[sb.cur||"TWD"]||1));
    m.entries.push({id:uid(), date:d, amount:tw, type:"out", cat:T("sub_cat"), note:sb.name+(sb.cur&&sb.cur!=="TWD"?` (${sb.cur} ${sb.amount})`:""), ts:Date.now()}); save("expenses/"+mk,m,50); render(); toast(T("sub_logged")); }
  else if (act==="exp-del"){ const m=clone(month(S.month)); m.entries=m.entries.filter(x=>x.id!==b.dataset.id); save("expenses/"+S.month,m,50); render(); toast(T("deleted")); }
});

document.addEventListener("change", e=>{
  const el=e.target, act=el.dataset.act;
  if (act==="task-toggle"){ const t={...task(el.dataset.id), done:el.checked, doneAt:el.checked?Date.now():null}; save("tasks/"+t.id,t,50); render(); }
  else if (act==="tc-toggle"){ tcSet(el.dataset.date, el.checked); render(); }
  else if (act==="tc-reg-done"){ const st=clone(settings()); st.toeic={...st.toeic, regDone:el.checked}; save("settings/main",st,50); render(); }
  else if (act==="sk-voice"){ lsSet("home.voice", el.value); ttsPlay([["W","Hi, I'm glad we could meet today."]]); }
  else if (act==="sk-toggle"){ spSet(el.dataset.date, el.checked); render(); }
  else if (act==="cn-toggle"){ cnSetDone(el.dataset.date, el.checked); render(); }
  else if (act==="wr-toggle"){ wrSetDone(el.dataset.date, el.checked); render(); }
  else if (act==="jr-share"){ const ds=el.dataset.d, id="jr_"+ds, ta=document.querySelector(`.jr-ta[data-d="${ds}"]`), d=wrDoc(id)||{}; wrSave({...d, id, type:"jr", date:ds, text:ta?ta.value:(d.text||""), share:el.checked}); render(); }
  else if (act==="wr-check"){ const ds=el.dataset.d, id="wr_"+ds, d=wrDoc(id)||{}; wrSave({...d, id, type:"wr", date:ds, k:wrIdx(ds), checks:{...(d.checks||{}), [el.dataset.i]:el.checked}}); }
  else if (act==="cn-check"){ const x=cnCaseDoc(el.dataset.date); if (!x) return; x.checks={...(x.checks||{}), [el.dataset.i]:el.checked}; spSave(x); render(); }
  else if (act==="jp-toggle"){ jpSet(el.dataset.date, el.checked); render(); }
  else if (act==="nb-toggle"){ nbSet(el.dataset.date, el.checked); render(); }
  else if (act==="nb-file"){ const f=el.files&&el.files[0], form=el.closest("form"); if (!f||!form) return; const ta=form.querySelector("textarea"), ti=form.querySelector("[name=title]"); if (/pdf/i.test(f.type+f.name)) toast(T("nb_pdf_busy"));
    nbReadFile(f).then(txt=>{ if (!txt){ toast(T("nb_pdf_fail")); return; } ta.value=(ta.value.trim()?ta.value.trim()+"\n\n":"")+txt; if (ti && !ti.value.trim()) ti.value=f.name.replace(/\.[^.]+$/,""); ta.dispatchEvent(new Event("input",{bubbles:true})); }).catch(()=>toast(T("nb_pdf_fail"))); el.value=""; }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).nb){ nbSet(el.dataset.date, false); render(); }
  else if (act==="cf-toggle"){ cfSet(el.dataset.date, el.dataset.id, el.checked); render(); }
  else if (act==="sg-tick"){ sgTick(el); render(); }
  else if (act==="cr-toggle"){ crSet(el.dataset.date, el.dataset.key, el.checked); render(); }
  else if (act==="cr-cheat"){ const k=el.dataset.k, v=el.value; crSave(o=>{ o.cheat={...(o.cheat||{}), [k]:v}; }); }
  else if (act==="cf-reg-done"){ const id=el.dataset.id, v=el.checked; cfSave(o=>{ const x=o.list.find(c=>c.id===id); if (x) x.regDone=v; }); }
  else if (act==="jp-reg-done"){ const st=clone(settings()); st.jp={...st.jp, regDone:el.checked}; save("settings/main",st,50); render(); }
  else if (act==="jp-lv"){ S.jpLv=el.value; render(); }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).jp){ jpSet(el.dataset.date, false); render(); }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).cf){ const it=listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id); cfSet(el.dataset.date, it.cf, false); render(); }
  else if (act==="sk-step"){ const x=clone(spDoc(el.dataset.date)); if (!x) return; x.steps={...(x.steps||{}), [el.dataset.i]:el.checked}; spSave(x); if ([0,1,2,3].every(i=>x.steps[i]) && spTask(el.dataset.day)) spSet(el.dataset.day,true); render(); }
  else if (act==="er-pick"){ const e=tcDocs("err").find(x=>x.id===el.dataset.id); if (!e||!e.qd||(S.erRes||{})[e.id]) return; const my=+el.value; if (my===e.qd.a) (S.erRes=S.erRes||{})[e.id]={ok:true, my, e, g:null}; else erGrade(e.id, 1, my); render(); }
  else if (act==="er-repick"){ const e=tcDocs("err").find(x=>x.id===el.dataset.id), x=(S.erRe||{})[el.dataset.id]; if (!e||!e.qd||!x||x.r) return; const my=+el.value; x.r={ok:my===e.qd.a, my}; render(); }
  else if (act==="er-note"){ const e=tcDocs("err").find(x=>x.id===el.dataset.id); if (e){ const v=el.value.trim().slice(0,200); save("toeic/"+e.id,{...e, self:v},300); const r=(S.erRes||{})[e.id]; if (r) r.e={...r.e, self:v}; } }
  else if (act==="tq-pick"){ const set=clone(tqSet(el.dataset.date)); if (!set || set.done) return; set.ans={...(set.ans||{}), [el.dataset.k]:+el.value}; tqSave(set); const f=document.querySelector(".tq-foot .sub"), n=tqCount(set)-Object.keys(set.ans).length; if (f) f.textContent=n?T("tq_left",n):""; }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).cr){ const it=listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id); crSet(el.dataset.date, it.cr, false); render(); }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).tc){ tcSet(el.dataset.date, false); render(); }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).sp){ spSet(el.dataset.date, false); render(); }
  else if (act==="pg-shift"){ const n=+el.value; el.value=""; if (n) progShift(n); }
  else if (act==="dl-chk"){ dlSave(dlList().map(x=>x.id===el.dataset.id?{...x,c:el.checked||undefined}:x)); render(); }
  else if (act==="dl-toggle"){ dlSet(el.dataset.date, el.dataset.id, el.checked); render(); }
  else if (act==="it-toggle" && !el.checked && (listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id)||{}).dl){ dlSet(el.dataset.date, listOf(dayCopy(el.dataset.date),+el.dataset.pi).find(i=>i.id===el.dataset.id).dl, false); render(); }
  else if (act==="it-toggle"){ const d=dayCopy(el.dataset.date), it=listOf(d,+el.dataset.pi).find(i=>i.id===el.dataset.id); it.d=el.checked;
    // dc = the card it was checked on. Only an item checked on a later day's card (a carried item) shows up on that card too.
    // The calendar records it on that card's date (not the clock's), so checking the 11/10 card after midnight still counts for 11/10.
    const card=el.closest(".day[data-day]")?.dataset.day, t0=today(); it.dn=el.checked ? (card && card<t0 ? card : t0) : null;
    if (el.checked && card) it.dc=card; else delete it.dc;
    save("days/"+d.date,d,300);
    if (el.checked && it.pp){ const x=paper(it.pp), n=x&&(+x.pages||0); if (x && !(n && (+x.at||0)>=n) && x.status!=="read" && x.status!=="noted"){ const nx=addDays(card||t0,1); if (ppAddToDay(it.pp, nx)) toast(T("pp_next",md(nx))); } }
    render(); }
  else if (act==="proj-add"){ const name=el.value; if (!name) return; if (name==="__new"){ el.value=""; askNewProject(el.dataset.date, el); return; } addProj(el.dataset.date, name); }
  else if (act==="mv-date"){ try{ moveTo(JSON.parse(el.dataset.drag), el.value); }catch(_){} }
  else if (act==="gym-field"){ const v=el.value.trim(); const pl=clone(gymPlan()), r=pl.routines.find(x=>x.id===S.gymR), x=r.groups.find(g=>g.id===el.dataset.g).ex.find(x=>x.id===el.dataset.x); if ((x[el.dataset.f]||"")!==v){ x[el.dataset.f]=v; savePlan(pl); } }
  else if (el.id==="wpFile" && el.files && el.files[0]){ uploadWp(el.files[0]); }
  else if (act==="pin"){ const st=clone(settings()), s=new Set(pinned()); el.checked?s.add(el.dataset.name):s.delete(el.dataset.name); st.pinned=st.projects.filter(p=>s.has(p)); save("settings/main",st,50); render(); }
  else if (act==="rv-date"){ if (el.value){ S.reviewDate=el.value; render(); } }
  else if (act==="proj-rename"){ renameProject(el.dataset.name, el.value.trim(), el); }
  else if (act==="pp-field"){ const f=el.dataset.f, v=el.value.trim(); if (f==="title" && !v) return; ppSave(el.dataset.id, x=>{ x[f]=v; }); render(); }
  else if (act==="pp-at"){ ppSetAt(el.dataset.id, el.value); render(); }
  else if (act==="pp-pages"){ const n=Math.max(0,Math.round(+el.value||0)); ppSave(el.dataset.id, x=>{ x.pages=n||null; if (n && (+x.at||0)>=n && x.status!=="noted") x.status="read"; else if (x.status==="read" && n && (+x.at||0)<n) x.status=(+x.at?"reading":"todo"); }); render(); }
  else if (act==="cls-f"){ const f=el.dataset.f, v=f==="dow"?+el.value:el.value.trim();
    if (f==="name"){ const old=(classList().find(c=>c.id===el.dataset.id)||{}).name; // renaming a course moves its readings with it, unless another class keeps the old name
      if (old && v && old!==v && !classList().some(c=>c.id!==el.dataset.id && c.name===old)) allPapers().filter(x=>x.proj===old).forEach(x=>save("papers/"+x.id,{...x, proj:v},200)); }
    clsEdit(st=>{ const c=st.classes.find(c=>c.id===el.dataset.id); if (c) c[f]=v; }); render(); }
  else if (act==="win-f"){ if (!el.value) return; const st=clone(settings()); st.dayWin={...dayWin(), [el.dataset.f]:el.value}; save("settings/main",st,300); render(); }
});
function addProj(date,name){ const d=dayCopy(date); if(!d.projects.some(p=>p.name===name)) d.projects.push({name,open:true,items:[]}); save("days/"+date,d,50); render(); setTimeout(()=>{ const i=document.getElementById(`add-${date}-${hash(name)}`); i&&i.focus(); },0); }
function askNewProject(date, sel){
  const f=document.createElement("form"); f.className="add"; f.innerHTML=`<input type="text" id="newproj-${date}" placeholder="${T("new_proj_ph")}" autocomplete="off">`;
  sel.replaceWith(f); const i=f.querySelector("input"); i.focus();
  f.addEventListener("submit", ev=>{ ev.preventDefault(); ev.stopPropagation(); const n=i.value.trim(); if(!n) return;
    const st=clone(settings()); if(!st.projects.includes(n)){ st.projects.push(n); save("settings/main",st,50); }
    i.blur(); addProj(date,n); });
  i.addEventListener("blur", ()=>setTimeout(()=>{ if(document.body.contains(f)) render(); },150));
}
document.addEventListener("toggle", e=>{ const dt=e.target; if (!dt.matches || !dt.matches("details.set-sec")) return;
  try{ const o=JSON.parse(localStorage.getItem("home.setOpen")||"{}"); o[dt.dataset.sec]=dt.open; localStorage.setItem("home.setOpen", JSON.stringify(o)); }catch(_){} }, true);
document.addEventListener("toggle", e=>{
  const dt=e.target; if (!dt.matches || !dt.matches("details.proj")) return;
  if (dt.dataset.pi==null){ const nm=dt.querySelector("summary")?.dataset.name; if (nm!=null) projOpenSet(dt.dataset.date, nm, dt.open); return; }
  const d=dayCopy(dt.dataset.date), p=d.projects[+dt.dataset.pi]; if (!p) return;
  if ((p.open!==false)===dt.open) return;
  p.open=dt.open; save("days/"+d.date,d,800);
}, true);
document.addEventListener("input", e=>{ const el=e.target;
  if (el.dataset.act==="sp-steps" && S.split){ S.split.steps=el.value; refreshSplitPreview(); return; }
  if (el.dataset.act==="pp-note"){ ppSave(el.dataset.id, x=>{ x.note=el.value; }); return; }
  if (el.dataset.act==="wk-note"){ const d=dayCopy(el.dataset.mon); d.weekNote=el.value; save("days/"+d.date,d,800); } });
document.addEventListener("keydown", e=>{ const el=e.target; if (el.classList && el.classList.contains("gl-cell") && !e.isComposing){ if (e.key==="Enter"){ e.preventDefault(); el.blur(); } else if (e.key==="Escape"){ el.dataset.cancel="1"; el.blur(); } } });
document.addEventListener("focusout", e=>{ const f=e.target.closest&&e.target.closest("form.ex-ren"); if (!f || !document.body.contains(f) || S.exEdit!==f.dataset.x) return; setTimeout(()=>{ if (S.exEdit===f.dataset.x) exRename(f.dataset.g, f.dataset.x, e.target.value); },0); });
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && e.target.closest && e.target.closest("form.ex-ren")){ e.preventDefault(); S.exEdit=null; render(); } });
document.addEventListener("focusout", e=>{ const el=e.target; if (!el.classList || !el.classList.contains("gl-cell")) return;
  const mk=el.dataset.month, m=clone(gymMonth(mk)), x=m.entries.find(i=>i.id===el.dataset.id); if (!x) return; const k=el.dataset.k;
  if (el.dataset.cancel){ delete el.dataset.cancel; el.textContent=x[k]||""; return; }
  let v=el.textContent.replace(/\s+/g," ").trim(); if (k==="rpe" && /[\/／]/.test(v)) v=v.split(/[\/／]/).pop().trim(); if (k==="rest") v=restEn(v);
  if ((x[k]||"")===v){ el.textContent=v; return; } x[k]=v; if (x.base && x.date<=today()) delete x.base; m.month=mk; save("gymlog/"+mk,m,50); toast(T("edit_saved")); setTimeout(()=>{ if(!isTyping()) render(); },0); });
document.addEventListener("change", e=>{ const el=e.target; if (!el.dataset || el.dataset.act!=="ex-rest") return; const v=restEn(el.value.trim());
  planEdit((pl,r)=>{ const x=r.groups.find(g=>g.id===el.dataset.g)?.ex.find(x=>x.id===el.dataset.x); if (x){ if (v) x.rest=v; else delete x.rest; } });
  const lt=document.getElementById("glt-"+el.dataset.x); if (lt && v){ lt.placeholder=v; lt.dataset.last=v; } toast(T("rest_def_ok")); });
// next-time target for an exercise (sets × reps, weight): set it any day without touching past records; cleared once a new workout is logged
document.addEventListener("change", e=>{ const el=e.target; if (!el.dataset || el.dataset.act!=="gym-bw") return; const v=parseFloat(String(el.value).replace(",",".")); const pl=clone(gymPlan()); if (v>20 && v<300) pl.bw=Math.round(v*10)/10; else delete pl.bw; savePlan(pl); render(); });
document.addEventListener("change", e=>{ const el=e.target; if (!el.dataset || el.dataset.act!=="ex-goal") return; const v=el.value.replace(/\s+/g," ").trim(), k=el.dataset.k;
  planEdit((pl,r)=>{ const x=r.groups.find(g=>g.id===el.dataset.g)?.ex.find(x=>x.id===el.dataset.x); if (!x) return; const gl={...(x.goal||{})}; if (v) gl[k]=v; else delete gl[k]; if (gl.sets||gl.weight) x.goal=gl; else delete x.goal; });
  toast(T("goal_ok")); setTimeout(()=>{ if (!isTyping()) render(); },0); });
document.addEventListener("change", e=>{ const el=e.target; if (el.dataset && el.dataset.act==="sp-start" && S.split && el.value){ S.split.start=el.value; refreshSplitPreview(); } });
function refreshSplitPreview(){ const sp=S.split, t=task(sp.id), box=document.querySelector(".sp-prev"); if(!t||!box) return;
  const steps=sp.steps.split("\n").map(x=>x.trim()).filter(Boolean), ds=splitDates(steps.length, sp.start, t.due);
  box.innerHTML=`<small>${T("sp_preview")}</small>`+steps.map((x,i)=>`<div><b>${md(ds[i])} ${dow(ds[i])}</b><span>${esc(x)}</span></div>`).join(""); }
document.addEventListener("input", e=>{
  const el=e.target; if (el.dataset.act!=="rv") return;
  const d=dayCopy(S.reviewDate); d.review[el.dataset.key]=el.value; save("days/"+d.date,d,800);
  const s=document.getElementById("savedNote"); if (s) s.textContent=T("saving");
});

/* edit mode: save a changed label to settings.texts[lang][key] */
document.addEventListener("keydown", e=>{ const el=e.target; if (el.dataset && el.dataset.tk && el.isContentEditable && e.key==="Enter" && !e.isComposing){ e.preventDefault(); el.blur(); } });
document.addEventListener("focusout", e=>{
  const el=e.target; if (!el.dataset || !el.dataset.tk || !el.isContentEditable) return;
  const k=el.dataset.tk, v=el.textContent.replace(/[<>"&]/g,"").replace(/\s+/g," ").trim();
  const st=clone(settings()); st.texts=st.texts||{}; st.texts[S.lang]=st.texts[S.lang]||{};
  const cur=st.texts[S.lang][k]||"";
  if (!v || v===((I18N[S.lang]||{})[k]) || v===el.dataset.def) delete st.texts[S.lang][k]; else st.texts[S.lang][k]=v;
  if ((st.texts[S.lang][k]||"")===cur) { if(!v) el.textContent=el.dataset.def||T(k); return; }
  save("settings/main", st, 50); toast(T("edit_saved")); setTimeout(()=>{ if(!isTyping()) render(); },0);
}, true);

/* drag calendar items onto another date */
let calDrag=null;
document.addEventListener("dragstart", e=>{ const el=e.target.closest&&e.target.closest("[data-drag]"); if(!el) return; try{ calDrag=JSON.parse(el.dataset.drag); }catch(_){ calDrag=null; } e.dataTransfer.effectAllowed="move"; try{e.dataTransfer.setData("text/plain","x");}catch(_){} });
document.addEventListener("dragover", e=>{ const c=calDrag && e.target.closest && e.target.closest("[data-drop-date]"); if(!c) return; e.preventDefault(); document.querySelectorAll(".cell.drop").forEach(x=>x!==c&&x.classList.remove("drop")); c.classList.add("drop"); });
document.addEventListener("drop", e=>{ const c=calDrag && e.target.closest && e.target.closest("[data-drop-date]"); if(!c) return; e.preventDefault(); const d=calDrag; calDrag=null; moveTo(d, c.dataset.dropDate); });
document.addEventListener("dragend", ()=>{ calDrag=null; document.querySelectorAll(".cell.drop").forEach(x=>x.classList.remove("drop")); });
document.addEventListener("keydown", e=>{ const c=e.target; if ((e.key==="Enter"||e.key===" ") && c.getAttribute && c.getAttribute("role")==="button" && c.dataset.act){ e.preventDefault(); c.click(); } if (e.key==="Escape" && S.wpOpen){ S.wpOpen=false; render(); } });
document.getElementById("wpModal").addEventListener("click", e=>{ if (e.target.id==="wpModal"){ S.wpOpen=false; render(); } });

/* right-click a calendar date to mark it; click elsewhere or Esc closes menus */
document.addEventListener("contextmenu", e=>{ const c=e.target.closest && e.target.closest(".cell[data-drop-date]"); if(!c || c.classList.contains("gcell")) return; e.preventDefault();
  const g=document.getElementById("calGrid").getBoundingClientRect(); S.calSel=null; S.ctx={date:c.dataset.dropDate, x:Math.round(e.clientX-g.left), y:Math.round(e.clientY-g.top)}; render(); });
document.addEventListener("pointerdown", e=>{ if (S.ctx && !e.target.closest("#ctxMenu")){ S.ctx=null; render(); return; }
  if (S.calSel && !e.target.closest("#calPop") && !e.target.closest(".cell")){ S.calSel=null; setTimeout(render,0); } });
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && (S.ctx||S.calSel)){ S.ctx=null; S.calSel=null; render(); } });

/* drag tasks between buckets */
let dragId=null;
/* drag the cover image to choose which part shows */
let wpDrag=null;
document.addEventListener("pointerdown", e=>{ if(!S.wpAdj || e.target.id!=="heroImg") return; e.preventDefault();
  const img=e.target, hw=img.clientWidth, hh=img.clientHeight, nw=img.naturalWidth||1, nh=img.naturalHeight||1, sc=Math.max(hw/nw, hh/nh);
  wpDrag={x:e.clientX, y:e.clientY, p:[...S.wpAdj.pos], ox:nw*sc-hw, oy:nh*sc-hh, img}; img.setPointerCapture?.(e.pointerId); });
document.addEventListener("pointermove", e=>{ if(!wpDrag) return; const d=wpDrag, cl=v=>Math.max(0,Math.min(100,v));
  const x = d.ox>1 ? cl(d.p[0]-(e.clientX-d.x)/d.ox*100) : d.p[0], y = d.oy>1 ? cl(d.p[1]-(e.clientY-d.y)/d.oy*100) : d.p[1];
  S.wpAdj.pos=[x,y]; d.img.style.objectPosition=`${x}% ${y}%`; });
document.addEventListener("pointerup", ()=>{ wpDrag=null; });
document.addEventListener("pointercancel", ()=>{ wpDrag=null; });
