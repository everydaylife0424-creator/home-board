/* ---------- "/" command menu in add fields, like Notion ---------- */
const slEl=document.createElement("div"); slEl.id="slash"; slEl.className="ctx slash"; slEl.hidden=true; slEl.setAttribute("role","listbox"); document.body.appendChild(slEl);
const SL={inp:null, list:[], i:0, at:-1};
function slashMode(f){ let m; try{ m=JSON.parse(f.dataset.mode||"{}"); }catch(_){ m={}; }
  // Notion-style shortcuts at the start of the text: "- " "1. " "> " "[] "
  const inp=f.querySelector("input[type=text]"); if (inp && !m.k){ const v=inp.value, r=[[/^[-*•]\s+/,"ul"],[/^\d+[.)]\s+/,"ol"],[/^>\s+/,"tg"],[/^\[\s?\]\s+/,null]].find(([re])=>re.test(v)); if (r){ inp.value=v.replace(r[0],""); if (r[1]) m.k=r[1]; } }
  return m; }
function clearSlash(f){ delete f.dataset.mode; f.querySelector(".sl-chip")?.remove(); }
function setSlash(f, mode, label){ f.dataset.mode=JSON.stringify(mode); let c=f.querySelector(".sl-chip"); if(!c){ c=document.createElement("button"); c.type="button"; c.className="sl-chip"; c.title=T("sl_clear"); c.addEventListener("click",()=>{ clearSlash(f); f.querySelector("input")?.focus(); }); f.prepend(c); } c.textContent=label+" ✕"; }
function slashCmds(f){
  const cmds=[], add=(icon,label,kw,run)=>cmds.push({icon,label,kw:(label+" "+kw).toLowerCase(),run});
  if (f.dataset.act==="dl-add"){ add("•",T("sl_bullet"),"bulleted list bullet 項目符號 xmfh",(f)=>setSlash(f,{k:"ul"},"• "+T("sl_bullet")));
    add("1.",T("sl_numbered"),"numbered list number 編號 bh",(f)=>setSlash(f,{k:"ol"},"1. "+T("sl_numbered")));
    add("☐",T("sl_todo"),"todo checkbox 待辦 dd",(f)=>setSlash(f,{k:"td"},"☐ "+T("sl_todo"))); return cmds; }
  add("☐",T("sl_todo"),"todo checkbox 待辦 dd",(f)=>clearSlash(f));
  add("•",T("sl_bullet"),"bulleted list bullet 項目符號 xmfh",(f)=>setSlash(f,{k:"ul"},"• "+T("sl_bullet")));
  add("1.",T("sl_numbered"),"numbered list number 編號 bh",(f)=>setSlash(f,{k:"ol"},"1. "+T("sl_numbered")));
  add("▸",T("sl_toggle"),"toggle list 折疊 zd",(f)=>setSlash(f,{k:"tg"},"▸ "+T("sl_toggle")));
  add("▦",T("sl_table"),"table grid 表格 bg",(f)=>{ setSlash(f,{k:"tb"},"▦ "+T("sl_table")); const i=f.querySelector("input[type=text]"); if (i && !i.value.trim()) f.requestSubmit(); });
  return cmds; }
function slashClose(){ SL.inp=null; slEl.hidden=true; slEl.innerHTML=""; }
function slashRender(){
  if (!SL.list.length){ slEl.innerHTML=`<p class="empty mini">${T("sl_none")}</p>`; }
  else slEl.innerHTML=`<div class="ctx-h">${T("sl_title")}</div>`+SL.list.map((c,i)=>`<button type="button" role="option" class="${i===SL.i?"on":""}" data-sl="${i}" aria-selected="${i===SL.i}"><span class="sl-ic">${esc(c.icon)}</span>${esc(c.label)}</button>`).join("");
  slEl.hidden=false; const r=SL.inp.getBoundingClientRect(), h=slEl.offsetHeight, w=slEl.offsetWidth;
  slEl.style.left=Math.max(8,Math.min(r.left, innerWidth-w-8))+"px"; slEl.style.top=(r.bottom+h+8>innerHeight ? Math.max(8,r.top-h-4) : r.bottom+4)+"px";
  slEl.querySelector("button.on")?.scrollIntoView({block:"nearest"}); }
function slashCheck(inp){
  const f=inp.form; if (!f || !["it-add","task-add","dl-add"].includes(f.dataset.act) || inp.type!=="text") { if (SL.inp) slashClose(); return; }
  const v=inp.value.slice(0, inp.selectionStart ?? inp.value.length), m=v.match(/(^|\s)[\/／]([^\s\/／]*)$/);
  if (!m){ if (SL.inp) slashClose(); return; }
  const q=m[2].toLowerCase(), all=slashCmds(f);
  SL.inp=inp; SL.at=v.length-m[2].length-1; SL.list=all.filter(c=>!q || c.kw.includes(q)); SL.i=Math.min(SL.i, Math.max(0,SL.list.length-1)); if (SL.list.length===0 && q.length>12) return slashClose();
  slashRender(); }
