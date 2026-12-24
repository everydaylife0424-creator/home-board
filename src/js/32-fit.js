/* ---------- 配合忙碌程度: the rules in lib/fit.js (FIT) applied to the winter timetable ----------
   Nothing is stored for the log: each past day is replayed from its timetable and what got ticked, oldest first,
   so the record is always what the plans and ticks say. Only the person's own choices are saved:
     days/<d>.fitBy   "full" (照原計畫) | "min" (今天很忙) for that day
     settings.fit     {on:false to turn off, prio:[plan keys, first = cut last], busy:[{from,to,why}] minimum days}
   Day types with fixed things (exam, the day before, competition, New Year) are left alone. */
const FIT_MEMO=new Map();
function fitCfg(){ const f=settings().fit||{}; return {...FIT.FIT_DEF, ...(Array.isArray(f.prio)&&f.prio.length?{prio:f.prio}:{}), on:f.on!==false, busy:f.busy||[]}; }
const FIT_PLANS=["toeic","japan","certs","break","write","news","speak","consult"];
function fitName(k){ return k==="consult"?T("wg_consult"):T("nav_"+k); }
/* is the plan actually on that day (paused plans keep their timetable slot but have no task) */
function fitPlanOn(plan, ds){ try{
  if (plan==="toeic") return !!tcTask(ds); if (plan==="japan") return !!jpTask(ds); if (plan==="certs") return cfAll().list.some(x=>cfTask(x,ds));
  if (plan==="speak") return !!spTask(ds); if (plan==="consult") return !!cnKind(ds); if (plan==="news") return !!crNewsOn(ds) && !crOff(ds);
  if (plan==="write") return !wrStop() && !!wrKind(ds) && !wrOff(ds); return true; }catch(e){ return false; } }
function fitBlocks(ds){ const ty=wbType(ds); if (!ty || ["comp","off","exam","eve"].includes(ty)) return null;
  const B=T("wb_b"), M=T("fit_m"), out=[];
  wbBlocks(ty, ds).forEach((b,i)=>{ const [,min,ic,tx,tab]=b; if (!(+min>0) || !tab) return;
    let plan=tab, kind="practice", minV=null;
    if (tab==="toeic"){ if (ic!=="🎧") minV={min:15,t:M.toeic}; /* a full mock on a busy day becomes words too; its date isn't fixed */ }
    else if (tab==="japan"){ if (tx===B.jpA||tx===B.jpSun||tx===B.jpComp) minV={min:Math.min(15,+min),t:M.japan}; else if (tx===B.jpN) kind="seq"; }
    else if (tab==="certs"){ kind="seq"; minV={min:10,t:M.certs}; }
    else if (tab==="speak"){ if (ic==="🗣"){ kind="seq"; minV={min:10,t:M.speak}; } else plan="consult"; }
    else if (tab==="news") minV={min:5,t:M.news};
    else if (tab==="write") kind="seq";
    else { plan="break"; kind=tab==="wb-rev"?"practice":"anchor"; }
    if (!fitPlanOn(plan, ds)) return;
    out.push({key:plan+":"+i, plan, min:+min, kind, t:tx, ...(minV?{minV}:{})}); });
  return out.length?out:null; }
function fitDone(ds){ const s=new Set(); try{
  if (tcItem(ds)) s.add("toeic"); if (jpItem(ds)) s.add("japan"); if (cfAll().list.some(x=>cfItem(ds,x.id))) s.add("certs");
  if (spItem(ds)) s.add("speak"); if (cnDone(ds)) s.add("consult"); if (crItem(ds,"news")) s.add("news"); if (wrDone(ds)) s.add("write");
  if (crTasks(ds).some(x=>x.key!=="news" && crItem(ds,x.key))) s.add("break"); }catch(e){} return s; }
/* free minutes of the whole planning window (not "from now", so today's plan doesn't shrink as the clock moves) */
function fitFree(ds){ if (!classesOn(ds).length && !gcTimedOn(ds).length) return null; const w=dayWin(), s=toMin(w.s), e=toMin(w.e); if (s==null||e==null||e<=s) return null;
  const iv=[...classesOn(ds).map(c=>[toMin(c.s),toMin(c.e)]), ...gcTimedOn(ds)].map(([a,b])=>[Math.max(a,s),Math.min(b,e)]).filter(([a,b])=>b>a).sort((x,y)=>x[0]-y[0]);
  let busy=0, cur=null; for (const [a,b] of iv){ if (!cur||a>cur[1]){ if (cur) busy+=cur[1]-cur[0]; cur=[a,b]; } else cur[1]=Math.max(cur[1],b); } if (cur) busy+=cur[1]-cur[0];
  return e-s-busy; }
