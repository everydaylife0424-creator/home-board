/* ---------- opportunity radar: users/<uid>/radar/<id>, written weekly by Claude (tools/weekly.py radar-write)
   {id, kind comp|sch|intern|other, title, org, dl (deadline), dlTbd, date (key event day), dateT, url, mail (Gmail link), why, note,
    src web|gmail, found, st new|cal|task|skip, ev:[event ids], task} ---------- */
function rd(id){ return pending.get("radar/"+id) || S.radar[id]; }
function rdAll(){ const ids=new Set(Object.keys(S.radar||{})); for (const p of pending.keys()) if (p.startsWith("radar/")) ids.add(p.slice(6)); return [...ids].map(rd).filter(x=>x&&x.title); }
function rdEvents(x){ const out=[]; if (x.dl && !x.dlTbd) out.push({id:"rd_"+x.id+"_d", date:x.dl, title:T("rd_ev_dl",x.title), kind:"deadline"});
  if (x.date && x.date!==x.dl) out.push({id:"rd_"+x.id+"_e", date:x.date, title:(x.dateT?x.dateT+"："+x.title:x.title), kind:"event"}); return out; }
function rdAct(act, b){ const id=b.dataset.id, x=id&&rd(id); if (!act.startsWith("rd-")) return false; if (!x) return true;
  if (act==="rd-cal"){ const evs=rdEvents(x); evs.forEach(e=>save("events/"+e.id,{...e, radar:x.id},50)); save("radar/"+id,{...x, st:"cal", ev:evs.map(e=>e.id)},50); toast(T("rd_done_cal")); }
  else if (act==="rd-task"){ const bl=bucketList(), tid="rdt_"+id; save("tasks/"+tid,{id:tid, title:x.title, bucket:(bl[1]||bl[0]).id, done:false, due:(x.dl&&!x.dlTbd)?x.dl:null, note:[x.why,x.url].filter(Boolean).join("\n"), createdAt:Date.now()},50); save("radar/"+id,{...x, st:"task", task:tid},50); toast(T("rd_tasked")); }
  else if (act==="rd-skip"){ (x.ev||[]).forEach(e=>{ if (ev(e)) remove("events/"+e); }); save("radar/"+id,{...x, st:"skip", ev:[]},50); toast(T("rd_done_skip")); }
  else if (act==="rd-back"){ save("radar/"+id,{...x, st:"new"},50); }
  else if (act==="rd-more"){ S.rdOpen=S.rdOpen===b.dataset.k?null:b.dataset.k; }
  render(); return true; }