function slashPick(i){ const c=SL.list[i], inp=SL.inp; if(!c||!inp) return; const f=inp.form, end=inp.selectionStart ?? inp.value.length;
  inp.value=(inp.value.slice(0,SL.at)+inp.value.slice(end)).replace(/\s+$/,m=>m); slashClose(); c.run(f,inp); if (document.body.contains(inp)) inp.focus(); }
document.addEventListener("input", e=>{ const t=e.target; if (t.tagName==="INPUT"){ if (!e.isComposing) { if (!SL.inp) SL.i=0; slashCheck(t); } } });
document.addEventListener("compositionend", e=>{ if (e.target.tagName==="INPUT") slashCheck(e.target); });
document.addEventListener("keydown", e=>{ if (!SL.inp || e.target!==SL.inp || e.isComposing) return;
  if (e.key==="ArrowDown"){ e.preventDefault(); SL.i=(SL.i+1)%Math.max(1,SL.list.length); slashRender(); }
  else if (e.key==="ArrowUp"){ e.preventDefault(); SL.i=(SL.i-1+SL.list.length)%Math.max(1,SL.list.length); slashRender(); }
  else if ((e.key==="Enter"||e.key==="Tab") && SL.list.length){ e.preventDefault(); e.stopImmediatePropagation(); slashPick(SL.i); }
  else if (e.key==="Escape"){ e.preventDefault(); slashClose(); } }, true);
