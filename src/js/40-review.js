/* ---------- plan a big task backwards ---------- */
function splitDates(n, start, due){
  let last=addDays(due,-1); if (last<start) last=start;
  const D=daysBetween(start,last);
  return Array.from({length:n},(_,i)=> n===1 ? last : addDays(start, Math.round(i*D/(n-1))));
}
function splitDialog(){
  const sp=S.split, t=task(sp.id); if (!t) return "";
  const steps=sp.steps.split("\n").map(x=>x.trim()).filter(Boolean), ds=splitDates(steps.length, sp.start, t.due);
  return `<div class="dlg-back" data-act="split-cancel"></div><div class="dlg" role="dialog" aria-label="${esc(T("sp_title",t.title))}">
    <form data-act="split-go">
      <h3>${esc(T("sp_title",t.title))}</h3>
      <p class="sub">${T("sp_due",md(t.due))}</p>
      <label class="fl">${T("sp_steps")}<textarea id="sp-steps" rows="5" data-act="sp-steps">${esc(sp.steps)}</textarea></label>
      <label class="fl">${T("sp_start")}<input type="date" id="sp-start" value="${sp.start}" data-act="sp-start"></label>
      <div class="sp-prev"><small>${T("sp_preview")}</small>${steps.map((x,i)=>`<div><b>${md(ds[i])} ${dow(ds[i])}</b><span>${esc(x)}</span></div>`).join("")}</div>
      <div class="dlg-foot"><button type="button" class="ghost" data-act="split-cancel">${T("sp_cancel")}</button><button class="primary" type="submit">${T("sp_go")}</button></div>
    </form></div>`; }

/* ---------- weekly review ---------- */
/* 專案進度紀錄: what was written on day cards for each daily-list item (days/<d>.dlx or the ticked row) and each project section, newest first */
function progLog(days=60){ const out=new Map(), from=addDays(today(),-days), dp=dlProj(), L_=dlList(), add=(key,label,e)=>{ if (!out.has(key)) out.set(key,{key,label,rows:[]}); out.get(key).rows.push(e); };
  L_.forEach(x=>out.set("dl:"+x.id,{key:"dl:"+x.id,label:x.t,rows:[]}));
  Object.keys(S.days).filter(d=>d>=from && d<=today()).sort().reverse().forEach(d=>{ const dd=day(d), sec=(dd.projects||[]);
    L_.forEach(x=>{ const tick=(sec.find(p=>p.name===dp)?.items||[]).find(i=>i.dl===x.id), txt=(dd.dlx||{})[x.id] ?? tick?.t; if (txt==null) return;
      const base=x.t.trim(), v=txt.trim(); if (v===base) { if (tick) add("dl:"+x.id,x.t,{d, t:"", done:true}); return; }
      add("dl:"+x.id,x.t,{d, t:v.startsWith(base)?v.slice(base.length).trim():v, done:!!tick}); });
    sec.filter(p=>p.name!==dp).forEach(p=>(p.items||[]).forEach(it=>{ if (it.k || it.dl || !it.t || !it.d) return; add("p:"+p.name,p.name,{d:it.dn||d, t:it.t, done:true}); })); });
  return [...out.values()].filter(g=>g.rows.length).map(g=>({...g, rows:g.rows.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0)})); }
function progRows(g, max){ const r=max?g.rows.slice(0,max):g.rows; return `<ul class="pl-rows">${r.map(e=>`<li><span class="pl-d">${md(e.d)} ${dow(e.d)}</span><span class="pl-t">${e.t?esc(e.t):`<span class="muted">${T("pl_ticked")}</span>`}</span>${e.done?`<span class="pl-ok" title="${T("done")}">✓</span>`:""}</li>`).join("")}</ul>`; }
function viewProgLog(){ const G=progLog(); S.plOpen=S.plOpen||{};
  return `<div class="card pl"><div class="rc-h"><h3>${T("pl_title")}</h3><span class="sub">${T("pl_sub")}</span></div>
    ${G.length?`<div class="pl-grid">${G.map(g=>`<div class="pl-g" id="pl-${esc(g.key.replace(/[^\w-]/g,"_"))}"><b>${esc(g.label)}</b> <span class="cnt">${g.rows.length}</span>${progRows(g, S.plOpen[g.key]?0:5)}${g.rows.length>5?`<button class="ghost mini" data-act="pl-more" data-key="${esc(g.key)}">${S.plOpen[g.key]?T("vol_less"):T("vol_more",g.rows.length)}</button>`:""}</div>`).join("")}</div>`:`<p class="empty mini">${T("pl_empty")}</p>`}</div>`; }
function plOpenFor(key){ const g=progLog(365).find(x=>x.key===key), x=key.startsWith("dl:")&&dlList().find(i=>"dl:"+i.id===key); const d=document.createElement("div"); d.className="sk";
  d.innerHTML=`<div class="sk-box tr-box" role="dialog" aria-label="${T("pl_title")}"><div class="tr-h"><b>${esc(g?g.label:(x?x.t:""))}</b><span class="sub">${T("pl_title")}</span><button class="icon-btn" data-pl="close" title="${T("tr_close")}">✕</button></div><div class="sk-res pl">${g?progRows(g,0):`<p class="empty mini">${T("pl_none_one")}</p>`}</div></div>`;
  document.body.appendChild(d); const close=()=>d.remove(); d.addEventListener("pointerdown", e=>{ if (e.target===d) close(); }); d.querySelector("[data-pl=close]").addEventListener("click", close);
  document.addEventListener("keydown", function k(e){ if (e.key==="Escape"){ close(); document.removeEventListener("keydown",k); } }); }
