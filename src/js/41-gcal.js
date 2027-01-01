/* ---------- Google Calendar (read; optional write when marking) ---------- */
const GC="Google Calendar", GC_CALS=[{id:null, kind:"own"}, {id:"zh-tw.taiwan#holiday@group.v.calendar.google.com", kind:"holiday"}];
const G={mcp:undefined, range:null, unsub:[], data:{}, err:null, busy:false};
async function gcMcp(){ if (!(window.claude&&window.claude.use)) return null; /* not signed in yet: ask again later */ if (G.mcp===undefined){ try{ G.mcp = await window.claude?.use?.("mcp") || null; }catch(e){ G.mcp=null; } } return G.mcp; }
function gcEvDates(ev){ const s=ev.start||{}, e=ev.end||{};
  if (s.date){ const out=[]; let d=s.date; const end=e.date||addDays(s.date,1); for(let i=0;i<62 && d<end;i++){ out.push(d); d=addDays(d,1); } return out; }
  if (s.dateTime) return [ymd(new Date(s.dateTime))]; return []; }
function gcByDate(){ const by={};
  for (const [k,list] of Object.entries(G.data)) for (const ev of list){ if(ev.status==="cancelled") continue;
    const tm = ev.start?.dateTime ? new Date(ev.start.dateTime).toTimeString().slice(0,5) : "";
    for (const d of gcEvDates(ev)) (by[d]=by[d]||[]).push({id:ev.id, t:ev.summary||T("gc_untitled"), tm, link:ev.htmlLink, kind:k.startsWith("holiday")?"holiday":"own"}); }
  for (const k in by) by[k].sort((a,b)=>(a.kind==="holiday"?-1:0)-(b.kind==="holiday"?-1:0) || a.tm.localeCompare(b.tm));
  return by; }
function gcErrKind(e){ const c=e&&e.code; if (c==="api_off") return "api"; return ["needs_reauth","server_not_connected","selection_required","server_not_found"].includes(c)?"conn" : c==="approval_required"||c==="not_in_manifest"||c==="consent_required"?"perm" : ["not_granted","capability_disabled","capability_removed"].includes(c)?"off" : "fail"; }
async function gcWatch(from, to){
  const key=from+"|"+to; if (G.range===key) return; G.range=key;
  const m=await gcMcp(); if (!m){ if (G.range===key) G.range=null; return; } if (G.range!==key) return;
  G.unsub.forEach(u=>{ try{u();}catch(_){} }); G.unsub=[]; G.data={};
  GC_CALS.forEach(c=>{ const input={startTime:from+"T00:00:00", endTime:to+"T00:00:00", pageSize:250, orderBy:"startTime"}; if(c.id) input.calendarId=c.id;
    const k=c.kind+":"+(c.id||"primary");
    G.unsub.push(m.watchTool(GC,"list_events",input, ev=>{
      if (ev.type==="data"){ G.data[k]=(ev.result.payload&&ev.result.payload.events)||[]; G.err=null; if (c.kind==="own") gcSyncSoon(); }
      else { const kd=gcErrKind(ev.error); if (kd!=="fail") delete G.data[k]; if (c.kind==="own" || kd!=="fail") G.err=kd; }
      softRender(); }, {refetchInterval:300000, cache:{staleTime:60000, gcTime:3600000}})); });
}
async function gcAllow(){ const m=await gcMcp(); if(!m) return; G.busy=true; render();
  try{ if (m.connect) await m.connect(); await m.callTool(GC,"list_events",{pageSize:1}); G.err=null; const r=G.range; G.range=null; if (r){ const [a,b]=r.split("|"); await gcWatch(a,b); } toast(T("gc_on")); gcSyncSoon(); }
  catch(e){ G.err=gcErrKind(e); if (G.err==="fail") toast(T("gc_fail")); } G.busy=false; render(); }
/* make sure the Google events of [from, to) are loaded (the month calendar or the weekly recap) */
function gcCover(from, to){ const r=G.range&&G.range.split("|"); if (!r || from<r[0] || to>r[1]) gcWatch(from, to); }
/* HOME marks (★ ◆ ⚑) are copied to Google Calendar, so they show on the phone's calendar too.
   Each event remembers its Google id and what was sent (gcalSig); a change of date or title updates it, a delete deletes it. */
