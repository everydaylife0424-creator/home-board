/* ---------- 日文單字卡 (built-in kana + loanwords + Adam's own words), scheduling and rules in lib/cards.js (JC) ----------
   jpc/prog  {p:{cardId:{s,d,due,last,n,lapse}}}        memory state of every card he has started
   jpc/words {cards:[{id,f,r,m,tag,at}]}               his own words: f = how it is written, r = reading (kana), m = meaning
   jpc/err   {l:[{id,d,m,typed,mix}]}                  錯題本: every miss, newest last (m = read/listen/mean/make/pair, mix = the kana it was mixed up with)
   jpc/stats {d:{date:{n,ok,nw}}}                      reviews a day
   settings.jpc {newDay, ret, auto, unl}               new own words a day, target recall, auto-play sound, kana lesson unlocked early
   kana cards unlock with the kana days of the 日文 plan (lesson 0 on the first kana day ... 5 on the sixth); before the plan or without it, all are open.
   A session (S.jc) is a queue of {id, k}: k = intro (first look), test, re (relearn after a miss, schedule untouched), pair (look-alike drill). */
const JC_DEF={newDay:20, newKana:50, ret:0.9, auto:true, unl:-1};
function jcCfg(){ return {...JC_DEF, ...(settings().jpc||{})}; }
function jcDoc(id){ return pending.get("jpc/"+id) || (S.jpc||{})[id] || null; }
function jcProgAll(){ return (jcDoc("prog")||{}).p || {}; }
function jcProg(id){ return jcProgAll()[id] || null; }
function jcMine(){ return ((jcDoc("words")||{}).cards||[]).map(w=>({...w, id:"w:"+w.id, wid:w.id, deck:"mine"})); }
/* how many kana lessons are open today: one per kana day of the plan that has come, or all when there is no plan / it is past */
function jcLessons(t){ const c=jpCfg(); let n=6; if (c && t<=addDays(c.ph&&c.ph.kanji||c.date,-1)){ const K=jpKanaDays(c); n=K.filter(d=>d<=t).length; if (t<c.start) n=0; }
  return Math.min(6, Math.max(n, (+jcCfg().unl||-1)+1)); }
function jcCards(){ return [...JC.KANA.map(x=>({...x, type:"kana"})), ...JC.LOAN.map(x=>({...x, type:"word"})), ...jcMine().map(x=>({...x, type:"word"}))]; }
const JC_MEMO={key:null, map:null};
function jcCard(id){ const k=(jcDoc("words")||{}).at||0; if (JC_MEMO.key!==k || !JC_MEMO.map){ JC_MEMO.key=k; JC_MEMO.map=new Map(jcCards().map(c=>[c.id,c])); } return JC_MEMO.map.get(id) || jcCards().find(c=>c.id===id) || null; }
function jcOpen(c, t){ return c.deck==="mine" || c.L < jcLessons(t); }
function jcStats(){ return (jcDoc("stats")||{}).d || {}; }
function jcToday(t){ const P=jcProgAll(), all=jcCards().filter(c=>jcOpen(c,t)), due=all.filter(c=>P[c.id] && P[c.id].n && P[c.id].due<=t);
  const fresh=all.filter(c=>!(P[c.id]&&P[c.id].n)), kanaNew=fresh.filter(c=>c.deck!=="mine").slice(0, Math.max(0, (+jcCfg().newKana||0)-((jcStats()[t]||{}).nwk||0))), left=Math.max(0, (+jcCfg().newDay||0)-((jcStats()[t]||{}).nwm||0));
  const mineNew=fresh.filter(c=>c.deck==="mine").sort((a,b)=>(a.at||0)-(b.at||0)).slice(0,left);
  return {due, fresh:[...kanaNew, ...mineNew], n:due.length+kanaNew.length+mineNew.length}; }