function viewWeekReview(){
  const mon=S.wkRev, days7=Array.from({length:7},(_,i)=>addDays(mon,i)), sun=days7[6], t=today();
  const by=doneByDate(allTasks().filter(x=>!x.k));
  const doneN=days7.map(d=>(by[d]||[]).length), total=doneN.reduce((a,b)=>a+b,0), mx=Math.max(1,...doneN);
  let n=0,k=0; days7.forEach(d=>{ if(hasDay(d)){ const st=dayStats(day(d)); n+=st.n; k+=st.k; } });
  const gymDays=[...new Set(gymEntries().filter(e=>real(e) && e.date>=mon&&e.date<=sun).map(e=>e.date))];
  const moods=days7.map(d=>hasDay(d)?day(d).mood:0).filter(Boolean), mood=moods.length?(moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1):"–";
  const end=sun<t?sun:t, stuck=[];
  for (let i=0;i<30;i++){ const ds=addDays(end,-i); if (ds<addDays(mon,-21) || !hasDay(ds)) continue; const d=day(ds);
    (d.items||[]).forEach(it=>{ if(!it.k && !it.d) stuck.push({t:it.t, from:ds, age:daysBetween(ds,end), it:{date:ds,pi:-1,id:it.id}}); });
    (d.projects||[]).forEach((p,pi)=>p.items.forEach(it=>{ if(!it.k && !it.d) stuck.push({t:it.t, it:{date:ds,pi,id:it.id}, src:p.name, from:ds, age:daysBetween(ds,end)}); })); }
  allTasks().filter(x=>!x.k && !x.done && x.due && tEnd(x)<end).forEach(x=>stuck.push({t:x.title, task:x.id, src:T("src_board"), from:tEnd(x), age:daysBetween(tEnd(x),end)}));
  const top=stuck.filter(x=>x.age>=1).sort((a,b)=>b.age-a.age).slice(0,6);
  const rvs=days7.filter(hasDay).map(d=>({d, r:day(d).review||{}})).filter(o=>o.r.done||o.r.improve);
  const note=(hasDay(mon)?day(mon).weekNote:"")||"";
  return `<section class="block wk" id="s-wk">
    <div class="sec-h"><h2>${L("wk_title")}</h2><span class="sub">${T("wk_range",md(mon),md(sun))}</span><span class="sp"></span>
      <button class="ghost" data-act="wk-nav" data-n="-1" aria-label="←">←</button><button class="ghost" data-act="wk-nav" data-n="0">${T("wk_this")}</button><button class="ghost" data-act="wk-nav" data-n="1" aria-label="→">→</button></div>
    ${mon===mondayOf(new Date()) ? weekRecap(addDays(mon,-7), true) + `<h3 class="wk-sub">${T("wk_this_sub")}</h3>` : ""}
    <div class="stats wk-stats">
      <div class="stat"><div class="k">${T("wk_done")}</div><div class="v">${T("wk_items",total)}</div></div>
      <div class="stat"><div class="k">${T("wk_rate")}</div><div class="v">${n?Math.round(k/n*100)+"%":"–"}<small> ${k}/${n}</small></div></div>
      <div class="stat"><div class="k">${T("wk_gym")}</div><div class="v">${T("wk_days",gymDays.length)}</div></div>
      <div class="stat"><div class="k">${T("wk_mood")}</div><div class="v">${mood}</div></div>
    </div>
    <div class="wk-bars">${days7.map((d,i)=>`<div class="wb ${d===t?"today":""}"><i style="height:${doneN[i]/mx*100}%"></i><b>${doneN[i]||""}</b><span>${T("wd_mon_first")[i]}</span></div>`).join("")}</div>
    ${mon===mondayOf(new Date()) ? "" : weekRecap(mon, false)}
    <div class="wk-grid">
      <div class="card"><h3>${T("wk_stuck")}</h3>${top.length?`<ul class="list">${top.map(x=>`<li class="item"><span class="t"${x.task?` data-cmr="${esc(JSON.stringify({k:"task",id:x.task}))}"`:x.it?` data-cmr="${esc(JSON.stringify({k:"it",...x.it}))}"`:""}>${esc(x.t)}</span><span class="src">${esc(x.src||md(x.from))}</span><span class="carry-tag">${T("wk_stuck_age",x.age)}</span></li>`).join("")}</ul>`:`<p class="empty mini">${T("wk_none_stuck")}</p>`}</div>
      <div class="card"><h4>${T("wk_reviews")}</h4>${rvs.length?rvs.map(o=>`<button class="h" data-act="rv-open" data-date="${o.d}"><div class="d">${md(o.d)} ${dow(o.d)}</div>${o.r.done?`<div class="x">✓ ${esc(o.r.done.slice(0,80))}</div>`:""}${o.r.improve?`<div class="x imp">↻ ${esc(o.r.improve.slice(0,80))}</div>`:""}</button>`).join(""):`<p class="empty mini">${T("wk_no_review")}</p>`}</div>
    </div>
    ${viewProgLog()}
    <div class="field"><label for="wk-note">${T("wk_note")}</label><textarea id="wk-note" data-act="wk-note" data-mon="${mon}" placeholder="${T("wk_note_ph")}">${esc(note)}</textarea></div>
  </section>`; }

