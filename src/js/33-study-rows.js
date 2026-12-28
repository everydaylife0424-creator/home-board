/* ---------- 今天的學習, grouped: every plan's row cut into short steps (lib/steps.js = STEPS) and listed by kind
   (單字, 聽力, 閱讀, 口說, 寫作, 日文…), the same on the 學習 page and on each day card. The long how-to text stays on
   each plan's own page (and in the row's tooltip).
   多益 and 日文 have several steps a day, each with its own tick, saved in days/<d>.sgp {tc:[i…], jp:[i…]}. When the last
   step is ticked the plan's own tick runs (tcSet / jpSet), so the plan pages, 本週, 配合忙碌程度 and the weekly
   review see the same one-tick-per-day record as before; unticking a step of a finished plan takes that tick back.
   Other plans are one step and keep their own checkbox (sk-, cn-, wr-, cf-, cr-toggle). */
const SG_SET={tc:(ds,on)=>tcSet(ds,on), jp:(ds,on)=>jpSet(ds,on)};
function sgPlans(ds){ const out=[], add=o=>out.push(o);
  const tk=tcTask(ds); if (tk) add({k:"tc", plan:"toeic", fit:"toeic", tag:T("nav_toeic"), text:tk, it:tcItem(ds), multi:true,
    tog:`data-act="tc-toggle" data-date="${ds}"`, go:`data-act="tc-go" data-date="${ds}"`, goL:T("tq_go")});
  const sk=spTask(ds); if (sk) add({k:"sk", plan:"speak", fit:"speak", text:sk, it:spItem(ds), tog:`data-act="sk-toggle" data-date="${ds}"`, go:`data-act="sk-go" data-date="${ds}"`, goL:T("sk_go")});
  const cn=cnKind(ds); if (cn) add({k:"cn", plan:"consult", fit:"consult", text:cn==="cm"?T("cn_task_cm"):T("cn_task_cs", CN_CASES[cnCaseIdx(ds)].title), done:cnDone(ds),
    tog:`data-act="cn-toggle" data-date="${ds}"`, go:`data-act="cn-go" data-date="${ds}"`, goL:T("sk_go")});
  if (wrKind(ds)) add({k:"wr", plan:"write", fit:"write", text:wrTaskText(ds), done:wrDone(ds), tog:`data-act="wr-toggle" data-date="${ds}"`, go:`data-act="wr-go" data-date="${ds}"`, goL:T("sk_go")});
  const jt=jpTask(ds); if (jt) add({k:"jp", plan:"japan", fit:"japan", tag:T("nav_japan"), text:jt, it:jpItem(ds), multi:true,
    tog:`data-act="jp-toggle" data-date="${ds}"`, go:`data-act="jp-go"`, goL:T("jp_go")});
  cfAll().list.forEach(x=>{ const t=cfTask(x,ds); if (t) add({k:"cf:"+x.id, plan:"certs", fit:"certs", tag:cfTx(x,"short"), text:t, it:cfItem(ds,x.id),
    tog:`data-act="cf-toggle" data-id="${x.id}" data-date="${ds}"`, go:`data-act="cf-go"`, goL:T("cf_go")}); });
  crTasks(ds).forEach(x=>add({k:"cr:"+x.key, plan:x.key==="news"?"news":"break", fit:x.key==="news"?"news":x.key==="rev"?"break":null, text:x.t, it:crItem(ds,x.key),
    tog:`data-act="cr-toggle" data-key="${x.key}" data-date="${ds}"`, go:`data-act="cr-go" data-to="${x.key==="news"?"news":x.key==="rev"?"wb-rev":x.key.startsWith("x")?"wb-xs":"wb-more"}"`, goL:T("cr_go")}));
  out.forEach(p=>{ if (p.done==null) p.done=!!p.it; });
  return out; }
/* the plan items these rows stand for, so the day card doesn't list them a second time */
function sgOwns(ds){ return new Set(sgPlans(ds).map(p=>p.it&&p.it.id).filter(Boolean)); }
function sgFit(ds, key){ if (!key || ds!==today()) return null; const f=fitNow(ds); if (!f || f.r.mode==="full") return null; const st=f.st[key]; return st && st.v!=="full" ? st : null; }
function sgPP(ds, k, n){ const a=((day(ds).sgp||{})[k]||[]).filter(i=>i<n); return a.length>=n ? [] : a; }  // all ticked but the plan isn't: the plan was unticked elsewhere
function sgRow({cls="", box, tag, t, title, note="", m, go, goL, right=""}){
  return `<li class="item tc-v sg-r ${cls}" ${title?`title="${esc(title)}"`:""}>${box||""}<span class="t">${tag?`<span class="sg-tag">${esc(tag)}</span>`:""}${esc(t)}${note}</span><span class="acts">${m?`<span class="sg-m">${esc(T("sg_min", m))}</span>`:""}${right}${go?`<button class="ghost mini" ${go}>${goL}</button>`:""}</span></li>`; }
