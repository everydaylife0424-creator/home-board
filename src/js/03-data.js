/* ---------- data access (pending writes win over snapshots) ---------- */
function settings(){ return pending.get("settings/main") || S.settings || DEFAULT_SETTINGS; }
function pinned(){ return settings().pinned || DEFAULT_SETTINGS.pinned; }
function task(id){ return pending.get("tasks/"+id) || S.tasks[id]; }
function allTasks(){ const ids=new Set(Object.keys(S.tasks)); for (const p of pending.keys()) if (p.startsWith("tasks/")) ids.add(p.slice(6)); return [...ids].map(task).filter(Boolean); }
function hasDay(ds){ return pending.has("days/"+ds) || !!S.days[ds]; }
function allDayKeys(){ const k=new Set(Object.keys(S.days)); for (const p of pending.keys()) if (p.startsWith("days/")) k.add(p.slice(5)); return [...k]; }
function day(date){ return pending.get("days/"+date) || S.days[date] || {date, items:[], projects:[], review:{}, mood:0}; }
function ev(id){ return pending.get("events/"+id) || S.events[id]; }
function allEvents(){ const ids=new Set(Object.keys(S.events)); for (const p of pending.keys()) if (p.startsWith("events/")) ids.add(p.slice(7)); return [...ids].map(ev).filter(Boolean); }
function month(m){ return pending.get("expenses/"+m) || S.expenses[m] || {month:m, entries:[]}; }
function dayStats(d){ const all=[...(d.items||[]), ...(d.projects||[]).flatMap(p=>p.items)].filter(i=>!i.k); return {n:all.length, k:all.filter(i=>i.d).length}; }

/* undo: remember what a document looked like before each user action (actions within 0.8 s form one step) */
const undoStack=[]; let undoMute=false, lastUserAt=0, undoGroup=null;
["pointerdown","keydown","change"].forEach(t=>document.addEventListener(t, ()=>{ lastUserAt=performance.now(); }, true));
function cachedDoc(path){ const [c,id]=path.split("/"); if (path==="gym/plan") return S.gymPlan; if (path==="settings/main") return S.settings; const m={tasks:S.tasks,days:S.days,expenses:S.expenses,events:S.events,gymlog:S.gymlog,inbox:S.inbox,papers:S.papers,notes:S.notes,jpc:S.jpc,toeic:S.toeic,speak:S.speak,news:S.news}[c]; return m?m[id]:undefined; }
function recordUndo(path){
  if (undoMute || performance.now()-lastUserAt>1500) return;
  const a=document.activeElement; if (a && a.tagName==="TEXTAREA") return;
  const now=performance.now(); if (!undoGroup || now-undoGroup.at>800){ undoGroup={at:now, before:new Map()}; undoStack.push(undoGroup); if (undoStack.length>60) undoStack.shift(); }
  if (!undoGroup.before.has(path)){ const cur = pending.has(path) ? pending.get(path) : cachedDoc(path); undoGroup.before.set(path, cur==null ? null : clone(cur)); }
}
function undo(){ const g=undoStack.pop(); undoGroup=null; if (!g){ toast(T("undo_none")); return; }
  undoMute=true; try { for (const [path,before] of g.before){ if (before==null) remove(path); else save(path, before, 50); } } finally { undoMute=false; }
  render(); toast(T("undo_done")); }