/* recap of one week: what Adam attended, finished, trained and spent. Read-only, built from existing records. */
function weekRecap(mon, isLast){
  const sun=addDays(mon,6), inR=d=>!!d && d>=mon && d<=sun, days7=Array.from({length:7},(_,i)=>addDays(mon,i));
  // activities: his own calendar marks, plus Google Calendar events when that is connected
  gcCover(mon, addDays(sun,1)); const evs=allEvents().filter(e=>inR(e.date)), gc=gcByDate(), acts=evs.map(e=>({d:e.date, t:e.title, kind:e.kind||"event", tm:""}));
  days7.forEach(d=>gcDedup(gc[d]||[], evs.filter(e=>e.date===d).map(e=>({t:e.title, kind:e.kind, gid:e.gcalId}))).filter(x=>x.kind!=="holiday").forEach(x=>acts.push({d, t:x.t, kind:"gc", tm:x.tm})));
  acts.sort((a,b)=>a.d.localeCompare(b.d) || (a.tm||"").localeCompare(b.tm||""));
  const icon=k=>k==="gc"?"📅":(MARK_ICON[k]||"★");
  // finished items, grouped by project (assignments), then To-do, then the task board
  const by=doneByDate(allTasks().filter(x=>!x.k)), grp={};
  days7.forEach(d=>(by[d]||[]).forEach(x=>(grp[x.src]=grp[x.src]||[]).push({t:x.t, d})));
  const gen=[T("src_todo"), T("src_board")], gks=Object.keys(grp).sort((a,b)=>(gen.indexOf(a)-gen.indexOf(b)) || (grp[b].length-grp[a].length));
  const doneN=gks.reduce((s,k)=>s+grp[k].length,0);
  // workouts: which routine on which day
  const rs=gymPlan().routines||[], exR={}; rs.forEach(r=>(r.groups||[]).forEach(g=>(g.ex||[]).forEach(x=>exR[x.id]=r.id)));
  const rname=e=>{ const id=rs.some(r=>r.id===e.routineId)?e.routineId:exR[e.exId]; return rs.find(r=>r.id===id)?.name||T("gcal_other"); };
  const ge=gymEntries().filter(e=>real(e) && inR(e.date)), gd={}; ge.forEach(e=>{ (gd[e.date]=gd[e.date]||new Set()).add(rname(e)); });
  const gdays=Object.keys(gd).sort();
  // spending
  const ent=[...new Set([mon.slice(0,7), sun.slice(0,7)])].flatMap(k=>month(k).entries||[]).filter(e=>inR(e.date)&&e.type!=="in");
  const out=ent.reduce((s,e)=>s+(+e.amount||0),0), cat={}; ent.forEach(e=>cat[e.cat||"–"]=(cat[e.cat||"–"]||0)+(+e.amount||0));
  const cats=Object.entries(cat).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const ai=(S.weekly||{})[mon], aiOn=!!(ai&&ai.tips&&ai.tips.length), tips=weekTips(mon);
  return `<div class="card wk-recap"><div class="rc-h"><h3>${L(isLast?"rc_last":"rc_this")}</h3><span class="sub">${T("wk_range",md(mon),md(sun))}</span></div>
    ${aiOn?`<div class="rc-ai"><h4>${T("ai_title")}<small>${ai.at?T("ai_at", md(ymd(new Date(ai.at)))):""}</small></h4><ol>${ai.tips.map(x=>`<li>${esc(x)}</li>`).join("")}</ol></div>`:""}
    <div class="rc-row">
      <div class="rc-box"><h4>${T("rc_acts")}<small>${acts.length||""}</small></h4>${acts.length?`<ul class="list">${acts.map(a=>`<li class="item"><span class="rc-d">${md(a.d)} ${dow(a.d)}</span><span class="mark ${a.kind}" title="${esc(a.kind==="gc"?T("gc_title"):markLabel(a.kind))}">${icon(a.kind)}</span><span class="t">${a.tm?`<small class="sub">${a.tm}</small> `:""}${esc(a.t)}</span></li>`).join("")}</ul>`:`<p class="empty mini">${T("rc_no_acts")}</p>`}</div>
      <div class="rc-box"><h4>${T("rc_gym")}</h4>${gdays.length?`<p class="rc-line">${T("rc_gym_sum",gdays.length,ge.length)}</p><ul class="list">${gdays.map(d=>`<li class="item"><span class="rc-d">${md(d)} ${dow(d)}</span><span class="t">${esc([...gd[d]].join("、"))}</span></li>`).join("")}</ul>`:`<p class="empty mini">${T("rc_no_gym")}</p>`}</div>
      <div class="rc-box"><h4>${T("rc_money")}</h4>${ent.length?`<p class="rc-line">${T("rc_money_sum",money(out),ent.length)}</p><ul class="list">${cats.map(([c,v])=>`<li class="item"><span class="t">${esc(c)}</span><span class="src">${money(v)}</span></li>`).join("")}</ul>`:`<p class="empty mini">${T("rc_no_money")}</p>`}</div>
    </div>
    <div class="rc-done"><h4>${T("rc_done")}<small>${doneN?T("wk_items",doneN):""}</small></h4>${gks.length?`<div class="rc-cols">${gks.map(k=>`<div class="rc-grp"><b>${esc(k)}<small>${grp[k].length}</small></b><ul class="list">${grp[k].map(x=>`<li class="item"><span class="rc-d">${md(x.d)}</span><span class="t">✓ ${esc(x.t)}</span></li>`).join("")}</ul></div>`).join("")}</div>`:`<p class="empty mini">${T("rc_no_done")}</p>`}</div>
    <div class="rc-tips"><h4>${T(aiOn?"tip_title2":"tip_title")}</h4><ul>${tips.map(x=>`<li>${x}</li>`).join("")}</ul><p class="sub">${T("tip_how")}</p></div>
    </div>`; }