slEl.addEventListener("pointerdown", e=>{ e.preventDefault(); const b=e.target.closest("[data-sl]"); if (b) slashPick(+b.dataset.sl); });
document.addEventListener("focusout", e=>{ if (SL.inp && e.target===SL.inp) setTimeout(()=>{ if (document.activeElement!==SL.inp) slashClose(); },0); });
/* right-click menu for the cards on HOME: delete a card, or add one in that row */
const cmEl=document.createElement("div"); cmEl.id="cmenu"; cmEl.className="ctx cm"; cmEl.hidden=true; cmEl.setAttribute("role","menu"); document.body.appendChild(cmEl);
function renderCm(){ const c=S.cm; if(!c){ cmEl.hidden=true; cmEl.innerHTML=""; return; }
  const btn=(act,label,data="")=>`<button role="menuitem" data-act="${act}" ${data}>${label}</button>`;
  let h="";
  if (c.row==="ov"){ if (c.id) h+=btn("cm-ov-del",`✕ ${T("cm_del_card")}`,`data-id="${esc(c.id)}"`);
    const shown=new Set(ovCards()), miss=ovAll().filter(x=>!shown.has(x));
    h+=`<div class="ctx-h">${T("cm_add_card")}</div>` + (miss.length?miss.map(x=>btn("cm-ov-add","＋ "+esc(ovLabel(x)),`data-id="${esc(x)}"`)).join(""):`<p class="empty mini">${T("cm_all_shown")}</p>`);
    if (settings().ovCards) h+=btn("cm-ov-reset",T("cm_reset")); }
  else if (c.row==="cmr"){ const t=c.title?`「${esc(c.title.length>18?c.title.slice(0,18)+"…":c.title)}」`:"";
    if (CMR[c.k].set) h+=btn("cmr-edit",`✎ ${T("cmr_edit")}${t}`,`data-key="${esc(c.key)}"`);
    if (c.k==="task"){ let a={}; try{ a=JSON.parse(c.key); }catch(_){} h+=remBtn(task(a.id), btn); }
    if (c.k==="group" && S.exClip){ let a={}; try{ a=JSON.parse(c.key); }catch(_){} h+=btn("exc-paste",`⎘ ${T("exc_paste_grp", esc(S.exClip.name))}`,`data-g="${esc(a.id||"")}"`); }
    if (CMR[c.k].del) h+=btn("cmr-del",S.confirmDel==="cm:"+c.key?`✕ ${T("confirm_del")}${t}`:`✕ ${T("del")}${t}`,`data-key="${esc(c.key)}"`); }
  else if (c.row==="ex"){ const r=gymPlan().routines.find(x=>x.id===S.gymR), x=r&&r.groups.find(g=>g.id===c.g)?.ex.find(x=>x.id===c.xid);
    if (x){ const d=`data-g="${c.g}" data-x="${c.xid}"`; h+=btn("ex-ren-go",`✎ ${T("ex_ren")}`,d)+btn("exc-copy",`⧉ ${T("exc_copy")}`,d)+btn("exc-cut",`✂ ${T("exc_cut")}`,d)+btn("ex-assist",`${x.assist?"✓ ":""}${T("as_menu")}`,d);
      if (S.exClip && !(S.exClip.cut && S.exClip.x===c.xid)) h+=btn("exc-paste",`⎘ ${T("exc_paste_below", esc(S.exClip.name))}`,d);
      h+=`<div class="ctx-sep"></div>`+btn("gym-ex-del",`✕ ${T("gym_del_ex")}`,d); } }
  else if (c.row==="pgd"){ const pg=program(), rs=gymPlan().routines, cur=pg&&pg.days[c.d];
    h+=`<div class="ctx-h">${T("pgd_h", T("wd")[+c.d])}</div>`+rs.map(r=>btn("pgd-set",`${r.id===cur?"✓ ":""}${esc(r.name.replace(/[（(].*$/,"").trim())}`,`data-d="${c.d}" data-r="${r.id}"`)).join("")+btn("pgd-set",`${!cur?"✓ ":""}${T("pg_rest_day")}`,`data-d="${c.d}" data-r=""`); }
  else if (c.row==="exg"){ if (S.exClip) h+=btn("exc-paste",`⎘ ${T("exc_paste_grp", esc(S.exClip.name))}`,`data-g="${c.g}"`); }
  else if (c.row==="dl"){ const a=dlList(), i=a.findIndex(x=>x.id===c.dl), x=a[i];
    if (x){ if (x.k!=="hr") h+=fmBar({k:"dl",id:x.id}); h+=btn("cm-edit",`✎ ${T("cm_edit_item", esc(x.t))}`,`data-dl="${x.id}"`)+btn("pl-open",`☰ ${T("pl_see")}`,`data-key="dl:${x.id}"`);
      h+=`<div class="ctx-h">${T("dl_turn")}</div>`+[["ul","• "+T("sl_bullet")],["ol","1. "+T("sl_numbered")],["td","☐ "+T("sl_todo")]].filter(([k])=>k!==dlKind(x)).map(([k,l])=>btn("dl-kind",l,`data-id="${x.id}" data-k="${k}"`)).join("")+`<div class="ctx-sep"></div>`;
      if (i>0) h+=btn("dl-move",`↑ ${T("dl_up")}`,`data-id="${x.id}" data-n="-1"`); if (i<a.length-1) h+=btn("dl-move",`↓ ${T("dl_down")}`,`data-id="${x.id}" data-n="1"`);
      h+=btn("dl-del",`✕ ${T("cm_del_item", esc(x.t))}`,`data-id="${x.id}"`)+`<div class="ctx-sep"></div>`; }
    h+=`<div class="ctx-h">${T("cm_add_item")}</div><form class="add" data-act="dl-add"><input type="text" id="cm-dl" placeholder="${T("add_enter")}" autocomplete="off"></form>`; }
  else if (c.row==="col"){
    if (c.task){ const tk=task(c.task); if (tk && tk.k!=="hr") h+=fmBar({k:"task",id:tk.id}); if (tk) h+=btn("cm-edit",`✎ ${T("cm_edit_item", esc(tk.title))}`,`data-task="${tk.id}"`); }
    if (c.task){ const tk=task(c.task); if (tk && tk.k!=="tb") h+=`<div class="ctx-h">${T("dl_turn")}</div>`+[["","☐ "+T("sl_todo")],["ul","• "+T("sl_bullet")],["ol","1. "+T("sl_numbered")],["tg","▸ "+T("sl_toggle")]].filter(([k])=>k!==(tk.k||"")).map(([k,l])=>btn("task-kind",l,`data-id="${tk.id}" data-k="${k}"`)).join("")+`<div class="ctx-sep"></div>`; }
    if (c.task){ const tk=task(c.task), L_=tk&&!tk.done ? colOpen(tk.bucket) : [], i=L_.indexOf(c.task); if (i>0) h+=btn("task-ord",`↑ ${T("dl_up")}`,`data-id="${c.task}" data-n="-1"`); if (i>=0 && i<L_.length-1) h+=btn("task-ord",`↓ ${T("dl_down")}`,`data-id="${c.task}" data-n="1"`); if (i>=0 && (i>0||i<L_.length-1)) h+=`<div class="ctx-sep"></div>`; }
    if (c.task){ const r=remBtn(task(c.task), btn); if (r) h+=r+`<div class="ctx-sep"></div>`; }
    if (c.task){ const tk=task(c.task); if (tk) h+=btn("task-del",`✕ ${T("cm_del_item", esc(tk.title))}`,`data-id="${tk.id}"`); }
    if (c.id && allTasks().some(t=>t.bucket===c.id && typeof t.ord==="number")) h+=btn("task-sortdate",`⇅ ${T("t_sortdate")}`,`data-id="${esc(c.id)}"`)+`<div class="ctx-sep"></div>`;
    if (c.id) h+=`<div class="ctx-h">${T("cm_add_item")}</div><form class="add" data-act="task-add" data-bucket="${esc(c.id)}"><input type="text" id="cm-task" placeholder="${T("add_enter")}" autocomplete="off"><input type="date" id="cm-task-due" title="${T("due_title")}"></form><div class="ctx-sep"></div>`;
    if (c.id){ const b=bucketList().find(x=>x.id===c.id); h+=btn("cm-col-del",`✕ ${T("cm_del_col", b?bName(b):"")}`,`data-id="${esc(c.id)}"`); }
    h+=`<div class="ctx-h">${T("cm_add_col")}</div><form class="add" data-act="cm-col-add"><input type="text" id="cm-col-name" placeholder="${T("cm_col_ph")}" autocomplete="off"></form>`; }
  else if (c.row==="day"){ const list=dayCards(), nx=addDays(list[list.length-1],1);
    if (c.id){ const it=c.item, sec=c.sec;
      if (c.dlv){ const a=dlList(), i=a.findIndex(x=>x.id===c.dlv), x=a[i];
        if (x){ const own=(day(c.id).dlx||{})[x.id]!=null; h+=fmBar({k:"dl",id:x.id});
          h+=btn("dl-day-edit",`✎ ${T("dl_day_edit")}`,`data-dl="${x.id}" data-date="${c.id}"`)+btn("pl-open",`☰ ${T("pl_see")}`,`data-key="dl:${x.id}"`);
          if (own) h+=btn("dl-day-reset",`↺ ${T("dl_day_reset", esc(x.t))}`,`data-dl="${x.id}" data-date="${c.id}"`);
          h+=`<div class="ctx-sep"></div><div class="ctx-h">${T("dl_all_h")}</div>`+btn("cm-edit",`✎ ${T("cm_edit_item", esc(x.t))}`,`data-dl="${x.id}" data-date="${c.id}"`);
          if (i>0) h+=btn("dl-move",`↑ ${T("dl_up")}`,`data-id="${x.id}" data-n="-1"`); if (i<a.length-1) h+=btn("dl-move",`↓ ${T("dl_down")}`,`data-id="${x.id}" data-n="1"`);
          h+=btn("dl-del",`✕ ${T("cm_del_item", esc(x.t))}`,`data-id="${x.id}"`)+`<div class="ctx-sep"></div>`; } }
      if (it){ const r={k:"it",date:it.date,pi:+it.pi,id:it.id}, o=itFind(r); if (o && o.k!=="hr") h+=fmBar(r); }
      if (it && c.title) h+=btn("cm-edit",`✎ ${T("cm_edit_item", esc(c.title))}`,`data-date="${it.date}" data-pi="${it.pi}" data-id="${it.id}"`);
      if (it) h+=btn("it-del",`✕ ${T("cm_del_item", esc(c.title))}`,`data-date="${it.date}" data-pi="${it.pi}" data-id="${it.id}"`);
      if (sec && !it && !c.dlv){ const on=pinned().includes(sec.name);
        h+= on ? btn("cm-unpin",`☆ ${T("cm_unpin", esc(sec.name))}`,`data-name="${esc(sec.name)}"`) : btn("cm-pin",`★ ${T("cm_pin", esc(sec.name))}`,`data-name="${esc(sec.name)}"`);
        h+=`<div class="ctx-h">${T("cm_ren_sec")}</div><form class="add" data-act="cm-sec-ren" data-name="${esc(sec.name)}"><input type="text" id="cm-sec-ren" value="${esc(sec.name)}" autocomplete="off" aria-label="${T("cm_ren_sec")}"></form><div class="ctx-sep"></div>`;
        if (sec.pi!=null) h+=btn("proj-del",`✕ ${T("cm_del_sec", esc(sec.name))}`,`data-date="${c.id}" data-pi="${sec.pi}"`); }
      h+=`<div class="ctx-h">${sec?T("cm_add_item_to", esc(sec.name)):T("cm_add_item")}</div><form class="add" data-act="it-add" data-date="${c.id}" ${sec?`data-proj="${esc(sec.name)}"`:""}><input type="text" id="cm-it" placeholder="${T("todo_ph")}" autocomplete="off"></form>`;
      const d=day(c.id), have=new Set((d.projects||[]).map(p=>p.name)); if (c.id>=today()) pinned().forEach(n=>have.add(n));
      const opts=settings().projects.filter(p=>!have.has(p));
      if (opts.length) h+=`<div class="ctx-h">${T("cm_add_sec")}</div>`+opts.map(p=>btn("cm-sec-add","＋ "+esc(p),`data-date="${c.id}" data-name="${esc(p)}"`)).join("");
      h+=`<div class="ctx-sep"></div>`; }
    if (c.id) h+=btn("cm-day-del",`✕ ${T("cm_del_day", md(c.id))}`,`data-date="${c.id}"`)+(c.id===list[0]?`<p class="empty mini">${T("cm_day_first", md(nx))}</p>`:"");
    h+=`<div class="ctx-h">${T("cm_add_day")}</div>`+btn("cm-day-add",`＋ ${md(nx)} ${dow(nx)}`,`data-date="${nx}"`)+`<form class="add" data-act="cm-day-pick"><input type="date" id="cm-day-date" aria-label="${T("cm_pick_day")}"><button class="ghost mini" type="submit">${T("cm_add")}</button></form>`
      + (list.length>=DAY_MAX?`<p class="empty mini">${T("cm_day_max")}</p>`:""); }
  else if (c.row==="txt"){
    if (c.tk) h+=btn("tx-hide", T("tx_del", esc(c.title)), `data-key="${esc(c.tk)}"`);
    else if (c.note) h+=btn("tx-note-del", T("tx_del", esc(c.title)), `data-id="${esc(c.note)}"`);
    else { h+=btn("tx-add", T("tx_add"));
      const hid=Object.keys(settings().hideTk||{}); if (hid.length) h+=`<div class="ctx-h">${T("tx_restore")}</div>`+hid.map(k=>btn("tx-unhide","↺ "+esc(T(k)),`data-key="${esc(k)}"`)).join(""); } }
  if (c.row==="pg"){ const hid=hidPages().includes(c.k), nm=T("nav_"+c.k); h+=`<div class="ctx-h">${T("pg_menu_h", esc(nm))}</div>`+(hid?btn("pg-show",`↺ ${T("pg_show")}`,`data-k="${c.k}"`):btn("pg-hide",`◌ ${T("pg_hide")}`,`data-k="${c.k}"`)); }
  if (c.hb && S.tab==="home" && HB_ALL.includes(c.hb)) h+=(h?`<div class="ctx-sep"></div>`:"")+hbMenu(c.hb, btn);
  if (!h){ cmEl.hidden=true; return; }
  cmEl.innerHTML=h; cmEl.hidden=false;
  const w=cmEl.offsetWidth, hh=cmEl.offsetHeight; cmEl.style.left=Math.max(8,Math.min(c.x, innerWidth-w-8))+"px"; cmEl.style.top=Math.max(8,Math.min(c.y, innerHeight-hh-8))+"px";
}
/* free text boxes: settings.notes [{id, tab, at, text}], placed after the page block "at" */
function blockKey(v, el){ const kids=[...v.children]; const i=kids.indexOf(el); return el.id ? "#"+el.id : "i"+i; }
function injectNotes(v){
  const ns=(settings().notes||[]).filter(n=>n.tab===S.tab); if (!ns.length) return;
  const kids=[...v.children];
  ns.forEach(n=>{ const p=document.createElement("p"); p.className="unote"; p.dataset.note=n.id; p.textContent=n.text||"";
    if (S.edit){ p.contentEditable="plaintext-only"; p.spellcheck=false; p.dataset.ph=T("tx_ph"); }
    let at=null; if (n.at && n.at[0]==="#") at=kids.find(k=>k.id===n.at.slice(1)); else if (n.at) at=kids[+n.at.slice(1)];
    // keep notes after earlier notes placed at the same block
    if (at){ let ref=at; while (ref.nextSibling && ref.nextSibling.classList && ref.nextSibling.classList.contains("unote")) ref=ref.nextSibling; ref.after(p); }
    else if (n.at==="top") v.prepend(p); else v.appendChild(p); });
}
document.addEventListener("focusout", e=>{ const el=e.target; if (!el.classList || !el.classList.contains("unote") || !el.isContentEditable) return;
  const id=el.dataset.note, v=el.innerText.replace(/\n+$/,""); const st=clone(settings()); const n=(st.notes||[]).find(x=>x.id===id); if (!n) return;
  if (!v.trim()){ st.notes=st.notes.filter(x=>x.id!==id); save("settings/main",st,50); setTimeout(()=>{ if(!isTyping()) render(); },0); return; }
  if (n.text===v) return; n.text=v; save("settings/main",st,50); toast(T("edit_saved")); }, true);