function gcQ(k, fn){ try{ const q=JSON.parse(localStorage.getItem(k)||"[]"); if(!fn) return q; const n=fn(q).slice(-300); localStorage.setItem(k, JSON.stringify(n)); return n; }catch(_){ return []; } }
let gcSyncT=null; function gcSyncSoon(){ clearTimeout(gcSyncT); gcSyncT=setTimeout(gcSync, 1500); }
async function gcSync(){
  if (G.syncing) return; const m=await gcMcp(); if (!m || !m.ready || !m.ready()) return; G.syncing=true;
  try{
    for (const gid of gcQ("home.gcDel")){
      try{ await m.callTool(GC,"delete_event",{eventId:gid}); }catch(e){ if (e.code!=="gone"){ if (gcErrKind(e)!=="fail") return; continue; } }
      gcQ("home.gcDel", q=>q.filter(x=>x!==gid)); gcQ("home.gcGone", q=>[...q,gid]); }
    const gone=new Set(gcQ("home.gcGone")), from=addDays(today(),-60); let n=0;
    for (const e of allEvents()){
      if (!e.date || e.date<from || !e.title) continue;
      const sig=[e.date,e.title,e.kind].join("|"); if (e.gcalId && e.gcalSig===sig && !gone.has(e.gcalId)) continue;
      const input={summary:(MARK_ICON[e.kind]||"★")+" "+e.title, allDay:true, startTime:e.date+"T00:00:00", endTime:addDays(e.date,1)+"T00:00:00", description:"HOME"};
      try{
        let gid=gone.has(e.gcalId)?null:e.gcalId;
        if (gid){ try{ await m.callTool(GC,"update_event",{...input, eventId:gid}); }catch(x){ if (x.code==="gone") gid=null; else throw x; } }
        if (!gid){ const r=await m.callTool(GC,"create_event",input); gid=r.payload&&r.payload.id; }
        const cur=ev(e.id); if (gid && cur){ const p="events/"+e.id; pending.set(p,{...cur, gcalId:gid, gcalSig:sig}); clearTimeout(timers.get(p)); timers.set(p, setTimeout(()=>flush(p), 50)); n++; }
      }catch(x){ const k=gcErrKind(x); if (k!=="fail"){ G.err=k; softRender(); return; } }
    }
    n+=await gcTodoSync(m);
    if (n) { try{ await m.invalidate(GC,"list_events"); }catch(_){} }
  } finally { G.syncing=false; } }
/* To-dos with a date go to Google Calendar as all-day items, ☐ open / ✓ done.
   The Google id is made from the item's own id, so every device writes the same event and nothing doubles.
   home.gcTodo remembers per device what was sent, so only changes are written. */
function gcTodoId(key){ let a=0x811c9dc5, b=0x01000193^0x5bd1e995; for (let i=0;i<key.length;i++){ const c=key.charCodeAt(i); a=Math.imul(a^c,16777619)>>>0; b=Math.imul(b^c,2246822519)>>>0; } return "hbt"+a.toString(16).padStart(8,"0")+b.toString(16).padStart(8,"0"); }
function gcTodoWant(){
  const t=today(), from=addDays(t,-14), to=addDays(t,60), out={};
  const put=(key,date,title,done,q)=>{ if (!title||!date||date<from||date>to) return; out[key]={date, s:(done?"✓ ":q?"★ ":"☐ ")+title, ...(q?{q}:{})}; };
  // quick-add events go with their time, note and alerts (1 day + 1 hour before; all-day: 9:00 the day before)
  allTasks().forEach(x=>{ if (!x.k && x.due) put("t:"+x.id, x.due, x.title, !!x.done, x.qk ? {time:x.time||"", end:x.end||"", note:x.note||"", until:qkU(x)||""} : null); });
  allDayKeys().forEach(ds=>{ if (ds<from || ds>to) return; const d=day(ds);
    const one=(it,proj)=>{ if (it.k || !it.id || !(it.t||"").trim()) return; const when = it.d ? (it.dn||ds) : (ds<t ? t : ds); put("d:"+ds+":"+it.id, when, (proj?proj+"：":"")+it.t.trim(), !!it.d); };
    (d.items||[]).forEach(it=>one(it,null)); (d.projects||[]).forEach(p=>(p.items||[]).forEach(it=>one(it,p.name))); });
  return out; }