function fitBusy(ds, c){ return (c.busy||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function fitPlanDay(ds, log, c){ const bs=fitBlocks(ds); if (!bs) return null; const by=day(ds).fitBy;
  const bud = by==="full" ? {m:Infinity, mode:"fit", why:"me"} : by==="min" ? {m:0, mode:"min", why:"me"} : fitBusy(ds,c) ? {m:0, mode:"min", why:"busy"}
    : FIT.budget(log, ds, {free: ds>=today()?fitFree(ds):null, cfg:c, load:bs.reduce((a,b)=>a+b.min,0)});
  return FIT.fitDay(bs, bud, c); }
/* the log of finished days before upTo, replayed oldest first */
function fitLog(upTo){ const k="log|"+upTo; if (FIT_MEMO.has(k)) return FIT_MEMO.get(k);
  const c=fitCfg(), log={};
  for (let d=addDays(upTo,-45); d<upTo; d=addDays(d,1)){ const r=fitPlanDay(d, log, c); if (!r) continue; const dn=fitDone(d); log[d]=FIT.freeze(r, r.blocks.filter(b=>dn.has(b.plan)).map(b=>b.key)); }
  FIT_MEMO.set(k, log); return log; }
/* today's fitted plan + a per-plan summary {v:"full"|"part"|"min"|"skip", m, t} */
function fitNow(ds){ const c=fitCfg(); if (!c.on) return null; const k="now|"+ds; if (FIT_MEMO.has(k)) return FIT_MEMO.get(k);
  const r=fitPlanDay(ds, fitLog(ds), c); let out=null;
  if (r){ const st={};
    FIT_PLANS.forEach(pl=>{ const bs=r.blocks.filter(b=>b.plan===pl); if (!bs.length) return; const kept=bs.filter(b=>b.v!=="skip"), m=kept.reduce((s,b)=>s+(b.v==="min"?b.minV.min:b.min),0);
      st[pl] = !kept.length ? {v:"skip"} : kept.every(b=>b.v==="full") && kept.length===bs.length ? {v:"full"} : kept.length===1 && kept[0].v==="min" ? {v:"min", m, t:kept[0].minV.t} : {v:"part", m}; });
    out={r, st}; }
  FIT_MEMO.set(k, out); return out; }
/* day-card rows of one plan, cut down to what today's fit keeps */
function fitWrap(ds, plan, html){ if (!html || ds!==today()) return html; const f=fitNow(ds); if (!f || f.r.mode==="full") return html; const st=f.st[plan]; if (!st || st.v==="full") return html;
  return html.split(/(?=<li[ >])/).map(li=>{ if (!/data-act="(tc|sk|cn|jp|cf|cr|wr)-toggle"/.test(li)) return li;
    if (plan==="news"||plan==="break"){ const k=(li.match(/data-key="([^"]+)"/)||[])[1]; if ((plan==="news")!==(k==="news") || (plan==="break" && k!=="rev")) return li; }
    if (st.v==="skip") return "";
    return li.replace(/(<span class="t">[^<]*)(<\/span>)/, `$1<span class="fit-min">${esc(st.v==="min"?T("fit_only", st.t, st.m):T("fit_part", st.m))}</span>$2`); }).join(""); }
function fitRows(ds){ return fitBanner(ds)+fitWrap(ds,"toeic",tcVirtualLi(ds))+fitWrap(ds,"speak",spVirtualLi(ds))+fitCatch(ds,"speak")+fitWrap(ds,"consult",cnVirtualLi(ds))+fitWrap(ds,"write",wrVirtualLi(ds))
  +fitWrap(ds,"japan",jpVirtualLi(ds))+fitCatch(ds,"japan")+fitWrap(ds,"certs",cfVirtualLi(ds))+fitWrap(ds,"news",fitWrap(ds,"break",crVirtualLi(ds))); }
function fitBanner(ds){ if (ds!==today()) return ""; const f=fitNow(ds); if (!f) return ""; const r=f.r, by=day(ds).fitBy;
  const skip=FIT_PLANS.filter(k=>f.st[k]&&f.st[k].v==="skip").map(fitName).join("、");
  const msg = by==="full" ? T("fit_b_me_full", hrs(r.pm)) : r.mode==="min" ? T("fit_b_min_"+({missed:"miss",low:"low",busy:"busy"}[r.why]||"me"), hrs(r.fm))
    : r.mode==="fit" ? T(r.why==="free"?"fit_b_free":r.why==="ramp"?"fit_b_ramp":"fit_b_fit", hrs(r.fm), hrs(r.pm)) : "";
  const btn=(v,l)=>`<button class="ghost mini" data-act="fit-set" data-date="${ds}" data-v="${v}">${l}</button>`;
  const acts = by ? btn("",T("fit_auto")) : (r.mode!=="full"?btn("full",T("fit_full")):"")+(r.mode!=="min"?btn("min",T("fit_busy")):"");
  return `<li class="fit-b ${msg?"":"quiet"}">${msg?`<span class="t">${esc(msg)}${skip&&!by?`<span class="sub">${esc(T("fit_skip", skip))}</span>`:""}</span>`:""}<span class="acts">${acts}</span></li>`; }
/* 學習 page card: the record of the last 14 days, the switch and the order */
function fitCard(){ const c=fitCfg(), t=today(), log=fitLog(addDays(t,1)), ds=Array.from({length:14},(_,i)=>addDays(t,i-13)).filter(d=>log[d]);
  const mx=Math.max(60, ...ds.map(d=>log[d].pm)), pr=c.prio.filter(k=>FIT_PLANS.includes(k)).concat(FIT_PLANS.filter(k=>!c.prio.includes(k)));
  const bars=ds.map(d=>{ const x=log[d], w=v=>Math.round(v/mx*100); return `<li><span class="fit-d">${md(d)} ${dow(d)}</span><span class="fit-bar" title="${esc(T("fit_bar_t", hrs(x.dm), hrs(x.pm)))}"><i class="pm" style="width:${w(x.pm)}%"></i><i class="dm" style="width:${w(x.dm)}%"></i></span><span class="sub">${hrs(x.dm)} / ${hrs(x.pm)}${x.mode==="min"?" · "+T("fit_min_tag"):""}</span></li>`; }).join("");
  const cap=FIT.capacity(log, addDays(t,1), c), busy=(c.busy||[]).filter(o=>o && o.to>=t);
  return `<section class="card st-fit" id="s-fit"><div class="st-qh"><h2>${T("fit_title")}</h2><span class="sp"></span><button class="ghost mini" data-act="fit-on" aria-pressed="${c.on}">${c.on?T("fit_on"):T("fit_off")}</button></div>
    <p class="sub">${T("fit_how")}</p>
    ${ds.length?`<ul class="fit-log">${bars}</ul><p class="sub">${cap==null?T("fit_cap_none"):cap>0?T("fit_cap", hrs(cap)):T("fit_cap_zero")}</p>`:`<p class="empty mini">${T("fit_none")}</p>`}
    ${busy.length?`<h3>${T("fit_busy_h")}</h3><ul class="bz-rows">${busy.map(o=>`<li><span><b>${md(o.from)} ${dow(o.from)} – ${md(o.to)} ${dow(o.to)}</b> ${esc(o.why||"")}</span><button class="ghost mini" data-act="fit-busy-drop" data-from="${o.from}" data-to="${o.to}">${T("bz_drop")}</button></li>`).join("")}</ul>`:""}
    <h3>${T("fit_prio_h")}</h3><ol class="fit-prio">${pr.map((k,i)=>`<li><span>${esc(fitName(k))}</span><button class="icon-btn" data-act="fit-prio" data-k="${k}" data-n="-1" ${i?"":"disabled"} aria-label="${T("fit_up")}">↑</button><button class="icon-btn" data-act="fit-prio" data-k="${k}" data-n="1" ${i<pr.length-1?"":"disabled"} aria-label="${T("fit_down")}">↓</button></li>`).join("")}</ol>
    <p class="sub">${T("fit_prio_how")}</p>
    <details class="fit-why"><summary>${T("fit_why_h")}</summary>${T("fit_why").map(x=>`<p class="sub">${esc(x)}</p>`).join("")}</details></section>`; }
function fitSave(fn){ const st=clone(settings()), o=clone(st.fit||{}); fn(o); st.fit=o; FIT_MEMO.clear(); save("settings/main",st,50); render(); }
function fitAct(act, b){
  if (act==="fit-set"){ const ds=b.dataset.date, d=dayCopy(ds); if (b.dataset.v) d.fitBy=b.dataset.v; else delete d.fitBy; FIT_MEMO.clear(); save("days/"+ds,d,50); render(); return true; }
  if (act==="fit-on"){ fitSave(o=>{ o.on = o.on===false; }); return true; }
  if (act==="fit-prio"){ const c=fitCfg(), L=c.prio.filter(k=>FIT_PLANS.includes(k)).concat(FIT_PLANS.filter(k=>!c.prio.includes(k))), i=L.indexOf(b.dataset.k), j=i+(+b.dataset.n);
    if (i<0||j<0||j>=L.length) return true; [L[i],L[j]]=[L[j],L[i]]; fitSave(o=>{ o.prio=L; }); return true; }
  if (act==="fit-busy-drop"){ fitSave(o=>{ o.busy=(o.busy||[]).filter(x=>!(x && x.from===b.dataset.from && x.to===b.dataset.to)); }); toast(T("bz_dropped")); return true; }
  return false; }
function fitBusyAdd(from, to, why){ fitSave(o=>{ o.busy=[...(o.busy||[]).filter(x=>!(x&&x.from===from&&x.to===to)), {from,to,why:why||T("bz_why0")}]; }); }
/* missed new material comes back: today's card gets one 「補」 row per plan (oldest missed day of the last 14 first),
   ticked on that old day's own date, so the plan's order stays and nothing else is re-dated.
   Only when today's fit keeps that plan whole and the extra minutes still fit the day; drills are never carried. */
const FIT_CATCH={
  speak:{min:25, miss:d=>{ const c=spCfg(); return !!c && parse(d).getDay()>=1 && parse(d).getDay()<=5 && !!spTask(d) && !spItem(d) && !((spDoc(d)||{}).tries||[]).length; },
    li:(d,n)=>`<li class="item tc-v fit-c"><input type="checkbox" data-act="sk-toggle" data-date="${d}" aria-label="${T("done")}"><span class="t">🗣 ${esc(T("fit_c", md(d), spTask(d)))}${n?`<span class="fit-min">${esc(T("fit_c_more", n))}</span>`:""}</span><span class="acts"><button class="ghost mini" data-act="sk-go" data-date="${d}">${T("sk_go")}</button></span></li>`},
  japan:{min:60, miss:d=>{ const c=jpCfg(); if (!c) return false; const w=parse(d).getDay(); return w>=1 && w<=5 && !!jpTask(d) && !jpAnki(c,d) && !jpItem(d) && d!==c.date && d!==addDays(c.date,-1); },
    li:(d,n)=>`<li class="item tc-v fit-c"><input type="checkbox" data-act="jp-toggle" data-date="${d}" aria-label="${T("done")}"><span class="t">🇯🇵 ${esc(T("fit_c_jp", md(d)))}${n?`<span class="fit-min">${esc(T("fit_c_more", n))}</span>`:""}</span><span class="acts"><button class="ghost mini" data-act="jp-go">${T("jp_go")}</button></span></li>`},
};
function fitMissed(plan, ds){ const f=FIT_CATCH[plan], out=[]; for (let i=14; i>=1; i--){ const d=addDays(ds,-i); try{ if (f.miss(d)) out.push(d); }catch(e){} } return out; }
function fitCatch(ds, plan){ if (ds!==today() || !FIT_CATCH[plan]) return ""; const f=fitNow(ds); if (!f) return "";
  const st=f.st[plan]; if (!st || st.v!=="full") return "";
  const room = !isFinite(f.r.fm) || f.r.mode==="full" && f.r.why==="new" ? Infinity : (fitBud(ds) - f.r.fm);
  if (room < FIT_CATCH[plan].min) return "";
  const L=fitMissed(plan, ds); return L.length ? FIT_CATCH[plan].li(L[0], L.length-1) : ""; }
function fitBud(ds){ const c=fitCfg(), by=day(ds).fitBy; if (by==="full") return Infinity; const b=FIT.budget(fitLog(ds), ds, {free:fitFree(ds), cfg:c, load:(fitBlocks(ds)||[]).reduce((a,x)=>a+x.min,0)}); return b.mode==="min"?0:b.m; }