/* edit mode: right-click a text box to delete it, empty space to add one */
document.addEventListener("contextmenu", e=>{
  const t=e.target; if (!S.edit || !t.closest || t.closest("#cmenu")) return;
  const v=document.getElementById("view"), hero=t.closest("#heroTitle,.hero,header");
  const tk=t.closest("[data-tk]"), note=t.closest(".unote");
  let c=null;
  if (tk && !(settings().hideTk||{})[tk.dataset.tk]) c={tk:tk.dataset.tk, title:(tk.textContent||"").slice(0,24)};
  else if (note) c={note:note.dataset.note, title:(note.textContent||T("tx_note")).slice(0,24)};
  else if (v.contains(t) && !t.closest("input,textarea,select,button,a,li,img,summary,.cell,.chip,[data-drag],[contenteditable],table")){
    let el=t; while (el && el.parentElement!==v) el=el.parentElement;
    c={at: el ? blockKey(v, el.classList.contains("unote")?(el.previousElementSibling||el):el) : "end"}; }
  else if (hero && !t.closest("input,button,a")) c={at:"top"};
  else if (t===document.body || t===document.documentElement || t===v.parentElement) c={at:"end"};
  if (!c) return; e.preventDefault(); e.stopPropagation(); S.ctx=null; S.cm={row:"txt", x:e.clientX, y:e.clientY, sy:scrollY, ...c}; renderCm(); }, true);