async function gcTodoSync(m){
  let sent; try{ sent=JSON.parse(localStorage.getItem("home.gcTodo")||"{}"); }catch(_){ sent={}; }
  const keep=()=>{ try{ localStorage.setItem("home.gcTodo", JSON.stringify(sent)); }catch(_){} };
  const want=gcTodoWant(), from=addDays(today(),-14); let n=0;
  try{
    for (const [key,w] of Object.entries(want)){
      const q=w.q, sig=w.date+"|"+w.s+"|q"+(q?"|"+q.time+"|"+q.end+"|"+q.note+(q.until?"|u"+q.until:""):""); if (sent[key] && sent[key].sig===sig) continue;
      const id=gcTodoId(key), input={summary:w.s, allDay:true, startTime:w.date+"T00:00:00", endTime:addDays(w.date,1)+"T00:00:00", description:"HOME 待辦", quiet:true};
      if (q){ input.description=(q.note?q.note+"\n\n":"")+"HOME"; if (!/^✓/.test(w.s)){ delete input.quiet; input.alerts=q.time?[1440,60]:[900]; }
        if (q.until) input.endTime=addDays(q.until,1)+"T00:00:00";
        // a span with a time: from the first day's start to the last day's end time (or start + 1 hour)
        if (q.time){ const e=q.end&&(q.until||q.end>q.time) ? q.end : hm(Math.min(toMin(q.time)+60, 1439)); Object.assign(input,{allDay:false, startTime:w.date+"T"+q.time+":00", endTime:(q.until||w.date)+"T"+e+":00"}); } }
      try{ await m.callTool(GC,"update_event",{...input, eventId:id, status:"confirmed"}); }
      catch(x){ if (x.code!=="gone") throw x;
        try{ await m.callTool(GC,"create_event",{...input, id}); }
        catch(y){ if (y.code!=="exists") throw y; await m.callTool(GC,"update_event",{...input, eventId:id, status:"confirmed"}); } }
      sent[key]={sig, date:w.date}; n++; if (n%10===0) keep(); }
    for (const [key,v] of Object.entries(sent)){
      if (want[key]) continue;
      if (v.date>=from){ try{ await m.callTool(GC,"delete_event",{eventId:gcTodoId(key)}); }catch(x){ if (x.code!=="gone") throw x; } n++; }
      delete sent[key]; }
  }catch(x){ const k=gcErrKind(x); if (k!=="fail"){ G.err=k; softRender(); } }
  finally{ keep(); }
  return n; }
