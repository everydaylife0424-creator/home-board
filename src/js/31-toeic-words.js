/* ---------- 多益單字卡: every word from the daily sets (toeic/set_<date>.vocab), scheduled with FSRS (lib/cards.js)
   toeic/vw_prog {type:"vwprog", p:{key:{s,d,due,last,n,lapse}}, st:{date:{n,ok,nw}}}   key = the word in lower case
   toeic/vw_err  {type:"vwerr", l:[{k,d,m,typed}]}                                       misses, newest last
   A word starts on the day its set is dated. First two goes are English → pick the Chinese; then it alternates
   Chinese + example with a blank → type the English, and English → say the Chinese. Misses come back later in the session. ---------- */
const TV_NEW=30;
function tvDoc(id){ return pending.get("toeic/"+id) || S.toeic[id] || null; }
function tvProg(){ return tvDoc("vw_prog") || {type:"vwprog", p:{}, st:{}}; }
function tvKey(w){ return String(w||"").trim().toLowerCase(); }
function tvWords(t){ const out=new Map(); tcDocs("set").filter(s=>!s.review && s.date && s.date<=t).sort((a,b)=>a.date<b.date?-1:1).forEach(s=>(s.vocab||[]).forEach(v=>{ const k=tvKey(v.w); if (k && v.zh && !out.has(k)) out.set(k, {...v, k, from:s.date}); })); return [...out.values()]; }
function tvOn(t){ const c=tcCfg(); return !!c && !erPaused(t); }
function tvToday(t){ const P=tvProg().p||{}, W=tvWords(t), due=W.filter(w=>P[w.k]&&P[w.k].n&&P[w.k].due<=t), left=Math.max(0, TV_NEW-(((tvProg().st||{})[t]||{}).nw||0));
  const fresh=W.filter(w=>!(P[w.k]&&P[w.k].n)).slice(0, left); return {due, fresh, n:due.length+fresh.length}; }