/* suggestions for next week, from patterns in that week's records (rule-based; no AI service, nothing leaves the app) */
function weekTips(mon){
  const sun=addDays(mon,6), days7=Array.from({length:7},(_,i)=>addDays(mon,i)), W=d=>dow(d), q=x=>`「${esc(x)}」`, tips=[];
  const st=days7.map(d=>{ const s=hasDay(d)?dayStats(day(d)):{n:0,k:0}; return {d, n:s.n, k:s.k, r:s.n?s.k/s.n:null, mood:hasDay(d)?day(d).mood||0:0}; });
  const busy=busyDays(), work=st.filter(x=>!busy[x.d]), tot=st.reduce((a,x)=>a+x.n,0), totK=st.reduce((a,x)=>a+x.k,0), avg=tot/7, wr=tot?totK/tot:null;
  // 1. a day that was packed and mostly unfinished → move some to the lightest day
  const over=work.filter(x=>x.n>=4 && x.r<0.6).sort((a,b)=>a.r-b.r)[0];
  const light=work.filter(x=>!over||x.d!==over.d).sort((a,b)=>a.n-b.n)[0];
  if (over) tips.push(T("tip_over", W(over.d), over.n, over.k, light?W(light.d):""));
  else { const mx=[...work].sort((a,b)=>b.n-a.n)[0]; if (mx && mx.n>=5 && mx.n>=avg*2 && light) tips.push(T("tip_uneven", W(mx.d), mx.n, W(light.d), light.n)); }
  // 2. the day after an all-day event went badly → leave slack around those
  Object.keys(busy).filter(d=>d>=mon&&d<=sun).forEach(d=>{ const nx=st.find(x=>x.d===addDays(d,1)); if (nx && nx.n>=2 && wr!=null && nx.r < wr-0.2) tips.push(T("tip_busy", W(d), busy[d][0].title, W(nx.d), Math.round(nx.r*100))); });
  // 3. something that kept reappearing unfinished → split it
  const seen={}; days7.forEach(d=>{ if(!hasDay(d)) return; const dd=day(d); [...(dd.items||[]), ...(dd.projects||[]).flatMap(p=>p.items)].forEach(it=>{ if(!it.k && !it.d && it.t) (seen[it.t]=seen[it.t]||new Set()).add(d); }); });
  const rep=Object.entries(seen).filter(([,v])=>v.size>=3).sort((a,b)=>b[1].size-a[1].size)[0];
  if (rep) tips.push(T("tip_stuck", q(rep[0]), rep[1].size));
  const od=allTasks().filter(x=>!x.k && !x.done && x.due && x.due<=sun && x.due>=addDays(mon,-14)).sort((a,b)=>a.due.localeCompare(b.due))[0];
  if (od) tips.push(T("tip_overdue", q(od.title), md(od.due)));
  // 4. workouts missed against the program
  const pg=program(); if (pg){ const plan=days7.filter(d=>progList(pg,d).length), did=new Set(gymEntries().filter(e=>real(e) && e.date>=mon&&e.date<=sun).map(e=>e.date));
    const miss=plan.filter(d=>!did.has(d)); if (plan.length && miss.length) tips.push(T("tip_gym", did.size, plan.length, miss.map(W).join("、"))); }
  // 5. mood dipped on the heaviest day
  const md_=st.filter(x=>x.mood), low=[...md_].sort((a,b)=>a.mood-b.mood)[0];
  if (low && low.mood<=2 && low.n>avg && low.n>=3) tips.push(T("tip_mood", W(low.d), low.n));
  // 6. deadlines in the week after → start back-planning now
  const nx=allEvents().filter(e=>e.kind==="deadline" && e.date>sun && e.date<=addDays(sun,7)).sort((a,b)=>a.date.localeCompare(b.date));
  nx.slice(0,2).forEach(e=>tips.push(T("tip_deadline", q(e.title), md(e.date)+" "+W(e.date))));
  // 7. spending jumped
  const spent=(a,b)=>[...new Set([a.slice(0,7), b.slice(0,7)])].flatMap(k=>month(k).entries||[]).filter(e=>e.date>=a&&e.date<=b&&e.type!=="in").reduce((x,e)=>x+(+e.amount||0),0);
  const sNow=spent(mon,sun), sPrev=spent(addDays(mon,-7),addDays(mon,-1)); if (sPrev>0 && sNow>sPrev*1.5 && sNow-sPrev>=1000) tips.push(T("tip_spend", money(sNow), Math.round((sNow/sPrev-1)*100)));
  // 7b. a day with little free time (classes + events) but a long list
  if (classList().length){ const tight=st.filter(x=>x.n>=4).map(x=>{ const w=dayWin(), s0=toMin(w.s), e0=toMin(w.e); if (s0==null||e0==null) return null;
      const iv=[...classesOn(x.d).map(c=>[toMin(c.s),toMin(c.e)]), ...gcTimedOn(x.d)].map(([a,b])=>[Math.max(a,s0),Math.min(b,e0)]).filter(([a,b])=>b>a).sort((p,q)=>p[0]-q[0]);
      let busyM=0, cur=null; for (const [a,b] of iv){ if (!cur||a>cur[1]){ if (cur) busyM+=cur[1]-cur[0]; cur=[a,b]; } else cur[1]=Math.max(cur[1],b); } if (cur) busyM+=cur[1]-cur[0];
      return {...x, free:e0-s0-busyM}; }).filter(x=>x && x.free<180).sort((a,b)=>a.free-b.free)[0];
    if (tight) tips.push(T("tip_tight", W(tight.d), hrs(tight.free), tight.n)); }
  // 7c. TOEIC plan days done this week
  if (tcCfg()){ let a=0,b=0; days7.forEach(d=>{ if (d>=today() || !tcTask(d)) return; b++; const it=tcItem(d); if (it&&it.d) a++; }); if (b) tips.push(T("tip_toeic",a,b)); }
  if (jpCfg()){ let a=0,b=0; days7.forEach(d=>{ if (d>=today() || !jpTask(d)) return; b++; const it=jpItem(d); if (it&&it.d) a++; }); if (b) tips.push(T("tip_jp",a,b)); }
  // 8. few daily reviews
  const rv=days7.filter(d=>hasDay(d)&&((day(d).review||{}).done||(day(d).review||{}).improve)).length; if (tot && rv<3) tips.push(T("tip_review", rv));
  if (!tips.length) tips.push(tot ? T("tip_good", Math.round(wr*100)) : T("tip_empty"));
  return tips.slice(0,6); }

