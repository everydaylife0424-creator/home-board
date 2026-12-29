/* ---------- HOME ---------- */
function dueBadge(due, time, until){
  if (!due) return "";
  const diff=(parse(until||due)-parse(today()))/864e5;
  return `<span class="due ${diff<=2?"soon":""}" title="${esc(due+(until?" ~ "+until:""))}">${diff<0?T("late"):""}${md(due)} ${dow(due)}${until?" – "+md(until)+" "+dow(until):""}${time?" "+time:""}</span>`;
}
/* ---------- cards: which ones show, kept in settings/main ---------- */
/* daily list: settings.dailyList [{id,t}] shows up every day (today onward) in the 其他 section of the day card; ticking it writes a real item {dl:id} */
function dlProj(){ return settings().dlProj||"其他"; } /* follows settings.dlProj when the section is renamed */
function dlList(){ return settings().dailyList||[]; }
function dlSave(list){ const st=clone(settings()); st.dailyList=list; save("settings/main",st,50); }
function dlText(ds,id){ const o=(day(ds).dlx||{})[id]; return o!=null?o:(dlList().find(i=>i.id===id)||{}).t; } /* day-only wording (days/<d>.dlx) wins over the daily list */
function dlDaySet(ds,id,v){ const d=dayCopy(ds), x=dlList().find(i=>i.id===id); d.dlx={...(d.dlx||{})}; if (v==null || (x && v===x.t)) delete d.dlx[id]; else d.dlx[id]=v; save("days/"+ds,d,100); }
function dlDone(ds,id){ return ((day(ds).projects||[]).find(p=>p.name===dlProj())?.items||[]).find(i=>i.dl===id); }
function dlSet(ds,id,on){ const x=dlList().find(i=>i.id===id); const d=dayCopy(ds); let p=d.projects.find(q=>q.name===dlProj());
  if (on){ if (!p){ p={name:dlProj(),open:true,items:[]}; d.projects.push(p); } if (!p.items.some(i=>i.dl===id) && x) p.items.push({id:uid(), t:dlText(ds,id)||x.t, d:true, dn:today()<ds?ds:today(), dc:ds, dl:id}); }
  else if (p) p.items=p.items.filter(i=>i.dl!==id);
  save("days/"+ds,d,200); }
function bucketList(){ const b=settings().buckets; return (b&&b.length)?b:BUCKETS.map(id=>({id})); }
function bName(b){ return b.name || T("b_"+b.id); }
function ovDefault(){ return ["today","week",...pinned().map(p=>"proj:"+p),"due","carry"]; }
function ovCards(){ return settings().ovCards || ovDefault(); }
function ovAll(){ return ["today","week",...settings().projects.map(p=>"proj:"+p),"due","carry"]; }
function ovLabel(id){ return id.startsWith("proj:")?T("ov_proj",id.slice(5)):T({today:"ov_today",week:"ov_week",due:"ov_due",carry:"ov_carry"}[id]); }
const DAY_MAX=7, DAY_KEEP=5; // a day card stays until it is 5 days old (11/8 leaves on 11/13), then a new day is added at the end
function dayDefault(){ const t=today(); return [-1,0,1,2,3].map(i=>addDays(t,i)); }
/* the day cards: what was saved, plus one more card at the end for every day that has passed since, keeping at most 7 */
function dayCards(){ const st=settings().dayCards; if(!st || !st.list || !st.list.length) return dayDefault();
  let list=[...new Set(st.list)].sort(); const size=list.length, t=today(), keep=addDays(t,-(DAY_KEEP-1));
  if (list[list.length-1] < t) list=[t]; // long time away: start again from today
  list=list.filter(d=>d>=keep); if (!list.length) list=[t];
  while (list.length<size) list.push(addDays(list[list.length-1],1));
  return list.slice(0,DAY_MAX); }
function saveDayCards(list){ const st=clone(settings()); list=[...new Set(list)].sort(); if(list.length>DAY_MAX) list=list.slice(-DAY_MAX);
  st.dayCards = list.length?{list, at:today()}:null; save("settings/main",st,50); render(); }