/* one row per step, in groups; extra rows (registration, error review, catch-up) join their plan's group */
function studyRows(ds){
  const G={}, put=(kind,h)=>{ (G[kind]=G[kind]||[]).push(h); };
  const tvOnNow=ds===today() && !!tvLi(ds), jcOnNow=ds===today() && !!jcLi(ds);
  let tvUsed=false, jcUsed=false;
  sgPlans(ds).forEach(p=>{
    const st=sgFit(ds, p.fit), pm=STEPS.planMinutes(p.text).m;
    if (st && st.v==="skip" && !p.done) return;
    const box=(on,attrs)=>`<input type="checkbox" ${attrs} ${on?"checked":""} aria-label="${T("done")}">`;
    if (st && st.v==="min" && !p.done){  // a busy day: just the small version, the whole plan's tick
      const kind=STEPS.kindOf(st.t, p.plan); let t=st.t, tag=p.tag, go=p.go, goL=p.goL;
      if (kind==="vocab" && p.k==="tc" && tvOnNow && !tvUsed){ tvUsed=true; const k=tvToday(ds); t=T("tv_row", k.due.length, k.fresh.length); tag=""; go=`data-act="tv-start"`; goL=T("jc_go"); }
      else if (kind==="vocab" && p.k==="jp" && jcOnNow && !jcUsed){ jcUsed=true; const k=jcToday(ds); t=T("jc_row", k.due.length, k.fresh.length, jcMin(k)); tag=""; go=`data-act="jc-start"`; goL=T("jc_go"); }
      put(kind, sgRow({cls:"fit-only", box:box(false,p.tog), tag, t, title:T("fit_only", st.t, st.m), m:st.m, go, goL})); return; }
    const L=STEPS.split(p.text, p.plan); if (!L.length) L.push({t:p.text, m:null, kind:STEPS.kindOf(p.text,p.plan)});
    const note=st && st.v==="part" && !p.done ? `<span class="fit-min">${esc(T("fit_part", st.m))}</span>` : "";
    if (!p.multi || L.length<2){
      const t=L.map(s=>s.t).join("、"), m=L.length===1 ? (L[0].m||pm) : pm;
      put(L[0].kind, sgRow({cls:p.done?"done":"", box:box(p.done,p.tog), tag:p.tag, t, title:p.text, note, m, go:p.go, goL:p.goL})); return; }
    const pp=new Set(sgPP(ds, p.k, L.length));
    L.forEach((s,i)=>{ const on=p.done || pp.has(i), b=box(on, `data-act="sg-tick" data-date="${ds}" data-k="${p.k}" data-i="${i}" data-n="${L.length}"`);
      let t=s.t, tag=p.plan===s.kind?"":p.tag, go=p.go, goL=p.goL, m=s.m;
      if (s.kind==="vocab" && p.k==="tc" && tvOnNow && !tvUsed){ tvUsed=true; const k=tvToday(ds); t=T("tv_row", k.due.length, k.fresh.length); tag=""; m=null; go=`data-act="tv-start"`; goL=T("jc_go"); }
      else if (s.kind==="vocab" && p.k==="jp" && jcOnNow && !jcUsed){ jcUsed=true; const k=jcToday(ds); t=T("jc_row", k.due.length, k.fresh.length, jcMin(k)); tag=""; m=null; go=`data-act="jc-start"`; goL=T("jc_go"); }
      put(s.kind, sgRow({cls:on?"done":"", box:b, tag, t, title:p.text, note:i===0?note:"", m, go, goL})); }); });
  if (tvOnNow && !tvUsed) put("vocab", tvLi(ds)); if (jcOnNow && !jcUsed) put("vocab", jcLi(ds));
  const ex=[["review",erLi(ds)], ["other",tcRegLi(ds)], ["other",jpRegLi(ds)], ["speak",fitCatch(ds,"speak")], ["japan",fitCatch(ds,"japan")],
    ["other",cfAll().list.map(x=>{ const r=cfRegMsg(x,ds); return r?`<li class="item tc-v"><input type="checkbox" data-act="cf-reg-done" data-id="${x.id}" aria-label="${T("tc_reg_mark")}"><span class="t">📝 ${esc(r)}</span><span class="acts"><button class="ghost mini" data-act="cf-go">${T("cf_go")}</button></span></li>`:""; }).join("")]];
  ex.forEach(([k,h])=>{ if (h) put(k,h); });
  const K=T("sg_k");
  return fitBanner(ds)+STEPS.KINDS.filter(k=>G[k]).map(k=>`<li class="sg-h" aria-hidden="true">${esc(K[k]||k)}</li>${G[k].join("")}`).join(""); }
function sgTick(el){ const ds=el.dataset.date, k=el.dataset.k, i=+el.dataset.i, n=+el.dataset.n, set=SG_SET[k]; if (!set) return;
  const p=sgPlans(ds).find(x=>x.k===k), done=!!(p&&p.done), d=dayCopy(ds), pp={...(d.sgp||{})};
  const a=new Set(done ? Array.from({length:n},(_,j)=>j) : sgPP(ds,k,n)); if (el.checked) a.add(i); else a.delete(i);
  pp[k]=[...a].sort((x,y)=>x-y); d.sgp=pp; save("days/"+ds, d, 200);
  if (!done && a.size>=n) set(ds,true); else if (done && a.size<n) set(ds,false); }
