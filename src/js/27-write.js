/* ---------- English writing (寫作), its own page: new task on Mon/Wed/Fri (write → compare with the model → rewrite, Hanaoka 2007), Tue/Thu = 10-minute no-notes redo of
   the latest task's key sentences; each new task starts with the key sentences from ~1 week (3 sessions) and ~1 month (12 sessions) ago.
   Docs live in the speak collection: speak/wr_<date> {type:"wr",date,k,draft,rw,redo,words,sec,sub,checks,done,fb} and speak/wrr_<date> {type:"wrr",date,k,ans,shown,done}.
   fb is written each night by tools/weekly.py write-fb {sum, score:{task,clear,tone,acc}, fix:[{was,now,why}], better, tags:[]}.
   settings.write overrides WR_DEF; settings.write.stop=true hides the rows. ---------- */
const WR_DEF={start:"2026-12-28", end:"2027-02-19", wd:[1,3,5], rd:[2,4], mins:30, rmins:10, zh:true, jmins:10,
  off:[{from:"2027-01-06",to:"2027-01-15",why:"清大管顧競賽"},{from:"2027-02-05",to:"2027-02-06",why:"過年"},{from:"2027-02-20",to:"2027-02-21",why:"多益"}]};
const WR={t0:{}, memo:new Map()};
function wrCfg(){ const s=settings().write||{}; return {...WR_DEF, ...s}; }
/* Tue/Thu = 中文記事 (a short, feeling-first Chinese journal) instead of the English redo; the redo's 3 sentences move into the next new task's warm-up.
   Entries: speak/jr_<date> {type:"jr",date,text,done,share,fb:{note,line,try}}; Claude only reads an entry when share=true (off by default). */
