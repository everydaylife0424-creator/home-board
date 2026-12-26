/* ---------- rendering with focus + IME protection ---------- */
let composing=false, dirty=false;
document.addEventListener("compositionstart", ()=>composing=true);
document.addEventListener("compositionend", ()=>{ composing=false; if (dirty) softRender(); });
function isTyping(){ const a=document.activeElement; return a && (a.isContentEditable || a.tagName==="TEXTAREA" || (a.tagName==="INPUT" && /text|search|number/.test(a.type))); }
function softRender(){ if (composing || isTyping() || SP.rec) { dirty=true; return; } render(); }
/* Snapshots arrive in bursts (cache copy, then server copy, one per collection), so batch them into one render
   and skip a render when the data didn't change. Saves ~30 full redraws when the app opens and 2 per edit. */
let qRenderT=0;
function queueRender(){ if (!qRenderT) qRenderT=setTimeout(()=>{ qRenderT=0; softRender(); }, 24); }
function snapPut(key, o){ const same = S[key] && JSON.stringify(S[key])===JSON.stringify(o); S[key]=o; return !same; }
document.addEventListener("focusout", ()=>setTimeout(()=>{ if (dirty && !isTyping() && !composing) render(); },0));

function render(){
  if (qRenderT){ clearTimeout(qRenderT); qRenderT=0; }
  dirty=false; FIT_MEMO.clear(); if (!render._au && Object.keys(S.tasks).length){ render._au=true; setTimeout(()=>{ render._au=false; const a=autoAdopt(), u=autoUrgent(); if ((a||u) && !isTyping()) render(); },0); }
  const a=document.activeElement, fid=a && a.id, sel=a && "selectionStart" in a ? [a.selectionStart,a.selectionEnd] : null;
  const sx={}; document.querySelectorAll("[data-keep-scroll]").forEach(el=>sx[el.dataset.keepScroll]=el.scrollLeft);
  const sy={}; document.querySelectorAll("[data-keep-y]").forEach(el=>sy[el.dataset.keepY]=el.scrollTop);
  const v=document.getElementById("view"), wy=window.scrollY, ss=document.getElementById("sideInner").scrollTop;
  v.style.minHeight=v.offsetHeight+"px";
  document.documentElement.lang = S.lang==="en" ? "en" : "zh-Hant";
  renderSide();
  const eb=document.getElementById("editBar"); eb.hidden=!S.edit; eb.textContent=T("edit_hint");
  document.getElementById("pageTitle").innerHTML = S.tab==="home" ? L("app_title") : L("nav_"+S.tab);
  const n=new Date(); document.getElementById("todayLabel").textContent = T("today_label", n.getFullYear(), n.getMonth()+1, n.getDate(), T("wd")[n.getDay()]);
  v.innerHTML = (isStudy(S.tab)?studyBar():"") + (S.tab==="study" ? viewStudy() : S.tab==="home" ? viewHome() : S.tab==="review" ? viewWeekGrid()+viewReview() : S.tab==="gym" ? viewGym() : S.tab==="papers" ? viewPapers() : S.tab==="toeic" ? viewToeic() : S.tab==="speak" ? viewSpeak() : S.tab==="japan" ? viewJapan() : S.tab==="certs" ? viewCerts() : S.tab==="break" ? viewBreak() : S.tab==="write" ? viewWrite() : S.tab==="notes" ? viewNotes() : S.tab==="news" ? viewNews()+viewRadar() : S.tab==="cal" ? viewCal() : viewMoney());
  if (S.tab==="write") wrRestore();
  injectNotes(v);
  renderHero(); renderHdr(); renderPageIc(); renderInsp();
  if (S.tab==="home") positionPop();
  if (!S.cm) renderCm();
  document.querySelectorAll("[data-keep-scroll]").forEach(el=>{ if (sx[el.dataset.keepScroll]!=null) el.scrollLeft=sx[el.dataset.keepScroll]; });
  document.querySelectorAll("[data-keep-y]").forEach(el=>{ if (sy[el.dataset.keepY]!=null) el.scrollTop=sy[el.dataset.keepY]; });
  document.getElementById("sideInner").scrollTop = ss;
  v.style.minHeight=""; if (Math.abs(window.scrollY-wy)>1) window.scrollTo(0,wy);
  if (fid){ const el=document.getElementById(fid); if (el){ el.focus({preventScroll:true}); if (sel && "setSelectionRange" in el) try{ el.setSelectionRange(sel[0],sel[1]); }catch(e){} } }
  fxAfterRender(v);
  if (S.tab==="home" && !render._scrolled){ render._scrolled=true; const t=document.querySelector(".week .day.today"), w=document.querySelector(".week"); if (t&&w) w.scrollLeft=Math.max(0,t.offsetLeft-w.offsetLeft-8); }
}