/* a mark also sent to Google shows once, as the mark */
function gcDedup(gl, marks){ const ids=new Set(marks.map(x=>x.gid).filter(Boolean)), own=new Set(marks.map(x=>(MARK_ICON[x.kind]||"★")+" "+x.t)); return gl.filter(x=>!ids.has(x.id) && !own.has(x.t) && !String(x.id||"").startsWith("hbt")); }
function gcStatus(){
  if (G.mcp===null || G.err==="off") return "";
  if (G.err==="conn") return `<span class="gc-st warn">${T("gc_conn")}</span>`;
  if (G.err==="perm") return `<button class="ghost mini" data-act="gc-allow" ${G.busy?"disabled":""}>${T(G.mcp&&G.mcp.everConnected&&G.mcp.everConnected()?"gc_reconnect":"gc_allow")}</button>`;
  if (G.err==="api") return `<span class="gc-st warn">${T("gc_api_off")}</span>`;
  if (G.err==="fail") return `<span class="gc-st warn">${T("gc_fail")}</span>`;
  return Object.keys(G.data).length?`<span class="gc-st"><i class="gdot"></i>${T("gc_on")}</span>`:"";
}
function viewDoneCalendar(tasks){
  const [y,m]=S.calMonth.split("-").map(Number);
  const cells=[]; let ds=mondayOf(new Date(y,m-1,1));
  do { for (let i=0;i<7;i++){ cells.push(ds); ds=addDays(ds,1); } } while (parse(ds).getMonth()===m-1);
  const by=doneByDate(tasks), mk=marksByDate(tasks), gc=gcByDate(), t=today(), gk=gymKit(gymPlan().routines||[], gymEntries().filter(real)), gy=gk.by;
  gcWatch(cells[0], addDays(cells[cells.length-1],1));
  const total=Object.entries(by).filter(([k])=>k.startsWith(S.calMonth)).reduce((s,[,v])=>s+v.length,0);
  const sel=S.calSel;
  const pill = x => `<span class="mark ${x.kind}" ${x.drag?dragAttr(x.drag):""} title="${esc(markLabel(x.kind)+" · "+x.t)}">${MARK_ICON[x.kind]||"★"} ${esc(x.t)}</span>`;
  return `<section class="block" id="s-cal">
    <div class="sec-h"><h2>${L("sec_cal")} · ${T("cal_title",y,m)}</h2><span class="sub">${T("cal_month_total",total)}</span>${gcStatus()}<span class="sp"></span>
      <button class="ghost" data-act="calmonth" data-n="-1" aria-label="${T("prev_month")}">←</button><button class="ghost" data-act="calmonth" data-n="0">${T("this_month")}</button><button class="ghost" data-act="calmonth" data-n="1" aria-label="${T("next_month")}">→</button></div>
    <div class="cal" id="calGrid">${T("wd_mon_first").map(w=>`<div class="wh">${w}</div>`).join("")}
    ${cells.map(c=>{ const list=by[c]||[], marks=mk[c]||[], gl=gcDedup(gc[c]||[], marks), gks=Object.keys(gy[c]||{});
      return `<div role="button" tabindex="0" class="cell ${parse(c).getMonth()!==m-1?"out":""} ${c===t?"today":""} ${list.length?"has":""} ${gks.length?"trained":""} ${marks.some(x=>x.kind==="busy")?"busy":""} ${c===sel?"sel":""}" data-act="cal-sel" data-drop-date="${c}" data-date="${c}" aria-label="${c}">
        <span class="n"><span>${parse(c).getDate()}</span>${list.length?`<em>✓${list.length}</em>`:""}</span>
        ${gks.map(k=>gk.chip(k,gy[c][k].length)).join("")}
        ${(()=>{ const cap=Math.max(1,3-gks.length), shown=marks.slice(0,cap), gs=gl.slice(0,cap-shown.length), room=cap-shown.length-gs.length, more=marks.length+gl.length-shown.length-gs.length+Math.max(0,list.length-room);
          return shown.map(pill).join("") + gs.map(x=>`<span class="gev ${x.kind}" title="${esc((x.tm?x.tm+" ":"")+x.t)}">${x.tm?`<b>${x.tm}</b> `:""}${esc(x.t)}</span>`).join("") + list.slice(0,room).map(x=>`<span class="ln" ${dragAttr(x.drag)} title="${esc(x.t)}">${esc(x.t)}</span>`).join("") + (more>0?`<span class="more">+${more}</span>`:""); })()}
      </div>`; }).join("")}
      ${sel?calDetail(sel, by[sel]||[], mk[sel]||[], gcDedup(gc[sel]||[], mk[sel]||[]), gk):""}
      ${S.ctx?ctxMenu():""}
    </div>
    <p class="sub" style="margin-top:8px">${L("cal_note")}</p>
  </section>`;
}
/* small window for one day: marks, what got done, and that day's review */
function calDetail(sel, list, marks, gl=[], gk=null){
  const mv = d => `<input type="date" class="mv" value="${sel}" data-act="mv-date" data-drag="${esc(JSON.stringify(d))}" title="${T("move_date")}" aria-label="${T("move_date")}">`;
  const d=day(sel), r=d.review||{}, st=dayStats(d);
  const snip=[["f_done",r.done],["f_improve",r.improve],["f_tomorrow",r.tomorrow],["f_free",r.free]].filter(([,v])=>v&&v.trim());
  return `<div class="cal-pop" id="calPop" role="dialog" aria-label="${md(sel)}">
    <div class="pop-h"><b>${md(sel)} ${dow(sel)}</b>${d.mood?`<span class="pop-mood">${T("mood_label")} ${d.mood}/5</span>`:""}<span class="sp"></span><button class="icon-btn" data-act="cal-sel" data-date="${sel}" aria-label="close">✕</button></div>
    <div class="pop-body">
      ${gk&&gk.by[sel]?`<div class="pop-gym">${Object.keys(gk.by[sel]).map(k=>`<h4>${gk.chip(k,gk.by[sel][k].length)}</h4><ul class="list">${gk.by[sel][k].map(e=>`<li class="item"><span class="t">${esc(e.exName||"")}</span><span class="src">${esc([e.sets,wBoth(e.weight)].filter(Boolean).join(" · "))}</span></li>`).join("")}</ul>`).join("")}</div>`:""}
      ${marks.length?`<ul class="list">${marks.map(x=>x.task?`<li class="item"><span class="mark ${x.kind}">${MARK_ICON[x.kind]||"★"}</span><span class="t">${esc(x.t)}</span><span class="src">${T("cd_src")}</span></li>`:`<li class="item"><span class="mark ${x.kind}">${MARK_ICON[x.kind]||"★"}</span><span class="t" ${x.id&&ev(x.id)?`data-cmr="${esc(JSON.stringify({k:"ev",id:x.id}))}"`:""}>${esc(x.t)}</span>${mv(x.drag)}<button class="icon-btn" data-act="ev-del" data-id="${x.id}" title="${T("del")}">✕</button></li>`).join("")}</ul>`:""}
      ${gl.length?`<h4>${T("gc_title")}</h4><ul class="list">${gl.map(x=>`<li class="item"><span class="gev ${x.kind}">${x.tm||T("gc_allday")}</span><span class="t">${esc(x.t)}</span>${x.link?`<a class="src" href="${esc(safeUrl(x.link))}" target="_blank" rel="noopener">${T("gc_open")} ↗</a>`:""}</li>`).join("")}</ul>`:""}
      <h4>${T("cal_detail",md(sel))}${st.n?` <span class="sub">· ${T("day_done",st.k,st.n)}</span>`:""}</h4>
      ${list.length?`<ul class="list">${list.map(x=>`<li class="item"><span class="t">✓ ${esc(x.t)}</span><span class="src">${esc(x.src)}</span>${mv(x.drag)}</li>`).join("")}</ul>`:`<p class="empty mini">${T("cal_empty_day")}</p>`}
      ${snip.length?`<h4>${T("pop_old_review")}</h4>`+snip.map(([k,v])=>`<p class="pop-rv"><small>${T(k)}</small>${esc(v.length>120?v.slice(0,120)+"…":v)}</p>`).join(""):""}
    </div>
    <div class="pop-foot"><button class="ghost" data-act="pop-mark" data-kind="deadline" data-date="${sel}" title="${T("ctx_deadline")}">⚑</button><button class="ghost" data-act="pop-mark" data-kind="event" data-date="${sel}" title="${T("ctx_event")}">★</button></div>
  </div>`;
}
/* right-click a date: mark a deadline or key event */
function ctxMenu(){
  const c=S.ctx;
  return `<div class="ctx" id="ctxMenu" style="left:${c.x}px;top:${c.y}px" role="menu">
    <div class="ctx-h">${md(c.date)} ${dow(c.date)}</div>
    ${c.kind?`<form class="add" data-act="ev-add" data-date="${c.date}" data-kind="${c.kind}"><span class="mark ${c.kind}">${c.kind==="deadline"?"⚑":"★"}</span><input type="text" id="ev-title" placeholder="${T("ev_ph")}" autocomplete="off"></form>`
      :`<button role="menuitem" data-act="ctx-kind" data-kind="deadline"><span class="mark deadline">⚑</span> ${T("ctx_deadline")}</button>
        <button role="menuitem" data-act="ctx-kind" data-kind="event"><span class="mark event">★</span> ${T("ctx_event")}</button>`}
  </div>`;
}
function positionPop(){
  const pop=document.getElementById("calPop"), grid=document.getElementById("calGrid");
  if (pop && grid){ const cell=grid.querySelector(`.cell[data-date="${S.calSel}"]`);
    if (cell){ const gw=grid.clientWidth, pw=pop.offsetWidth; let left=cell.offsetLeft+cell.offsetWidth+8; if (left+pw>gw) left=cell.offsetLeft-pw-8; if (left<0) left=Math.max(0,(gw-pw)/2);
      let top=cell.offsetTop; const maxTop=grid.clientHeight-pop.offsetHeight; if (top>maxTop) top=Math.max(0,maxTop);
      pop.style.left=left+"px"; pop.style.top=top+"px"; } }
  const m=document.getElementById("ctxMenu");
  if (m && grid){ const gw=grid.clientWidth; if (m.offsetLeft+m.offsetWidth>gw) m.style.left=Math.max(0,gw-m.offsetWidth)+"px"; const i=m.querySelector("input"); if(i && document.activeElement!==i) i.focus(); }
}
/* move anything shown on the calendar to another date */
/* long-press a to-do, then drag it to another day (or a project section, or a calendar date) */
function moveItem(src, dst){
  const same=src.date===dst.date, a=dayCopy(src.date), b=same?a:dayCopy(dst.date);
  const from=+src.pi<0 ? a.items : (a.projects[+src.pi]||{}).items; if (!from) return false;
  const i=from.findIndex(x=>x.id===src.id); if (i<0) return false;
  let to=b.items, npi=-1;
  if (dst.proj){ let k=b.projects.findIndex(p=>p.name===dst.proj); if (k<0){ b.projects.push({name:dst.proj,open:true,items:[]}); k=b.projects.length-1; } to=b.projects[k].items; npi=k; }
  if (to===from && !dst.anchor) return false;
  const [it]=from.splice(i,1); let at=dst.anchor ? to.findIndex(x=>x.id===dst.anchor) : -1;
  if (dst.anchor===src.id){ from.splice(i,0,it); return false; }
  if (at<0) to.push(it); else to.splice(at+(dst.after?1:0),0,it);
  save("days/"+a.date,a,50); if (!same) save("days/"+b.date,b,50);
  return true;
}
let lp=null;
function lpTarget(x,y){ const el=document.elementFromPoint(x,y); if (!el) return null;
  const li=el.closest("li[data-lp]"), dy0=el.closest(".day[data-day]");
  if (li && dy0 && !li.classList.contains("lp-src")){ let a; try{ a=JSON.parse(li.dataset.lp); }catch(_){}
    if (a && a.date===dy0.dataset.day){ const pr0=li.closest("details.proj[data-date]"), r=li.getBoundingClientRect();
      return {el:li, date:a.date, proj:pr0?(pr0.querySelector("summary")?.dataset.name||null):null, anchor:a.id, after:y>r.top+r.height/2}; } }
  const pr=el.closest("details.proj[data-date]"); if (pr){ const n=pr.querySelector("summary")?.dataset.name; return {el:pr, date:pr.dataset.date, proj:n||null}; }
  const dy=el.closest(".day[data-day]"); if (dy) return {el:dy, date:dy.dataset.day, proj:null};
  const c=el.closest(".cell[data-drop-date]:not(.gcell)"); if (c) return {el:c, date:c.dataset.dropDate, proj:null};
  return null; }