/* the card itself is a plain list (bulleted by default, or numbered / to-do via "/"); ticking on a day card never marks it here */
function dlKind(x){ return x.k||"ul"; }
function viewDailyCol(){ const L_=dlList(); let n=0;
  return `<div class="col daily" data-daily="1"><div class="col-h"><span class="dot"></span><b>${L("dl_title")}</b><span class="n">${L_.filter(x=>x.k!=="hr").length||""}</span></div>
    <p class="sub dl-sub">${T("dl_sub",dlProj())}</p>
    <ul class="list">${L_.map((x,i)=>{ const k=dlKind(x); if (k==="hr"){ n=0; return `<li class="item blk k-hr" draggable="true" data-dl="${x.id}"><hr><span class="acts"><button class="icon-btn" data-act="dl-del" data-id="${x.id}" title="${T("del")}">✕</button></span></li>`; } n=k==="ol"?n+1:0; const mk=k==="td"?`<input type="checkbox" data-act="dl-chk" data-id="${x.id}" ${x.c?"checked":""} aria-label="${T("done")}">`:`<span class="bul">${k==="ol"?n+".":"•"}</span>`;
      return `<li class="item blk k-${k==="td"?"td":k} ${k==="td"&&x.c?"done":""}" draggable="true" data-dl="${x.id}">${mk}<span class="t${fmC(x)}">${esc(x.t)}</span>
      <span class="acts"><button class="icon-btn" data-act="dl-del" data-id="${x.id}" title="${T("del")}">✕</button></span></li>`; }).join("")||`<li class="empty mini">${T("dl_empty")}</li>`}</ul>
    <form class="add" data-act="dl-add"><input type="text" id="add-dl" placeholder="${T("add_enter")}" autocomplete="off"></form></div>`; }
function noteHtml(id, txt){ if (!txt) return ""; const parts=String(txt).split(/(https?:\/\/[^\s，。、）)]+)/);
  const h=parts.map((x,i)=>{ if (i%2===0) return esc(x); let d=x; try{ d=new URL(x).hostname.replace(/^www\./,""); }catch(_){}
    return `<a class="nlink" href="${esc(safeUrl(x))}" target="_blank" rel="noopener" title="${esc(x)}">🔗 ${esc(d)}</a>`; }).join("");
  return `<small class="qk-sub nt${(S.noteOpen||new Set()).has(id)?" open":""}" data-note="${esc(id)}" title="${esc(T("note_tog"))}">${h}</small>`; }
document.addEventListener("click", e=>{ const n=e.target.closest?.("[data-note]"); if (!n || e.target.closest("a")) return;
  e.stopPropagation(); S.noteOpen=S.noteOpen||new Set(); const id=n.dataset.note; n.classList.toggle("open") ? S.noteOpen.add(id) : S.noteOpen.delete(id); }, true);