/* text format chosen from the right-click menu: x.fm={b,i,u,c} */
const FM_COLORS=["gray","brown","orange","yellow","green","blue","purple","pink","red"];
function fmC(x){ const f=x&&x.fm; if (!f) return ""; return (f.b?" fm-b":"")+(f.i?" fm-i":"")+(f.u?" fm-u":"")+(f.c&&FM_COLORS.includes(f.c)?" fc-"+f.c:""); }
function fmGet(r){ return (r.k==="task"?task(r.id):r.k==="dl"?dlList().find(x=>x.id===r.id):itFind(r))?.fm||{}; }
function fmSet(r, key, val){ const nf=x=>{ const f={...(x.fm||{})}; if (key==="c") { if (val && f.c!==val) f.c=val; else delete f.c; } else if (f[key]) delete f[key]; else f[key]=1; const y={...x}; if (Object.keys(f).length) y.fm=f; else delete y.fm; return y; };
  if (r.k==="task"){ const t=task(r.id); if (t) save("tasks/"+t.id,nf(t),50); }
  else if (r.k==="dl") dlSave(dlList().map(x=>x.id===r.id?nf(x):x));
  else itEdit(r,(L_,i)=>{ L_[i]=nf(L_[i]); }); }
function fmBar(r){ const f=fmGet(r), d=`data-fr="${esc(JSON.stringify(r))}"`, b=(k,l,t)=>`<button role="menuitem" class="fm-btn ${f[k]?"on":""}" data-act="fmt" data-f="${k}" ${d} title="${t}" aria-pressed="${!!f[k]}">${l}</button>`;
  return `<div class="ctx-h">${T("fm_h")}</div><div class="fm-bar">${b("b","<b>B</b>",T("fm_b"))}${b("i","<i>I</i>",T("fm_i"))}${b("u","<u>U</u>",T("fm_u"))}</div>
    <div class="fm-bar fm-cols"><button role="menuitem" class="fm-sw ${!f.c?"on":""}" data-act="fmt" data-f="c" data-v="" ${d} title="${T("fm_c0")}" aria-label="${T("fm_c0")}">A</button>${FM_COLORS.map(c=>`<button role="menuitem" class="fm-sw fc-${c} ${f.c===c?"on":""}" data-act="fmt" data-f="c" data-v="${c}" ${d} title="${T("fm_"+c)}" aria-label="${T("fm_"+c)}">A</button>`).join("")}</div><div class="ctx-sep"></div>`; }