function jcMin(k){ return Math.max(1, Math.round((k.due.length*8 + k.fresh.length*20)/60)); }
/* ---------- sound ---------- */
function jcVoice(){ const v=(window.speechSynthesis&&speechSynthesis.getVoices()||[]).filter(x=>/^ja/i.test(x.lang)); return v.sort((a,b)=>(/premium|enhanced|kyoko|o-ren|google/i.test(b.name)?1:0)-(/premium|enhanced|kyoko|o-ren|google/i.test(a.name)?1:0))[0]||null; }
function jcSay(txt){ if (!window.speechSynthesis || !txt) return; speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(txt), v=jcVoice(); u.lang="ja-JP"; if (v) u.voice=v; u.rate=0.8; speechSynthesis.speak(u); }
/* ---------- session ---------- */
function jcStart(mode){ const t=today(); let q=[];
  if (mode==="err"){ const ids=jcErrTop(40).map(x=>x.id); q=JC.shuffle(ids, t+"e").map(id=>({id, k:"test", cram:true})); }
  else if (mode==="pair"){ const seen=new Set(); jcPairs().forEach(p=>{ const c=JC.KANA.find(x=>x.k===p.a); if (c && !seen.has(c.id)){ seen.add(c.id); q.push({id:c.id, k:"pair"}); } });
    JC.LOOK.flat().forEach(k=>{ const c=JC.KANA.find(x=>x.k===k); if (c && jcProg(c.id) && !seen.has(c.id)){ seen.add(c.id); q.push({id:c.id, k:"pair"}); } }); q=JC.shuffle(q.map(x=>x.id), t+"p").map(id=>({id, k:"pair"})); }
  else { const k=jcToday(t), fresh=new Set(k.fresh.map(c=>c.id)); q=JC.buildQueue(k.due, k.fresh, t).map(id=>({id, k:fresh.has(id)?"intro":"test"})); }
  if (!q.length){ toast(T("jc_nothing")); return; }
  S.jc={q, i:0, res:null, done:0, ok:0, mode:mode||"day", t0:Date.now()}; if (S.tab!=="japan") setTab("japan"); else render(); jcFocus(); }
function jcFocus(){ setTimeout(()=>{ const el=document.getElementById("jc"); if (!el) return; el.scrollIntoView({block:"start", behavior:"smooth"}); const R=S.jc, it=R&&R.q[R.i];
  if (it && !R.res){ const c=jcCard(it.id); if (c && it.k!=="intro" && (jcMode(it,c)==="listen" || it.k==="pair")) jcSay(c.type==="kana"?c.k:c.r); if (c && it.k==="intro" && jcCfg().auto) jcSay(c.type==="kana"?c.k:c.r); }
  el.querySelector("input.jc-in")?.focus({preventScroll:true}); }, 30); }
/* how a card is asked this time: kana alternate reading / listening, words alternate meaning / production; a relearn or first test is the plain way */
function jcMode(it, c){ const n=(jcProg(c.id)||{}).n||0; if (it.k==="pair") return "pair"; if (c.type==="kana") return it.k==="re"||n%2===0 ? "read" : (jcVoice() ? "listen" : "read"); return it.k==="re"||n%2===0 ? "mean" : "make"; }
function jcOpts(c, t){ const same=JC.KANA.filter(x=>x.sc===c.sc && x.id!==c.id && x.k.length===c.k.length && jcOpen(x,t)), look=JC.lookAlikes(c.k).filter(k=>k!==c.k);
  const rest=JC.shuffle(same.map(x=>x.k).filter(k=>!look.includes(k)), c.id+t); return JC.shuffle([c.k, ...[...look, ...rest].slice(0,3)], c.id+"o"+t); }
/* check a typed answer or a picked option; sets S.jc.res = {ok, typed, mix} */
function jcAnswer(typed, pick){ const R=S.jc, it=R&&R.q[R.i]; if (!it || R.res) return; const c=jcCard(it.id); if (!c) return; const m=jcMode(it,c); let ok=false, mix=null;
  if (m==="read"){ ok=JC.kanaOk(c, typed); mix=ok?null:JC.kanaMixed(c, typed); }
  else if (m==="make"){ ok=JC.readOk(c.r, typed); }
  else if (m==="listen" || m==="pair"){ ok=pick===c.k; mix=ok?null:pick; }
  if (m==="make" && String(typed||"").trim()===c.f) ok=true;
  R.res={ok, typed:typed||pick||"", mix, self:m==="mean" || (m==="make" && !ok && (!String(typed||"").trim() || !/[\u3041-\u30ff]/.test(c.r)))};
  if (!ok && !R.res.self) jcErr(c, m, typed||pick||"", mix);
  if (jcCfg().auto && c.type==="word") jcSay(c.r);
  render(); }