document.addEventListener("contextmenu", e=>{ const t=e.target; if (e.defaultPrevented || !t.closest || S.tab!=="gym" || S.edit || !S.exClip || t.closest("li[data-lpx],input,textarea,[data-cmr]")) return;
  const gc=t.closest(".gcard"), f=gc&&gc.querySelector('form[data-act="gym-ex-add"]'); if (!f) return; e.preventDefault(); S.cm={row:"exg", g:f.dataset.g, x:e.clientX, y:e.clientY}; renderCm(); });
document.addEventListener("contextmenu", e=>{ const t=e.target; if (!t.closest || S.tab!=="gym" || S.edit) return; const li=t.closest("li[data-lpx]"); if (!li || !t.closest(".ex-sum") || t.closest("input")) return;
  let a; try{ a=JSON.parse(li.dataset.lpx); }catch(_){ return; } e.preventDefault(); S.cm={row:"ex", g:a.g, xid:a.x, x:e.clientX, y:e.clientY}; renderCm(); });
document.addEventListener("contextmenu", e=>{
  const t=e.target; if (!t.closest || S.tab!=="home" || S.edit) return;
  if (t.closest("#cmenu") || t.closest("input,textarea,select,[contenteditable]")) return;
  if (t.closest("#s-cal") && !t.closest("#s-cal > .sec-h")) return;
  if (t.closest("#s-cal") && t.closest("button")) return;
  let row=null, id=null; const hb=t.closest("[data-hb]")?.dataset.hb||null;
  const ov=t.closest(".ov[data-card]"), col=t.closest(".col[data-bucket]"), dy=t.closest(".day[data-day]"), dlc=t.closest(".col.daily");
  let extra={};
  if (dlc){ row="dl"; const li=t.closest("li[data-dl]"); if (li) extra={dl:li.dataset.dl}; }
  else if (ov){ row="ov"; id=ov.dataset.card; } else if (t.closest("#s-overview")) row="ov";
  else if (col){ row="col"; id=col.dataset.bucket; const li=t.closest("li[data-task]"); if (li) extra={task:li.dataset.task}; } else if (t.closest("#s-tasks")) row="col";
  else if (dy){ row="day"; id=dy.dataset.day;
    const li=t.closest("li.item"), del=li&&li.querySelector('[data-act="it-del"]'), sec=t.closest("details.proj");
    if (del) extra={item:{...del.dataset}, title:li.querySelector(".t")?.textContent||""};
    else if (li && li.dataset.dlv) extra={dlv:li.dataset.dlv};
    if (sec){ const nm=sec.querySelector("summary")?.dataset.name; extra.sec={name:nm, pi:sec.dataset.pi??null}; } }
  else if (t.closest("#s-week")) row="day";
  if (!row && hb) row="hb";
  if (!row) return; e.preventDefault(); S.cm={row,id,x:e.clientX,y:e.clientY,sy:scrollY,...extra,hb}; renderCm(); });