function exTarget(x,y){ const el=document.elementFromPoint(x,y); if (!el) return null;
  const li=el.closest("li[data-lpx]"); if (li && !li.classList.contains("lp-src")){ let a; try{ a=JSON.parse(li.dataset.lpx); }catch(_){} if (a){ const r=li.getBoundingClientRect(); return {el:li, g:a.g, anchor:a.x, after:y>r.top+r.height/2}; } }
  const gc=el.closest(".gcard"), f=gc&&gc.querySelector('form[data-act="gym-ex-add"]'); if (f) return {el:gc, g:f.dataset.g};
  return null; }
function moveEx(src, dst){ let ok=false; planEdit((pl,r)=>{ if (!r) return; const fg=r.groups.find(g=>g.id===src.g), tg=r.groups.find(g=>g.id===dst.g); if (!fg||!tg) return;
  const i=fg.ex.findIndex(x=>x.id===src.x); if (i<0 || dst.anchor===src.x) return; const [x]=fg.ex.splice(i,1);
  const at=dst.anchor ? tg.ex.findIndex(y=>y.id===dst.anchor) : -1; if (at<0) tg.ex.push(x); else tg.ex.splice(at+(dst.after?1:0),0,x); ok=true; }); return ok; }
function lpEnd(drop){ if (!lp) return; clearTimeout(lp.timer); const L=lp; lp=null;
  document.querySelectorAll(".lp-over,.lp-before,.lp-after").forEach(x=>x.classList.remove("lp-over","lp-before","lp-after")); L.li && L.li.classList.remove("lp-src"); L.ghost && L.ghost.remove(); cancelAnimationFrame(L.raf||0);
  document.documentElement.classList.remove("lp-dragging");
  if (!L.on) return; window.__lpBlock=performance.now();
  if (drop && L.tgt && L.kind==="ex"){ moveEx(L.src, L.tgt); return; }
  if (drop && L.tgt){ if (L.tgt.anchor && L.tgt.date===L.src.date){ if (moveItem(L.src, L.tgt)) render(); return; } if (moveItem(L.src, L.tgt)){ render(); toast(T("lp_moved", md(L.tgt.date)+(L.tgt.proj?" · "+L.tgt.proj:""))); } } }