/* grade the current card and move on. g: 1 忘了 .. 4 很熟 */
function jcGrade(g){ const R=S.jc, it=R&&R.q[R.i]; if (!it) return; const c=jcCard(it.id), t=today(), m=c?jcMode(it,c):"";
  if (c && it.k==="test" && !it.cram){ const pr=clone(jcDoc("prog")||{p:{}}); pr.p=pr.p||{}; const was=!(pr.p[c.id]&&pr.p[c.id].n); pr.p[c.id]=JC.review(pr.p[c.id], g, t, {ret:+jcCfg().ret||0.9}); save("jpc/prog", pr, 300);
    const st=clone(jcDoc("stats")||{d:{}}); st.d=st.d||{}; const k=st.d[t]||{n:0,ok:0,nw:0,nwm:0}; k.n++; if (g>1) k.ok++; if (was){ k.nw++; if (c.deck==="mine") k.nwm=(k.nwm||0)+1; else k.nwk=(k.nwk||0)+1; } st.d[t]=k; Object.keys(st.d).sort().slice(0,-180).forEach(d=>delete st.d[d]); save("jpc/stats", st, 800); }
  if (c && R.res && R.res.self && g===1) jcErr(c, m, "", null);
  if (it.k!=="pair"){ R.done++; if (g>1) R.ok++; }
  if (g===1 && c){ const tries=(it.tries||0)+1; if (tries<=3) R.q.splice(JC.relearnAt(R.i+1, R.q.length), 0, {id:c.id, k:it.k==="pair"?"pair":"re", tries});
    if (c.type==="kana" && it.k!=="pair" && JC.lookAlikes(c.k).length) R.q.splice(R.i+1, 0, {id:c.id, k:"pair"}); }
  R.i++; R.res=null; render(); jcFocus(); }
function jcIntroDone(){ const R=S.jc, it=R&&R.q[R.i]; if (!it) return; R.q.splice(JC.relearnAt(R.i+1, R.q.length), 0, {id:it.id, k:"test"}); R.i++; R.res=null; render(); jcFocus(); }
/* ---------- 錯題本 ---------- */
function jcErrList(){ return (jcDoc("err")||{}).l || []; }
function jcErr(c, m, typed, mix){ const e=clone(jcDoc("err")||{l:[]}); e.l=[...(e.l||[]), {id:c.id, d:today(), m, typed:String(typed||"").slice(0,40), mix:mix||null}].slice(-500); save("jpc/err", e, 600); }
/* cards missed most, recent misses weigh more (last 30 days double) */
function jcErrTop(n){ const t=today(), from=addDays(t,-30), by=new Map(); jcErrList().forEach(e=>{ if (!jcCard(e.id)) return; const x=by.get(e.id)||{id:e.id, n:0, w:0, last:"", typed:[]}; x.n++; x.w+=e.d>=from?2:1; if (e.d>=x.last) x.last=e.d; if (e.typed) x.typed.push(e.typed); by.set(e.id,x); });
  return [...by.values()].sort((a,b)=>b.w-a.w || (a.last<b.last?1:-1)).slice(0,n); }