function viewRadar(){ const t=today(), all=rdAll(), last=all.map(x=>x.found||"").sort().pop()||"";
  const open=x=>x.st!=="skip" && (!x.dl || x.dlTbd || x.dl>=t), list=all.filter(open).sort((a,b)=>((a.dlTbd||!a.dl)?"9":a.dl).localeCompare((b.dlTbd||!b.dl)?"9":b.dl)||(a.title<b.title?-1:1));
  const skip=all.filter(x=>x.st==="skip"), past=all.filter(x=>x.st!=="skip" && x.dl && !x.dlTbd && x.dl<t);
  const kinds=T("rd_k"), row=x=>{ const isNew=x.found && x.found>=addDays(last||t,-1) && x.st==="new";
    const when=x.dl&&!x.dlTbd ? `<span class="cd-dt">${md(x.dl)} ${dow(x.dl)}</span>` : `<span class="cd-dt rd-tbd">${T("rd_tbd")}</span>`;
    const links=[x.url?`<a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">${T("rd_link")}</a>`:"", x.mail?`<a href="${esc(safeUrl(x.mail))}" target="_blank" rel="noopener">✉ ${T("rd_mail")}</a>`:""].filter(Boolean).join(" · ");
    const acts = x.st==="skip" ? `<button class="mini" data-act="rd-back" data-id="${esc(x.id)}">${T("rd_back")}</button>`
      : `${x.st==="cal"?`<span class="rd-tag on">✓ ${T("rd_in")}</span>`:x.st==="task"?`<span class="rd-tag on">✓ ${T("rd_tasked")}</span>`:(rdEvents(x).length?`<button class="mini primary" data-act="rd-cal" data-id="${esc(x.id)}">${T("rd_cal")}</button>`:`<button class="mini primary" data-act="rd-task" data-id="${esc(x.id)}">${T("rd_task")}</button>`)}<button class="mini" data-act="rd-skip" data-id="${esc(x.id)}">${T("rd_skip")}</button>`;
    return `<li class="rd-row"><div class="rd-main"><div class="rd-top"><span class="rd-k k-${esc(x.kind||"other")}">${esc(kinds[x.kind]||kinds.other)}</span>${isNew?`<span class="rd-tag new">${T("rd_new")}</span>`:""}${when}<b class="rd-t">${esc(x.title)}</b>${x.dl&&!x.dlTbd&&x.dl>=t?`<span class="cd-n" data-cd="${x.dl}">${cdText(x.dl)}</span>`:""}</div>
      ${(sub=>sub?`<div class="rd-sub">${sub}</div>`:"")([x.org?esc(x.org):"", x.why?esc(x.why):"", x.date&&x.date!==x.dl?`${esc(x.dateT||"")} ${md(x.date)}`.trim():"", links].filter(Boolean).join(" · "))}
      </div><div class="rd-acts">${acts}</div></li>`; };
  const more=(k,l,lab)=>l.length?`<button class="done-toggle" data-act="rd-more" data-k="${k}">${lab} ${S.rdOpen===k?"▴":"▾"}</button>${S.rdOpen===k?`<ul class="list rd-list">${l.map(row).join("")}</ul>`:""}`:"";
  return `<section class="block" id="s-radar" data-hb="radar">
    <div class="sec-h" data-lpm="hb:radar"><h2>${L("hb_radar")}</h2><span class="sub">${last?T("rd_last",md(last))+" · ":""}${T("rd_sub")}</span></div>
    <div class="card rd-card">${list.length?`<ul class="list rd-list">${list.map(row).join("")}</ul>`:`<p class="empty mini">${T("rd_empty")}</p>`}
    ${more("skip",skip,T("rd_skipped",skip.length))}${more("past",past,T("rd_past",past.length))}</div>
  </section>`; }

/* rail: pages in three groups; settings.hidePages tucks pages away (right-click / long-press a page) */
// 2026-12-26 new look: 行事曆 joins 每天; 財經快報 / 回顧 / 記帳 under 其他. Pages Adam barely used (記帳 2 entries, 文獻 1) start tucked away.
const PG_GROUPS=[["grp_daily",["home","cal","gym"]],["grp_study",["study","papers"]],["grp_other",["news","review","money"]]], PG_HIDE0=["money","papers"];
function hidPages(){ return (settings().hidePages||PG_HIDE0).filter(k=>k!=="home"); }
function railPages(page){ const hid=hidPages(); let h="";
  PG_GROUPS.forEach(([g,ks])=>{ const l=ks.filter(k=>!hid.includes(k)); if (!l.length) return; h+=`<div class="grp"><span class="lbl">${T(g)}</span></div>`+l.map(page).join(""); });
  if (hid.length){ h+=`<button class="navb sec" data-act="pg-hid" aria-expanded="${!!S.pgHid}">${svg("eye")}<span class="lbl">${T("pg_hid_n", hid.length)}</span><span class="val lbl">${S.pgHid?"▴":"▾"}</span></button>`; if (S.pgHid) h+=hid.map(page).join(""); }
  return h; }
function railSections(){ if (S.tab!=="home") return ""; const c=hbCfg(), off=k=>c.hide.includes(k)||(PHONE.matches && c.mhide.includes(k)), nOff=c.order.filter(off).length;
  // hidden sections fold under one row, so the sidebar doesn't fill up with greyed-out names
  return `<div class="grp"><span class="lbl">${L("grp_sections")}</span></div>`+c.order.filter(k=>!off(k)||S.hbHid).map(k=>{
    if (c.hide.includes(k)) return `<button class="navb sec off" data-act="hb-show" data-k="${k}" title="${esc(T("hb_show_tip"))}">${svg(HB_IC[k])}<span class="lbl">${hbName(k)}</span><span class="val lbl">${T("hb_off")}</span></button>`;
    if (PHONE.matches && c.mhide.includes(k)) return `<button class="navb sec off" data-act="hb-show" data-k="${k}">${svg(HB_IC[k])}<span class="lbl">${hbName(k)}</span><span class="val lbl">${T("hb_moff")}</span></button>`;
    return `<button class="navb sec" data-act="jump" data-to="${HB_ID[k]}" data-lpm="hb:${k}">${svg(HB_IC[k])}<span class="lbl">${hbName(k)}</span></button>`; }).join("")
    + (nOff?`<button class="navb sec" data-act="hb-hid" aria-expanded="${!!S.hbHid}">${svg("eye")}<span class="lbl">${T("hb_hid_n", nOff)}</span><span class="val lbl">${S.hbHid?"▴":"▾"}</span></button>`:""); }