/* right-click / long-press a page in the rail: tuck it away or bring it back */
document.addEventListener("contextmenu", e=>{ const n=e.target.closest && e.target.closest('#side .navb[data-tab]'); if (!n || S.edit) return; const k=n.dataset.tab; if (k==="home") return;
  e.preventDefault(); e.stopImmediatePropagation(); S.cm={row:"pg", k, x:e.clientX, y:e.clientY}; renderCm(); }, true);
/* long-press on a block heading opens the block menu (phones have no right-click) */
document.addEventListener("contextmenu", e=>{ const h=e.target.closest && e.target.closest('[data-lpm^="hb:"]'); if (!h || S.edit || S.tab!=="home" || e.defaultPrevented) return; if (h.closest("#side")){ e.preventDefault(); S.cm={row:"hb", hb:h.dataset.lpm.slice(3), x:e.clientX, y:e.clientY}; renderCm(); } }, true);
cmEl.addEventListener("click", e=>{ const b=e.target.closest("button[data-act]"); if (b && b.dataset.act==="fmt"){ let r; try{ r=JSON.parse(b.dataset.fr); }catch(_){ return; } fmSet(r, b.dataset.f, b.dataset.v); render(); renderCm(); return; } if (b && !b.closest("form")) setTimeout(()=>{ S.cm=null; renderCm(); },0); });
cmEl.addEventListener("submit", ()=>setTimeout(()=>{ S.cm=null; renderCm(); },0));
document.addEventListener("pointerdown", e=>{ if (S.cm && !e.target.closest("#cmenu")){ S.cm=null; renderCm(); } });
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && S.cm){ S.cm=null; renderCm(); } });
addEventListener("scroll", ()=>{ if (S.cm && Math.abs(scrollY-(S.cm.sy??scrollY))>60){ S.cm=null; renderCm(); } }, {passive:true});
/* drag routine chips to reorder */
let rtDrag=null;
const rtSide=(c,e)=>{ const b=c.getBoundingClientRect(); return e.clientX<b.left+b.width/2?"l":"r"; };
const rtClear=()=>document.querySelectorAll(".chip.ins-l,.chip.ins-r,.chip.dragging").forEach(x=>x.classList.remove("ins-l","ins-r","dragging"));
document.addEventListener("dragstart", e=>{ const c=e.target.closest&&e.target.closest("[data-rt]"); if(!c) return; rtDrag=c.dataset.rt; c.classList.add("dragging"); e.dataTransfer.effectAllowed="move"; try{e.dataTransfer.setData("text/plain",rtDrag);}catch(_){} });
document.addEventListener("dragover", e=>{ const c=rtDrag && e.target.closest && e.target.closest("[data-rt]"); if(!c) return; e.preventDefault(); document.querySelectorAll(".chip.ins-l,.chip.ins-r").forEach(x=>x.classList.remove("ins-l","ins-r")); if(c.dataset.rt!==rtDrag) c.classList.add("ins-"+rtSide(c,e)); });
document.addEventListener("drop", e=>{ const c=rtDrag && e.target.closest && e.target.closest("[data-rt]"); if(!c) return; e.preventDefault();
  const from=rtDrag, to=c.dataset.rt, side=rtSide(c,e); rtDrag=null; rtClear(); if(from===to) return;
  const pl=clone(gymPlan()), rs=pl.routines, i=rs.findIndex(r=>r.id===from); if(i<0) return; const [m]=rs.splice(i,1);
  let j=rs.findIndex(r=>r.id===to); if(j<0) return; if(side==="r") j++; rs.splice(j,0,m); savePlan(pl); render(); });