/* look-alike mix-ups: a = the kana asked, b = what he answered */
function jcPairs(){ const by=new Map(); jcErrList().forEach(e=>{ const c=jcCard(e.id); if (!c || c.type!=="kana" || !e.mix) return; const key=[c.k,e.mix].sort().join("|"), x=by.get(key)||{a:c.k, b:e.mix, n:0}; x.n++; by.set(key,x); }); return [...by.values()].sort((a,b)=>b.n-a.n); }
/* ---------- view ---------- */
function jcFace(c){ return c.type==="kana" ? c.k : c.f; }
function jcAns(c){ return c.type==="kana" ? c.r : `${c.r && c.r!==c.f ? esc(c.r)+" · " : ""}${esc(JC.romaji(c.r))} · ${esc(c.m||"")}`; }
function jcSession(){ const R=S.jc, t=today(); let it=R.q[R.i];
  while (it && !jcCard(it.id)){ R.i++; it=R.q[R.i]; }
  if (!it){ const k=jcToday(t), sec=Math.round((Date.now()-R.t0)/60000); return `<div class="jc-run jc-end"><h3>${T("jc_fin")}</h3><p>${T("jc_fin_n", R.done, R.ok, sec)}</p>${R.mode==="day"&&k.n?`<p class="sub">${T("jc_fin_more",k.n)}</p>`:""}
    <div class="jc-btns"><button class="primary jc-def" data-act="jc-quit">${T("jc_back")}</button>${jcErrTop(1).length?`<button class="ghost" data-act="jc-start" data-m="err">${T("jc_err_go")}</button>`:""}</div></div>`; }
  const c=jcCard(it.id), m=jcMode(it,c), r=R.res, P=jcProg(c.id), iv=JC.intervals(P, t, {ret:+jcCfg().ret||0.9}).iv, lab=g=>iv[g]===1?T("jc_tmr"):T("jc_days",iv[g]);
  const deck=T("jc_deck")[c.deck]||"", tag=it.k==="intro"?`<span class="nb-chip">${T("jc_new")}</span>`:it.k==="re"?`<span class="nb-chip warn">${T("jc_re")}</span>`:it.k==="pair"?`<span class="nb-chip warn">${T("jc_pair")}</span>`:it.cram?`<span class="nb-chip">${T("jc_cram")}</span>`:"";
  const left=R.q.length-R.i, head=`<div class="nb-rh"><span class="sub">${T("jc_left",left)}</span><span class="nb-chip">${esc(deck)}${c.tag?" · "+esc(c.tag):""}</span>${tag}<span class="sp"></span><button class="ghost mini" data-act="jc-quit">${T("jc_stop")}</button></div>`;
  const say=`<button class="icon-btn jc-say" data-act="jc-say" data-t="${esc(c.type==="kana"?c.k:c.r)}" title="${T("jc_play")}" aria-label="${T("jc_play")}">🔊</button>`;
  if (it.k==="intro") return `<div class="jc-run">${head}<p class="jc-face">${esc(jcFace(c))}</p><p class="jc-a"><b>${jcAns(c)}</b> ${say}</p>${c.deck!=="mine"&&c.type==="kana"&&JC.lookAlikes(c.k).length?`<p class="sub">${T("jc_look", JC.lookAlikes(c.k).join("、"))}</p>`:""}
    <p class="sub">${T("jc_intro_how")}</p><div class="jc-btns"><button class="primary jc-def" data-act="jc-intro">${T("jc_intro_ok")}</button></div></div>`;
  let q="", body="";
  if (m==="read") q=`<p class="jc-face">${esc(c.k)}</p><p class="sub">${T("jc_q_read")}</p>`;
  else if (m==="mean") q=`<p class="jc-face">${esc(c.f)}</p><p class="sub">${T("jc_q_mean")}</p>`;
  else if (m==="make") q=`<p class="jc-face jc-zh">${esc(c.m||"")}</p><p class="sub">${T("jc_q_make")}</p>`;
  else q=`<p class="jc-face jc-ear">${say}</p><p class="sub">${m==="pair"?T("jc_q_pair", c.r):T("jc_q_listen")}</p>`;
  if (!r){
    if (m==="read" || m==="make") body=`<form class="jc-form" data-act="jc-ans"><input class="jc-in" name="a" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${m==="read"?T("jc_ph_read"):T("jc_ph_make")}" aria-label="${T("jc_ph_read")}"><button class="primary" type="submit">${T("jc_check")}</button></form><p class="sub">${T("jc_say_out")}</p>`;
    else if (m==="mean") body=`<div class="jc-btns"><button class="primary jc-def" data-act="jc-show">${T("jc_show")}</button></div><p class="sub">${T("jc_say_out")}</p>`;
    else { const ops=m==="pair" ? JC.shuffle([c.k, ...JC.lookAlikes(c.k)], c.id+R.i) : jcOpts(c,t); body=`<div class="nb-opts jc-opts">${ops.map(o=>`<button class="nb-opt jc-opt" data-act="jc-pick" data-k="${esc(o)}">${esc(o)}</button>`).join("")}</div>`; }
    return `<div class="jc-run" id="jc-run">${head}${q}${body}</div>`; }
  const res=r.self?"":`<p class="nb-res ${r.ok?"ok":"no"}">${r.ok?T("jc_right"):T("jc_wrong", r.typed||"—")}${r.mix?` · ${T("jc_mixed", r.mix, (JC.KANA.find(x=>x.k===r.mix&&x.sc===c.sc)||{}).r||"")}`:""}</p>`;
  const ans=`<div class="nb-a"><p class="jc-a"><span class="jc-big">${esc(jcFace(c))}</span> <b>${jcAns(c)}</b> ${say}</p>${c.type==="kana"&&JC.lookAlikes(c.k).length&&!r.ok?`<p class="sub">${T("jc_look", JC.lookAlikes(c.k).join("、"))}</p>`:""}</div>`;
  const opts=m==="listen"||m==="pair" ? `<div class="nb-opts jc-opts">${(m==="pair"?JC.shuffle([c.k, ...JC.lookAlikes(c.k)], c.id+R.i):jcOpts(c,t)).map(o=>`<button class="nb-opt ${o===c.k?"right":o===r.typed?"wrong":""}" disabled>${esc(o)}</button>`).join("")}</div>` : "";
  let btns;
  if (it.k==="pair" || it.k==="re" || it.cram) btns = r.ok ? `<button class="primary jc-def" data-act="jc-g" data-g="3">${T("jc_next")}</button>` : `<button class="primary jc-def" data-act="jc-g" data-g="1">${T("jc_next_again")}</button>${!r.self&&(m==="read"||m==="make")?`<button class="ghost" data-act="jc-g" data-g="3">${T("jc_typo")}</button>`:""}`;
  if (r.self && (it.k==="re" || it.cram)) btns=`<button class="nb-g0" data-act="jc-g" data-g="1">${T("jc_g1")}</button><button class="primary jc-def" data-act="jc-g" data-g="3">${T("jc_g3")}</button>`;
  else if (it.k==="test" && !it.cram) btns = r.self ? [1,2,3,4].map(g=>`<button class="nb-g${g===1?"0":g===2?"1":"2"} ${g===3?"primary jc-def":""}" data-act="jc-g" data-g="${g}">${T("jc_g"+g)}<small>${lab(g)}</small></button>`).join("")
    : r.ok ? [2,3,4].map(g=>`<button class="nb-g${g===2?"1":"2"} ${g===3?"primary jc-def":""}" data-act="jc-g" data-g="${g}">${T("jc_g"+g)}<small>${lab(g)}</small></button>`).join("")
    : `<button class="primary jc-def" data-act="jc-g" data-g="1">${T("jc_next")} · ${lab(1)}</button>${m==="read"||m==="make"?`<button class="ghost" data-act="jc-g" data-g="2">${T("jc_typo")}<small>${lab(2)}</small></button>`:""}`;
  return `<div class="jc-run" id="jc-run">${head}${q}${opts}${res}${ans}<div class="jc-btns nb-btns">${btns}</div><p class="sub jc-keys">${T("jc_keys")}</p></div>`; }