/* ---------- left rail ---------- */
function renderSide(){
  const nb=navBadge(), page = k => `<button class="navb" data-act="nav" data-tab="${k}" data-lpm="pg:${k}" ${(k==="study"?isStudy(S.tab):S.tab===k)?'aria-current="page"':""}>${svg(k)}<span class="lbl">${L("nav_"+k)}</span>${k==="home"&&nb?`<span class="nbadge" title="${T("nb_tip",nb)}">${nb}</span>`:""}</button>`;
  const sec = (id, icon, label) => `<button class="navb sec" data-act="jump" data-to="${id}">${svg(icon)}<span class="lbl">${label}</span></button>`;
  const themeName = T("theme_"+S.theme);
  document.getElementById("sideInner").innerHTML = `
    <div class="brand"><span class="mark">H</span><span class="lbl">${L("app_title")}</span></div>
    ${railPages(page)}
    ${railSections()}
    <button class="navb" data-act="undo" title="⌘Z">${svg("undo")}<span class="lbl">${T("undo")}</span><span class="val lbl">⌘Z</span></button>
    <button class="navb" data-act="tr-open">${svg("trash")}<span class="lbl">${T("tr_title")}</span><span class="val lbl">${trList().length||""}</span></button>
    <div class="grp"><span class="lbl">${L("grp_switch")}</span></div>
    <button class="navb" data-act="lang">${svg("lang")}<span class="lbl">${L("lang_btn")}</span></button>
    <button class="navb" data-act="glass" aria-pressed="${glassOn()}">${svg("overview")}<span class="lbl">${L("glass_btn")}</span><span class="val lbl">${T(glassOn()?"glass_on":"glass_off")}</span></button>
    <button class="navb" data-act="theme">${svg("theme")}<span class="lbl">${L("theme_btn")}</span><span class="val lbl">${themeName}</span></button>
    <button class="navb" data-act="style" aria-expanded="${!!S.styleOpen}">${svg("style")}<span class="lbl">${L("style_btn")}</span><span class="val lbl">${T("style_"+S.style)} ${S.styleOpen?"▴":"▾"}</span></button>
    ${S.styleOpen?`<div class="stl-sub" role="group" aria-label="${T("style_btn")}">${STYLES.map(k=>`<button class="navb" data-act="style-set" data-v="${k}" aria-pressed="${S.style===k}"><span class="stl-dot"><i style="background:linear-gradient(135deg,${STYLE_DOT[k][0]} 50%,${STYLE_DOT[k][1]} 50%)"></i></span><span class="lbl">${T("style_"+k)}</span>${S.style===k?`<span class="val lbl">✓</span>`:""}</button>`).join("")}</div>`:""}
    ${G.mcp===undefined&&window.claude&&window.claude.use?(gcMcp().then(m=>{ if(m) render(); }),""):""}${G.mcp?`<button class="navb" data-act="gc-allow" ${G.busy?"disabled":""}>${svg("cal")}<span class="lbl">${T("gc_title")}</span><span class="val lbl">${G.mcp.ready&&G.mcp.ready()&&!G.err?T("gc_rail_on"):T("gc_rail_off")}</span></button>`:""}
    <button class="navb" data-act="toggle-settings" aria-pressed="${S.showSettings}">${svg("gear")}<span class="lbl">${L("proj_settings")}</span></button>
    <button class="navb" data-act="edit" aria-pressed="${S.edit}" ${S.edit?'aria-current="page"':""}>${svg("pen")}<span class="lbl">${T("edit_btn")}</span>${S.edit?`<span class="val lbl">${T("edit_on")}</span>`:""}</button>
    ${window.HOME_ACCOUNT?`<button class="navb" data-act="signout" title="${esc(window.HOME_ACCOUNT.email||"")}">${svg("out")}<span class="lbl">${T("signout")}</span><span class="val lbl">${esc((window.HOME_ACCOUNT.email||"").split("@")[0])}</span></button>`:""}`;
  document.getElementById("side").setAttribute("aria-label", T("menu"));
  const mb=document.getElementById("mbar"); if (mb){ mb.innerHTML=mbarHtml(); mb.setAttribute("aria-label", T("menu")); }
}
const side=document.getElementById("side"), scrim=document.getElementById("scrim");
function setSide(open){ side.classList.toggle("open", open); scrim.hidden = !(open && matchMedia("(max-width:700px)").matches); }
document.getElementById("menuBtn").addEventListener("click", ()=>setSide(!side.classList.contains("open")));
scrim.addEventListener("click", ()=>setSide(false));
// touch screens have no hover: a tap on the rail's empty space opens it
side.addEventListener("click", e=>{ if (!matchMedia("(hover:hover)").matches && !side.classList.contains("open") && !e.target.closest("[data-act]")) setSide(true); });
document.addEventListener("pointerdown", e=>{ if (side.classList.contains("open") && !side.contains(e.target) && e.target.id!=="menuBtn" && !e.target.closest("#menuBtn")) setSide(false); });

