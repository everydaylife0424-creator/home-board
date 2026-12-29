/* ---------- 2026-12 new look「玻璃工作台」: blurred wallpaper behind glass panels, grouped sidebar, page icon,
   行事曆 page (week cards + done calendar moved off home), task inspector panel. Adam picked it 2026-12-26.
   The look is per device (localStorage home.glass, default on); sidebar「玻璃外觀」turns it off. ---------- */
Object.assign(I18N.zh, { nav_cal:"行事曆", grp_other:"其他", glass_btn:"玻璃外觀", glass_on:"開", glass_off:"關",
  cal_sub:"每天的卡片和完成月曆，從首頁移過來", in_title:"標題", in_due:"日期", in_until:"到（多天才填）", in_time:"時間", in_note:"備註", in_bucket:"放在哪一欄",
  in_done:"標成完成", in_undone:"改回未完成", in_close:"關閉", in_del:"刪除", in_hint:"點任一件待辦就會在這裡打開",
  rd_here:"機會雷達", wp_btns:"桌布", hb_hid_n:n=>`收起來的段落 ${n} 個` });
Object.assign(I18N.en, { nav_cal:"Calendar", grp_other:"OTHER", glass_btn:"Glass look", glass_on:"On", glass_off:"Off",
  cal_sub:"Day cards and the done calendar, moved here from home", in_title:"Title", in_due:"Date", in_until:"Until (multi-day)", in_time:"Time", in_note:"Note", in_bucket:"Column",
  in_done:"Mark done", in_undone:"Mark not done", in_close:"Close", in_del:"Delete", in_hint:"Click any to-do to open it here",
  rd_here:"Opportunity radar", wp_btns:"Wallpaper", hb_hid_n:n=>`${n} hidden section${n===1?"":"s"}` });
ICON.cal2='<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17h2M11 17h2"/>';
ICON.x='<path d="M6 6l12 12M18 6L6 18"/>';

const glassOn=()=>lsGet("home.glass")!=="0";
function applyGlass(){ document.documentElement.classList.toggle("glass", glassOn()); }
applyGlass();

/* the blurred copy of this page's wallpaper behind everything (smallest built-in copy: it is blurred anyway) */
function glassWall(w){ const img=document.getElementById("bgwallImg"); if (!img || !w) return;
  const m=/^bg\/(\d+)\.jpg$/.exec(w.src||""), src=m && WPS.some(x=>x.file===w.src) ? `bg/r/${m[1]}-1200.jpg` : w.src;
  if (img.dataset.want!==src){ img.dataset.want=src; img.src=src; } }
document.getElementById("bgwallImg")?.addEventListener("error", e=>{ e.target.style.visibility="hidden"; });
document.getElementById("bgwallImg")?.addEventListener("load", e=>{ e.target.style.visibility=""; });

/* page icon over the cover, like a Notion page */
const PG_IC={home:"home", cal:"cal2", gym:"gym", study:"study", papers:"papers", news:"news", review:"review", money:"money",
  notes:"study", toeic:"study", speak:"study", write:"study", japan:"study", certs:"study", break:"break"};
function renderPageIc(){ const el=document.getElementById("pageIc"); if (!el) return; const k=PG_IC[S.tab]||"home"; el.innerHTML=svg(ICON[k]?k:"home"); }

/* 行事曆: the day cards and the done calendar used to sit on home */
function viewCal(){ const tasks=allTasks().filter(t=>!t.k);
  return `<p class="sub cal-intro">${T("cal_sub")}</p>${viewWeek()}${viewDoneCalendar(tasks)}`; }

/* touch screens have no hover: the wallpaper buttons stay hidden until the cover is tapped (they used to cover the photo all the time) */
document.getElementById("hero")?.addEventListener("click", e=>{ if (matchMedia("(hover:hover)").matches || e.target.closest("button")) return;
  const h=e.currentTarget; h.classList.add("show-btns"); clearTimeout(h._t); h._t=setTimeout(()=>h.classList.remove("show-btns"), 5000); });