function jcDeckRow(name, list){ const P=jcProgAll(), t=today(), open=list.filter(c=>jcOpen(c,t)).length, seen=list.filter(c=>P[c.id]&&P[c.id].n).length, mat=list.filter(c=>JC.mature(P[c.id])).length;
  return `<li class="tc-day"><span class="tc-dd">${esc(name)}</span><span><b>${seen}/${list.length}</b> <span class="sub">${T("jc_deck_sub", mat, open)}</span></span></li>`; }
function jcErrView(){ const top=jcErrTop(12), pairs=jcPairs().slice(0,10), rec=jcErrList().slice(-12).reverse(), all=jcErrList().length;
  if (!all) return `<p class="empty mini">${T("jc_err_none")}</p>`;
  const P=jcProgAll(), mtxt=T("jc_mode");
  return `<div class="jc-err"><div><h4>${T("jc_err_top")}</h4><ul class="tc-week">${top.map(x=>{ const c=jcCard(x.id), p=P[x.id]; return `<li class="tc-day"><span class="tc-dd jc-k">${esc(jcFace(c))}</span><span><b>${T("jc_err_n",x.n)}</b> <span class="sub">${jcAns(c)}${x.typed.length?` · ${T("jc_err_typed", esc([...new Set(x.typed)].slice(-3).join("、")))}`:""}${p&&p.due?` · ${T("jc_err_next", md(p.due))}`:""}</span></span></li>`; }).join("")}</ul></div>
    ${pairs.length?`<div><h4>${T("jc_err_pairs")}</h4><ul class="tc-week">${pairs.map(x=>`<li class="tc-day"><span class="tc-dd jc-k">${esc(x.a)} ↔ ${esc(x.b)}</span><span class="sub">${T("jc_err_n",x.n)}</span></li>`).join("")}</ul></div>`:""}
    <div><h4>${T("jc_err_recent")}</h4><ul class="tc-week">${rec.map(e=>{ const c=jcCard(e.id); if (!c) return ""; return `<li class="tc-day"><span class="tc-dd">${md(e.d)}</span><span><b class="jc-k">${esc(jcFace(c))}</b> <span class="sub">${esc(mtxt[e.m]||"")}${e.typed?` · ${T("jc_err_typed",esc(e.typed))}`:""} → ${jcAns(c)}</span></span></li>`; }).join("")}</ul></div>
    <div class="jc-btns"><button class="primary" data-act="jc-start" data-m="err">${T("jc_err_go")}</button><button class="ghost" data-act="jc-start" data-m="pair">${T("jc_pair_go")}</button></div><p class="sub">${T("jc_err_how")}</p></div>`; }
