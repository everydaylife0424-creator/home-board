/* ---------- TOEIC: settings.toeic {date,target,base,start}; toeic/<id> {type:"mock",date,L,R} | {type:"err",date,part,why,note};
   a day's task becomes a real item {tc:date} on that day's card only when it is ticked ---------- */
function tcCfg(){ const c=settings().toeic; return c && c.date ? c : null; }
function tcDocs(type){ const ids=new Set(Object.keys(S.toeic)); for (const p of pending.keys()) if (p.startsWith("toeic/")) ids.add(p.slice(6)); return [...ids].map(id=>pending.get("toeic/"+id)||S.toeic[id]).filter(x=>x && x.type===type); }
/* settings.toeic.phaseFrom {strat,mock} (optional) fixes phase start dates; settings.toeic.moves {toDate: fromDate}; settings.toeic.off = [{from,to,why}]: paused days (e.g. a competition) get no task; each full 7 paused days shift later phases by one week */
function tcOff(c, ds){ return (c.off||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function tcOffN(c, ds){ let n=0; for (const o of c.off||[]){ if (!o) continue; const a=o.from>c.start?o.from:c.start, b=o.to<addDays(ds,-1)?o.to:addDays(ds,-1); if (b>=a) n+=daysBetween(a,b)+1; } return n; }
function tcWeeks(c){ return Math.max(1, Math.ceil(daysBetween(c.start, c.date)/7)-Math.floor(tcOffN(c, c.date)/7)); }
function tcPhase(c, ds){ const pf=c.phaseFrom; if (pf && pf.strat && pf.mock) return ds>=pf.mock ? "mock" : ds>=pf.strat ? "strat" : "base";
  const W=tcWeeks(c), w=Math.floor(daysBetween(c.start, ds)/7)-Math.floor(tcOffN(c, ds)/7), mockW=W>=6?Math.min(4,Math.floor(W/2)):1, baseW=Math.max(1,Math.floor((W-mockW+1)/2));
  return w>=W-mockW ? "mock" : w<baseW ? "base" : "strat"; }
function tcTask(ds){ const c=tcCfg(); if (!c || ds<c.start || ds>c.date) return null; const t=T("tc_t");
  if (ds===c.date) return t.exam; if (ds===addDays(c.date,-1)) return t.eve;
  const d0=ds, mv=(c.moves||{})[ds]; if (mv) ds=mv; else if (tcOff(c,ds)) return null;  // moves {to: from}: a paused day's task done on another day
  const wd=(parse(ds).getDay()+6)%7, firstSat=c.diag || (()=>{ let d=c.start; while (parse(d).getDay()!==6 || tcOff(c,d)) d=addDays(d,1); return d; })();
  if (ds===firstSat) return t.diag;
  // settings.toeic.diag fixes the diagnostic mock's date; Saturdays before it are the free YouTube listening test
  if (wd===5 && c.diag && ds<c.diag) return t.base[5];
  // settings.toeic.fullSat: every Saturday is a full official mock; settings.toeic.mins [{from,m}]: weekday minutes shown in front (latest from ≤ date wins)
  if (wd===5 && c.fullSat) return t.mock[5];
  const mm=wd<5 ? (c.mins||[]).filter(x=>x && x.from<=d0).sort((a,b)=>a.from<b.from?-1:1).pop() : null;
  return (mm ? T("jp_mins", mm.m) : "")+t[tcPhase(c,ds)][wd]; }
function tcItem(ds){ return (day(ds).items||[]).find(i=>i.tc); }
function tcSet(ds, on){ const d=dayCopy(ds), i=d.items.findIndex(x=>x.tc);
  if (on){ if (i<0) d.items.push({id:uid(), t:"📘 "+tcTask(ds), d:true, tc:ds, dn:today()<ds?ds:today(), dc:ds}); else { d.items[i].d=true; d.items[i].dn=today(); d.items[i].dc=ds; } }
  else if (i>=0) d.items.splice(i,1);
  save("days/"+ds,d,200); }
function tcRegLi(ds){ const c=tcCfg(); if (!c || !c.regTo || c.regDone) return ""; const f=c.regFrom||c.regTo;
  const msg = ds===f ? T("tc_reg_opens", md(c.regTo)) : (ds>=addDays(c.regTo,-3) && ds<=c.regTo && ds>=f) ? T("tc_reg_closing", md(c.regTo)) : ""; if (!msg) return "";
  return `<li class="item tc-v"><input type="checkbox" data-act="tc-reg-done" aria-label="${T("tc_reg_mark")}"><span class="t">📝 ${esc(msg)}</span></li>`; }
function tcVirtualLi(ds){ const tk=tcTask(ds), reg=tcRegLi(ds)+erLi(ds); if (!tk || tcItem(ds)) return reg;
  return `<li class="item tc-v"><input type="checkbox" data-act="tc-toggle" data-date="${ds}" aria-label="${T("done")}"><span class="t">📘 ${esc(tk)}</span><span class="acts"><button class="ghost mini" data-act="tc-go" data-date="${ds}">${T("tq_go")}</button></span></li>`+reg; }
function tcDoneCount(c, to){ let a=0,b=0; for (let d=c.start; d<=to && d<c.date; d=addDays(d,1)){ if (!tcTask(d)) continue; b++; const it=tcItem(d); if (it && it.d) a++; } return [a,b]; }


