/* ---------- 筆記庫 (notes that quiz you): notes/<id> {id,title,subj,exam,text,createdAt,upd,ask,gen:{at,n},cards:[card]}
   card {id,t:"qa"|"cloze"|"mcq",q,a,opts,ans,why,src,ctx,def,key,by:"auto"|"claude"|"me",due,ivl,ease,n,lapse,last,hist,off}
   notes/_stats {d:{<date>:{n,ok,nw}}}; settings.notes {newDay,max}. Auto cards come from the note text (term：meaning, Q:/A:, 【cloze】);
   Claude adds better ones at night (tools/weekly.py notes-dump / notes-write) when ask is true. Spaced: 1 day → 3 days → ×ease, Again = tomorrow + relearn now.
   Finishing today's queue writes a done day item {nb:1, dc:date} ---------- */
const NB_DEF={newDay:15, max:90};
const NB_RE=/【([^】]{1,40})】|\*\*([^*]{1,40})\*\*|\{\{([^}]{1,40})\}\}/g;
function nbCfg(){ return {...NB_DEF, ...(settings().notes||{})}; }
function nbNote(id){ return pending.get("notes/"+id) || (S.notes||{})[id]; }
function nbAll(){ const ids=new Set(Object.keys(S.notes||{})); for (const p of pending.keys()) if (p.startsWith("notes/")) ids.add(p.slice(6)); return [...ids].filter(i=>!i.startsWith("_")).map(nbNote).filter(Boolean).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)); }
function nbStats(){ return nbNote("_stats") || {d:{}}; }
function nbHash(s){ let h=0; for (const c of String(s)) h=(Math.imul(h,31)+c.charCodeAt(0))|0; return (h>>>0).toString(36); }
/* turn note text into cards: "Q: … / A: …" pairs, 【word】, **word** or {{word}} blanks, and "term：meaning" lines (also = and " - ") */
function nbParse(text){ const out=[], seen=new Set(); let ctx="", q=null;
  const push=c=>{ c.key=nbHash(c.t+"|"+c.q+"|"+c.a); if (seen.has(c.key)) return; seen.add(c.key); out.push({...c, ctx}); };
  String(text||"").replace(/\r/g,"").split("\n").forEach(raw=>{ const ln=raw.trim(); if (!ln) return;
    const h=ln.match(/^#{1,6}\s+(.+)/) || ln.match(/^([一二三四五六七八九十]+、|第.{1,3}[章節講課]|[IVX]+\.)\s*(.{1,40})$/); if (h){ ctx=(h[2]?h[1]+h[2]:h[1]).replace(NB_RE,(_,a,b,c)=>a||b||c).trim(); q=null; return; }
    const s=ln.replace(/^([-*•‧・●○▪]|\(?\d{1,2}[.、)）])\s*/,"");
    let m=s.match(/^(?:Q|問|題目?)\s*[:：.、]\s*(.+)/i); if (m){ q=m[1].trim(); return; }
    m=s.match(/^(?:A|答|解答?)\s*[:：.、]\s*(.+)/i); if (m && q){ push({t:"qa", q, a:m[1].trim(), src:q+" → "+m[1].trim()}); q=null; return; }
    q=null;
    const cz=[...s.matchAll(NB_RE)];
    if (cz.length){ const plain=s.replace(NB_RE,(_,a,b,c)=>a||b||c);
      cz.slice(0,4).forEach((z,i)=>{ let k=0; const qq=s.replace(NB_RE,(_,a,b,c)=>(k++===i)?"＿＿＿":(a||b||c)); push({t:"cloze", q:qq, a:z[1]||z[2]||z[3], src:plain}); }); return; }
    m=s.match(/^([^：:=＝]{1,30}?)\s*(?:[:：=＝]|\s[-–—]\s)\s*(.{3,400})$/);
    if (m && !/^(https?|www)$/i.test(m[1].trim()) && !/^\d+$/.test(m[1].trim())) push({t:"qa", q:m[1].trim(), a:m[2].trim(), def:true, src:s}); });
  return out; }
/* rebuild a note's auto cards after its text changes; cards that still match keep their schedule */
function nbRegen(x){ const old=new Map((x.cards||[]).filter(c=>c.by==="auto").map(c=>[c.key,c]));
  const auto=nbParse(x.text).map(c=>{ const o=old.get(c.key); return o ? {...o, ctx:c.ctx, src:c.src} : {id:uid(), ...c, by:"auto", n:0}; });
  x.cards=[...auto, ...(x.cards||[]).filter(c=>c.by!=="auto")]; return x; }
function nbSubjects(){ const s=new Set(); classList().forEach(c=>c&&c.name&&s.add(c.name)); cfAll().list.forEach(x=>s.add(cfTx(x,"short"))); nbAll().forEach(x=>x.subj&&s.add(x.subj)); s.add(T("nb_other")); return [...s]; }
function nbIsNew(c){ return !c.due; }
function nbDue(ds, only){ const out=[]; nbAll().forEach(x=>{ if (only && x.id!==only) return; (x.cards||[]).forEach(c=>{ if (!c.off && c.due && c.due<=ds) out.push([x.id,c.id]); }); }); return out; }
function nbNew(only){ const out=[]; nbAll().forEach(x=>{ if (only && x.id!==only) return; (x.cards||[]).forEach(c=>{ if (!c.off && nbIsNew(c)) out.push([x.id,c.id]); }); }); return out; }
function nbNewLeft(ds){ return Math.max(0, (+nbCfg().newDay||0)-((nbStats().d||{})[ds]?.nw||0)); }
function nbToday(ds){ const d=nbDue(ds).length, n=Math.min(nbNewLeft(ds), nbNew().length); return {d, n, all:d+n}; }
function nbMin(n){ return Math.max(1, Math.round(n*0.4)); }
/* mix notes: take one card from each note in turn so subjects interleave */
function nbMix(list){ const by=new Map(); list.forEach(p=>{ if (!by.has(p[0])) by.set(p[0],[]); by.get(p[0]).push(p); }); const qs=[...by.values()].map(l=>l.sort(()=>Math.random()-.5)), out=[];
  while (qs.some(l=>l.length)) qs.forEach(l=>{ if (l.length) out.push(l.shift()); }); return out; }
function nbStart(only){ const t=today(), due=nbDue(t,only), nw=nbNew(only).slice(0, only?Math.max(nbNewLeft(t),10):nbNewLeft(t));
  const q=nbMix([...due, ...nw].map(p=>[p[0],p[1]])); if (!q.length){ toast(T("nb_nothing")); return; }
  S.nbRev={q:q.map(p=>({n:p[0], c:p[1]})), i:0, show:false, pick:null, ok:0, done:0, only:only||null}; setTab("notes"); }
function nbCard(nid,cid){ const x=nbNote(nid); return x ? (x.cards||[]).find(c=>c.id===cid) : null; }
function nbNext(c, g, exam){ const t=today(); let ivl=c.ivl||0, ease=c.ease||2.5;
  if (g===0){ ivl=1; ease=Math.max(1.3,ease-.2); }
  else if (g===1){ ivl=Math.max(1, Math.round(Math.max(ivl,1)*1.2)); ease=Math.max(1.3,ease-.15); }
  else ivl = !c.n ? 1 : c.n===1 ? 3 : Math.max(ivl+1, Math.round(Math.max(ivl,1)*ease));
  ivl=Math.min(ivl, +nbCfg().max||90); if (exam && exam>t){ const left=daysBetween(t,exam)-1; if (left>=1 && ivl>left) ivl=left; }
  return {ivl, ease:+ease.toFixed(2)}; }
function nbGrade(nid, cid, g){ const x=clone(nbNote(nid)); if (!x) return; const c=(x.cards||[]).find(c=>c.id===cid); if (!c) return; const t=today(), wasNew=nbIsNew(c), r=nbNext(c,g,x.exam);
  Object.assign(c, {ivl:r.ivl, ease:r.ease, n:(c.n||0)+1, last:t, due:addDays(t,r.ivl), hist:[...(c.hist||[]).slice(-9), [t,g]]}); if (g===0) c.lapse=(c.lapse||0)+1;
  save("notes/"+nid, x, 400);
  const st=clone(nbStats()); st.d=st.d||{}; const k=st.d[t]||{n:0,ok:0,nw:0}; k.n++; if (g>0) k.ok++; if (wasNew) k.nw++; st.d[t]=k;
  Object.keys(st.d).sort().slice(0,-120).forEach(d=>delete st.d[d]); save("notes/_stats", st, 800); }
function nbItem(ds){ return (day(ds).items||[]).find(i=>i.nb); }
function nbSet(ds, on, n, ok){ const d=dayCopy(ds), i=d.items.findIndex(it=>it.nb);
  if (on){ const t="🧠 "+(n?T("nb_item_done",n,ok):T("nb_item")); if (i<0) d.items.push({id:uid(), t, d:true, nb:1, dc:ds, dn:today()}); else { d.items[i].d=true; d.items[i].t=t; } }
  else if (i>=0) d.items.splice(i,1);
  save("days/"+ds, d, 200); }
function nbVirtualLi(ds){ if (ds!==today() || nbItem(ds)) return ""; const k=nbToday(ds); if (!k.all) return "";
  return `<li class="item tc-v"><input type="checkbox" data-act="nb-toggle" data-date="${ds}" aria-label="${T("done")}"><span class="t">🧠 ${esc(T("nb_row",k.d,k.n,nbMin(k.all)))}</span><span class="acts"><button class="ghost mini" data-act="nb-start">${T("nb_start")}</button></span></li>`; }
function nbStreak(){ const d=nbStats().d||{}; let n=0, ds=today(); if (!(d[ds]?.n)) ds=addDays(ds,-1); while (d[ds]?.n){ n++; ds=addDays(ds,-1); } return n; }
function nbRate(){ const d=nbStats().d||{}, from=addDays(today(),-30); let n=0, ok=0; Object.entries(d).forEach(([k,v])=>{ if (k>=from){ n+=v.n||0; ok+=v.ok||0; } }); return n ? Math.round(ok*100/n) : null; }
/* how a card is asked: definitions start as 4-choice (meaning from the same subject) for the first two goes, then free recall */
function nbOpts(x, c){ if (c.t==="mcq" && Array.isArray(c.opts)) return {opts:c.opts, ans:+c.ans||0};
  if (!c.def || (c.n||0)>=2) return null; const pool=nbAll().filter(y=>(y.subj||"")===(x.subj||"")).flatMap(y=>(y.cards||[]).filter(d=>d.def && d.id!==c.id && d.a!==c.a).map(d=>d.a));
  const uniq=[...new Set(pool)]; if (uniq.length<3) return null; const seed=nbHash(c.id+(c.n||0)), pick=uniq.sort((a,b)=>nbHash(seed+a)<nbHash(seed+b)?-1:1).slice(0,3), at=parseInt(seed,36)%4, opts=[...pick]; opts.splice(at,0,c.a); return {opts, ans:at}; }
function nbQ(c){ return c.def ? T("nb_what", c.q) : c.q; }
function nbRevView(){ const R=S.nbRev; if (!R) return ""; const it=R.q[R.i];
  if (!it){ const k=nbToday(today()); return `<section class="card nb-rev nb-end"><h2>${T("nb_fin")}</h2><p>${T("nb_fin_n", R.done, R.ok)}</p>${k.all?`<p class="sub">${T("nb_fin_more",k.all)}</p>`:`<p class="sub">${T("nb_fin_none")}</p>`}<div class="nb-btns"><button class="primary" data-act="nb-quit">${T("nb_back")}</button></div></section>`; }
  const x=nbNote(it.n), c=nbCard(it.n,it.c); if (!x || !c){ R.i++; return nbRevView(); }
  const op=it.re?null:nbOpts(x,c), show=R.show || (op && R.pick!=null), right=op && R.pick===op.ans;
  const lab=g=>{ const r=nbNext(c,g,x.exam); return r.ivl===1?T("nb_tmr"):T("nb_days",r.ivl); };
  const head=`<div class="nb-rh"><span class="sub">${R.i+1} / ${R.q.length}</span><span class="nb-chip">${esc(x.subj||T("nb_other"))}</span><span class="sub nb-src">${esc(x.title||"")}${c.ctx?" · "+esc(c.ctx):""}</span><span class="sp"></span>${it.re?`<span class="nb-chip warn">${T("nb_relearn")}</span>`:nbIsNew(c)?`<span class="nb-chip">${T("nb_new")}</span>`:""}<button class="ghost mini" data-act="nb-quit">${T("nb_stop")}</button></div>`;
  const q=`<p class="nb-q">${esc(nbQ(c))}</p>`;
  const opts=op?`<div class="nb-opts">${op.opts.map((o,i)=>`<button class="nb-opt ${R.pick!=null?(i===op.ans?"right":i===R.pick?"wrong":""):""}" data-act="nb-pick" data-i="${i}" ${R.pick!=null?"disabled":""}>${esc(o)}</button>`).join("")}</div>`:"";
  const ans=show?`<div class="nb-a">${op?`<p class="nb-res ${right?"ok":"no"}">${right?T("nb_right"):T("nb_wrong")}</p>`:""}<p><b>${esc(c.a||"")}</b></p>${c.why?`<p class="sub">${esc(c.why)}</p>`:""}${c.src&&c.src!==c.a?`<p class="sub nb-from">${T("nb_from")} ${esc(c.src)}</p>`:""}</div>`:"";
  const btns = !show ? (op?"":`<button class="primary" data-act="nb-show">${T("nb_show")}</button><span class="sub">${T("nb_say")}</span>`)
    : it.re ? `<button class="primary" data-act="nb-g" data-g="2">${T("nb_got")}</button>`
    : op && !right ? `<button class="primary" data-act="nb-g" data-g="0">${T("nb_next")} · ${lab(0)}</button>`
    : `${op?"":`<button class="nb-g0" data-act="nb-g" data-g="0">${T("nb_g0")}<small>${lab(0)}</small></button>`}<button class="nb-g1" data-act="nb-g" data-g="1">${T("nb_g1")}<small>${lab(1)}</small></button><button class="nb-g2 primary" data-act="nb-g" data-g="2">${T("nb_g2")}<small>${lab(2)}</small></button>`;
  return `<section class="card nb-rev" id="nb-rev">${head}${q}${opts}${ans}<div class="nb-btns">${btns}</div></section>`; }
function nbAct(g){ const R=S.nbRev, it=R&&R.q[R.i]; if (!it) return; if (it.re){ R.i++; } else { nbGrade(it.n, it.c, g); R.done++; if (g>0) R.ok++; if (g===0) R.q.push({...it, re:true}); R.i++; }
  R.show=false; R.pick=null; if (R.i>=R.q.length && !R.only){ const t=today(); if (!nbToday(t).all || !nbItem(t)) nbSet(t, true, R.done, R.ok); } render(); document.getElementById("nb-rev")?.scrollIntoView({block:"nearest"}); }
function nbForm(x){ const subs=nbSubjects(), v=x||{};
  return `<form class="nb-form" data-act="nb-save" data-id="${v.id||""}">
    <div class="nb-frow"><label>${T("nb_f_title")}<input name="title" value="${esc(v.title||"")}" placeholder="${T("nb_f_title_ph")}" required autocomplete="off"></label>
      <label>${T("nb_f_subj")}<input name="subj" list="nb-subjs" value="${esc(v.subj||S.nbLastSubj||"")}" placeholder="${esc(subs[0]||"")}" autocomplete="off"></label>
      <label>${T("nb_f_exam")}<input type="date" name="exam" value="${esc(v.exam||"")}"></label></div>
    <datalist id="nb-subjs">${subs.map(s=>`<option value="${esc(s)}">`).join("")}</datalist>
    <label class="nb-txt">${T("nb_f_text")}<textarea name="text" rows="${x?14:9}" placeholder="${esc(T("nb_f_text_ph"))}">${esc(v.text||"")}</textarea></label>
    <div class="nb-frow nb-fb"><label class="nb-file ghost">${T("nb_f_file")}<input type="file" accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf" data-act="nb-file" hidden></label>
      <span class="sub nb-prev" aria-live="polite">${T("nb_prev",nbParse(v.text).length)}</span><span class="sp"></span>
      <label class="nb-ck"><input type="checkbox" name="ask" ${!x||v.ask?"checked":""}> ${T("nb_f_ask")}</label>
      <button class="primary" type="submit">${x?T("tc_save"):T("nb_f_add")}</button>${x?`<button class="ghost" type="button" data-act="nb-edit" data-id="">${T("tc_cancel")}</button>`:""}</div></form>`; }
function nbClaudeTxt(x){ if (x.ask) return x.gen&&x.gen.at ? T("nb_c_more") : T("nb_c_wait"); return x.gen&&x.gen.at ? T("nb_c_done", x.gen.n||0, md(ymd(new Date(x.gen.at)))) : ""; }
function nbCardLi(x, c){ const key=k=>esc(JSON.stringify({k, id:x.id+"|"+c.id})), t=today();
  return `<li class="nb-c ${c.off?"off":""}"><span class="nb-ty">${T("nb_ty_"+(c.def?"def":c.t))}</span><span class="nb-qa"><span class="t" data-cmr="${key("nbq")}">${esc(nbQ(c))}</span><span class="sub" data-cmr="${key("nba")}">${esc(c.a||"")}</span></span>
    <span class="sub nb-when">${c.off?T("nb_paused"):nbIsNew(c)?T("nb_new"):c.due<=t?T("nb_due_now"):T("nb_due_on",md(c.due))}${c.by==="claude"?" · Claude":c.by==="me"?" · "+T("nb_by_me"):""}</span>
    <button class="icon-btn" data-act="nb-off" data-id="${x.id}" data-c="${c.id}" title="${c.off?T("nb_resume"):T("nb_pause")}">${c.off?"▶":"⏸"}</button><button class="icon-btn" data-act="nb-cdel" data-id="${x.id}" data-c="${c.id}" title="${T("del")}">✕</button></li>`; }
function nbNoteCard(x){ const t=today(), cs=x.cards||[], due=cs.filter(c=>!c.off&&c.due&&c.due<=t).length, nw=cs.filter(c=>!c.off&&nbIsNew(c)).length, ct=nbClaudeTxt(x), open=!!(S.nbOpen||{})[x.id];
  return `<details class="card nb-note" data-id="${x.id}" ${open?"open":""}><summary><span class="nb-nt"><b data-cmr="${esc(JSON.stringify({k:"nbn",id:x.id}))}">${esc(x.title||T("nb_untitled"))}</b><span class="sub">${T("nb_counts",cs.length,due,nw)}${x.exam?" · "+T("nb_exam_on",md(x.exam)):""}${ct?" · "+esc(ct):""}</span></span></summary>
    <div class="nb-acts"><button class="ghost mini" data-act="nb-start" data-id="${x.id}">${T("nb_only")}</button><button class="ghost mini" data-act="nb-edit" data-id="${x.id}">${T("nb_edit")}</button>
      <button class="ghost mini" data-act="nb-ask" data-id="${x.id}">${x.ask?T("nb_ask_undo"):T("nb_ask")}</button><button class="ghost mini" data-act="nb-addc" data-id="${x.id}">${T("nb_addc")}</button>
      <button class="ghost mini ${S.confirmDel==="nb:"+x.id?"danger":""}" data-act="nb-del" data-id="${x.id}">${S.confirmDel==="nb:"+x.id?T("nb_del_sure"):T("nb_del")}</button></div>
    ${S.nbEdit===x.id?nbForm(x):""}
    ${S.nbAddC===x.id?`<form class="nb-form nb-cf" data-act="nb-cadd" data-id="${x.id}"><label>${T("nb_cq")}<input name="q" required autocomplete="off"></label><label>${T("nb_ca")}<input name="a" required autocomplete="off"></label><button class="primary" type="submit">${T("nb_f_add")}</button></form>`:""}
    ${cs.length?`<ul class="nb-cl">${cs.map(c=>nbCardLi(x,c)).join("")}</ul>`:`<p class="sub">${T("nb_nocards")}</p>`}</details>`; }
function nbSetForm(){ const c=nbCfg(); return `<form class="tc-form nb-set" data-act="nb-set"><label>${T("nb_s_new")}<input type="number" name="newDay" value="${c.newDay}" min="0" max="200" inputmode="numeric"></label><label>${T("nb_s_max")}<input type="number" name="max" value="${c.max}" min="7" max="365" inputmode="numeric"></label><button class="primary" type="submit">${T("tc_save")}</button><button class="ghost" type="button" data-act="nb-cfg">${T("tc_cancel")}</button></form>`; }
function viewNotes(){ const t=today(), L=nbAll(), k=nbToday(t), all=L.reduce((s,x)=>s+(x.cards||[]).length,0), rate=nbRate(), done=nbItem(t);
  const subs=[...new Set(L.map(x=>x.subj||T("nb_other")))], f=S.nbF&&subs.includes(S.nbF)?S.nbF:"all", shown=L.filter(x=>f==="all"||(x.subj||T("nb_other"))===f).reverse();
  return `<section class="block notes">
    ${S.nbRev?nbRevView():""}
    <div class="tc-head card nb-head"><div class="tc-big"><b>${k.all}</b><span class="sub">${T("nb_h_today",k.d,k.n)}</span></div>
      <div class="tc-st"><span class="sub">${T("nb_h_cards")}</span><b>${all}</b></div>
      <div class="tc-st"><span class="sub">${T("nb_h_rate")}</span><b>${rate==null?"—":rate+"%"}</b></div>
      <div class="tc-st"><span class="sub">${T("nb_h_streak")}</span><b>${T("nb_days_n",nbStreak())}</b></div>
      <div class="nb-hb">${S.nbRev?"":k.all?`<button class="primary" data-act="nb-start">${T("nb_start_n",k.all,nbMin(k.all))}</button>`:`<span class="sub">${done?T("nb_today_done"):T("nb_nothing")}</span>`}<button class="icon-btn" data-act="nb-cfg" title="${T("nb_cfg")}">✎</button></div></div>
    ${S.nbCfg?`<div class="card">${nbSetForm()}</div>`:""}
    <details class="card nb-add" ${S.nbAdd||!L.length?"open":""}><summary><h3>${T("nb_add_h")}</h3></summary>${nbForm(null)}
      <details class="nb-tips"><summary>${T("nb_tips_h")}</summary><ul>${T("nb_tips").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details></details>
    ${L.length?`<div class="nb-filter" role="group" aria-label="${T("nb_f_subj")}">${["all",...subs].map(s=>`<button class="ghost mini ${f===s?"on":""}" data-act="nb-f" data-s="${esc(s)}" aria-pressed="${f===s}">${s==="all"?T("nb_all"):esc(s)}</button>`).join("")}</div>`:""}
    <div class="nb-list">${shown.map(nbNoteCard).join("")}</div>
    <details class="card tc-plan tc-basis"><summary><h3>${T("tc_basis")}</h3></summary><ul>${T("nb_basis").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
  </section>`; }
async function nbReadFile(f){
  if (/\.pdf$/i.test(f.name) || f.type==="application/pdf"){
    const lib=await import(new URL("vendor/pdfjs/pdf.min.mjs", location.href).href); lib.GlobalWorkerOptions.workerSrc=new URL("vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
    const doc=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise; let s="";
    for (let i=1;i<=doc.numPages;i++){ const p=await doc.getPage(i), tc=await p.getTextContent(); s+=tc.items.map(it=>(it.str||"")+(it.hasEOL?"\n":"")).join("")+"\n\n"; }
    return s.replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim(); }
  return (await f.text()).trim(); }

/* writing tasks, in order; g = mail | copy | ana | job. keys = [Chinese, English] sentences from the model, redone without notes later */
const WR_TASKS=[
 {g:"mail", title:"Ask an agency for a quote", words:"80–120",
  zh:"你是外商品牌行銷助理。新品「玻尿酸保濕精華」3 月上市，主管要你寫信給一家設計公司，請他們報價：IG 貼文 6 張＋門市海報 2 款，3 月 1 日前交件。請他們在下週三（1/6）前回覆報價和時程。",
  en:"You are a brand marketing assistant. Write to a design agency asking for a quote: 6 Instagram posts + 2 in-store posters for a March launch, due by March 1. Ask for a quote and timeline by next Wednesday.",
  src:["新品：玻尿酸保濕精華（Hydra Boost Serum），3 月上市","要做：IG 貼文 6 張、門市海報 2 款","交件：3/1 前","請對方：下週三前回覆報價與時程"],
  model:"Subject: Quote request: Hydra Boost Serum launch visuals\n\nHi Ms. Lin,\n\nI'm Adam from the brand marketing team at Lumière Taiwan. We're launching our new Hydra Boost Serum in March and would like your team to create the launch visuals.\n\nThe scope is:\n- 6 Instagram posts\n- 2 in-store posters\n\nAll files would need to be delivered by March 1. Could you send us a quote and a proposed timeline by next Wednesday, January 6? I'm happy to share the product brief and brand guidelines if that helps.\n\nThank you, and I look forward to hearing from you.\n\nBest regards,\nAdam",
  keys:[["我們 3 月要推出新的保濕精華，想請貴團隊製作上市視覺。","We're launching our new Hydra Boost Serum in March and would like your team to create the launch visuals."],["所有檔案需要在 3 月 1 日前交件。","All files would need to be delivered by March 1."],["能否請您在下週三之前提供報價和預計時程？","Could you send us a quote and a proposed timeline by next Wednesday?"]]},
 {g:"mail", title:"Chase a colleague, politely", words:"80–120",
  zh:"產品部的 Kevin 答應上週五給你新品的成分說明，但還沒給，你要靠它寫文案，週四要給主管看初稿。寫一封客氣但清楚的催促信：說明為什麼需要、最晚什麼時候要、可以怎麼幫他省時間。",
  en:"Kevin in product promised the ingredient notes last Friday but hasn't sent them. You need them for copy due to your manager on Thursday. Write a polite but clear follow-up.",
  src:["Kevin（產品部）上週五該給成分說明，還沒給","你要用它寫文案，週四給主管看初稿","最晚需要：週二下班前","可以幫忙：只要重點成分 3 個＋功效，不用完整文件"],
  model:"Subject: Ingredient notes for the serum copy\n\nHi Kevin,\n\nHope your week is going well. I'm following up on the ingredient notes for the Hydra Boost Serum. I'm writing the launch copy and need to show my manager a first draft on Thursday.\n\nCould you send them by the end of Tuesday? To save you time, I only need the three key ingredients and what each one does; the full document can come later.\n\nIf anything is holding this up, let me know and I can help pull the information together.\n\nThanks a lot,\nAdam",
  keys:[["我想追蹤一下精華液成分說明的進度。","I'm following up on the ingredient notes for the serum."],["能否請你週二下班前給我？","Could you send them by the end of Tuesday?"],["為了幫你省時間，我只需要三個主要成分和它們的功效。","To save you time, I only need the three key ingredients and what each one does."]]},
 {g:"copy", title:"Translate a product description", words:"60–90",
  zh:"把下面的中文商品說明翻成英文，給官網商品頁用。不要逐字翻：英文讀者要的是短句、具體好處、主動語氣。",
  en:"Translate this Chinese product description into English for the product page. Don't translate word for word: short sentences, concrete benefits, active voice.",
  src:["「水潤一整天，肌膚喝飽水。」","嚴選三重分子玻尿酸，深入肌底鎖水，","質地清爽不黏膩，早晚皆適用，","敏感肌也能安心使用。","經 30 位受試者實測，使用 4 週後肌膚含水量提升 45%。"],
  model:"Hydration that lasts all day.\n\nThree sizes of hyaluronic acid draw moisture deep into your skin and lock it in. The light, non-sticky texture works morning and night, and it's gentle enough for sensitive skin.\n\nTested on 30 people: skin moisture up 45% after 4 weeks.",
  keys:[["質地清爽不黏膩，早晚皆適用。","The light, non-sticky texture works morning and night."],["敏感肌也能安心使用。","It's gentle enough for sensitive skin."],["經 30 位受試者實測，使用 4 週後肌膚含水量提升 45%。","Tested on 30 people: skin moisture up 45% after 4 weeks."]]},
 {g:"copy", title:"Instagram launch post", words:"40–70",
  zh:"為新品上市寫一則英文 IG 貼文（品牌的國際帳號）：一句抓眼的開頭、2–3 句好處、一個行動呼籲、3–5 個 hashtag。語氣親切、像跟朋友講話。",
  en:"Write an English Instagram launch post: a hook, 2–3 benefit lines, a call to action, 3–5 hashtags. Friendly, like talking to a friend.",
  src:["上市日：3/8","上市優惠：官網首購 85 折，送旅行瓶","主打：一整天水潤、清爽不黏","目標族群：25–35 歲上班族"],
  model:"Dry skin by 3 p.m.? Not anymore. 💧\n\nMeet Hydra Boost Serum: three kinds of hyaluronic acid that keep your skin hydrated from your morning coffee to your evening commute. Light, never sticky, and made for busy days.\n\nLaunching March 8. Get 15% off your first order on our site, plus a free travel-size bottle.\n\n#HydraBoost #SkincareRoutine #HydratedSkin #NewLaunch",
  keys:[["下午三點皮膚就乾了？以後不會了。","Dry skin by 3 p.m.? Not anymore."],["從早上的咖啡到晚上的通勤，都讓肌膚保持水潤。","It keeps your skin hydrated from your morning coffee to your evening commute."],["官網首購享 85 折，還送旅行瓶。","Get 15% off your first order on our site, plus a free travel-size bottle."]]},
 {g:"ana", title:"Competitor comparison summary", words:"100–140",
  zh:"主管要一段英文摘要，比較三個競品精華液，最後給一個建議：我們的定價和主打訴求該怎麼定。先講結論（BLUF），再給理由。數字是假設。",
  en:"Your manager wants a short English summary comparing three competitor serums, ending with a recommendation on our price and main message. Bottom line first. Numbers are assumed.",
  src:["A 牌：NT$1,280／30ml，主打「抗老」，IG 粉絲 52 萬","B 牌：NT$890／30ml，主打「平價保濕」，藥妝店通路強","C 牌：NT$1,650／30ml，主打「敏感肌專用」，皮膚科醫師推薦","我們：還沒定價，強項是清爽質地＋敏感肌可用"],
  model:"Recommendation: price our serum at around NT$1,100 and lead with \"all-day hydration that's gentle on sensitive skin.\"\n\nThe three competitors split the market clearly. Brand A (NT$1,280) owns anti-aging and has the largest social following. Brand B (NT$890) wins on price through drugstores. Brand C (NT$1,650) is the premium choice for sensitive skin, backed by dermatologists.\n\nNo one offers mid-priced hydration for sensitive skin. At NT$1,100 we sit between B and C, and our light texture gives us a clear reason to choose us over B. The main risk is C's medical credibility, so I suggest we get one dermatologist review before launch.",
  keys:[["建議：精華液定價在 1,100 元左右，主打「溫和不刺激的全天保濕」。","Recommendation: price our serum at around NT$1,100 and lead with all-day hydration that's gentle on sensitive skin."],["目前沒有品牌提供中價位、適合敏感肌的保濕產品。","No one offers mid-priced hydration for sensitive skin."],["主要風險是 C 牌的醫學公信力，所以建議上市前先找一位皮膚科醫師評測。","The main risk is C's medical credibility, so I suggest we get one dermatologist review before launch."]]},
 {g:"ana", title:"Three insights from market data", words:"90–130",
  zh:"用下面的市場數字（假設）寫三點英文洞察，給下週的行銷會議用。每點：一句結論＋一個數字＋對我們的意義。",
  en:"Write three English insights from this market data for next week's marketing meeting. Each: one conclusion + one number + what it means for us.",
  src:["台灣保養品線上銷售占比：2023 年 32% → 2025 年 41%","25–34 歲女性最常參考的資訊來源：KOL 短影音 58%、親友推薦 21%、門市店員 9%","「敏感肌」關鍵字搜尋量一年成長 37%","男性保養品市場一年成長 11%，但我們目前沒有男性產品"],
  model:"Three things stand out for our launch.\n\n1. Online is now where growth is. Online sales rose from 32% to 41% of the market in two years, so our launch budget should lean toward e-commerce, not only stores.\n2. Short videos drive decisions. 58% of women aged 25–34 rely on KOL short videos, far more than store staff (9%). We should plan at least three KOL videos for launch week.\n3. \"Sensitive skin\" is a growing search. Searches grew 37% in a year, which supports using it as our main message.\n\nMen's skincare (+11%) is worth watching, but it's outside this launch.",
  keys:[["線上銷售在兩年內從 32% 成長到 41%。","Online sales rose from 32% to 41% of the market in two years."],["所以上市預算應該偏向電商，而不是只投門市。","So our launch budget should lean toward e-commerce, not only stores."],["這支持我們把「敏感肌」當成主要訴求。","This supports using sensitive skin as our main message."]]},
 {g:"mail", title:"Weekly update to your manager", words:"100–140",
  zh:"週五下班前寄給主管的英文週報：本週完成什麼、卡住什麼（需要她決定的事）、下週要做什麼。主管很忙，要一眼看懂，用小標＋條列。",
  en:"A Friday weekly update to your manager: done this week, blocked (decisions she needs to make), next week. Make it skimmable with headings and bullets.",
  src:["完成：IG 貼文文案 6 則初稿、競品價格表更新、和設計公司確認報價（NT$68,000）","卡住：報價比預算 NT$60,000 多 8,000，要主管決定是否刪一張海報","下週：KOL 名單（10 位）、門市陳列文案、上市活動頁初稿"],
  model:"Subject: Weekly update (Jan 22): serum launch\n\nHi Grace,\n\nHere's my update for this week.\n\nDone\n- First drafts of all 6 Instagram captions (shared folder)\n- Competitor price table updated\n- Quote confirmed with the design agency: NT$68,000\n\nNeeds your decision\n- The quote is NT$8,000 over our NT$60,000 budget. Should we drop one poster, or can we approve the extra amount? I'd need your answer by Tuesday to keep the March 1 deadline.\n\nNext week\n- Shortlist of 10 KOLs\n- In-store display copy\n- First draft of the launch landing page\n\nHave a good weekend,\nAdam",
  keys:[["報價比我們 6 萬元的預算多了 8,000 元。","The quote is NT$8,000 over our NT$60,000 budget."],["要刪掉一張海報，還是可以核准多出來的金額？","Should we drop one poster, or can we approve the extra amount?"],["我需要您週二前回覆，才能趕上 3 月 1 日的期限。","I'd need your answer by Tuesday to keep the March 1 deadline."]]},
 {g:"copy", title:"Translate an event invitation", words:"80–120",
  zh:"把這封中文媒體活動邀請翻成英文（給外籍媒體和 KOL）。保留所有資訊，但改成英文邀請函的習慣：先說活動是什麼、再說時間地點、最後請對方回覆。",
  en:"Translate this Chinese media-event invitation into English for international press and KOLs. Keep every detail, but follow English invitation order: what, when/where, then RSVP.",
  src:["誠摯邀請您蒞臨「Hydra Boost 新品發表會」","時間：2027 年 3 月 5 日（五）下午 2:00–4:00","地點：台北信義區 W Hotel 3 樓","現場將有皮膚科醫師分享敏感肌保養，並提供新品體驗","敬請於 2 月 26 日前回覆是否出席，聯絡人：Adam"],
  model:"Subject: Invitation: Hydra Boost Serum launch, March 5\n\nDear [Name],\n\nWe'd be delighted to have you at the launch of our new Hydra Boost Serum.\n\nDate: Friday, March 5, 2027, 2:00–4:00 p.m.\nPlace: W Hotel Taipei, 3F, Xinyi District\n\nA dermatologist will share tips on caring for sensitive skin, and you'll be among the first to try the serum.\n\nPlease let us know by February 26 whether you can join us. Simply reply to this email or contact me directly.\n\nWarm regards,\nAdam\nBrand Marketing, Lumière Taiwan",
  keys:[["誠摯邀請您出席我們新精華液的上市發表會。","We'd be delighted to have you at the launch of our new serum."],["現場將有皮膚科醫師分享敏感肌保養。","A dermatologist will share tips on caring for sensitive skin."],["敬請於 2 月 26 日前告知是否出席。","Please let us know by February 26 whether you can join us."]]},
 {g:"ana", title:"Campaign results recap", words:"100–140",
  zh:"一檔兩週的 IG 廣告跑完了，寫一段英文成效回顧給主管：整體結果一句話、哪個做得好、哪個不好、下次怎麼改。數字是假設。",
  en:"A two-week Instagram ad campaign has ended. Write an English recap: overall result in one sentence, what worked, what didn't, what to change next time.",
  src:["預算 NT$50,000，目標：官網訂單 300 筆，實際 342 筆","素材 A（產品特寫）：點擊率 0.8%，每筆訂單成本 NT$190","素材 B（KOL 使用影片）：點擊率 2.1%，每筆訂單成本 NT$110","35 歲以上族群點擊多但幾乎沒有下單"],
  model:"The campaign beat its target: 342 orders against a goal of 300, on a NT$50,000 budget.\n\nWhat worked: the KOL video (Ad B) clearly outperformed the product close-up (Ad A). Its click-through rate was 2.1% versus 0.8%, and each order cost NT$110 instead of NT$190.\n\nWhat didn't: people over 35 clicked often but almost never bought, so part of the budget was spent without results.\n\nNext time, I suggest we (1) move most of the budget to KOL-style videos and (2) target 25–34 only, unless we create a separate message for older customers.",
  keys:[["這檔活動超標：預算 5 萬元，目標 300 筆，實際 342 筆訂單。","The campaign beat its target: 342 orders against a goal of 300, on a NT$50,000 budget."],["KOL 影片的表現明顯比產品特寫好。","The KOL video clearly outperformed the product close-up."],["35 歲以上的人常點擊，但幾乎沒有下單。","People over 35 clicked often but almost never bought."]]},
 {g:"job", title:"Cover letter, first draft", words:"150–200",
  zh:"用你自己的經歷，寫一封英文求職信，應徵外商零售業 Brand Marketing Assistant 實習（職缺：新品上市、行銷素材與文案翻譯、競品研究、跨部門協調；要求中英文流利、熟 Office）。三段：為什麼是這家／這個職位 → 兩個具體經歷配數字 → 收尾約面試。",
  en:"Using your own experience, write a cover letter for a Brand Marketing Assistant internship at an international retailer (launches, copy and translation, competitor research, cross-team work). Three paragraphs: why this role → two concrete experiences with numbers → close.",
  src:["職缺：外商零售業品牌行銷助理（台北信義），每週 3 天、至少 1 年","工作：新品開發與上市追蹤、行銷素材與文案翻譯、數位與線下活動、市場與競品分析、跨部門協調","要求：行銷或商管、中英文聽說讀寫流利、熟悉 Microsoft Office","寫你自己的：商業競賽（例如萊雅 Brandstorm）、計量／資料分析、其他經歷"],
  model:"Dear Hiring Manager,\n\nI'm applying for the Brand Marketing Assistant internship. I'm a graduate student in business, and I want to learn how a global brand takes a product from idea to shelf, which is exactly what this role supports.\n\nTwo experiences have prepared me. In a national brand-strategy competition, my team of four researched a beauty category, compared five competitors on price and positioning, and proposed a launch plan; we reached the final round. In my coursework, I clean and analyze survey data in Excel and SPSS and turn the results into one-page summaries, the same skills I'd use for market and competitor research. I also write and translate between Chinese and English every week.\n\nI'm available three days a week for a full year. I'd welcome the chance to discuss how I can support your next launch.\n\nSincerely,\nAdam",
  keys:[["我想學習國際品牌如何把一個產品從構想帶到上架。","I want to learn how a global brand takes a product from idea to shelf."],["我們四人團隊比較了五個競品的價格和定位，並提出上市計畫。","My team of four compared five competitors on price and positioning and proposed a launch plan."],["我可以每週三天、配合一整年。","I'm available three days a week for a full year."]]},
 {g:"mail", title:"Reply to HQ with questions", words:"90–130",
  zh:"新加坡區域總部寄信要台灣在下週五前交「上市 KPI 計畫」。你看不懂兩件事：KPI 要用哪個模板？預算數字要含稅嗎？回信：先確認會準時交，再清楚問兩個問題，讓對方好回答。",
  en:"Regional HQ in Singapore wants Taiwan's launch KPI plan by next Friday. Two things are unclear: which template to use, and whether budget figures include tax. Reply: confirm the deadline, then ask two clear questions.",
  src:["寄件人：Priya（新加坡區域行銷經理）","要求：下週五（2/12）前交上市 KPI 計畫","不清楚 1：要用去年的模板還是新的？","不清楚 2：預算數字含不含 5% 營業稅？"],
  model:"Subject: RE: Launch KPI plan for Taiwan\n\nHi Priya,\n\nThanks for the brief. We'll send Taiwan's launch KPI plan by Friday, February 12.\n\nTo make sure we get it right, could you help with two quick questions?\n\n1. Template: should we use last year's KPI template, or is there a new version for 2027?\n2. Budget: should the budget figures include Taiwan's 5% business tax, or be shown before tax?\n\nIf it's easier, I'm happy to set up a 15-minute call this week.\n\nBest,\nAdam",
  keys:[["我們會在 2 月 12 日星期五前交出台灣的上市 KPI 計畫。","We'll send Taiwan's launch KPI plan by Friday, February 12."],["為了確保做對，能否請您幫忙回答兩個簡單的問題？","To make sure we get it right, could you help with two quick questions?"],["預算數字要含 5% 營業稅，還是用未稅金額？","Should the budget figures include the 5% business tax, or be shown before tax?"]]},
 {g:"copy", title:"Meeting notes into English minutes", words:"80–120",
  zh:"下面是中文會議筆記（很亂）。整理成給總部看的英文會議紀錄：決議、待辦（誰、什麼、何時）、未決事項。只寫重點，不要逐句翻。",
  en:"Turn these messy Chinese meeting notes into English minutes for HQ: decisions, action items (who, what, when), open questions. Key points only.",
  src:["上市會議 2/2，出席：Grace、Kevin、Adam、設計公司 Amy","大家覺得 KOL 影片效果比較好，所以預算 6 成給 KOL","海報刪一張，省 8,000","Kevin 說成分檢驗報告 2/10 會出來，出來才能寫「敏感肌適用」","Adam 要在 2/5 前整理 10 位 KOL 名單和報價","價格還沒定，1,050 或 1,100，Grace 下週跟總部確認"],
  model:"Launch meeting minutes, February 2\nAttendees: Grace, Kevin, Adam, Amy (design agency)\n\nDecisions\n- 60% of the media budget goes to KOL videos.\n- One poster is dropped, saving NT$8,000.\n\nAction items\n- Adam: send a shortlist of 10 KOLs with rates by Feb 5.\n- Kevin: share the ingredient test report by Feb 10.\n- Grace: confirm the final price with HQ next week.\n\nOpen questions\n- Price: NT$1,050 or NT$1,100?\n- \"Suitable for sensitive skin\" can only be used once the test report is out.",
  keys:[["媒體預算的六成給 KOL 影片。","60% of the media budget goes to KOL videos."],["Adam：2 月 5 日前提供 10 位 KOL 名單和報價。","Adam: send a shortlist of 10 KOLs with rates by Feb 5."],["檢驗報告出來之後才能使用「敏感肌適用」。","\"Suitable for sensitive skin\" can only be used once the test report is out."]]},
 {g:"ana", title:"Executive summary of a survey", words:"100–140",
  zh:"公司做了 500 人的消費者問卷（假設數字）。寫一段英文 executive summary 給總經理：第一句就是最重要的發現，接著兩個支持數字，最後一句建議。不要列所有數字。",
  en:"The company surveyed 500 consumers (assumed numbers). Write an English executive summary for the GM: most important finding first, two supporting numbers, one recommendation.",
  src:["500 位 20–40 歲女性，線上問卷","買精華液最在意：溫和不刺激 46%、保濕效果 31%、價格 15%、品牌 8%","聽過我們品牌：38%；其中願意試用：61%","最常購買通路：官網／電商 44%、藥妝店 39%、百貨專櫃 17%","可接受價格中位數：NT$1,000"],
  model:"Executive summary\n\nGentleness, not price, is what sells a serum. In our survey of 500 women aged 20 to 40, 46% said \"gentle on skin\" matters most, three times as many as those who chose price (15%).\n\nOur brand has room to grow: only 38% have heard of us, but 61% of those would try our product. Most buy online (44%) or in drugstores (39%), and the typical price they accept is about NT$1,000.\n\nRecommendation: lead the launch with a gentle-on-skin message, sell online and in drugstores first, and keep the price close to NT$1,000.",
  keys:[["讓人買精華液的是溫和，不是價格。","Gentleness, not price, is what sells a serum."],["只有 38% 聽過我們，但其中 61% 願意試用。","Only 38% have heard of us, but 61% of those would try our product."],["上市主打溫和訴求，先在電商和藥妝店販售。","Lead the launch with a gentle-on-skin message and sell online and in drugstores first."]]},
 {g:"job", title:"Résumé bullets in English", words:"3 bullets",
  zh:"選你 3 段真實經歷（比賽、助教、社團、打工、報告都可以），各寫一條英文履歷 bullet：強動詞開頭＋做了什麼、怎麼做＋結果（盡量有數字）。每條 1–2 行。",
  en:"Pick 3 real experiences and write one English résumé bullet each: strong verb + what and how + result (with a number if you can). 1–2 lines each.",
  src:["格式：動詞（過去式）＋做了什麼／用什麼方法＋結果或數字","好動詞：Led, Analyzed, Built, Translated, Coordinated, Presented, Reduced, Increased","不要：I / my / responsible for / helped with","範例只是格式，內容要換成你自己的"],
  model:"- Analyzed 5 competitors' pricing and positioning for a national brand-strategy competition; our launch plan reached the final round of 40+ teams.\n- Built an Excel and SPSS workflow to clean 1,200 survey responses, cutting analysis time from two days to half a day.\n- Translated and edited 20+ Chinese–English marketing and academic documents for classmates and faculty.",
  keys:[["為全國品牌策略競賽分析 5 個競品的價格和定位。","Analyzed 5 competitors' pricing and positioning for a national brand-strategy competition."],["用 Excel 和 SPSS 建立流程，清理 1,200 份問卷。","Built an Excel and SPSS workflow to clean 1,200 survey responses."],["把分析時間從兩天縮短到半天。","Cut analysis time from two days to half a day."]]},
 {g:"copy", title:"Adapt a Chinese slogan", words:"3 options",
  zh:"中文標語是「一抹水潤，整天自信」。寫 3 個英文版本（每個 3–6 個字），各用一句英文說明為什麼這樣寫、適合用在哪裡（IG、海報、官網）。這是 transcreation：保留感覺，不保留字面。",
  en:"The Chinese slogan means roughly 'one touch of moisture, confident all day'. Write 3 English options (3–6 words each) and one sentence on why and where each fits. Keep the feeling, not the words.",
  src:["中文：一抹水潤，整天自信","品牌調性：清爽、溫和、上班族","通路：IG、門市海報、官網首頁","避免：太誇大的療效用語（例如 cure、repair damage）"],
  model:"1. \"Hydrated skin. All-day confidence.\" Closest to the original and easy to read on a poster, where people only glance.\n2. \"One drop. All day.\" Short and rhythmic, which works best as an Instagram hook.\n3. \"Fresh skin from nine to five.\" Speaks directly to office workers, so it fits the website, where we have room to explain.",
  keys:[["最接近原文，放在海報上也容易讀，因為路人只會瞄一眼。","It's closest to the original and easy to read on a poster, where people only glance."],["簡短又有節奏，最適合當 IG 開頭。","Short and rhythmic, it works best as an Instagram hook."],["直接對上班族說話，適合官網，因為那裡有空間解釋。","It speaks directly to office workers, so it fits the website, where we have room to explain."]]},
 {g:"ana", title:"Competitor social media audit", words:"110–150",
  zh:"你看了三個競品一個月的 IG（假設數字）。寫一份英文短備忘錄給主管：我們該學什麼、該避開什麼，最後給 2 個具體建議。",
  en:"You reviewed three competitors' Instagram for one month (assumed numbers). Write a short English memo: what to copy, what to avoid, then 2 concrete recommendations.",
  src:["A 牌：每週 5 篇，以精美產品照為主，平均互動率 0.9%","B 牌：每週 3 篇，素人使用前後影片，互動率 3.4%，但留言常抱怨「效果誇大」","C 牌：每週 2 篇，醫師講解短影音，互動率 2.6%，留言多在問問題","我們：還沒有正式經營帳號"],
  model:"To: Grace\nFrom: Adam\nRe: What we can learn from competitors on Instagram\n\nVideo beats polished photos. Brand B's before-and-after videos (3.4% engagement) and Brand C's expert videos (2.6%) both far outperform Brand A's product photos (0.9%), even though A posts the most.\n\nWhat to avoid: Brand B's comments are full of complaints about exaggerated results. With a gentle-on-skin message, trust matters more to us than reach.\n\nRecommendations\n1. Post three short videos a week: real users and one expert video.\n2. Answer every product question in the comments within 24 hours, as Brand C's audience clearly wants advice.",
  keys:[["影片勝過精美照片。","Video beats polished photos."],["對主打溫和的我們來說，信任比觸及更重要。","With a gentle-on-skin message, trust matters more to us than reach."],["24 小時內回覆留言裡每一個產品問題。","Answer every product question in the comments within 24 hours."]]},
 {g:"mix", title:"Timed: delay notice to a KOL agency", words:"100–140", mins:25,
  zh:"計時 25 分、不看任何範文和筆記。成分檢驗報告延後，「敏感肌適用」這句要等報告出來才能用。寫信給 KOL 經紀公司：說明延後、新的時程、影片腳本要先拿掉哪一句，並把下面那句中文文案翻成英文給他們替換。",
  en:"Timed, 25 minutes, no notes. The test report is late, so 'suitable for sensitive skin' can't be used yet. Write to the KOL agency: the delay, the new timeline, which line to remove from scripts, and translate the replacement line below.",
  src:["原本：KOL 影片 2/20 上線","檢驗報告延到 2/24，影片改 3/1 上線","腳本要先拿掉：「敏感肌也能安心用」","替換文案（請翻成英文）：「清爽不黏，忙碌的一天也能保持水潤。」"],
  model:"Subject: Updated timeline for Hydra Boost KOL videos\n\nHi Jenny,\n\nI'm writing with a change to the KOL video schedule. Our ingredient test report has been delayed to February 24, so we'd like to move the videos from February 20 to March 1.\n\nUntil the report is out, we can't say the serum is suitable for sensitive skin. Please ask the KOLs to remove the line \"It's safe for sensitive skin\" and use this instead:\n\n\"Light and never sticky, it keeps your skin hydrated through even the busiest day.\"\n\nI'm sorry for the short notice. Could you confirm by Friday that the new date works for everyone?\n\nThanks,\nAdam",
  keys:[["檢驗報告延到 2 月 24 日，所以我們想把影片從 2 月 20 日改到 3 月 1 日上線。","Our test report has been delayed to February 24, so we'd like to move the videos from February 20 to March 1."],["報告出來之前，我們不能說這款精華適合敏感肌。","Until the report is out, we can't say the serum is suitable for sensitive skin."],["清爽不黏，忙碌的一天也能保持水潤。","Light and never sticky, it keeps your skin hydrated through even the busiest day."]]},
 {g:"job", title:"Final cover letter + thank-you email", words:"150–200 + 60–90",
  zh:"把第 10 份的求職信拿出來，照 Claude 的批改和這幾週學到的寫法改成定稿（可以直接拿去投）。再寫一封面試後 24 小時內寄的英文感謝信：謝謝、提一件面試中聊到的事、再說一次你能貢獻什麼。",
  en:"Revise your cover letter from session 10 into a final version you can send, using Claude's feedback. Then write a thank-you email to send within 24 hours of an interview.",
  src:["定稿：以第 10 份＋Claude 批改為底稿","感謝信：面試官 Ms. Chen，面試中聊到「上市前的競品價格調查」","感謝信長度：60–90 字，三句話也可以"],
  model:"Subject: Thank you for today's interview\n\nDear Ms. Chen,\n\nThank you for taking the time to meet with me today. I especially enjoyed hearing how your team checks competitor prices before each launch; it's the kind of research I'd be glad to take on.\n\nI'm excited about the chance to support your launches three days a week, and I'm happy to share anything else you need.\n\nBest regards,\nAdam",
  keys:[["謝謝您今天撥空和我面談。","Thank you for taking the time to meet with me today."],["我特別喜歡聽到貴團隊在每次上市前如何調查競品價格。","I especially enjoyed hearing how your team checks competitor prices before each launch."],["那正是我很樂意接下的研究工作。","It's the kind of research I'd be glad to take on."]]}];