function jcMineView(){ const L=jcMine(), P=jcProgAll(), tags=[...new Set(L.map(w=>w.tag||""))];
  const list=tags.map(tg=>`<details class="jc-tag"><summary>${esc(tg||T("jc_no_tag"))} <span class="sub">${L.filter(w=>(w.tag||"")===tg).length}</span></summary><ul class="tc-week">${L.filter(w=>(w.tag||"")===tg).map(w=>`<li class="tc-day"><span class="tc-dd jc-k" data-cmr="${esc(JSON.stringify({k:"jcw", id:w.wid}))}">${esc(w.f)}</span><span class="sub">${esc(w.r&&w.r!==w.f?w.r+" · ":"")}${esc(w.m||"")}${P[w.id]&&P[w.id].due?` · ${T("jc_err_next", md(P[w.id].due))}`:""}</span><button class="icon-btn" data-act="jc-wdel" data-id="${esc(w.wid)}" title="${T("del")}">${S.confirmDel==="jcw:"+w.wid?"✓":"✕"}</button></li>`).join("")}</ul></details>`).join("");
  return `<form class="jc-add" data-act="jc-add"><label>${T("jc_add_tag")}<input name="tag" value="${esc(S.jcTag||"")}" placeholder="${T("jc_add_tag_ph")}"></label>
    <textarea name="txt" rows="4" placeholder="${esc(T("jc_add_ph"))}"></textarea><button class="primary" type="submit">${T("jc_add")}</button></form><p class="sub">${T("jc_add_how")}</p>${list||`<p class="empty mini">${T("jc_mine_none")}</p>`}`; }
