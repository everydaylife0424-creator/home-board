/* ---------- header: today summary + weather (home), search + bell (every page) ---------- */
function hdrSummary(){ const t=today(), ts=dayStats(day(t)), car=carried(), left=Math.max(0, ts.n+car.length-ts.k), n=new Date(), now=n.getHours()*60+n.getMinutes();
  const nc=classesOn(t).find(c=>toMin(c.s)>now), tm=deadlines().filter(x=>x.date===addDays(t,1)).length, parts=[T("sum_left",left)];
  if (nc) parts.push(T("sum_cls", `<b>${nc.s} ${esc(nc.name||"")}</b>`)); if (tm) parts.push(`<u>${T("sum_tmr",tm)}</u>`);
  return `<div class="hx-sum">${parts.join(" · ")}</div>`; }
const WX={lat:25.03, lon:121.56};
function wxData(){ let c=null; try{ c=JSON.parse(localStorage.getItem("home.wx")||"null"); }catch(_){}
  if ((!c || Date.now()-c.at>30*60e3) && !wxData.busy && navigator.onLine!==false){ wxData.busy=true;
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${WX.lat}&longitude=${WX.lon}&current=temperature_2m,weather_code&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=Asia%2FTaipei&forecast_days=1`)
      .then(r=>r.ok?r.json():null).then(j=>{ wxData.busy=false; if (!j||!j.current) return; lsSet("home.wx", JSON.stringify({at:Date.now(), t:Math.round(j.current.temperature_2m), c:j.current.weather_code, p:j.daily?.precipitation_probability_max?.[0], hi:Math.round(j.daily?.temperature_2m_max?.[0]), lo:Math.round(j.daily?.temperature_2m_min?.[0])})); if (S.tab==="home") softRender(); })
      .catch(()=>{ wxData.busy=false; }); }
  return c; }
function wxChip(){ const c=wxData(); if (!c) return ""; const k=c.c, ic=k===0?"☀":k<=2?"🌤":k===3?"☁":k<=48?"🌫":k<=67||(k>=80&&k<=82)?"🌧":k<=77||k===85||k===86?"🌨":"⛈";
  const lbl=T("wx_"+(k===0?"clear":k<=2?"partly":k===3?"cloudy":k<=48?"fog":k<=67||(k>=80&&k<=82)?"rainy":k<=77||k===85||k===86?"snow":"storm"));
  return `<span class="hx-wx" title="${T("wx_src")}">${ic} ${c.t}° ${lbl} · ${c.lo}–${c.hi}° · ${T("wx_rain",c.p??0)}${(c.p??0)>=50?" · "+T("wx_umb"):""}</span>`; }

/* notifications: computed from what's already here; a key once opened counts as read */
function notifs(){ const t=today(), out=[], dl=deadlines(), over=dl.filter(x=>x.date<t), td=dl.filter(x=>x.date===t), tm=dl.filter(x=>x.date===addDays(t,1));
  if (over.length) out.push({k:"over:"+t+":"+over.length, ic:"⚠", t:T("nf_over",over.length), s:over.slice(0,3).map(x=>x.t).join("、"), go:"cd"});
  td.forEach(x=>out.push({k:"td:"+(x.task||x.ev), ic:"⏰", t:T("nf_today",x.t), go:"cd"}));
  tm.forEach(x=>out.push({k:"tm:"+(x.task||x.ev), ic:"📌", t:T("nf_tmr",x.t), go:"cd"}));
  const c=tcCfg(); if (c && c.regTo && !c.regDone){ const d=daysBetween(t,c.regTo); if (d>=0 && d<=7) out.push({k:"reg:"+t, ic:"📝", t:T("nf_reg",d,md(c.regTo)), go:"toeic"}); }
  cfAll().list.forEach(x=>{ if (!x.regTo || x.regDone || x.done) return; const d=daysBetween(t,x.regTo), f=x.regFrom||x.regTo; if (d>=0 && d<=7 && t>=f) out.push({k:"cfreg:"+x.id+":"+t, ic:"📝", t:T("nf_cf_reg",cfTx(x,"short"),d,md(x.regTo)), go:"certs"}); });
  const jc=jpCfg(); if (jc && jc.regTo && !jc.regDone){ const d=daysBetween(t,jc.regTo), f=jc.regFrom||jc.regTo; if (d>=0 && d<=7 && t>=f) out.push({k:"jreg:"+t, ic:"📝", t:T("nf_jp_reg",d,md(jc.regTo)), go:"japan"}); }
  try{ const n=erDue(t).length; if (n) out.push({k:"er:"+t, ic:"🔁", t:T("nf_err",n), go:"toeic"}); }catch(_){}
  const mon=mondayOf(new Date()), ai=(S.weekly||{})[mon]; if (ai && ai.tips && ai.tips.length) out.push({k:"ai:"+mon, ic:"✦", t:T("nf_ai"), go:"review"});
  return out; }
function seenSet(){ try{ return new Set(JSON.parse(localStorage.getItem("home.seen")||"[]")); }catch(_){ return new Set(); } }
function hdrTools(){ const ns=notifs(), seen=seenSet(), unread=ns.filter(x=>!seen.has(x.k)).length;
  return `<button class="hx-search" data-act="sk-open" aria-label="${T("sk_ph")}">${svg("search")}<span class="lbl">${T("sk_btn")}</span><kbd>⌘K</kbd></button>
    <span class="hx-bellw"><button class="hx-bell" data-act="bell" aria-expanded="${!!S.bell}" aria-label="${T("nf_title")}">${svg("bell")}${unread?`<span class="b">${unread}</span>`:""}</button>
    ${S.bell?`<div class="nf-pop" role="dialog" aria-label="${T("nf_title")}"><div class="nf-h"><b>${T("nf_title")}</b></div>${ns.length?ns.map(x=>`<button class="nf-i ${seen.has(x.k)&&!S.bellNew?.includes(x.k)?"":"new"}" data-act="nf-go" data-go="${x.go}"><span class="ic">${x.ic}</span><span><span class="t">${esc(x.t)}</span>${x.s?`<span class="s">${esc(x.s)}</span>`:""}</span></button>`).join(""):`<p class="empty mini">${T("nf_none")}</p>`}</div>`:""}</span>`; }
function renderHdr(){ const x=document.getElementById("hdrX"), tl=document.getElementById("hdrTools"); if (!x||!tl) return;
  x.innerHTML = S.tab==="home" ? hdrSummary()+wxChip() : ""; tl.innerHTML=hdrTools(); }
function navBadge(){ const t=today(); return deadlines().filter(x=>x.task && x.date<=t).length; }

/* ---------- ⌘K search ---------- */
function skItems(q){ q=q.trim().toLowerCase(); const out=[], has=s=>String(s||"").toLowerCase().includes(q); if (!q) return out;
  ["home","news","study","gym","review","papers","notes","toeic","speak","write","break","japan","certs","money"].forEach(k=>{ const n=T("nav_"+k); if (has(n)||has(k)) out.push({g:T("sk_pages"), t:"↪ "+n, s:"", go:{tab:k}}); });
  allTasks().forEach(x=>{ if (!x.k && has(x.title)) out.push({g:T("sk_tasks"), t:(x.done?"✓ ":"☐ ")+x.title, s:x.due?md(x.due):"", go:{tab:"home", task:x.id}}); });
  allDayKeys().sort().reverse().forEach(ds=>{ const d=day(ds); [...(d.items||[]).map(i=>[i,""]), ...(d.projects||[]).flatMap(p=>p.items.map(i=>[i,p.name]))].forEach(([i,p])=>{ if (!i.k && i.t && has(i.t)) out.push({g:T("sk_days"), t:(i.d?"✓ ":"☐ ")+i.t, s:md(ds)+(p?" "+p:""), go:{tab:"home", date:ds}}); }); });
  allPapers().forEach(x=>{ if (has(x.title)||has(x.author)) out.push({g:T("nav_papers"), t:"📄 "+x.title, s:x.author||"", go:{tab:"papers"}}); });
  allEvents().forEach(e=>{ if (has(e.title)) out.push({g:T("sk_cal"), t:(MARK_ICON[e.kind]||"★")+" "+e.title, s:md(e.date), go:{tab:"home", date:e.date}}); });
  gymPlan().routines.forEach(r=>r.groups.forEach(g=>g.ex.forEach(x=>{ if (has(x.name)) out.push({g:T("nav_gym"), t:"🏋 "+x.name, s:r.name, go:{tab:"gym", r:r.id, x:x.id}}); })));
  const seen=new Set(); return out.filter(x=>{ const k=x.g+x.t+x.s; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0,40); }
const SK={el:null, list:[], i:0};
function skOpen(){ if (SK.el) return; const d=document.createElement("div"); d.className="sk"; d.innerHTML=`<div class="sk-box" role="dialog" aria-label="${T("sk_ph")}"><input type="search" id="skIn" placeholder="${T("sk_ph")}" autocomplete="off"><div class="sk-res" id="skRes"><p class="empty mini">${T("sk_hint")}</p></div></div>`;
  document.body.appendChild(d); SK.el=d; SK.list=[]; SK.i=0; const inp=d.querySelector("#skIn"); inp.focus();
  inp.addEventListener("input", ()=>{ SK.list=skItems(inp.value); SK.i=0; skDraw(); });
  inp.addEventListener("keydown", e=>{ if (e.isComposing) return; if (e.key==="ArrowDown"){ e.preventDefault(); SK.i=Math.min(SK.list.length-1,SK.i+1); skDraw(); } else if (e.key==="ArrowUp"){ e.preventDefault(); SK.i=Math.max(0,SK.i-1); skDraw(); } else if (e.key==="Enter"){ e.preventDefault(); if (SK.list[SK.i]) skGo(SK.list[SK.i].go); } else if (e.key==="Escape"){ e.preventDefault(); skClose(); } });
  d.addEventListener("pointerdown", e=>{ if (e.target===d) skClose(); });
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-sk]"); if (b) skGo(SK.list[+b.dataset.sk].go); }); }
function skDraw(){ const r=SK.el&&SK.el.querySelector("#skRes"); if (!r) return; let g=null;
  r.innerHTML = SK.list.length ? SK.list.map((x,i)=>{ const h=x.g!==g?`<div class="sk-g">${esc(x.g)}</div>`:""; g=x.g; return h+`<button class="sk-i ${i===SK.i?"on":""}" data-sk="${i}"><span class="t">${esc(x.t)}</span><small>${esc(x.s)}</small></button>`; }).join("") : `<p class="empty mini">${T("sk_none")}</p>`;
  r.querySelector(".sk-i.on")?.scrollIntoView({block:"nearest"}); }
function skClose(){ if (SK.el){ SK.el.remove(); SK.el=null; } }
function skGo(go){ skClose(); if (go.r){ S.gymR=go.r; S.gymOpen[go.x]=true; } if (go.date){ S.calSel=go.date; S.calMonth=go.date.slice(0,7); }
  if (S.tab!==go.tab) setTab(go.tab); else render();
  setTimeout(()=>{ const el = go.task ? document.querySelector(`[data-task="${go.task}"]`) : go.date ? document.getElementById("s-cal") : go.x ? document.querySelector(`[data-act="gym-open"][data-id="${go.x}"]`) : go.el ? document.getElementById(go.el) : null;
    if (el){ el.scrollIntoView({behavior:RM.matches?"auto":"smooth", block:"center"}); el.classList.add("sk-flash"); setTimeout(()=>el.classList.remove("sk-flash"),1600); } }, 80); }
document.addEventListener("keydown", e=>{ if ((e.metaKey||e.ctrlKey) && !e.altKey && (e.key==="k"||e.key==="K")){ e.preventDefault(); SK.el?skClose():skOpen(); } });

/* ---------- 7-day load strip above the day cards ---------- */
function viewLoadStrip(){ const t=today(), w=dayWin(), win=Math.max(60,(toMin(w.e)||1380)-(toMin(w.s)||480)), dl=deadlines();
  const days=Array.from({length:7},(_,i)=>addDays(t,i));
  return `<div class="ld" role="list">${days.map(ds=>{ const st=hasDay(ds)?dayStats(day(ds)):{n:0,k:0}, cm=classesOn(ds).reduce((s,c)=>s+toMin(c.e)-toMin(c.s),0)+gcTimedList(ds).reduce((s,x)=>s+x.b-x.a,0), dn=dl.filter(x=>x.date===ds).length;
      const load=Math.min(100, Math.round((cm + (st.n-st.k)*30 + dn*60)/win*100)), lv=load>=75?"hi":load>=45?"mid":"lo";
      return `<button class="ld-d ${ds===t?"on":""} ${lv}" role="listitem" data-act="ld-go" data-date="${ds}" title="${esc(T("ld_tip", st.n-st.k, hrs(cm), dn))}"><span>${T("wd")[parse(ds).getDay()]} ${parse(ds).getDate()}</span><i style="--w:${Math.max(4,load)}%"></i></button>`; }).join("")}</div>`; }