document.addEventListener("keydown", e=>{ if ((e.metaKey||e.ctrlKey) && !e.shiftKey && (e.key==="z"||e.key==="Z")){ const a=document.activeElement; if (isTyping() || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type!=="checkbox")) return; e.preventDefault(); undo(); } });
/* ---------- 最近刪除: anything the user deletes is kept in trash/<id> for 30 days and can be put back ---------- */
const TR={q:[], added:new Map(), timer:0, swept:false};
function trOn(path){ return !undoMute && !TR.mute && performance.now()-lastUserAt<1500 && !/^(trash|weekly)\//.test(path); }
function trWalk(o, ptr, out, par){
  if (Array.isArray(o)) o.forEach((e,i)=>{ if (!e || typeof e!=="object") return; const key=typeof e.id==="string"?{i:e.id}:e.name!=null?{name:e.name}:{n:i};
    const own=typeof e.id==="string" && !e.dl; if (own) out.push({id:e.id, ptr, idx:i, item:e, par}); trWalk(e,[...ptr,key],out, own?e.id:par); });
  else if (o && typeof o==="object") for (const k of Object.keys(o)) if (o[k] && typeof o[k]==="object") trWalk(o[k],[...ptr,k],out,par); }
function trDiff(path, before, after){ if (!before || !trOn(path)) return; const b=[], a=[]; trWalk(before,[],b,null); trWalk(after||{},[],a,null);
  const aIds=new Set(a.map(x=>x.id)), bIds=new Set(b.map(x=>x.id)), gone=new Set(), now=Date.now();
  a.forEach(x=>{ if (!bIds.has(x.id)) TR.added.set(x.id, now); });
  b.forEach(x=>{ if (aIds.has(x.id)) return; gone.add(x.id); if (x.par && gone.has(x.par)) return; TR.q.push({path, ptr:x.ptr, idx:x.idx, item:clone(x.item), at:now}); });
  trSoon(); }
function trSoon(){ clearTimeout(TR.timer); TR.timer=setTimeout(()=>{ const now=Date.now(), q=TR.q; TR.q=[];
  q.forEach(x=>{ if (!x.whole && TR.added.get(x.item.id)>=x.at-2000) return; /* moved somewhere else, not deleted */ const id=uid(); TR.mute=true; try{ const doc={id,...x}; save("trash/"+id,doc,50); S.trash={...(S.trash||{}), [id]:doc}; } finally { TR.mute=false; } }); if (q.length){ trDraw(); renderSide && renderSide(); }
  for (const [k,t] of TR.added) if (now-t>10000) TR.added.delete(k); }, 1600); }
function trLabel(x){ const it=x.item||{}; const v=it.t??it.title??it.name??it.exName??it.note??(it.amount!=null?`${it.cat||""} ${it.amount}`:null)??(Array.isArray(it.c)?it.c.filter(Boolean).join(" · "):null); return (v&&String(v).trim())||T("tr_untitled"); }
function trWhere(x){ const [c,id]=x.path.split("/"); const m={tasks:T("tr_w_tasks"),events:T("tr_w_events"),gymlog:T("tr_w_gymlog"),gym:T("tr_w_gym"),inbox:T("tr_w_inbox"),papers:T("tr_w_papers"),toeic:T("tr_w_toeic"),speak:T("tr_w_speak"),expenses:T("tr_w_money"),settings:T("tr_w_settings")};
  if (c==="days") return T("tr_w_day", md(id)); return m[c]||c; }
function trList(){ return Object.values(S.trash||{}).filter(x=>x && x.path).sort((a,b)=>(b.at||0)-(a.at||0)); }
function trRestore(id){ const x=(S.trash||{})[id]; if (!x) return; TR.mute=true;
  try{ if (x.whole){ if (pending.get(x.path)||cachedDoc(x.path)){ toast(T("tr_exists")); } else save(x.path, x.item, 50); }
    else { const cur=pending.get(x.path)||cachedDoc(x.path); let d=cur?clone(cur):null, o=d;
      for (const st of x.ptr||[]){ if (o==null) break; o = typeof st==="string" ? o[st] : Array.isArray(o) ? (st.i!=null?o.find(e=>e&&e.id===st.i):st.name!=null?o.find(e=>e&&e.name===st.name):o[st.n]) : null; }
      if (!Array.isArray(o)){ toast(T("tr_gone")); return; }
      if (!o.some(e=>e&&e.id===x.item.id)) o.splice(Math.min(x.idx??o.length, o.length),0,x.item); save(x.path, d, 50); }
    remove("trash/"+id); delete S.trash[id]; toast(T("tr_restored", trLabel(x))); }
  finally { TR.mute=false; } trDraw(); render(); }
function trSweep(){ if (TR.swept || !S.trash) return; TR.swept=true; const old=Date.now()-30*864e5; TR.mute=true; try{ trList().filter(x=>(x.at||0)<old).forEach(x=>remove("trash/"+x.id)); } finally { TR.mute=false; } }
function trOpen(){ if (TR.el) return; const d=document.createElement("div"); d.className="sk"; d.innerHTML=`<div class="sk-box tr-box" role="dialog" aria-label="${T("tr_title")}"><div class="tr-h"><b>${T("tr_title")}</b><span class="sub">${T("tr_sub")}</span><span class="sp"></span><button class="icon-btn" data-tr="close" title="${T("tr_close")}">✕</button></div><div class="sk-res" id="trRes"></div></div>`;
  document.body.appendChild(d); TR.el=d; trDraw();
  d.addEventListener("pointerdown", e=>{ if (e.target===d) trClose(); });
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-tr]"); if (!b) return; const k=b.dataset.tr;
    if (k==="close") trClose(); else if (k==="back") trRestore(b.dataset.id);
    else if (k==="kill"){ TR.mute=true; try{ remove("trash/"+b.dataset.id); } finally { TR.mute=false; } delete S.trash[b.dataset.id]; trDraw(); } }); }