function jcSetView(){ const c=jcCfg(), t=today(), n=jcLessons(t);
  return `<form class="tc-form" data-act="jc-set"><label>${T("jc_s_new")}<input type="number" name="newDay" value="${c.newDay}" min="0" max="200" inputmode="numeric"></label>
    <label>${T("jc_s_kana")}<input type="number" name="newKana" value="${c.newKana}" min="0" max="208" inputmode="numeric"></label>
    <label>${T("jc_s_ret")}<select name="ret">${[0.85,0.9,0.93,0.95].map(x=>`<option value="${x}" ${+c.ret===x?"selected":""}>${Math.round(x*100)}%</option>`).join("")}</select></label>
    <label class="jc-chk"><input type="checkbox" name="auto" ${c.auto?"checked":""}> ${T("jc_s_auto")}</label><button class="primary" type="submit">${T("tc_save")}</button></form>
    <p class="sub">${T("jc_s_ret_how")}</p><p class="sub">${n<6?T("jc_unl_txt", n):T("jc_unl_all")}${n<6?` <button class="ghost mini" data-act="jc-unl">${T("jc_unl")}</button>`:""}</p>${jcVoice()?"":`<p class="sub">${T("jc_no_voice")}</p>`}`; }
function jcStreak(){ const d=jcStats(); let n=0, ds=today(); if (!(d[ds]&&d[ds].n)) ds=addDays(ds,-1); while (d[ds]&&d[ds].n){ n++; ds=addDays(ds,-1); } return n; }
function jcRate(){ const d=jcStats(), from=addDays(today(),-30); let n=0, ok=0; Object.entries(d).forEach(([k,v])=>{ if (k>=from){ n+=v.n||0; ok+=v.ok||0; } }); return n ? Math.round(ok*100/n) : null; }
function jcView(){ const t=today();
  if (S.jc) return `<div class="card jc" id="jc"><h3>🎴 ${T("jc_title")}</h3>${jcSession()}</div>`;
  const k=jcToday(t), P=jcProgAll(), tom=Object.values(P).filter(p=>p.n && p.due===addDays(t,1)).length, wk=Object.values(P).filter(p=>p.n && p.due>t && p.due<=addDays(t,7)).length, st=jcStats()[t], rate=jcRate(), cards=jcCards();
  const nKana=k.fresh.filter(c=>c.deck!=="mine").length, nMine=k.fresh.length-nKana;
  return `<div class="card jc" id="jc"><div class="er-h"><h3>🎴 ${T("jc_title")}</h3><b>${k.n?T("jc_due", k.due.length, k.fresh.length, jcMin(k)):st&&st.n?T("jc_done_today", st.n, st.ok):T("jc_none_today")}</b>
      <span class="er-sched">${T("jc_next7", tom, wk)}${rate!=null?` · ${T("jc_rate", rate)}`:""}${jcStreak()?` · ${T("jc_streak", jcStreak())}`:""}</span></div>
    ${k.n?`<div class="jc-btns"><button class="primary" data-act="jc-start">${T("jc_go")}</button><span class="sub">${nKana?T("jc_new_kana", nKana):""}${nKana&&nMine?"、":""}${nMine?T("jc_new_mine", nMine):""}</span></div>`:""}
    <ul class="tc-week jc-decks">${jcDeckRow(T("jc_deck").hira, cards.filter(c=>c.deck==="hira"))}${jcDeckRow(T("jc_deck").kata, cards.filter(c=>c.deck==="kata"))}${jcDeckRow(T("jc_deck").loan, cards.filter(c=>c.deck==="loan"))}${jcMine().length?jcDeckRow(T("jc_deck").mine, cards.filter(c=>c.deck==="mine")):""}</ul>
    <details class="jc-sec" ${S.jcOpen==="err"?"open":""} data-jc="err"><summary><b>${T("jc_err_h")}</b> <span class="sub">${T("jc_err_cnt", jcErrList().length)}</span></summary>${jcErrView()}</details>
    <details class="jc-sec" ${S.jcOpen==="mine"?"open":""} data-jc="mine"><summary><b>${T("jc_mine_h")}</b> <span class="sub">${jcMine().length}</span></summary>${jcMineView()}</details>
    <details class="jc-sec" data-jc="how"><summary><b>${T("jc_how_h")}</b></summary><ul class="tc-basis-l">${T("jc_how").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
    <details class="jc-sec" data-jc="set"><summary><b>${T("jc_set_h")}</b></summary>${jcSetView()}</details></div>`; }