function viewHome(){
  const every = allTasks().sort((a,b)=>(a.done-b.done)||((a.due||"9999")<(b.due||"9999")?-1:(a.due||"9999")>(b.due||"9999")?1:0)||(a.createdAt||0)-(b.createdAt||0));
  const tasks = every.filter(t=>!t.k);
  const bl=bucketList(), ids=new Set(bl.map(b=>b.id)), home=bl[0].id;
  const cols = bl.map((B,bi)=>{ const bk=B.id;
    const mine=every.filter(t=>(ids.has(t.bucket)?t.bucket:home)===bk), open=tOrd(mine.filter(t=>!t.done)), done=mine.filter(t=>t.done), show=S.showDone[bk];
    const nums=olNums(open), moveBtns=t=>bl.filter(b=>b.id!==bk).map(b=>`<button class="icon-btn" data-act="task-move" data-id="${t.id}" data-to="${b.id}" title="${esc(T("move_to",bName(b)))}">${b.name?esc("→"+b.name.slice(0,2)):T("mv_"+b.id)}</button>`).join("");
    const li = (t,i) => t.k ? blkLi(t,{task:t.id},nums[i],`<span class="acts">${moveBtns(t)}<button class="icon-btn" data-act="task-del" data-id="${t.id}" title="${T("del")}">✕</button></span>`,`draggable="true" data-task="${t.id}"`) : `<li class="item ${t.done?"done":""}" draggable="true" data-task="${t.id}">
        <input type="checkbox" ${t.done?"checked":""} data-act="task-toggle" data-id="${t.id}" aria-label="${T("done")}">
        <span class="t${fmC(t)}">${esc(t.title)}${noteHtml(t.id, t.note)}</span>${dueBadge(t.due, t.time, qkU(t))}
        <span class="acts">${t.due&&!t.done?`<button class="icon-btn" data-act="split-open" data-id="${t.id}" title="${T("sp_btn")}">✂</button>`:""}
          ${bl.filter(b=>b.id!==bk).map(b=>`<button class="icon-btn" data-act="task-move" data-id="${t.id}" data-to="${b.id}" title="${esc(T("move_to",bName(b)))}">${b.name?esc("→"+b.name.slice(0,2)):T("mv_"+b.id)}</button>`).join("")}
          <button class="icon-btn" data-act="task-del" data-id="${t.id}" title="${T("del")}">✕</button>
        </span></li>`;
    return `<div class="col ${B.name?"custom":bk} ${bi?"wide":"narrow"}" data-bucket="${bk}">
      <div class="col-h"><span class="dot"></span><b>${B.name?esc(B.name):L("b_"+bk)}</b><span class="n">${open.filter(t=>!t.k).length}</span></div>
      <ul class="list">${open.map(li).join("") || `<li class="empty mini">${T("empty_col")}</li>`}</ul>
      <form class="add" data-act="task-add" data-bucket="${bk}">
        <input type="text" id="add-task-${bk}" placeholder="${T("add_enter")}" autocomplete="off">
        <input type="date" id="add-due-${bk}" title="${T("due_title")}">
      </form>
      ${done.length?`<button class="done-toggle" data-act="show-done" data-bucket="${bk}">${T("show_done",show,done.length)}</button>`:""}
      ${show?`<ul class="list">${done.map(li).join("")}</ul>`:""}
    </div>`;
  });
  // layout: the first (short) column sits next to 每日進度; every other column is a full-width banner whose items flow in columns
  const board=cols[0]+viewDailyCol()+cols.slice(1).join("");
  const dw=new Date().getDay(), hc=hbCfg(), week=viewWeek(), top=viewWeek.top||"";
  const P={
    ov:()=>`<section class="block" id="s-overview" data-hb="ov" data-lpm="hb:ov">${overview(tasks)}</section>`,
    today:()=>`<section class="block today-row ${top?"has-day":""}" id="s-today" data-hb="today">${top?`<div class="td-day">${top}</div>`:""}<div class="td-side">${viewDeadlineCard()}</div><div class="td-tl" data-lpm="hb:today">${viewTimeline()}</div></section>`,
    radar:()=>viewRadar(),
    grid:()=>viewWeekGrid(),
    tasks:()=>`<section class="block" id="s-tasks" data-hb="tasks">
      <div class="sec-h" data-lpm="hb:tasks"><h2>${L("sec_tasks")}</h2><span class="sub">${L("tasks_sub")}</span></div>
      <div class="board banners">${board}</div>
    </section>`,
    week:()=>week.replace('<section class="block" id="s-week">','<section class="block" id="s-week" data-hb="week">').replace('<div class="sec-h">','<div class="sec-h" data-lpm="hb:week">'),
    cal:()=>viewDoneCalendar(tasks).replace('<section class="block" id="s-cal">','<section class="block" id="s-cal" data-hb="cal">').replace('<div class="sec-h">','<div class="sec-h" data-lpm="hb:cal">'),
  };
  return `${sweepBar()}
    ${dw===0||dw===1?`<button class="wk-ready" data-act="wk-open">${T("wk_ready")}</button>`:""}
    ${S.showSettings?settingsPanel():""}
    ${S.split?splitDialog():""}
    ${hc.order.filter(k=>hbShown(k,hc)).map(k=>P[k]()).join("\n")}`;
}

/* unfinished items from the past 14 days, shown under today automatically */
/* items from earlier days that were checked off on this date: they stay on this date's card */
// items checked on their own card on 11/11 just before the card-date fix: count them on their own day
function doneDay(it, ds){ return (!it.dc && it.dn==="2026-11-11" && ds<it.dn && ds>="2026-11-10") ? ds : (it.dn||ds); }
function shownOn(it, date){ if (!it.d || it.k) return false; if (it.dc) return it.dc===date; return it.dn===date && it.dn<="2026-11-10"; } // items checked before dc existed keep the old rule
function doneOn(date){ const out=[];
  for (let i=14;i>=1;i--){ const ds=addDays(date,-i); if(!hasDay(ds)) continue; const d=day(ds);
    (d.items||[]).forEach(it=>{ if(shownOn(it,date)) out.push({date:ds, pi:-1, it, proj:null}); });
    (d.projects||[]).forEach((p,pi)=>p.items.forEach(it=>{ if(shownOn(it,date)) out.push({date:ds, pi, it, proj:p.name}); })); }
  return out; }
function carried(withDone){
  const t=today(), out=[];
  for (let i=14;i>=1;i--){ const ds=addDays(t,-i); if(!hasDay(ds)) continue; const d=day(ds);
    (d.items||[]).forEach(it=>{ if(!it.k && !it.dl && (!it.d || (withDone && it.dn===t))) out.push({date:ds, pi:-1, it, proj:null}); });
    (d.projects||[]).forEach((p,pi)=>p.items.forEach(it=>{ if(!it.k && !it.dl && (!it.d || (withDone && it.dn===t))) out.push({date:ds, pi, it, proj:p.name}); })); }
  return out;
}

