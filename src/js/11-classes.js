/* ---------- class schedule: settings.classes [{id,name,dow(0=Sun..6),s,e}], settings.dayWin {s,e} ---------- */
function classList(){ return settings().classes || []; }
function dayWin(){ const w=settings().dayWin||{}; return {s:w.s||"08:00", e:w.e||"23:00"}; }
const toMin=hm=>{ const m=String(hm||"").match(/^(\d{1,2}):(\d{2})/); return m? +m[1]*60+ +m[2] : null; };
function classesOn(ds){ const w=parse(ds).getDay(); return classList().filter(c=>+c.dow===w && toMin(c.s)!=null && toMin(c.e)>toMin(c.s)).sort((a,b)=>toMin(a.s)-toMin(b.s)); }
function gcTimedOn(ds){ const out=[]; for (const [k,list] of Object.entries(G.data||{})){ if (k.startsWith("holiday")) continue;
  for (const ev of list){ if (ev.status==="cancelled" || !ev.start?.dateTime || !ev.end?.dateTime || String(ev.id||"").startsWith("hbt")) continue;
    const a=new Date(ev.start.dateTime), b=new Date(ev.end.dateTime), d0=parse(ds), d1=parse(addDays(ds,1)); if (b<=d0 || a>=d1) continue;
    out.push([a<d0?0:a.getHours()*60+a.getMinutes(), b>=d1?1440:b.getHours()*60+b.getMinutes()]); } } return out; }
/* free minutes in the planning window, minus classes and timed Google events; for today, only what is left from now */
function freeMin(ds){ const w=dayWin(); let s=toMin(w.s), e=toMin(w.e); if (s==null||e==null||e<=s) return null;
  if (ds===today()){ const n=new Date(); s=Math.max(s, n.getHours()*60+n.getMinutes()); }
  if (ds<today()) return null; if (e<=s) return 0;
  const iv=[...classesOn(ds).map(c=>[toMin(c.s),toMin(c.e)]), ...gcTimedOn(ds)].map(([a,b])=>[Math.max(a,s),Math.min(b,e)]).filter(([a,b])=>b>a).sort((x,y)=>x[0]-y[0]);
  let busy=0, cur=null; for (const [a,b] of iv){ if (!cur || a>cur[1]){ if (cur) busy+=cur[1]-cur[0]; cur=[a,b]; } else cur[1]=Math.max(cur[1],b); } if (cur) busy+=cur[1]-cur[0];
  return e-s-busy; }
const hrs=m=>{ const h=Math.floor(m/60), mm=Math.round(m%60); return S.lang==="en" ? (h?h+"h":"")+(mm?(h?" ":"")+mm+"m":(h?"":"0h")) : (h?h+" 小時":"")+(mm?(h?" ":"")+mm+" 分":(h?"":"0 小時")); };
function dayFreeBadge(ds){ const m=freeMin(ds); if (m==null || (!classList().length && !gcTimedOn(ds).length && !settings().dayWin)) return "";
  return `<span class="free ${m<180?"low":""}" title="${T("free_tip")}">${ds===today()?T("free_left",hrs(m)):T("free_day",hrs(m))}</span>`; }