document.addEventListener("pointerdown", e=>{
  if (e.button!==0 || S.edit) return; const li=e.target.closest && e.target.closest("li[data-lp],li[data-lpx]"); if (!li) return;
  const isEx=li.hasAttribute("data-lpx");
  if (isEx ? !e.target.closest(".ex-sum") : e.target.closest("input,button,a,select,textarea,[contenteditable=true]")) return;
  let src; try{ src=JSON.parse(isEx?li.dataset.lpx:li.dataset.lp); }catch(_){ return; }
  lp={src, li, kind:isEx?"ex":"todo", x:e.clientX, y:e.clientY, id:e.pointerId, on:false, el:e.target};
  // phones: holding an exercise still opens its menu (rename, copy…) on release; it only starts dragging once the finger moves
  if (isEx && e.pointerType==="touch"){ lp.timer=setTimeout(()=>{ if (!lp) return; lp.armed=true; navigator.vibrate && navigator.vibrate(10); window.getSelection && window.getSelection().removeAllRanges(); }, 380); return; }
  lp.timer=setTimeout(lpStart, 380);
});
function lpStart(){ if (!lp) return; const li=lp.li, isEx=lp.kind==="ex"; lp.on=true; navigator.vibrate && navigator.vibrate(15);
    const g=(isEx?li.querySelector(".ex-sum"):li).cloneNode(true); g.className="item lp-ghost"; g.querySelectorAll(".acts").forEach(x=>x.remove()); g.style.width=li.offsetWidth+"px"; document.body.appendChild(g); lp.ghost=g;
    lp.dx=lp.x-li.getBoundingClientRect().left; lp.dy=lp.y-li.getBoundingClientRect().top; li.classList.add("lp-src"); document.documentElement.classList.add("lp-dragging");
    window.getSelection && window.getSelection().removeAllRanges(); lpMove(lp.cx??lp.x, lp.cy??lp.y); lpScroll(); }