function mbarHtml(){ const on=k=>k==="study"?isStudy(S.tab):k==="tasks"?false:S.tab===k&&k!=="home";
  const b=(k,ic,lab,act,extra="")=>`<button class="mb-b" data-act="${act}" ${extra} ${on(k)||(k==="today"&&S.tab==="home")?'aria-current="page"':""}>${svg(ic)}<span>${lab}</span></button>`;
  return b("today","today",T("hb_today"),"mb-go",`data-tab="home" data-to="s-today"`)+b("tasks","tasks",T("mb_tasks"),"mb-go",`data-tab="home" data-to="s-tasks"`)+b("gym","gym",T("nav_gym"),"nav",`data-tab="gym"`)+b("study","study",T("nav_study"),"nav",`data-tab="study"`)+b("more","more",T("mb_more"),"mb-more"); }

/* this week at a glance: one row per plan, one cell per day (done / part / not done / later / paused) */
function wgPlans(){
  const gd=new Set(gymEntries().filter(real).map(e=>e.date)), pg=program();
  const pl=i=>i.tc||i.sp||i.jp||i.cf||i.cr||i.nb, dls=dlList().filter(x=>x.k!=="hr");
  return [
    {k:"todo", n:T("wg_todo"), go:"day", f:ds=>{ const d=day(ds), its=[...(d.items||[]).filter(i=>!i.k&&!pl(i)), ...(d.projects||[]).flatMap(p=>(p.items||[]).filter(i=>!i.k&&!i.dl))]; return [its.length, its.filter(i=>i.d).length, false]; }},
    {k:"dl", n:T("wg_dl"), go:"day", f:ds=>[dls.length, dls.filter(x=>dlDone(ds,x.id)).length, false]},
    {k:"gym", n:T("nav_gym"), go:"gym", f:ds=>{ const s=pg&&progPlanned(pg,ds)?1:0, d=gd.has(ds)?1:0; return [Math.max(s,d), d, false]; }},
    {k:"notes", n:T("nav_notes"), go:"notes", f:ds=>{ const it=nbItem(ds), t=today(); if (it) return [1,1,false]; if (ds>t || !nbAll().length) return [0,0,false]; return [ds===t?(nbToday(t).all?1:0):((nbStats().d||{})[ds]?.n?1:0), 0, false]; }},
    {k:"toeic", n:T("nav_toeic"), go:"toeic", f:ds=>{ const c=tcCfg(); if (!c) return [0,0,false]; return [tcTask(ds)?1:0, tcItem(ds)?1:0, !!tcOff(c,ds) && !(c.moves||{})[ds]]; }},
    {k:"speak", n:T("nav_speak"), go:"speak", f:ds=>{ const c=spCfg(); if (!c) return [0,0,false]; return [spTask(ds)?1:0, spItem(ds)?1:0, !!spOff(c,ds) && ds>=c.start]; }},
    {k:"consult", n:T("wg_consult"), go:"speak", f:ds=>{ const c=cnCfg(); if (!c) return [0,0,false]; return [cnKind(ds)?1:0, cnDone(ds)?1:0, !!spOff(c,ds) && ds>=c.start && (!c.end||ds<=c.end)]; }},
    {k:"write", n:T("nav_write"), go:"write", f:ds=>{ if (wrStop()) return [0,0,false]; const c=wrCfg(); return [wrKind(ds)?1:0, wrDone(ds)?1:0, !!wrOff(ds) && ds>=c.start && ds<=c.end]; }},
    {k:"japan", n:T("nav_japan"), go:"japan", f:ds=>{ const c=jpCfg(); if (!c) return [0,0,false]; return [jpTask(ds)?1:0, jpItem(ds)?1:0, !!jpOff(c,ds) && ds>=c.start]; }},
    {k:"certs", n:T("nav_certs"), go:"certs", f:ds=>{ const l=cfAll().list.filter(x=>cfTask(x,ds)), on=cfAll().list.some(x=>cfOn(x)&&ds>=x.start&&ds<=x.date); return [l.length, l.filter(x=>cfItem(ds,x.id)).length, on && !!cfOff(ds)]; }},
    {k:"break", n:T("nav_break"), go:"break", f:ds=>{ const l=crTasks(ds), w=crCfg().wb; return [l.length, l.filter(x=>crItem(ds,x.key)).length, !!crOff(ds) && ds>=w.start && ds<=w.end]; }},
  ]; }