function tvMode(it, P){ const n=(P&&P.n)||0; if (it.k==="re" || n<2) return "mcq"; return n%2===0 ? "make" : "mean"; }
function tvOpts(w, all){ const others=JC.shuffle([...new Set(all.filter(o=>o.k!==w.k && o.zh!==w.zh).map(o=>o.zh))], w.k+today()).slice(0,3); return JC.shuffle([w.zh, ...others], w.k+"o"+today()); }
function tvBlank(w){ const ex=String(w.ex||""); if (!ex) return ""; const stem=w.w.trim().replace(/(e|y|ing|ed|s)$/i,"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); return stem.length>=3 ? ex.replace(new RegExp("\\b"+stem+"[a-z]*","ig"),"_____") : ex; }
function tvStart(){ const t=today(), k=tvToday(t); if (!k.n){ toast(T("jc_nothing")); return; } const q=JC.buildQueue(k.due, k.fresh.map(w=>({id:w.k})), t).map(id=>({id, k:"test"}));
  S.tv={q, i:0, res:null, done:0, ok:0, t0:Date.now()}; if (S.tab!=="toeic") setTab("toeic"); else render(); tvFocus(); }
function tvFocus(){ setTimeout(()=>{ const el=document.getElementById("tv"); if (!el) return; el.scrollIntoView({block:"start", behavior:"smooth"}); el.querySelector("input.jc-in")?.focus({preventScroll:true}); }, 30); }
function tvWord(k){ return tvWords(today()).find(w=>w.k===k) || null; }
function tvAnswer(typed, pick){ const R=S.tv, it=R&&R.q[R.i]; if (!it || R.res) return; const w=tvWord(it.id); if (!w) return; const m=tvMode(it, (tvProg().p||{})[w.k]); let ok=false;
  if (m==="mcq") ok=pick===w.zh; else if (m==="make") ok=tvKey(typed).replace(/[^a-z]/g,"")===w.k.replace(/[^a-z]/g,"");
  R.res={ok, typed:typed||pick||"", self:m==="mean"}; if (!ok && !R.res.self) tvErr(w, m, typed||pick||""); if (m!=="mean" && ttsVoices().length) ttsPlay([["W", w.w]]); render(); }
function tvErr(w, m, typed){ const e=clone(tvDoc("vw_err")||{type:"vwerr", l:[]}); e.type="vwerr"; e.l=[...(e.l||[]), {k:w.k, d:today(), m, typed:String(typed||"").slice(0,60)}].slice(-400); save("toeic/vw_err", e, 600); }
function tvGrade(g){ const R=S.tv, it=R&&R.q[R.i]; if (!it) return; const w=tvWord(it.id), t=today();
  if (w && it.k==="test"){ const pr=clone(tvProg()); pr.type="vwprog"; pr.p=pr.p||{}; pr.st=pr.st||{}; const was=!(pr.p[w.k]&&pr.p[w.k].n); pr.p[w.k]=JC.review(pr.p[w.k], g, t);
    const s=pr.st[t]||{n:0,ok:0,nw:0}; s.n++; if (g>1) s.ok++; if (was) s.nw++; pr.st[t]=s; Object.keys(pr.st).sort().slice(0,-120).forEach(d=>delete pr.st[d]); save("toeic/vw_prog", pr, 400);
    R.done++; if (g>1) R.ok++; }
  if (w && R.res && R.res.self && g===1) tvErr(w, "mean", "");
  if (g===1 && w){ const tries=(it.tries||0)+1; if (tries<=3) R.q.splice(JC.relearnAt(R.i+1, R.q.length), 0, {id:w.k, k:"re", tries}); }
  R.i++; R.res=null; render(); tvFocus(); }
function tvErrTop(n){ const by=new Map(); ((tvDoc("vw_err")||{}).l||[]).forEach(e=>{ const x=by.get(e.k)||{k:e.k, n:0, last:""}; x.n++; if (e.d>x.last) x.last=e.d; by.set(e.k,x); }); return [...by.values()].sort((a,b)=>b.n-a.n || (a.last<b.last?1:-1)).slice(0,n); }
function tvSession(){ const R=S.tv, t=today(); let it=R.q[R.i]; while (it && !tvWord(it.id)){ R.i++; it=R.q[R.i]; }
  if (!it) return `<div class="jc-run jc-end"><h3>${T("jc_fin")}</h3><p>${T("jc_fin_n", R.done, R.ok, Math.round((Date.now()-R.t0)/60000))}</p><div class="jc-btns"><button class="primary jc-def" data-act="tv-quit">${T("tv_back")}</button></div></div>`;
  const w=tvWord(it.id), P=(tvProg().p||{})[w.k], m=tvMode(it,P), r=R.res, iv=JC.intervals(P,t).iv, lab=g=>iv[g]===1?T("jc_tmr"):T("jc_days",iv[g]);
  const say=`<button class="icon-btn jc-say" data-act="tq-say" data-w="${esc(w.w)}" title="${T("jc_play")}" aria-label="${T("jc_play")}">🔊</button>`;
  const head=`<div class="nb-rh"><span class="sub">${T("jc_left", R.q.length-R.i)}</span>${it.k==="re"?`<span class="nb-chip warn">${T("jc_re")}</span>`:!P||!P.n?`<span class="nb-chip">${T("tv_from", md(w.from))}</span>`:""}<span class="sp"></span><button class="ghost mini" data-act="tv-quit">${T("jc_stop")}</button></div>`;
  let q="", body="";
  if (m==="mcq") q=`<p class="jc-face tv-face">${esc(w.w)} ${say}</p><p class="sub">${esc(w.pos||"")} · ${T("tv_q_mcq")}</p>`;
  else if (m==="mean") q=`<p class="jc-face tv-face">${esc(w.w)} ${say}</p><p class="sub">${T("tv_q_mean")}</p>`;
  else q=`<p class="jc-face jc-zh">${esc(w.zh)}</p><p class="sub">${esc(w.pos||"")}${tvBlank(w)?` · ${esc(tvBlank(w))}`:""}</p><p class="sub">${T("tv_q_make")}</p>`;
  if (!r){ if (m==="mcq") body=`<div class="nb-opts">${tvOpts(w, tvWords(t)).map(o=>`<button class="nb-opt" data-act="tv-pick" data-k="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
    else if (m==="make") body=`<form class="jc-form" data-act="tv-ans"><input class="jc-in" name="a" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${T("tv_q_make")}"><button class="primary" type="submit">${T("jc_check")}</button></form>`;
    else body=`<div class="jc-btns"><button class="primary jc-def" data-act="tv-show">${T("jc_show")}</button></div>`;
    return `<div class="jc-run" id="tv-run">${head}${q}${body}</div>`; }
  const opts=m==="mcq"?`<div class="nb-opts">${tvOpts(w, tvWords(t)).map(o=>`<button class="nb-opt ${o===w.zh?"right":o===r.typed?"wrong":""}" disabled>${esc(o)}</button>`).join("")}</div>`:"";
  const res=r.self?"":`<p class="nb-res ${r.ok?"ok":"no"}">${r.ok?T("jc_right"):T("jc_wrong", r.typed||"—")}</p>`;
  const ans=`<div class="nb-a"><p class="jc-a"><b>${esc(w.w)}</b> <span class="sub">${esc(w.pos||"")}</span> ${esc(w.zh)} ${say}</p>${w.ex?`<p class="sub">${esc(w.ex)}</p>`:""}</div>`;
  let btns;
  if (it.k==="re") btns=r.ok?`<button class="primary jc-def" data-act="tv-g" data-g="3">${T("jc_next")}</button>`:`<button class="primary jc-def" data-act="tv-g" data-g="1">${T("jc_next_again")}</button>`;
  else if (r.self) btns=[1,2,3,4].map(g=>`<button class="nb-g${g===1?"0":g===2?"1":"2"} ${g===3?"primary jc-def":""}" data-act="tv-g" data-g="${g}">${T("jc_g"+g)}<small>${lab(g)}</small></button>`).join("");
  else if (r.ok) btns=m==="mcq" ? `<button class="nb-g2 primary jc-def" data-act="tv-g" data-g="3">${T("er_sure")}<small>${lab(3)}</small></button><button class="nb-g1" data-act="tv-g" data-g="2">${T("er_guess")}<small>${lab(2)}</small></button>`
    : [2,3,4].map(g=>`<button class="nb-g${g===2?"1":"2"} ${g===3?"primary jc-def":""}" data-act="tv-g" data-g="${g}">${T("jc_g"+g)}<small>${lab(g)}</small></button>`).join("");
  else btns=`<button class="primary jc-def" data-act="tv-g" data-g="1">${T("jc_next")} · ${lab(1)}</button>${m==="make"?`<button class="ghost" data-act="tv-g" data-g="2">${T("jc_typo")}<small>${lab(2)}</small></button>`:""}`;
  return `<div class="jc-run" id="tv-run">${head}${q}${opts}${res}${ans}<div class="jc-btns nb-btns">${btns}</div><p class="sub jc-keys">${T("jc_keys")}</p></div>`; }
function viewToeicWords(){ const t=today(); if (S.tv) return `<div class="card jc tv" id="tv"><h3>🔤 ${T("tv_title")}</h3>${tvSession()}</div>`;
  const W=tvWords(t); if (!W.length) return "";
  const k=tvToday(t), P=tvProg().p||{}, st=(tvProg().st||{})[t], seen=W.filter(w=>P[w.k]&&P[w.k].n).length, mat=W.filter(w=>JC.mature(P[w.k])).length, top=tvErrTop(10);
  return `<div class="card jc tv" id="tv"><div class="er-h"><h3>🔤 ${T("tv_title")}</h3><b>${k.n?T("jc_due", k.due.length, k.fresh.length, Math.max(1,Math.round(k.n*10/60))):st&&st.n?T("jc_done_today", st.n, st.ok):T("jc_none_today")}</b><span class="er-sched">${T("tv_count", W.length, seen, mat)}</span></div>
    ${k.n?`<div class="jc-btns"><button class="primary" data-act="tv-start">${T("jc_go")}</button></div>`:""}<p class="sub">${T("tv_how")}</p>
    ${top.length?`<details class="jc-sec"><summary><b>${T("tv_err_h")}</b> <span class="sub">${top.length}</span></summary><ul class="tc-week">${top.map(x=>{ const w=W.find(y=>y.k===x.k); return w?`<li class="tc-day"><span class="tc-dd"><b>${esc(w.w)}</b></span><span><b>${T("jc_err_n",x.n)}</b> <span class="sub">${esc(w.zh)}${P[w.k]&&P[w.k].due?` · ${T("jc_err_next", md(P[w.k].due))}`:""}</span></span></li>`:""; }).join("")}</ul></details>`:""}</div>`; }
function tvLi(ds){ if (ds!==today() || !tvOn(ds)) return ""; const k=tvToday(ds); if (!k.n) return "";
  return `<li class="item tc-v"><span class="t">🔤 ${esc(T("tv_row", k.due.length, k.fresh.length))}</span><span class="acts"><button class="ghost mini" data-act="tv-start">${T("jc_go")}</button></span></li>`; }
document.addEventListener("keydown", e=>{ if (!S.tv || S.tab!=="toeic" || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return; const a=document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  const run=document.getElementById("tv-run"); if (!run) return;
  if (e.key==="Enter"){ const b=run.querySelector(".jc-def"); if (b){ e.preventDefault(); b.click(); } }
  else if (/^[1-4]$/.test(e.key)){ const b=run.querySelector(`[data-act="tv-g"][data-g="${e.key}"]`) || (S.tv.res?null:run.querySelectorAll('[data-act="tv-pick"]')[+e.key-1]); if (b){ e.preventDefault(); b.click(); } } });