function lpMove(x,y){ if (!lp || !lp.on) return; lp.cx=x; lp.cy=y; lp.ghost.style.transform=`translate(${x-lp.dx}px,${y-lp.dy}px)`;
  const t=lp.kind==="ex"?exTarget(x,y):lpTarget(x,y), cls=t?(t.anchor?(t.after?"lp-after":"lp-before"):"lp-over"):"";
  document.querySelectorAll(".lp-over,.lp-before,.lp-after").forEach(z=>{ if (z!==(t&&t.el)) z.classList.remove("lp-over","lp-before","lp-after"); });
  if (t){ t.el.classList.remove("lp-over","lp-before","lp-after"); t.el.classList.add(cls); } lp.tgt=t; }
function lpScroll(){ if (!lp || !lp.on) return; const x=lp.cx, y=lp.cy, strip=document.querySelector("#s-week .week");
  if (strip){ const r=strip.getBoundingClientRect(); if (y>r.top-40 && y<r.bottom+40){ if (x<r.left+60) strip.scrollLeft-=14; else if (x>r.right-60) strip.scrollLeft+=14; } }
  if (y<50) scrollBy(0,-14); else if (y>innerHeight-50) scrollBy(0,14);
  lp.raf=requestAnimationFrame(()=>{ lpMove(lp?lp.cx:0, lp?lp.cy:0); lpScroll(); }); }
document.addEventListener("pointermove", e=>{ if (!lp || e.pointerId!==lp.id) return;
  if (!lp.on){ if (Math.hypot(e.clientX-lp.x, e.clientY-lp.y)>8){ if (lp.armed){ e.preventDefault(); lp.cx=e.clientX; lp.cy=e.clientY; lpStart(); } else lpEnd(false); } return; }
  e.preventDefault(); lpMove(e.clientX, e.clientY); }, {passive:false});