function dayClassChips(ds){ const cs=classesOn(ds); return cs.length?`<div class="cls-l">${cs.map(c=>`<span class="cls-c"><b>${esc(c.s)}–${esc(c.e)}</b> ${esc(c.name||"")}</span>`).join("")}</div>`:""; }
function classPanel(){ const cs=[...classList()].sort((a,b)=>((+a.dow+6)%7)-((+b.dow+6)%7) || (toMin(a.s)||0)-(toMin(b.s)||0)), w=dayWin(), wd=T("wd");
  const dsel=(c)=>`<select data-act="cls-f" data-id="${c.id}" data-f="dow" aria-label="${T("cls_title")}">${[1,2,3,4,5,6,0].map(i=>`<option value="${i}" ${+c.dow===i?"selected":""}>${wd[i]}</option>`).join("")}</select>`;
  const editing = S.clsEdit || !cs.length;
  const body = !editing ? `<p class="sub">${T("cls_hint")}</p>
    <div class="cls-win">${T("cls_win")} <b class="cls-ro">${esc(w.s)} – ${esc(w.e)}</b></div>
    <ul class="cls-view">${cs.map(c=>`<li><span class="cls-d">${T("cls_wd",wd[+c.dow])}</span><span class="cls-t">${esc(c.s)}–${esc(c.e)}</span><span>${esc(c.name||"")}</span></li>`).join("")}</ul>
    <button class="ghost mini" data-act="cls-edit">✎ ${T("cls_edit")}</button>` : null;
  return `<details class="set-sec cls-panel" data-sec="cls" ${setOpen("cls")?"open":""}><summary><h3>${T("cls_title")}</h3><span class="cnt">${cs.length}</span>${!editing?`<span class="lock" title="${T("cls_locked")}">🔒</span>`:""}</summary>
    ${body!==null?body:`<p class="sub">${T("cls_hint")}</p>
    <div class="cls-win">${T("cls_win")} <input type="time" data-act="win-f" data-f="s" value="${w.s}" aria-label="${T("cls_win")}"> – <input type="time" data-act="win-f" data-f="e" value="${w.e}" aria-label="${T("cls_win")}"></div>
    ${cs.length?cs.map(c=>`<div class="cls-row">${dsel(c)}<input type="time" data-act="cls-f" data-id="${c.id}" data-f="s" value="${esc(c.s)}" aria-label="start"><span>–</span><input type="time" data-act="cls-f" data-id="${c.id}" data-f="e" value="${esc(c.e)}" aria-label="end"><input type="text" data-act="cls-f" data-id="${c.id}" data-f="name" value="${esc(c.name||"")}" placeholder="${T("cls_name_ph")}" autocomplete="off" aria-label="${T("cls_name_ph")}"><button class="icon-btn" data-act="cls-del" data-id="${c.id}" title="${T("del")}">✕</button></div>`).join(""):`<p class="empty mini">${T("cls_none")}</p>`}
    <div class="cls-btns"><button class="ghost mini" data-act="cls-add">＋ ${T("cls_add")}</button>${cs.length?`<button class="primary mini" data-act="cls-done">✓ ${T("cls_done")}</button>`:""}</div>`}</details>`; }
function setOpen(k){ try{ return !!JSON.parse(localStorage.getItem("home.setOpen")||"{}")[k]; }catch(_){ return false; } }
/* renaming a project renames it everywhere: settings, overview cards, every day's section and the readings list */
function renameProject(from, to, el){
  if (!to || to===from){ if (el) el.value=from; return; }
  if (settings().projects.includes(to)){ if (el) el.value=from; toast(T("proj_dup")); return; }
  const st=clone(settings()), sw=x=>x===from?to:x;
  st.projects=st.projects.map(sw); st.pinned=pinned().map(sw); if (dlProj()===from) st.dlProj=to; if (st.ovCards) st.ovCards=st.ovCards.map(x=>x==="proj:"+from?"proj:"+to:x);
  save("settings/main",st,50);
  allDayKeys().forEach(ds=>{ const d=day(ds); if (!(d.projects||[]).some(p=>p.name===from)) return; const c=dayCopy(ds); c.projects.forEach(p=>{ if (p.name===from) p.name=to; }); save("days/"+ds,c,200); });
  toast(T("proj_renamed",to)); render(); }
function clsEdit(fn){ const st=clone(settings()); st.classes=[...(st.classes||[])].map(c=>({...c})); fn(st); save("settings/main",st,300); }
function settingsPanel(){
  const st=settings(), pin=new Set(pinned());
  return `<section class="card settings-panel" id="s-settings"><div class="sec-h"><h2>${L("proj_settings")}</h2><span class="sp"></span><button class="icon-btn" data-act="toggle-settings" aria-label="close">✕</button></div>
    <details class="set-sec" data-sec="proj" ${setOpen("proj")?"open":""}><summary><h3>${T("proj_sec")}</h3><span class="cnt">${st.projects.length}</span></summary>
    <p class="sub" style="margin:0 0 6px">${L("settings_hint")}</p>
    ${st.projects.map((p,i)=>`<div class="prow"><input class="pname" value="${esc(p)}" data-act="proj-rename" data-name="${esc(p)}" aria-label="${T("proj_rename")}" title="${T("proj_rename")}" autocomplete="off"><button class="icon-btn" data-act="proj-move" data-name="${esc(p)}" data-n="-1" title="${T("proj_up")}" ${i?"":"disabled"}>↑</button><button class="icon-btn" data-act="proj-move" data-name="${esc(p)}" data-n="1" title="${T("proj_down")}" ${i<st.projects.length-1?"":"disabled"}>↓</button><label class="pin"><input type="checkbox" data-act="pin" data-name="${esc(p)}" ${pin.has(p)?"checked":""}>${L("pin_lbl")}</label><button class="icon-btn" data-act="proj-remove" data-name="${esc(p)}" title="${T("proj_remove_title")}">✕</button></div>`).join("")}
    <form class="add" data-act="proj-new"><input type="text" id="proj-new" placeholder="${T("proj_new_ph")}" autocomplete="off"></form></details>
    ${classPanel()}</section>`;
}