document.addEventListener("dragend", ()=>{ rtDrag=null; rtClear(); });
let dlDrag=null;
document.addEventListener("dragstart", e=>{ const li=e.target.closest&&e.target.closest("[data-dl]"); if(!li) return; dlDrag=li.dataset.dl; e.dataTransfer.effectAllowed="move"; try{e.dataTransfer.setData("text/plain",dlDrag);}catch(_){} });
document.addEventListener("dragstart", e=>{ const li=e.target.closest&&e.target.closest("[data-task]"); if(!li) return; dragId=li.dataset.task; e.dataTransfer.effectAllowed="move"; try{e.dataTransfer.setData("text/plain",dragId);}catch(_){} });
const tInsClear=()=>document.querySelectorAll(".ins-t,.ins-b").forEach(x=>x.classList.remove("ins-t","ins-b"));
const tOver=(c,e)=>{ const li=e.target.closest("li[data-task]"); return li && c.contains(li) && li.parentElement===c.querySelector(".list") ? li : null; };
document.addEventListener("dragover", e=>{ const c=e.target.closest&&e.target.closest(".col"); if(!c||!(dragId||dlDrag)) return; e.preventDefault(); document.querySelectorAll(".col.drop").forEach(x=>x!==c&&x.classList.remove("drop")); c.classList.add("drop");
  if (dragId && c.dataset.bucket){ const li=tOver(c,e); tInsClear(); if (li && li.dataset.task!==dragId){ const r=li.getBoundingClientRect(); li.classList.add(e.clientY>r.top+r.height/2?"ins-b":"ins-t"); } } });
document.addEventListener("dragleave", e=>{ const c=e.target.closest&&e.target.closest(".col"); if(c && !c.contains(e.relatedTarget)) c.classList.remove("drop"); });
document.addEventListener("drop", e=>{ const c=e.target.closest&&e.target.closest(".col"); if(!c||!dlDrag) return; e.preventDefault(); const a=[...dlList()], x=a.find(i=>i.id===dlDrag); dlDrag=null; c.classList.remove("drop"); if (!x) return;
  if (c.classList.contains("daily")){ const over=e.target.closest("li[data-dl]"), rest=a.filter(i=>i.id!==x.id); let k=over?rest.findIndex(i=>i.id===over.dataset.dl):rest.length;
    if (over && k>=0){ const r=over.getBoundingClientRect(); if (e.clientY>r.top+r.height/2) k++; } else k=rest.length; rest.splice(k,0,x); dlSave(rest); }
  else if (c.dataset.bucket){ const id=uid(); save("tasks/"+id,{id,title:x.t,bucket:c.dataset.bucket,done:false,due:null,createdAt:Date.now()},50); dlSave(a.filter(i=>i.id!==x.id)); toast(T("moved_to",bName(bucketList().find(b=>b.id===c.dataset.bucket)||{id:c.dataset.bucket}))); }
  render(); });