/* list blocks (bulleted / numbered / toggle) shared by day cards and the task board */
function blkLi(x, ref, n, acts, extra=""){
  const txt=esc(x.t ?? x.title ?? ""), data=`data-blk="${esc(JSON.stringify(ref))}"`;
  if (x.k==="hr") return `<li class="item blk k-hr" ${data} ${extra}><hr>${acts}</li>`;
  if (x.k==="tg") return `<li class="item blk k-tg" ${data} ${extra}><details ${x.o?"open":""} data-tg><summary><span class="tw">▸</span><span class="t${fmC(x)}">${txt}</span>${acts}</summary>
      <ul class="tg-kids">${(x.kids||[]).map(c=>`<li><span class="t">${esc(c.t)}</span><button class="icon-btn" data-act="kid-del" data-kid="${c.id}" title="${T("del")}">✕</button></li>`).join("")}</ul>
      <form class="add tg-add" data-act="kid-add"><input type="text" id="kid-${x.id}" placeholder="${T("sl_kid_ph")}" autocomplete="off"></form></details></li>`;
  if (x.k==="tb"){ const rows=x.rows&&x.rows.length?x.rows:[{id:"r0",c:["","",""]}];
    return `<li class="item blk k-tb" ${data} ${extra}><div class="tb-h">${txt?`<b class="t${fmC(x)}">${txt}</b>`:`<span class="t"></span>`}${acts}</div>
      <div class="tb-wrap"><table class="utb"><tbody>${rows.map((r,ri)=>`<tr>${r.c.map((v,ci)=>`<${ri?"td":"th"}><input class="tb-cell" id="tb-${x.id}-${r.id}-${ci}" value="${esc(v)}" data-ri="${ri}" data-ci="${ci}" autocomplete="off" aria-label="${ri+1}-${ci+1}"></${ri?"td":"th"}>`).join("")}<td class="tb-x">${rows.length>1?`<button class="icon-btn" data-act="tb-delrow" data-ri="${ri}" title="${T("tb_delrow")}">✕</button>`:""}</td></tr>`).join("")}</tbody></table></div>
      <div class="tb-tools"><button class="ghost mini" data-act="tb-addrow">${T("tb_row")}</button><button class="ghost mini" data-act="tb-addcol">${T("tb_col")}</button>${rows[0].c.length>1?`<button class="ghost mini" data-act="tb-delcol">${T("tb_delcol")}</button>`:""}</div></li>`; }
  return `<li class="item blk k-${x.k}" ${data} ${extra}><span class="bul">${x.k==="ol"?n+".":"•"}</span><span class="t${fmC(x)}">${txt}</span>${acts}</li>`;
}
function newRows(){ return [0,1,2].map(()=>({id:uid(), c:["","",""]})); }
function olNums(list){ let n=0; return list.map(x=>x.k==="ol"?++n:(n=0,0)); }
function blkEdit(ref, fn, quiet){
  if (ref.task){ const t=clone(task(ref.task)); if(!t) return; fn(t); save("tasks/"+t.id,t,200); }
  else { const x=dayCopy(ref.date), it=listOf(x,+ref.pi).find(i=>i.id===ref.id); if(!it) return; fn(it); save("days/"+x.date,x,200); }
  if (!quiet) render(); }
document.addEventListener("change", e=>{ const c=e.target; if (!c.classList || !c.classList.contains("tb-cell")) return; const ref=blkRef(c); if(!ref) return;
  const ri=+c.dataset.ri, ci=+c.dataset.ci, v=c.value; blkEdit(ref, x=>{ if (x.rows?.[ri]) x.rows[ri].c[ci]=v; }, true); });
/* right-click → edit: the item's text becomes editable in place; Enter or clicking away saves, Esc cancels */
function startInlineEdit(el, ref){
  const old=el.textContent, dl=el.closest("[draggable=true]"); if (dl) dl.draggable=false; el.contentEditable="plaintext-only"; el.classList.add("inline-edit"); el.focus();
  const r=document.createRange(); r.selectNodeContents(el); const sel=getSelection(); sel.removeAllRanges(); sel.addRange(r);
  let done=false;
  const finish=(keep)=>{ if (done) return; done=true; el.removeAttribute("contenteditable"); el.classList.remove("inline-edit"); if (dl) dl.draggable=true;
    el.removeEventListener("keydown",kd); el.removeEventListener("blur",bl);
    const v=el.textContent.replace(/\s+/g," ").trim();
    if (!keep || !v || v===old){ el.textContent=old; setTimeout(()=>{ if(!isTyping()) render(); },0); return; }
    if (ref.dlDay){ dlDaySet(ref.dlDay, ref.dl, v); }
    else if (ref.dl){ dlSave(dlList().map(x=>x.id===ref.dl?{...x,t:v}:x)); }
    else if (ref.task){ const t=task(ref.task); if (t) save("tasks/"+t.id,{...t,title:v},50); }
    else { const d=dayCopy(ref.date), it=listOf(d,+ref.pi).find(i=>i.id===ref.id); if (it){ it.t=v; save("days/"+d.date,d,100); } }
    toast(T("edit_done")); setTimeout(()=>{ if(!isTyping()) render(); },0); };
  const kd=e=>{ if (e.isComposing) return; if (e.key==="Enter"){ e.preventDefault(); finish(true); } else if (e.key==="Escape"){ e.preventDefault(); finish(false); } };
  const bl=()=>finish(true);
  el.addEventListener("keydown",kd); el.addEventListener("blur",bl);
}
function blkRef(el){ const r=el.closest("[data-blk]"); try{ return r?JSON.parse(r.dataset.blk):null; }catch(_){ return null; } }
document.addEventListener("toggle", e=>{ const d=e.target; if (!d.matches || !d.matches("details[data-tg]")) return; const ref=blkRef(d); if(!ref) return;
  const cur = ref.task ? task(ref.task) : listOf(day(ref.date),+ref.pi)?.find(i=>i.id===ref.id); if (!cur || !!cur.o===d.open) return;
  blkEdit(ref, x=>{ x.o=d.open; }); }, true);