document.addEventListener("touchmove", e=>{ if (lp && (lp.on || lp.armed)) e.preventDefault(); }, {passive:false});
document.addEventListener("pointerup", e=>{ if (!lp || e.pointerId!==lp.id) return;
  if (lp.armed && !lp.on){ const L=lp; lpEnd(false); const t=L.el && L.el.isConnected ? L.el : L.li.querySelector(".ex-sum"); t && t.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:L.x,clientY:L.y})); window.__lpBlock=performance.now(); return; }
  lpEnd(true); });
document.addEventListener("pointercancel", e=>{ if (lp && e.pointerId===lp.id && !lp.on) lpEnd(false); });
document.addEventListener("contextmenu", e=>{ if ((lp && lp.on) || performance.now()-(window.__lpBlock||0)<400){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener("click", e=>{ if (performance.now()-(window.__lpBlock||0)<300){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && lp) lpEnd(false); });

/* whole-day events ("busy"): the day has only this one thing, so its day card is hidden and the calendar shows the event */
const MARK_ICON={deadline:"⚑", event:"★", busy:"◆"};
document.addEventListener("click", e=>{ if (S.bell && !e.target.closest(".hx-bellw")){ S.bell=false; renderHdr(); } });
function markLabel(k){ return k==="deadline"?T("k_deadline"):k==="busy"?T("k_busy"):T("k_event"); }
function busyDays(){ const m={}; allEvents().forEach(e=>{ if (e.kind==="busy") (m[e.date]=m[e.date]||[]).push(e); }); return m; }
function moveTo(d, date){
  if (!date) return;
  if (d.k==="ev"){ const e=ev(d.id); if(e) save("events/"+e.id,{...e,date},50); }
  else if (d.k==="due"){ const t=task(d.id); if(t) save("tasks/"+t.id,{...t,due:date},50); }
  else if (d.k==="dt"){ const t=task(d.id); if(t) save("tasks/"+t.id,{...t,doneAt:parse(date).getTime()+12*36e5},50); }
  else if (d.k==="dd"){ const x=dayCopy(d.date), it=listOf(x,+d.pi).find(i=>i.id===d.id); if(it){ it.dn=date; save("days/"+x.date,x,50); } }
  else if (d.k==="gp"){ if (date===d.date) return; const pl=clone(gymPlan()); if (!pl.program) return; const mv={...(pl.program.mv||{})};
    if (date===d.orig) delete mv[d.orig]; else mv[d.orig]=date; pl.program.mv=mv; savePlan(pl); S.gcalSel=date; render(); toast(T("moved",md(date))); return; }
  else if (d.k==="gr"){ if (date===d.date) return; const exR={}; (gymPlan().routines||[]).forEach(r=>r.groups.forEach(g=>g.ex.forEach(x=>exR[x.id]=r.id)));
    const hit=e=>e.date===d.date && ((e.routineId||exR[e.exId]||"_")===d.r);
    const fromK=d.date.slice(0,7), toK=date.slice(0,7), a=clone(gymMonth(fromK)); a.month=fromK; const mov=a.entries.filter(hit).map(e=>({...e,date})); if (!mov.length) return;
    a.entries=a.entries.filter(e=>!hit(e));
    if (fromK===toK){ a.entries.push(...mov); save("gymlog/"+fromK,a,50); }
    else { save("gymlog/"+fromK,a,50); const b=clone(gymMonth(toK)); b.month=toK; b.entries=[...(b.entries||[]),...mov]; save("gymlog/"+toK,b,50); }
    S.gcalSel=date; render(); toast(T("moved",md(date))); return; }
  else if (d.k==="gl"){ const from=gymMonth(d.month), e=from.entries.find(x=>x.id===d.id); if(!e) return;
    const a=clone(from); a.entries=a.entries.filter(x=>x.id!==d.id);
    if (date.slice(0,7)===d.month){ a.entries.push({...e,date}); save("gymlog/"+d.month,a,50); }
    else { save("gymlog/"+d.month,a,50); const b=clone(gymMonth(date.slice(0,7))); b.entries.push({...e,date}); save("gymlog/"+date.slice(0,7),b,50); } }
  S.calSel=date; render(); toast(T("moved",md(date)));
}