function trDraw(){ const r=TR.el&&TR.el.querySelector("#trRes"); if (!r) return; const L_=trList();
  r.innerHTML = L_.length ? L_.map(x=>`<div class="tr-i"><div class="tr-t"><span class="t">${esc(trLabel(x))}</span><small>${esc(trWhere(x))} · ${esc(T("tr_ago", md(new Date(x.at-new Date(x.at).getTimezoneOffset()*6e4).toISOString().slice(0,10)), new Date(x.at).toTimeString().slice(0,5)))}</small></div><button class="ghost mini" data-tr="back" data-id="${x.id}">↺ ${T("tr_back")}</button><button class="icon-btn" data-tr="kill" data-id="${x.id}" title="${T("tr_kill")}">✕</button></div>`).join("") : `<p class="empty mini">${T("tr_empty")}</p>`; }
function trClose(){ if (TR.el){ TR.el.remove(); TR.el=null; } }
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && TR.el) trClose(); });
function save(path, body, delay=500){ if (/^(events|tasks|days)\//.test(path)) gcSyncSoon(); if (!path.startsWith("trash/") && trOn(path)) trDiff(path, pending.has(path)?pending.get(path):cachedDoc(path), body); recordUndo(path); pending.set(path, body); clearTimeout(timers.get(path)); timers.set(path, setTimeout(()=>flush(path), delay)); }
async function flush(path){
  if (inflight.has(path)) { timers.set(path, setTimeout(()=>flush(path), 300)); return; }
  const body = pending.get(path); if (!body || !db) return;
  inflight.add(path);
  try {
    await db.doc(path).set(body);
    if (pending.get(path) === body) { pending.delete(path); setCache(path, body); }
    const el=document.getElementById("savedNote"); if (el) el.textContent = T("saved_at", new Date().toTimeString().slice(0,5));
  } catch(e) {
    if (e && e.code==="quota_exceeded") toast(T("quota"));
    else if (e && e.code==="unavailable") setTimeout(()=>flush(path), 1500+Math.random()*1000);
    else toast(T("save_fail", e && e.message || e));
  } finally { inflight.delete(path); }
}
function setCache(path, body){ const [c,id]=path.split("/"); if (c==="tasks") S.tasks[id]=body; else if (c==="days") S.days[id]=body; else if (c==="expenses") S.expenses[id]=body; else if (c==="events") S.events[id]=body; else if (c==="gymlog") S.gymlog[id]=body; else if (path==="gym/plan") S.gymPlan=body; else if (path==="settings/main") S.settings=body; else if (c==="inbox") S.inbox[id]=body; else if (c==="papers") S.papers[id]=body; else if (c==="notes") (S.notes=S.notes||{})[id]=body; else if (c==="jpc") (S.jpc=S.jpc||{})[id]=body; else if (c==="toeic") S.toeic[id]=body; else if (c==="speak") S.speak[id]=body; else if (c==="news") S.news[id]=body; }
async function remove(path){
  if (path.startsWith("events/")){ const e=cachedDoc(path)||pending.get(path); if (e&&e.gcalId){ gcQ("home.gcDel", q=>[...q,e.gcalId]); gcSyncSoon(); } }
  if (path.startsWith("tasks/")) gcSyncSoon();
  if (trOn(path)){ const was=pending.has(path)?pending.get(path):cachedDoc(path); if (was){ TR.q.push({path, whole:true, item:clone(was), at:Date.now()}); trSoon(); } }
  recordUndo(path);
  pending.delete(path); clearTimeout(timers.get(path));
  const [c,id]=path.split("/"); if (c==="tasks") delete S.tasks[id]; if (c==="events") delete S.events[id]; if (c==="inbox") delete S.inbox[id]; if (c==="papers") delete S.papers[id]; if (c==="notes" && S.notes) delete S.notes[id]; if (c==="jpc" && S.jpc) delete S.jpc[id]; if (c==="toeic") delete S.toeic[id]; if (c==="speak") delete S.speak[id]; if (c==="radar") delete S.radar[id];
  if (db) { try { await db.doc(path).delete(); } catch(e){ toast(T("del_fail")); } }
}