function wrJr(){ return wrCfg().zh!==false; }
function wrStop(){ return !!(settings().write||{}).stop; }
function wrOff(ds){ return (wrCfg().off||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function wrSessions(){ const c=wrCfg(), key=JSON.stringify(c); if (WR.memo.has(key)) return WR.memo.get(key); const out=[];
  if (c.start) for (let d=c.start, i=0; out.length<WR_TASKS.length && i<500 && (!c.end || d<=c.end); d=addDays(d,1), i++) if ((c.wd||[]).includes(parse(d).getDay()) && !wrOff(d)) out.push(d);
  WR.memo.set(key,out); return out; }
/* "new" | "redo" | null; a redo day redoes the latest session before it */
function wrKind(ds){ if (wrStop()) return null; const c=wrCfg(), L=wrSessions(); if (L.includes(ds)) return "new";
  if (!L.length || ds<=L[0] || ds>addDays(L[L.length-1],3) || (c.end && ds>c.end) || wrOff(ds) || !(c.rd||[]).includes(parse(ds).getDay())) return null; return wrJr()?"jr":"redo"; }
function wrIdx(ds){ const L=wrSessions(), i=L.indexOf(ds); if (i>=0) return i; let k=-1; L.forEach((d,j)=>{ if (d<ds) k=j; }); return k; }
function wrDoc(id){ return pending.get("speak/"+id) || S.speak[id] || null; }
function wrPfx(k){ return k==="new"?"wr_":k==="jr"?"jr_":"wrr_"; }
function wrDone(ds){ const k=wrKind(ds); return !!k && !!(wrDoc(wrPfx(k)+ds)||{}).done; }
function wrSave(x){ save("speak/"+x.id, x, 300); }
function wrNext(ds){ for (let d=ds, i=0; i<120; d=addDays(d,1), i++) if (wrKind(d)) return d; return null; }
function wrMins(ds){ const c=wrCfg(), k=wrKind(ds); if (!k) return 0; return k==="jr" ? c.jmins : k==="redo" ? c.rmins : (WR_TASKS[wrIdx(ds)]||{}).mins || c.mins; }
function wrTaskText(ds){ const k=wrKind(ds), i=wrIdx(ds), x=WR_TASKS[i]; if (k==="jr") return T("wr_task_jr", wrMins(ds)); if (!x) return ""; return k==="new" ? T("wr_task_new", i+1, x.title, wrMins(ds)) : T("wr_task_redo", i+1, wrMins(ds)); }
function wrVirtualLi(ds){ const k=wrKind(ds); if (!k) return ""; const done=wrDone(ds);
  return `<li class="item tc-v ${done?"done":""}"><input type="checkbox" data-act="wr-toggle" data-date="${ds}" ${done?"checked":""} aria-label="${T("done")}"><span class="t">✍️ ${esc(wrTaskText(ds))}</span><span class="acts"><button class="ghost mini" data-act="wr-go" data-date="${ds}">${T("sk_go")}</button></span></li>`; }
function wrSetDone(ds, on){ const k=wrKind(ds); if (!k) return; const id=wrPfx(k)+ds; wrSave({...(wrDoc(id)||{}), id, type:k==="new"?"wr":k==="jr"?"jr":"wrr", date:ds, k:wrIdx(ds), done:on}); }
function wrCount(s){ return (String(s||"").match(/[A-Za-z0-9][A-Za-z0-9'’\-]*/g)||[]).length; }
function wrL(x, f){ return S.lang==="en" && x[f==="zh"?"en":f] ? x[f==="zh"?"en":f] : x[f]; }
/* the key sentences to redo: [{n, zh, en, mine}] where mine = Claude's improved version when it exists */
function wrKeys(i){ const x=WR_TASKS[i]; if (!x) return []; return x.keys.map(([zh,en])=>({n:i+1, zh, en})); }
function wrKeyList(rows, ds, field){ const doc=wrDoc(field+ds)||{}, ans=doc.ans||[], shown=!!doc.shown;
  return `<ol class="wr-keys">${rows.map((r,j)=>`<li><div>${esc(r.zh)} <span class="sub">S${r.n}</span></div><input class="wr-key" data-d="${ds}" data-f="${field}" data-j="${j}" value="${esc(ans[j]||"")}" autocomplete="off" spellcheck="true" aria-label="${esc(r.zh)}">${shown?`<div class="wr-ans">${esc(r.en)}</div>`:""}</li>`).join("")}</ol>
    <div class="sp-tools">${shown?`<span class="sub">${T("wr_keys_cmp")}</span><button class="ghost mini" data-act="wr-keys-hide" data-d="${ds}" data-f="${field}">${T("wr_keys_again")}</button>`:`<button class="${field==="wrr_"?"primary":"ghost"}" data-act="wr-keys-show" data-d="${ds}" data-f="${field}">${T("wr_keys_show")}</button>`}</div>`; }
function wrFb(fb){ if (!fb) return `<p class="sub">${T("wr_fb_wait")}</p>`; const sc=fb.score||{};
  return `<div class="wr-fb"><p>${esc(fb.sum||"")}</p>${Object.keys(sc).length?`<p class="cf-meta">${["task","clear","tone","acc"].filter(k=>sc[k]!=null).map(k=>`<span class="cf-chip">${T("wr_sc")[k]} ${sc[k]}/5</span>`).join("")}</p>`:""}
    ${(fb.fix||[]).length?`<ol class="wr-fix">${fb.fix.map(f=>`<li><s>${esc(f.was||"")}</s> → <b>${esc(f.now||"")}</b>${f.why?`<div class="sub">${esc(f.why)}</div>`:""}</li>`).join("")}</ol>`:""}
    ${fb.better?`<details><summary>${T("wr_fb_better")}</summary><div class="sp-text wr-pre">${esc(fb.better)}</div></details>`:""}</div>`; }
function wrNewView(ds){ const i=wrIdx(ds), x=WR_TASKS[i], id="wr_"+ds, doc=wrDoc(id)||{}, sub=!!doc.sub, ch=doc.checks||{};
  const back=(wrJr()?[i-1,i-3,i-12]:[i-3,i-12]).filter(j=>j>=0).flatMap(j=>wrKeys(j));
  return `<div class="tq-h"><h4>S${i+1} · ${esc(x.title)}</h4><span class="tc-ph">${T("wr_g")[x.g]}</span><span class="sub">${T("wr_len",x.words,wrMins(ds))}</span></div>
    ${back.length?`<details class="wr-step" ${sub?"":"open"}><summary><b>${T("wr_s1")}</b> <span class="sub">${T("wr_s1_sub")}</span></summary>${wrKeyList(back, ds, "wrb_")}</details>`:""}
    <div class="wr-step"><b>${back.length?T("wr_s2"):T("wr_s2_first")}</b><p>${esc(wrL(x,"zh"))}</p><ul class="sp-tips">${x.src.map(s=>`<li>${esc(s)}</li>`).join("")}</ul>
      <textarea class="wb-cheat wr-ta" data-act="wr-draft" data-d="${ds}" data-f="draft" rows="10" spellcheck="true" placeholder="${esc(T("wr_ph"))}" ${sub?"readonly":""}>${esc(doc.draft||"")}</textarea>
      <div class="sp-tools"><span class="sub wr-wc" data-for="${ds}">${T("wr_words",wrCount(doc.draft))}</span>${sub?`<span class="sub">${T("wr_sent",doc.words||0,Math.round((doc.sec||0)/60))}</span><button class="ghost mini" data-act="wr-unsub" data-d="${ds}">${T("wr_edit_again")}</button>`:`<button class="primary" data-act="wr-sub" data-d="${ds}">${T("wr_submit")}</button>`}</div></div>
    ${sub?`<div class="wr-step"><b>${T("wr_s3")}</b>${x.g==="job"?`<p class="sub">${T("wr_job_note")}</p>`:""}<div class="sp-text wr-pre">${esc(x.model)}</div>
      <div class="cn-checks"><b>${T("cn_self")}</b>${T("wr_chk")[x.g].map((c,j)=>`<label><input type="checkbox" data-act="wr-check" data-d="${ds}" data-i="${j}" ${ch[j]?"checked":""}> ${esc(c)}</label>`).join("")}</div></div>
    <div class="wr-step"><b>${T("wr_s4")}</b> <span class="sub">${T("wr_s4_sub")}</span>
      <textarea class="wb-cheat wr-ta" data-act="wr-draft" data-d="${ds}" data-f="rw" rows="6" spellcheck="true" placeholder="${esc(T("wr_rw_ph"))}">${esc(doc.rw||"")}</textarea></div>
    <div class="wr-step"><b>${T("wr_fb_h")}</b>${wrFb(doc.fb)}</div>`:""}`; }
function wrRedoView(ds){ const i=wrIdx(ds), x=WR_TASKS[i], f=(wrDoc("wr_"+wrSessions()[i])||{}).fb;
  return `<div class="tq-h"><h4>${T("wr_redo_h", i+1, x.title)}</h4><span class="sub">${T("wr_len","3",wrMins(ds))}</span></div><p class="cn-note">${T("wr_redo_intro")}</p>
    ${wrKeyList(wrKeys(i), ds, "wrr_")}${f&&f.fix&&f.fix.length?`<details><summary>${T("wr_redo_fix")}</summary><ol class="wr-fix">${f.fix.map(z=>`<li><b>${esc(z.now||"")}</b>${z.why?`<div class="sub">${esc(z.why)}</div>`:""}</li>`).join("")}</ol></details>`:""}`; }
/* a gentle prompt per date (same date = same prompt); writing about anything else is fine */
function jrPrompt(ds){ const P=T("jr_prompts"); return P[Math.round(parse(ds).getTime()/864e5)%P.length]; }
function jrFb(fb){ if (!fb) return ""; return `<div class="wr-fb jr-fb">${fb.line?`<p class="jr-line">「${esc(fb.line)}」</p>`:""}${fb.note?`<p>${esc(fb.note)}</p>`:""}${(fb.rh||[]).length?`<b class="sub">${T("jr_rh")}</b><ol class="wr-fix">${fb.rh.map(f=>`<li>${esc(f.was||"")} → <b>${esc(f.now||"")}</b>${f.why?`<div class="sub">${esc(f.why)}</div>`:""}</li>`).join("")}</ol>`:""}${fb.try?`<p class="sub">${T("jr_try")}${esc(fb.try)}</p>`:""}</div>`; }
function jrBox(ds){ const doc=wrDoc("jr_"+ds)||{};
  return `<p class="jr-q">${esc(jrPrompt(ds))}</p><p class="sub">${T("jr_hint")}</p>
    <textarea class="wb-cheat jr-ta" data-d="${ds}" rows="7" spellcheck="false" placeholder="${esc(T("jr_ph"))}">${esc(doc.text||"")}</textarea>
    <div class="sp-tools"><span class="sub jr-wc" data-for="${ds}">${T("jr_chars",(doc.text||"").replace(/\s/g,"").length)}</span>
      <label class="sub"><input type="checkbox" data-act="jr-share" data-d="${ds}" ${doc.share?"checked":""}> ${T("jr_share")}</label></div>
    ${doc.share?(doc.fb?`<div class="wr-step"><b>${T("jr_fb_h")}</b>${jrFb(doc.fb)}</div>`:`<p class="sub">${T("jr_fb_wait")}</p>`):""}`; }
function wrJrView(ds){ return `<div class="tq-h"><h4>${T("jr_h")}</h4><span class="sub">${T("wr_m",wrMins(ds))}</span></div>${jrBox(ds)}`; }
/* the 記事本 card: today's free entry on days without a scheduled one, and past entries folded */
function jrBook(){ const t=today(), L=Object.values(S.speak).filter(r=>r && r.type==="jr" && (r.text||"").trim()).sort((a,b)=>b.date<a.date?-1:1), free=wrKind(t)!=="jr";
  return `<details class="card tc-plan jr-book" ${S.jrOpen?"open":""}><summary><h3>${T("jr_book")}</h3> <span class="sub">${T("jr_n",L.length)}</span></summary>
    ${free?`<div class="wr-step"><b>${T("jr_free",md(t))}</b>${jrBox(t)}</div>`:""}
    ${L.length?`<ol class="wb-xs jr-list">${L.filter(r=>!(free&&r.date===t)).map(r=>`<li><details><summary>${md(r.date)} ${dow(r.date)} · ${esc(r.text.trim().split("\n")[0].slice(0,40))}</summary><div class="sp-text wr-pre">${esc(r.text)}</div>${jrFb(r.share&&r.fb)}</details></li>`).join("")}</ol>`:`<p class="sub">${T("jr_none")}</p>`}</details>`; }
function jrSave(ds, v){ const id="jr_"+ds, doc=wrDoc(id)||{}; if ((doc.text||"")===v) return; wrSave({...doc, id, type:"jr", date:ds, text:v, upd:Date.now()}); }
function wrTags(){ const n={}; Object.values(S.speak).forEach(r=>{ if (r && r.type==="wr" && r.fb) (r.fb.tags||[]).forEach(t=>n[t]=(n[t]||0)+1); }); return Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,6); }
function wrForm(){ const c=wrCfg(), f=(k,lab,v,ty="date")=>`<label>${lab}<input type="${ty}" data-k="${k}" value="${esc(String(v??""))}"></label>`;
  return `<form class="tc-form cf-form" data-act="wr-save">${f("start",T("wr_f_start"),c.start)}${f("end",T("wr_f_end"),c.end)}${f("mins",T("wr_f_mins"),c.mins,"number")}${f("rmins",T("wr_f_rmins"),c.rmins,"number")}
    ${f("jmins",T("wr_f_jmins"),c.jmins,"number")}<label class="wr-stop"><input type="checkbox" data-k="zh" ${wrJr()?"checked":""}> ${T("wr_f_zh")}</label>
    <label class="wr-stop"><input type="checkbox" data-k="stop" ${wrStop()?"checked":""}> ${T("wr_f_stop")}</label><button class="primary" type="submit">${T("wr_f_save")}</button></form>`; }
function viewWrite(){ const t=today(), c=wrCfg(), L=wrSessions(), sel=S.wrDay||t, ds=wrKind(sel)?sel:wrNext(sel), done=L.filter(d=>(wrDoc("wr_"+d)||{}).done).length, tags=wrTags();
  const mon=mondayOf(parse(ds||t)), week=Array.from({length:7},(_,i)=>addDays(mon,i)).filter(d=>wrKind(d)); let prev=null; for (let d=addDays(mon,-1), i=0; i<60 && !prev; d=addDays(d,-1), i++) if (wrKind(d)) prev=d; const nxt=wrNext(addDays(mon,7));
  const nfb=L.filter(d=>(wrDoc("wr_"+d)||{}).fb).length;
  return `<section class="block write">
    <div class="tc-head card"><div class="tc-big"><b>${T("wr_prog",done,L.length)}</b><span class="sub">${t<c.start?T("cr_starts",md(c.start)):ds?T("wr_next",md(ds)+" "+dow(ds)):T("wr_over")}</span></div>
      <div class="tc-st"><span class="sub">${T("wr_load")}</span><b>${T("wr_load_v",c.mins,c.rmins)}</b></div>
      <div class="tc-st"><span class="sub">${T("wr_fbn")}</span><b>${nfb}</b></div>
      <div class="tc-st"><span class="sub">${T("wr_tags")}</span><b>${tags.length?tags.map(([k,n])=>esc(k)+" ×"+n).join("、"):"—"}</b></div></div>
    <div class="card sp-card" id="wrc"><div class="cf-h"><div><h3>${T("nav_write")}</h3><p class="cn-note">${T("wr_intro")}</p></div><button class="icon-btn" data-act="wr-edit" title="${T("cr_edit")}">✎</button></div>
      ${S.wrEdit?wrForm():""}
      ${wrStop()?`<p class="sub">${T("wr_stopped")}</p>`:!ds?`<p class="sub">${T("wr_over")}</p>`:`${week.length?`<div class="cn-week">${prev?`<button class="ghost mini" data-act="wr-day" data-date="${prev}" aria-label="${T("cn_prev")}">‹</button>`:""}${week.map(d=>`<button class="ghost mini ${wrDone(d)?"done":""}" data-act="wr-day" data-date="${d}" ${d===ds?'aria-pressed="true"':""}>${md(d)} ${wrKind(d)==="new"?"✍️":wrKind(d)==="jr"?"📝":"🔁"}${wrDone(d)?" ✓":""}</button>`).join("")}${nxt?`<button class="ghost mini" data-act="wr-day" data-date="${nxt}" aria-label="${T("cn_next_w")}">›</button>`:""}</div>`:""}
      ${ds!==sel?`<p class="sub">${T("wr_not_today",md(ds)+" "+dow(ds))}</p>`:""}
      ${wrKind(ds)==="new"?wrNewView(ds):wrKind(ds)==="jr"?wrJrView(ds):wrRedoView(ds)}
      <label class="wr-done"><input type="checkbox" data-act="wr-toggle" data-date="${ds}" ${wrDone(ds)?"checked":""}> ${T("wr_mark")}</label>`}</div>
    ${jrBook()}
    <details class="card tc-plan"><summary><h3>${T("wr_all")}</h3></summary><ol class="wb-xs">${L.map((d,i)=>{ const x=WR_TASKS[i], dn=(wrDoc("wr_"+d)||{}).done;
      return `<li class="${dn?"done":""} ${d===t?"today":""}"><button class="linkish tc-dd" data-act="wr-day" data-date="${d}">S${i+1} · ${md(d)} ${dow(d)}</button> <span class="tc-ph">${T("wr_g")[x.g]}</span> <span>${esc(x.title)}</span>${dn?" ✓":""}</li>`; }).join("")}</ol>
      <p class="sub">${T("wr_after")}</p></details>
    <details class="card tc-plan tc-basis"><summary><h3>${T("tc_basis")}</h3></summary><ul>${T("wr_basis").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
  </section>`; }
document.addEventListener("focusin", e=>{ const el=e.target; if (el && el.classList && el.classList.contains("wr-ta") && el.dataset.f==="draft" && !el.readOnly) WR.t0[el.dataset.d]=WR.t0[el.dataset.d]||Date.now(); });
document.addEventListener("input", e=>{ const el=e.target; if (!el || !el.classList) return;
  if (el.classList.contains("jr-ta")){ lsSet("home.jr."+el.dataset.d, el.value); const w=document.querySelector(`.jr-wc[data-for="${el.dataset.d}"]`); if (w) w.textContent=T("jr_chars",el.value.replace(/\s/g,"").length); return; }
  if (el.classList.contains("wr-ta")){ lsSet("home.wr."+el.dataset.f+"."+el.dataset.d, el.value); if (el.dataset.f==="draft"){ const w=document.querySelector(`.wr-wc[data-for="${el.dataset.d}"]`); if (w) w.textContent=T("wr_words",wrCount(el.value)); } } });
function wrDraftSave(ds, f, v){ const id="wr_"+ds, doc=wrDoc(id)||{}; if ((doc[f]||"")===v) return; wrSave({...doc, id, type:"wr", date:ds, k:wrIdx(ds), [f]:v}); }
function wrKeySave(ds, f, j, v){ const id=f+ds, doc=wrDoc(id)||{}, ans=(doc.ans||[]).slice(); ans[j]=v; wrSave({...doc, id, type:f==="wrr_"?"wrr":"wrb", date:ds, k:wrIdx(ds), ans}); }
document.addEventListener("change", e=>{ const el=e.target; if (!el || !el.classList) return;
  if (el.classList.contains("jr-ta")){ jrSave(el.dataset.d, el.value); return; }
  if (el.classList.contains("wr-ta")) wrDraftSave(el.dataset.d, el.dataset.f, el.value);
  else if (el.classList.contains("wr-key")) wrKeySave(el.dataset.d, el.dataset.f, +el.dataset.j, el.value.trim()); });
/* the textarea keeps a local copy while typing, so a draft is never lost if the app closes before blur */
function wrRestore(){ document.querySelectorAll(".wr-ta").forEach(el=>{ const v=lsGet("home.wr."+el.dataset.f+"."+el.dataset.d); if (v!=null && !el.value && !el.readOnly) el.value=v; });
  document.querySelectorAll(".jr-ta").forEach(el=>{ const v=lsGet("home.jr."+el.dataset.d); if (v!=null && !el.value) el.value=v; }); }
function wrSubmit(ds){ const el=document.querySelector(`.wr-ta[data-d="${ds}"][data-f="draft"]`), v=(el?el.value:"").trim(); if (!v){ toast(T("wr_empty")); return; }
  const id="wr_"+ds, doc=wrDoc(id)||{}, sec=doc.sec || Math.max(60,Math.round((Date.now()-(WR.t0[ds]||Date.now()))/1000));
  wrSave({...doc, id, type:"wr", date:ds, k:wrIdx(ds), draft:v, words:wrCount(v), sec, sub:true, at:Date.now()}); delete WR.t0[ds]; render(); }
document.addEventListener("toggle", e=>{ const dt=e.target; if (dt && dt.matches && dt.matches("details.jr-book")) S.jrOpen=dt.open; }, true);