/* the row on today's day card */
function jcLi(ds){ if (ds!==today()) return ""; const c=jpCfg(); if (c && ds<c.start) return ""; const k=jcToday(ds); if (!k.n) return "";
  return `<li class="item tc-v"><span class="t">🎴 ${esc(T("jc_row", k.due.length, k.fresh.length, jcMin(k)))}</span><span class="acts"><button class="ghost mini" data-act="jc-start">${T("jc_go")}</button></span></li>`; }
/* parse pasted words: one a line, 日文｜讀音｜中文 (also | tab or ,); two parts = word in kana + meaning */
function jcParse(txt){ return String(txt||"").split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>{ const p=l.split(/\s*[｜|\t]\s*|\s*[,，]\s*(?=[^,，]*$)|\s+-\s+/).map(x=>x.trim()).filter(Boolean);
  if (p.length>=3) return {f:p[0], r:p[1], m:p.slice(2).join("，")}; if (p.length===2) return {f:p[0], r:/[\u4e00-\u9fff]/.test(p[0])?"":p[0], m:p[1]}; return null; }).filter(x=>x && x.f && x.m); }
function jcAdd(txt, tag){ const ws=jcParse(txt); if (!ws.length){ toast(T("jc_add_bad")); return 0; } const d=clone(jcDoc("words")||{cards:[]}); d.cards=d.cards||[]; const have=new Set(d.cards.map(w=>w.f+"|"+w.m)), now=Date.now();
  let n=0; ws.forEach((w,i)=>{ if (have.has(w.f+"|"+w.m)) return; d.cards.push({id:uid()+i, f:w.f, r:w.r||w.f, m:w.m, tag:tag||"", at:now+i}); n++; }); d.at=now; save("jpc/words", d, 50); return n; }
function jcWordEdit(wid, fn){ const d=clone(jcDoc("words")||{cards:[]}), i=(d.cards||[]).findIndex(w=>w.id===wid); if (i<0) return; fn(d.cards, i); d.at=Date.now(); save("jpc/words", d, 50); }
const JC_CMR={get:a=>{ const w=((jcDoc("words")||{}).cards||[]).find(w=>w.id===a.id); return w ? [w.f, w.r, w.m].join("｜") : ""; },
  set:(a,v)=>{ const p=jcParse(v)[0]; if (p) jcWordEdit(a.id,(L_,i)=>{ L_[i]={...L_[i], f:p.f, r:p.r||p.f, m:p.m}; }); }, del:a=>jcWordEdit(a.id,(L_,i)=>{ L_.splice(i,1); })};
/* keys while a session is open: Enter = the highlighted button, 1–4 = grades, space = sound */
document.addEventListener("keydown", e=>{ if (!S.jc || S.tab!=="japan" || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return; const a=document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  const run=document.getElementById("jc-run")||document.querySelector(".jc-run"); if (!run) return;
  if (e.key==="Enter"){ const b=run.querySelector(".jc-def"); if (b){ e.preventDefault(); b.click(); } }
  else if (/^[1-4]$/.test(e.key)){ const b=run.querySelector(`[data-act="jc-g"][data-g="${e.key}"]`) || (S.jc.res?null:run.querySelectorAll(".jc-opt")[+e.key-1]); if (b){ e.preventDefault(); b.click(); } }
  else if (e.key===" "){ const b=run.querySelector(".jc-say"); if (b){ e.preventDefault(); b.click(); } } });
document.addEventListener("toggle", e=>{ const d=e.target; if (d && d.dataset && d.dataset.jc && (d.dataset.jc==="err"||d.dataset.jc==="mine")) S.jcOpen=d.open?d.dataset.jc:(S.jcOpen===d.dataset.jc?null:S.jcOpen); }, true);
