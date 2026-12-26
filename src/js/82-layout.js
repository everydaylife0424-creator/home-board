/* ---------- 2026-12 layout round: home blocks (order / hide), grouped rail, week grid, study hub, phone tab bar ---------- */
ICON.study='<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4.5c0 1.4 2.2 2.8 5 2.8s5-1.4 5-2.8V11"/>';
ICON.more='<path d="M5 12h.5M12 12h.5M19 12h.5" stroke-width="3"/>';
ICON.grid='<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14.5h16M9.3 5v14M14.7 5v14"/>';
ICON.today='<circle cx="12" cy="12" r="8"/><path d="M12 8v4.2l2.8 1.8"/>';
ICON.eye='<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.5"/>';
const STUDY_TABS=["notes","toeic","speak","write","japan","certs","break"];
const isStudy=t=>t==="study"||STUDY_TABS.includes(t);
/* home blocks: settings.homeBlocks {order, hide, mhide (phone only), top (today's day card in the 今天 block)} */
// 2026-12-26: home shows only today + the task board by default; week cards and the done calendar live on 行事曆, the radar on 財經快報, the week grid and overview on 每週回顧
const HB_ALL=["today","radar","grid","tasks","week","cal","ov"], HB_HIDE0=["ov","radar","grid","week","cal"], HB_MHIDE0=["ov","radar","grid","week","cal"];
const HB_ID={today:"s-today",grid:"s-grid",tasks:"s-tasks",week:"s-week",cal:"s-cal",ov:"s-overview",radar:"s-radar"}, HB_IC={radar:"radar",today:"today",grid:"grid",tasks:"tasks",week:"week",cal:"cal",ov:"overview"};
function hbCfg(){ const h=settings().homeBlocks||{}, ok=x=>HB_ALL.includes(x); const order=(h.order||[]).filter(ok); HB_ALL.forEach((x,i)=>{ if (order.includes(x)) return; const prev=HB_ALL[i-1], j=prev?order.indexOf(prev):-1; order.splice(j+1,0,x); });
  return {order, hide:(h.hide||HB_HIDE0).filter(ok), mhide:(h.mhide||HB_MHIDE0).filter(ok), top:h.top!==false}; }
function hbSave(f){ const c=hbCfg(); f(c); const st=clone(settings()); st.homeBlocks={order:c.order, hide:c.hide, mhide:c.mhide, top:c.top}; save("settings/main",st,50); render(); }
function hbShown(k, c){ c=c||hbCfg(); return !c.hide.includes(k) && !(PHONE.matches && c.mhide.includes(k)); }
const hbName=k=>T("hb_"+k);
function hbMenu(k, btn){ const c=hbCfg(), vis=c.order.filter(x=>hbShown(x,c)), i=vis.indexOf(k); let h=`<div class="ctx-h">${T("hb_menu_h", hbName(k))}</div>`;
  if (i>0) h+=btn("hb-move",`↑ ${T("hb_up")}`,`data-k="${k}" data-n="-1"`); if (i>=0 && i<vis.length-1) h+=btn("hb-move",`↓ ${T("hb_down")}`,`data-k="${k}" data-n="1"`);
  if (k==="today") h+=btn("hb-top", c.top?`▦ ${T("hb_top_off")}`:`▣ ${T("hb_top_on")}`);
  h+=btn("hb-hide",`◌ ${T("hb_hide")}`,`data-k="${k}"`);
  h+=btn("hb-mhide", c.mhide.includes(k)?`📱 ${T("hb_mshow")}`:`📱 ${T("hb_mhide")}`,`data-k="${k}"`);
  return h; }
function hbAct(act, b){ const k=b.dataset.k;
  if (act==="hb-move") hbSave(c=>{ const vis=c.order.filter(x=>hbShown(x,c)), i=vis.indexOf(k), j=i+(+b.dataset.n), o=vis[j]; if (o==null) return; const a=c.order.indexOf(k), z=c.order.indexOf(o); c.order[a]=o; c.order[z]=k; });
  else if (act==="hb-hide"){ hbSave(c=>{ if (!c.hide.includes(k)) c.hide.push(k); }); toast(T("hb_hidden", hbName(k))); }
  else if (act==="hb-show"){ hbSave(c=>{ c.hide=c.hide.filter(x=>x!==k); if (PHONE.matches) c.mhide=c.mhide.filter(x=>x!==k); }); setTimeout(()=>document.getElementById(HB_ID[k])?.scrollIntoView({block:"start"}),60); }
  else if (act==="hb-mhide") hbSave(c=>{ c.mhide=c.mhide.includes(k)?c.mhide.filter(x=>x!==k):[...c.mhide,k]; });
  else if (act==="hb-top") hbSave(c=>{ c.top=!c.top; });
  else return false; return true; }