/* open/closed state of sections that only show up virtually (pinned / daily list), per device; real sections keep theirs in days/<d>.projects[].open */
function projOpenAll(){ try{ return JSON.parse(localStorage.getItem("home.projOpen")||"{}"); }catch(_){ return {}; } }
function projOpenGet(date,name){ const v=projOpenAll()[date+"|"+name]; return typeof v==="boolean" ? v : null; }
function projOpenSet(date,name,open){ const o=projOpenAll(), lim=addDays(today(),-14); Object.keys(o).forEach(k=>{ if (k.slice(0,10)<lim) delete o[k]; }); o[date+"|"+name]=open; try{ localStorage.setItem("home.projOpen", JSON.stringify(o)); }catch(_){} }
function viewWeek(){
  const busy=busyDays(), days0=dayCards(), days=days0.filter(d=>!busy[d]);
  { let last=days0[days0.length-1]; for (let g=0; days.length<days0.length && g<60; g++){ last=addDays(last,1); if (!busy[last]) days.push(last); } }
  const busyUp=Object.keys(busy).filter(d=>d>=addDays(today(),-1)).sort();
  const busyCol=`<div class="day busy-col"><div class="day-h"><b>${T("busy_title")}</b></div>
    <p class="sub">${T("busy_sub")}</p>
    <form class="busy-form" data-act="busy-add"><input type="date" name="date" value="${addDays(today(),1)}" aria-label="${T("m_date")}"><input type="text" name="title" placeholder="${T("busy_ph")}" autocomplete="off" required><button class="primary" type="submit">${T("busy_add")}</button></form>
    ${busyUp.length?`<ul class="list busy-list">${busyUp.flatMap(d=>busy[d].map(e=>`<li class="item"><span class="mark busy">◆</span><span class="t"><b>${md(d)} ${dow(d)}</b> <span data-cmr="${esc(JSON.stringify({k:"ev",id:e.id}))}">${esc(e.title)}</span></span><span class="acts"><button class="icon-btn" data-act="ev-del" data-id="${e.id}" title="${T("busy_del")}" aria-label="${T("busy_del")}">✕</button></span></li>`)).join("")}</ul>`:""}
  </div>`;
  const projOpts=settings().projects, pins=pinned(), t=today();
  const hc=hbCfg(), topOn=S.tab==="home" && hc.top && hbShown("today",hc) && !busy[t];
  const car=(days.includes(t)||topOn) ? carried(true) : [];
  const delBtn=(it,date,pi)=>`<span class="acts"><button class="icon-btn" data-act="it-del" data-date="${date}" data-pi="${pi}" data-id="${it.id}" title="${T("del")}">✕</button></span>`;
  const itemLi=(it,date,pi,tag,n)=> ["ul","ol","tg","tb"].includes(it.k) ? blkLi(it,{date,pi:String(pi),id:it.id},n,delBtn(it,date,pi)) : it.k ? `<li class="item blk k-${it.k}">${it.k==="hr"?`<hr>`:`<span class="t">${esc(it.t)}</span>`}
      <span class="acts"><button class="icon-btn" data-act="it-del" data-date="${date}" data-pi="${pi}" data-id="${it.id}" title="${T("del")}">✕</button></span></li>` : `<li class="item ${it.d?"done":""}" data-lp="${esc(JSON.stringify({date,pi,id:it.id}))}">
      <input type="checkbox" ${it.d?"checked":""} data-act="it-toggle" data-date="${date}" data-pi="${pi}" data-id="${it.id}" aria-label="${T("done")}">
      <span class="t${fmC(it)}">${it.pp&&paper(it.pp)?esc("📖 "+paper(it.pp).title):esc(it.t)}${ppDay(it)}</span>${tag?`<span class="carry-tag" title="${esc(T("carry_from",date))}">${md(date)}</span>`:""}
      <span class="acts"><button class="icon-btn" data-act="it-del" data-date="${date}" data-pi="${pi}" data-id="${it.id}" title="${T("del")}">✕</button></span></li>`;
  const addForm=(date,name)=>`<form class="add" data-act="it-add" data-date="${date}" ${name?`data-proj="${esc(name)}"`:""}><input type="text" id="add-${date}-${name?hash(name):"_"}" placeholder="${T("todo_ph")}" autocomplete="off"></form>`;
  const card=date=>{
    const d=day(date), td=date===t, myCar=[...(td?car.filter(c=>!c.it.d):[]), ...(date<=t?doneOn(date):[])];
    const secs=(d.projects||[]).map((p,pi)=>({name:p.name,pi,p}));
    const names=new Set(secs.map(s=>s.name));
    if (date>=t) pins.forEach(n=>{ if(!names.has(n)){ names.add(n); secs.push({name:n,pi:null}); } });
    const dls=date>=t?dlList().filter(x=>x.k!=="hr"):[]; if (dls.length && !names.has(dlProj())){ names.add(dlProj()); secs.push({name:dlProj(),pi:null}); }
    myCar.forEach(c=>{ if(c.proj && !names.has(c.proj)){ names.add(c.proj); secs.push({name:c.proj,pi:null}); } });
    const projs=secs.map(s=>{
      const own=s.p?s.p.items:[], extra=myCar.filter(c=>c.proj===s.name), vdl=s.name===dlProj()?dls.filter(x=>!own.some(i=>i.dl===x.id)):[];
      const n=own.filter(i=>!i.k).length+extra.length+vdl.length, k=own.filter(i=>i.d).length+extra.filter(c=>c.it.d).length;
      const vo=projOpenGet(date,s.name), open=s.p ? s.p.open!==false : vo!=null ? vo : (date===t || extra.length>0);
      return `<details class="proj ${s.p?"":"virtual"}" ${open?"open":""} data-date="${date}" ${s.p?`data-pi="${s.pi}"`:""}>
        <summary data-name="${esc(s.name)}">${esc(T("prog",s.name))} <span class="cnt">${k}/${n}</span>${s.p?`<button class="icon-btn" data-act="proj-del" data-date="${date}" data-pi="${s.pi}" title="${T("remove_block")}">✕</button>`:""}</summary>
        <div class="inner">${n?`<div class="progress"><i style="width:${k/n*100}%"></i></div>`:""}<ul class="list">${extra.map(c=>itemLi(c.it,c.date,c.pi,true)).join("")}${(nn=>own.map((it,i)=>itemLi(it,date,s.pi,false,nn[i])).join(""))(olNums(own))}${vdl.map(x=>`<li class="item dl-v${(d.dlx||{})[x.id]!=null?" dl-own":""}" data-dlv="${x.id}"><input type="checkbox" data-act="dl-toggle" data-date="${date}" data-id="${x.id}" aria-label="${T("done")}"><span class="t${fmC(x)}" data-dlday="${date}" title="${esc(T("dl_day_tip"))}">${esc(dlText(date,x.id))}</span><span class="dl-tag" title="${esc(T("dl_title"))}">↻</span></li>`).join("")}</ul>${addForm(date,s.name)}</div>
      </details>`;
    }).join("");
    const topCar=myCar.filter(c=>!c.proj);
    return `<div class="day ${td?"today":""}" data-day="${date}">
      <div class="day-h"><b>${md(date)}</b><span>${dow(date)}</span>${td?`<span class="badge">${L("today_badge")}</span>`:""}${dayFreeBadge(date)}</div>
      ${dayClassChips(date)}<div class="day-body" data-keep-y="${date}"><ul class="list">${topCar.map(c=>itemLi(c.it,c.date,-1,true)).join("")}${(own=>(d.items||[]).filter(i=>(i.tc||i.sp||i.jp||i.cf||i.cr||i.nb)&&!own.has(i.id)).map(it=>itemLi(it,date,-1,false)).join(""))(sgOwns(date))}${nbVirtualLi(date)}${studyRows(date)}${(own=>(nn=>own.map((it,i)=>itemLi(it,date,-1,false,nn[i])).join(""))(olNums(own)))((d.items||[]).filter(i=>!i.tc&&!i.sp&&!i.jp&&!i.cf&&!i.cr&&!i.nb))}</ul>${addForm(date)}
      ${projs}</div>
      <div class="day-foot">
        <select data-act="proj-add" data-date="${date}" aria-label="${T("add_proj")}"><option value="">${T("add_proj")}</option>${projOpts.filter(p=>!names.has(p)).map(p=>`<option>${esc(p)}</option>`).join("")}<option value="__new">${T("new_proj")}</option></select>

      </div>
    </div>`;
  };
  viewWeek.top = topOn ? card(t) : "";
  const dayCols=days.filter(d=>!(topOn && d===t)).map(card).join("");
  return `<section class="block" id="s-week">
      <div class="sec-h"><h2>${L("week_title", md(days[0]), md(days[days.length-1]))}</h2><span class="sp"></span>
        <button class="ghost" data-act="days" data-n="-1" aria-label="${T("prev_day")}">←</button><button class="ghost" data-act="days" data-n="0">${T("today")}</button><button class="ghost" data-act="days" data-n="1" aria-label="${T("next_day")}">→</button></div>
      ${viewLoadStrip()}
      ${car.some(c=>!c.it.d)?`<p class="sub" style="margin:-4px 0 10px">${L("carry_note")}</p>`:""}
      <div class="week with-busy" data-keep-scroll="week" tabindex="0">${busyCol}${dayCols}</div>
    </section>`;
}