function wgCell(p, ds, t){ let n=0, k=0, off=false; try{ [n,k,off]=p.f(ds); }catch(e){} n=Math.max(n,k);
  const s = off && !k ? "off" : !n ? "none" : k>=n ? "done" : k>0 ? "part" : ds>t ? "fut" : ds===t ? "todo" : "miss"; return {s,n,k}; }
function wgData(mon){ const t=today(), days=Array.from({length:7},(_,i)=>addDays(mon,i));
  return wgPlans().map(p=>({...p, cells:days.map(ds=>({ds, ...wgCell(p,ds,t)}))})).filter(r=>r.cells.some(c=>c.s!=="none")); }
function viewWeekGrid(){ const t=today(), mon=addDays(mondayOf(new Date()), 7*(S.wgOff||0)), days=Array.from({length:7},(_,i)=>addDays(mon,i)), rows=wgData(mon);
  const head=`<tr><th scope="col"><span class="sr">${T("wg_plan")}</span></th>${days.map(ds=>`<th scope="col" class="${ds===t?"on":""}">${T("wd")[parse(ds).getDay()]} <b>${parse(ds).getDate()}</b></th>`).join("")}<th scope="col" class="wg-sum">${T("wg_sum")}</th></tr>`;
  const body=rows.map(r=>{ const past=r.cells.filter(c=>c.ds<=t && c.s!=="off" && c.n), dn=past.filter(c=>c.s==="done").length;
    return `<tr><th scope="row">${esc(r.n)}</th>${r.cells.map(c=>`<td><button class="wg-c s-${c.s}" data-act="wg-go" data-go="${r.go}" data-date="${c.ds}" title="${esc(`${md(c.ds)} ${dow(c.ds)} · ${r.n} · ${T("wg_s_"+c.s)}${c.n>1?` (${c.k}/${c.n})`:""}`)}" aria-label="${esc(`${md(c.ds)} ${r.n} ${T("wg_s_"+c.s)}`)}"></button></td>`).join("")}<td class="wg-sum">${past.length?`${dn} / ${past.length}`:"—"}</td></tr>`; }).join("");
  const key=["done","part","miss","fut","off"].map(s=>`<span><i class="wg-c s-${s}"></i>${T("wg_s_"+s)}</span>`).join("");
  return `<section class="block" id="s-grid" data-hb="grid"><div class="sec-h" data-lpm="hb:grid"><h2>${T("hb_grid")}</h2><span class="sub">${md(mon)}–${md(days[6])}</span><span class="sp"></span>
    <button class="ghost" data-act="wg-wk" data-n="-1" aria-label="${T("wg_prev")}">←</button><button class="ghost" data-act="wg-wk" data-n="0">${T("wg_this")}</button><button class="ghost" data-act="wg-wk" data-n="1" aria-label="${T("wg_next")}">→</button></div>
    <div class="card wg">${rows.length?`<table class="wg-t"><thead>${head}</thead><tbody>${body}</tbody></table><div class="wg-key">${key}</div><p class="sub wg-how">${T("wg_how")}</p>`:`<p class="empty mini">${T("wg_none")}</p>`}</div></section>`; }