/* ---------- task inspector: click a to-do (board or deadline list) and edit it on the right (phone: bottom sheet) ---------- */
function inspHtml(){ const t=S.insp && task(S.insp); if (!t) return "";
  const bl=bucketList(), cur=bl.some(b=>b.id===t.bucket)?t.bucket:bl[0].id;
  return `<div class="insp-h"><span class="sub">${esc(bName(bl.find(b=>b.id===cur)||{id:cur}))}</span><button class="icon-btn insp-x" data-act="insp-close" aria-label="${T("in_close")}">${svg("x")}</button></div>
    <label class="insp-f insp-t"><span>${T("in_title")}</span><textarea id="insp-title" rows="2" data-in="title">${esc(t.title||"")}</textarea></label>
    <div class="insp-2"><label class="insp-f"><span>${T("in_due")}</span><input type="date" id="insp-due" data-in="due" value="${t.due||""}"></label>
      <label class="insp-f"><span>${T("in_until")}</span><input type="date" id="insp-until" data-in="until" value="${qkU(t)||""}" ${t.due?`min="${addDays(t.due,1)}"`:"disabled"}></label>
      <label class="insp-f"><span>${T("in_time")}</span><input type="time" id="insp-time" data-in="time" value="${t.time||""}"></label></div>
    <div class="insp-f"><span>${T("in_bucket")}</span><div class="insp-seg" role="group">${bl.map(b=>`<button data-act="insp-bucket" data-to="${b.id}" aria-pressed="${b.id===cur}">${esc(bName(b))}</button>`).join("")}</div></div>
    <label class="insp-f"><span>${T("in_note")}</span><textarea id="insp-note" rows="4" data-in="note">${esc(t.note||"")}</textarea></label>
    <div class="insp-acts"><button class="primary" data-act="insp-done">${t.done?T("in_undone"):T("in_done")}</button><button class="ghost insp-del" data-act="insp-del">${T("in_del")}</button></div>`; }
function renderInsp(){ let el=document.getElementById("insp"); const on=!!(S.insp && task(S.insp));
  if (!on){ if (el) el.remove(); document.documentElement.classList.remove("insp-on"); return; }
  if (!el){ el=document.createElement("aside"); el.id="insp"; el.className="insp"; el.setAttribute("aria-label", T("in_title")); document.body.appendChild(el); }
  if (el.dataset.id===S.insp && el.contains(document.activeElement)) return; // don't wipe a field while it is being typed in
  el.dataset.id=S.insp; el.innerHTML=inspHtml(); document.documentElement.classList.add("insp-on");
  document.querySelectorAll(".insp-sel").forEach(x=>x.classList.remove("insp-sel"));
  document.querySelectorAll(`[data-task="${S.insp}"],[data-insp="${S.insp}"]`).forEach(x=>x.classList.add("insp-sel")); }
function inspOpen(id){ S.insp=id; renderInsp(); }
function inspSave(f){ const t=task(S.insp); if (!t) return; const n={...t}; f(n); save("tasks/"+n.id, n, 300); }
document.addEventListener("click", e=>{
  const b=e.target.closest("[data-act^=insp-]");
  if (b){ const t=task(S.insp); e.preventDefault(); e.stopPropagation();
    if (b.dataset.act==="insp-close"){ S.insp=null; renderInsp(); return; }
    if (!t) return;
    if (b.dataset.act==="insp-bucket"){ const n=mvB(task(t.id), b.dataset.to); save("tasks/"+n.id, n, 50); render(); }
    else if (b.dataset.act==="insp-done"){ const n={...t, done:!t.done, doneAt:!t.done?Date.now():null}; save("tasks/"+n.id, n, 50); render(); }
    else if (b.dataset.act==="insp-del"){ S.insp=null; remove("tasks/"+t.id); render(); toast(T("deleted")); }
    return; }
  if (!glassOn() || e.defaultPrevented) return;
  const li=e.target.closest("li.item[data-task],li.item[data-insp]");
  if (!li || e.target.closest("input,button,a,select,textarea,[contenteditable=true],[contenteditable=plaintext-only],.acts,.cmr-in,.inline-edit")) return;
  if (S.edit || window.getSelection()?.toString()) return;
  const id=li.dataset.task||li.dataset.insp; if (!task(id) || task(id).k) return;
  // wait a moment: a double-click still renames in place, as everywhere else
  clearTimeout(inspOpen.t); if (e.detail>1) return;
  inspOpen.t=setTimeout(()=>{ if (S.insp===id){ S.insp=null; renderInsp(); } else inspOpen(id); }, 240);
});
document.addEventListener("dblclick", ()=>clearTimeout(inspOpen.t), true);
document.addEventListener("input", e=>{ const f=e.target.closest?.("#insp [data-in]"); if (!f) return; const k=f.dataset.in, v=f.value;
  inspSave(n=>{ if (v) n[k]=v; else if (k==="title") n.title=""; else { if (k==="due") n.due=null; else delete n[k]; } }); });
document.addEventListener("change", e=>{ if (e.target.closest?.("#insp [data-in]")) { const t=task(S.insp); if (t){ clearTimeout(timers.get("tasks/"+t.id)); flush("tasks/"+t.id); } setTimeout(render, 0); } });
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && S.insp && !document.querySelector(".dlg,.ctx")){ S.insp=null; renderInsp(); } });