/* everything finished, keyed by the date it was checked off. Each entry knows how to move itself. */
function doneByDate(tasks){
  const by={}; const push=(ds,x)=>(by[ds]=by[ds]||[]).push(x);
  allDayKeys().forEach(ds=>{ const d=day(ds);
    (d.items||[]).forEach(it=>{ if(it.d) push(doneDay(it,ds), {t:it.t, src:T("src_todo"), drag:{k:"dd",date:ds,pi:-1,id:it.id}}); });
    (d.projects||[]).forEach((p,pi)=>p.items.forEach(it=>{ if(it.d) push(doneDay(it,ds), {t:it.t, src:p.name, drag:{k:"dd",date:ds,pi,id:it.id}}); })); });
  tasks.forEach(x=>{ if(!x.done) return; const ds = x.doneAt ? ymd(new Date(x.doneAt)) : x.due; if (ds) push(ds, {t:x.title, src:T("src_board"), drag:{k:"dt",id:x.id}}); });
  return by;
}
/* deadlines and key events that Adam marks himself (right-click a date) */
function marksByDate(tasks){
  const by={}; const push=(ds,x)=>(by[ds]=by[ds]||[]).push(x);
  allEvents().forEach(e=>push(e.date, {t:e.title, kind:e.kind, id:e.id, gid:e.gcalId, drag:{k:"ev",id:e.id}}));
  (tasks||[]).forEach(x=>{ if (!x.cal || !x.due || x.done) return; const u=qkU(x);
    if (!u) return push(x.due, {t:(x.time?x.time+" ":"")+x.title, kind:x.qk?"event":"deadline", task:x.id});
    // a span shows on every day: first day with the time, later days numbered
    const n=daysBetween(x.due,u)+1; for (let i=0;i<n;i++){ const ds=addDays(x.due,i); push(ds, {t:(i===0&&x.time?x.time+" ":"")+x.title+` (${i+1}/${n})`, kind:x.qk?"event":"deadline", task:x.id}); } });
  return by;
}
const dragAttr = d => `draggable="true" data-drag="${esc(JSON.stringify(d))}"`;