document.addEventListener("drop", e=>{ const c=e.target.closest&&e.target.closest(".col"); if(!c||!dragId) return; e.preventDefault();
  if (c.classList.contains("daily")){ const t=task(dragId); dragId=null; c.classList.remove("drop"); if (t && !t.k){ dlSave([...dlList(), {id:uid(), t:t.title}]); remove("tasks/"+t.id); toast(T("moved_to",T("dl_title"))); } render(); return; }
  if (!c.dataset.bucket){ dragId=null; return; } const t=task(dragId), bk=c.dataset.bucket, li=tOver(c,e); tInsClear();
  if (t && !t.done && li && li.dataset.task!==t.id){ const L_=colOpen(bk).filter(x=>x!==t.id), r=li.getBoundingClientRect(); let k=L_.indexOf(li.dataset.task); if (e.clientY>r.top+r.height/2) k++; tPlace(t.id, bk, k); }
  else if (t && t.bucket!==bk) save("tasks/"+t.id,mvB(t,bk),50);
  dragId=null; render(); });
document.addEventListener("dragend", ()=>{ dragId=null; dlDrag=null; tInsClear(); document.querySelectorAll(".col.drop").forEach(x=>x.classList.remove("drop")); });

// double-click any named thing (group, routine, event, note…) to rename it in place, same as right-click → 編輯
function dlDayEdit(el){ const li=el.closest("li[data-dlv]"); if (!li) return; startInlineEdit(el,{dlDay:el.dataset.dlday, dl:li.dataset.dlv}); const r=document.createRange(); r.selectNodeContents(el); r.collapse(false); const sel=getSelection(); sel.removeAllRanges(); sel.addRange(r); }
document.addEventListener("click", e=>{ const el=e.target.closest&&e.target.closest(".day li[data-dlv] .t[data-dlday]"); if (!el || S.edit || el.isContentEditable || el.getAttribute("contenteditable")) return; e.preventDefault(); dlDayEdit(el); });
/* program week view: right-click a weekday to pick its routine (or rest) */
document.addEventListener("contextmenu", e=>{ const c=e.target.closest&&e.target.closest("[data-pgd]"); if (!c || S.edit) return; e.preventDefault(); e.stopImmediatePropagation(); S.cm={row:"pgd", d:c.dataset.pgd, x:e.clientX, y:e.clientY}; renderCm(); }, true);
/* double-click the text of a task, day item or daily-list item to edit it in place (same as right-click → 編輯) */
document.addEventListener("dblclick", e=>{ if (S.edit || !e.target.closest || e.target.closest("input,button,a,select,textarea,[data-cmr],[contenteditable]")) return; const li=e.target.closest("li.item"), t=li&&li.querySelector(".t"); if (!t || t.isContentEditable || t.closest("[data-cmr]") || t.hasAttribute("data-cmr") || t.dataset.dlday) return;
  let ref=null;
  if (li.dataset.task) ref={task:li.dataset.task}; else if (li.dataset.dl) ref={dl:li.dataset.dl};
  else { const del=li.querySelector('[data-act="it-del"]'); if (del) ref={date:del.dataset.date, pi:del.dataset.pi, id:del.dataset.id}; }
  if (!ref) return; e.preventDefault(); getSelection()?.removeAllRanges();
  const live=document.body.contains(t) ? t : (ref.task ? document.querySelector(`li[data-task="${ref.task}"] .t`) : ref.dl ? document.querySelector(`li[data-dl="${ref.dl}"] .t`) : document.querySelector(`[data-act="it-del"][data-date="${ref.date}"][data-pi="${ref.pi}"][data-id="${ref.id}"]`)?.closest("li")?.querySelector(".t"));
  if (live) startInlineEdit(live, ref); });
document.addEventListener("dblclick", e=>{ const el=e.target.closest&&e.target.closest("[data-cmr]"); if (!el || S.edit) return; let a; try{ a=JSON.parse(el.dataset.cmr); }catch(_){ return; } if (!CMR[a.k] || !CMR[a.k].set) return; e.preventDefault(); getSelection()?.removeAllRanges(); cmrEdit(el.dataset.cmr, cmrSame(el.dataset.cmr).indexOf(el)); });