function ovSpark(v){ const W=64,H=18, mx=Math.max(1,...v), X=i=>(i*(W-4)/(v.length-1)+2).toFixed(1), Y=x=>(H-2-(x/mx)*(H-4)).toFixed(1);
  return `<svg class="ov-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline class="ln" points="${v.map((x,i)=>X(i)+","+Y(x)).join(" ")}"/><circle cx="${X(v.length-1)}" cy="${Y(v[v.length-1])}" r="2"/></svg>`; }
function overview(tasks){
  const t=today(), ts=dayStats(day(t)), car=carried();
  const wk=Array.from({length:7},(_,i)=>addDays(mondayOf(new Date()),i));
  let wn=0, wk_=0; const per={}; pinned().forEach(p=>per[p]={n:0,k:0});
  wk.forEach(ds=>{ if(!hasDay(ds)) return; const d=day(ds), s=dayStats(d); wn+=s.n; wk_+=s.k; (d.projects||[]).forEach(p=>{ if(!per[p.name]) return; per[p.name].n+=p.items.filter(i=>!i.k).length; per[p.name].k+=p.items.filter(i=>i.d).length; }); });
  const open=tasks.filter(x=>!x.done);
  const overdue=open.filter(x=>x.due && tEnd(x)<t).length, soon=open.filter(x=>x.due && x.due>=t && (parse(x.due)-parse(t))/864e5<=3).length;
  const bar=(k,n)=>`<div class="progress"><i style="width:${n?k/n*100:0}%"></i></div>`;
  const tn=ts.n+car.length, tk=ts.k;
  const projStat=name=>{ let n=0,k=0; wk.forEach(ds=>{ if(!hasDay(ds)) return; (day(ds).projects||[]).forEach(p=>{ if(p.name!==name) return; n+=p.items.filter(i=>!i.k).length; k+=p.items.filter(i=>i.d).length; }); }); return {n,k}; };
  const trend={}, card=id=>{
    if (id==="today") return `<div class="ov ${tn&&tk===tn?"ok":""}" data-card="today"><div class="k">${L("ov_today")}</div><div class="v">${tk}<small>/${tn}</small>${trend.today}</div>${bar(tk,tn)}</div>`;
    if (id==="week") return `<div class="ov" data-card="week"><div class="k">${L("ov_week")}</div><div class="v">${wk_}<small>/${wn}</small>${trend.week}</div>${bar(wk_,wn)}</div>`;
    if (id==="due") return `<div class="ov ${overdue?"alert":""}" data-card="due"><div class="k">${L("ov_due")}</div><div class="v">${overdue}<small> / ${soon}</small></div></div>`;
    if (id==="carry") return `<div class="ov ${car.length?"alert":""}" data-card="carry"><div class="k">${L("ov_carry")}</div><div class="v">${car.length}<small>${T("unit_items")}</small></div></div>`;
    if (id.startsWith("proj:")){ const nm=id.slice(5), st=per[nm]||projStat(nm); return `<div class="ov" data-card="${esc(id)}"><div class="k">${esc(T("ov_proj",nm))}</div><div class="v">${st.k}<small>/${st.n}</small></div>${bar(st.k,st.n)}</div>`; }
    return ""; };
  const list=ovCards();
  // trends: done per day for the last 7 days, done per week for the last 8 weeks; compare with yesterday / last week at the same point
  const kOf=ds=>hasDay(ds)?dayStats(day(ds)).k:0, d7=Array.from({length:7},(_,i)=>kOf(addDays(t,i-6))), mon=mondayOf(new Date()), wi=daysBetween(mon,t);
  const wkK=(m,upto)=>{ let k=0; for (let i=0;i<=upto;i++) k+=kOf(addDays(m,i)); return k; }, w8=Array.from({length:8},(_,i)=>wkK(addDays(mon,(i-7)*7), i===7?wi:6)), lastSame=wkK(addDays(mon,-7),wi);
  const delta=(a,b,lbl)=>{ const d=a-b; return `<span class="ov-d ${d>0?"up":d<0?"down":""}" title="${esc(lbl)}">${d>0?"▲":d<0?"▼":"＝"}${d?Math.abs(d):""}</span>`; };
  trend.today=`${delta(d7[6],d7[5],T("ov_vs_yday",d7[5]))}${ovSpark(d7)}`; trend.week=`${delta(w8[7],lastSame,T("ov_vs_lw",lastSame))}${ovSpark(w8)}`;
  return `<div class="overview" data-row="ov">${list.map(card).join("") || `<p class="empty mini">${T("cm_row_empty")}</p>`}</div>`;
}