/* 學習 hub: one tab bar over the study pages + an overview with today's queue, every plan's state, and one place to pause them all */
function studyPlans(){ const t=today(), r=[];
  const add=(k,n,on,from,to,offs)=>{ if (!on) return; const off=(offs||[]).find(o=>o&&t>=o.from&&t<=o.to); r.push({k,n,from,to,off,st: t<from?"wait":to&&t>to?"end":off?"off":"on"}); };
  const tc=tcCfg(); add("toeic",T("nav_toeic"),tc,tc?.start,tc?.date,tc?.off);
  const sp=spCfg(); add("speak",T("nav_speak"),sp,sp?.start,sp?.end,sp?.off);
  const cn=settings().consult; if (cn&&cn.start&&!cn.stop) add("consult",T("wg_consult"),true,cn.start,cn.end,cn.off);
  const wr=wrCfg(); add("write",T("nav_write"),!wrStop(),wr.start,wr.end,wr.off);
  const jp=jpCfg(); add("japan",T("nav_japan"),jp,jp?.start,jp?.date,jp?.off);
  const cf=cfAll().list.filter(x=>cfOn(x)); if (cf.length) add("certs",T("nav_certs"),true,cf.map(x=>x.start).sort()[0],cf.map(x=>x.date).sort().pop(),cfAll().off);
  const cr=crCfg(); add("break",T("nav_break"),true,cr.wb.start,cr.wb.end,cr.off);
  return r; }
const BZ_KEYS=["toeic","speak","consult","write","japan","certs","break"];
function bzRanges(){ const st=settings(), seen={}, src={toeic:st.toeic?.off, speak:st.speak?.off, consult:st.consult?.off, write:st.write?.off, japan:st.jp?.off, certs:st.certs?.off, break:st.career?.off};
  Object.entries(src).forEach(([k,l])=>(l||[]).forEach(o=>{ if (!o||!o.bz) return; const id=o.from+"|"+o.to; (seen[id]=seen[id]||{from:o.from,to:o.to,why:o.why,ks:[]}).ks.push(k); }));
  return Object.values(seen).filter(x=>x.to>=addDays(today(),-1)).sort((a,b)=>a.from<b.from?-1:1); }
function bzApply(from,to,why,keys,gym){ const st=clone(settings()), r={from,to,why:why||T("bz_why0"),bz:1}, put=l=>[...(l||[]).filter(o=>!(o&&o.bz&&o.from===from&&o.to===to)), r];
  if (keys.includes("toeic") && st.toeic) st.toeic.off=put(st.toeic.off);
  if (keys.includes("speak") && st.speak) st.speak.off=put(st.speak.off);
  if (keys.includes("consult") && st.consult && st.consult.start) st.consult.off=put(st.consult.off);
  if (keys.includes("write")) st.write={...(st.write||{}), off:put(wrCfg().off)};
  if (keys.includes("japan") && st.jp) st.jp.off=put(st.jp.off);
  if (keys.includes("certs")) st.certs={...clone(cfAll()), off:put(cfAll().off)};
  if (keys.includes("break")) st.career={...(st.career||{}), off:put(crCfg().off)};
  save("settings/main",st,0); if (gym) progShift(daysBetween(from,to)+1); }
function bzDrop(from,to){ const st=clone(settings()), cut=l=>(l||[]).filter(o=>!(o&&o.bz&&o.from===from&&o.to===to));
  ["toeic","speak","consult","jp"].forEach(k=>{ if (st[k]&&st[k].off) st[k].off=cut(st[k].off); });
  if (st.write&&st.write.off) st.write.off=cut(st.write.off); if (st.certs&&st.certs.off) st.certs.off=cut(st.certs.off); if (st.career&&st.career.off) st.career.off=cut(st.career.off);
  save("settings/main",st,0); }
function busyPanel(){ const t=today(), pl=studyPlans(), rs=bzRanges();
  return `<section class="card bz" id="bz-panel"><div class="bz-h"><h2>${T("bz_title")}</h2><span class="sub">${T("bz_sub")}</span></div>
    <form class="bz-f" data-act="bz-apply">
      <label>${T("bz_from")}<input type="date" name="from" value="${addDays(t,1)}" required></label>
      <label>${T("bz_to")}<input type="date" name="to" value="${addDays(t,3)}" required></label>
      <label class="bz-why">${T("bz_why")}<input type="text" name="why" placeholder="${T("bz_why_ph")}" autocomplete="off"></label>
      <fieldset class="bz-ks"><legend>${T("bz_apply_to")}</legend>${pl.filter(p=>p.st!=="end").map(p=>`<label><input type="checkbox" name="k" value="${p.k}" checked> ${esc(p.n)}</label>`).join("")}
        ${program()?`<label><input type="checkbox" name="gym" value="1"> ${T("bz_gym")}</label>`:""}</fieldset>
      <label class="bz-min"><input type="checkbox" name="min" value="1"> ${T("fit_bz_min")}</label>
      <p class="sub bz-note">${T("bz_note")}</p>
      <div class="bz-btns"><button class="primary" type="submit">${T("bz_go")}</button><button class="ghost" type="button" data-act="bz-open">${T("tc_cancel")}</button></div>
    </form>
    ${rs.length?`<div class="bz-list"><h3>${T("bz_list")}</h3><ul class="bz-rows">${rs.map(x=>`<li><span><b>${md(x.from)} ${dow(x.from)} – ${md(x.to)} ${dow(x.to)}</b> ${esc(x.why||"")} <span class="sub">${esc(x.ks.map(k=>pl.find(p=>p.k===k)?.n||k).join("、"))}</span></span><button class="ghost mini" data-act="bz-drop" data-from="${x.from}" data-to="${x.to}">${T("bz_drop")}</button></li>`).join("")}</ul></div>`:""}
  </section>`; }
function studyBar(){ return `<nav class="st-bar" aria-label="${esc(T("nav_study"))}">${["study",...STUDY_TABS].map(k=>`<button class="st-tab" data-act="nav" data-tab="${k}" ${S.tab===k?'aria-current="page"':""}>${k==="study"?T("st_home"):L("nav_"+k)}</button>`).join("")}
    <span class="sp"></span><button class="ghost st-bz ${S.bzOpen?"on":""}" data-act="bz-open" aria-expanded="${!!S.bzOpen}">${T("bz_btn")}</button></nav>${S.bzOpen?busyPanel():""}`; }
function viewStudy(){ const t=today(), mon=mondayOf(new Date()), wg=wgData(mon), pl=studyPlans();
  const rows=nbVirtualLi(t)+jcLi(t)+tvLi(t)+fitRows(t);
  const fm=freeMin(t);
  const doneT=wg.filter(r=>r.k!=="todo"&&r.k!=="dl"&&r.k!=="gym").filter(r=>{ const c=r.cells.find(c=>c.ds===t); return c && c.k>0; });
  const stTxt=p=>p.st==="wait"?T("st_wait",md(p.from)):p.st==="end"?T("st_end"):p.st==="off"?T("st_off",md(p.off.to)):T("st_on",p.to?md(p.to):"");
  const wk=k=>{ const r=wg.find(r=>r.k===k); if (!r) return "—"; const past=r.cells.filter(c=>c.ds<=t&&c.s!=="off"&&c.n); return past.length?`${past.filter(c=>c.s==="done").length}/${past.length}`:"—"; };
  return `<div class="st-home">
    <section class="card st-q"><div class="st-qh"><h2>${T("st_q")}</h2><span class="sub">${md(t)} ${dow(t)}</span></div>
      ${fm!=null&&dayFreeBadge(t)?`<p class="sub st-load">${T("st_free",hrs(fm))}</p>`:""}
      <div class="day st-day" data-day="${t}"><ul class="list">${rows||`<li class="empty mini">${T("st_q_none")}</li>`}</ul></div>
      ${doneT.length?`<p class="sub">${T("st_done", doneT.map(r=>r.n).join("、"))}</p>`:""}
      <p class="sub">${T("st_q_how")}</p></section>
    <section class="card st-pl"><h2>${T("st_plans")}</h2><table class="st-t"><thead><tr><th>${T("st_c_plan")}</th><th>${T("st_c_state")}</th><th class="n">${T("st_c_week")}</th></tr></thead><tbody>
      ${pl.map(p=>`<tr class="st-${p.st}"><th scope="row"><button class="linklike" data-act="nav" data-tab="${p.k==="consult"?"speak":p.k}">${esc(p.n)}</button></th><td>${stTxt(p)}</td><td class="n">${wk(p.k)}</td></tr>`).join("")}
    </tbody></table><p class="sub">${T("st_pl_how")}</p></section>
    ${fitCard()}
  </div>`; }

document.addEventListener("input", e=>{ const el=e.target; if (el.tagName!=="TEXTAREA" || !el.closest(".nb-form")) return; const p=el.closest("form").querySelector(".nb-prev"); if (p) p.textContent=T("nb_prev", nbParse(el.value).length); });
document.addEventListener("toggle", e=>{ const d=e.target; if (d.classList && d.classList.contains("nb-note")) (S.nbOpen=S.nbOpen||{})[d.dataset.id]=d.open; if (d.classList && d.classList.contains("nb-add")) S.nbAdd=d.open; }, true);
