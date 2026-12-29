/* ---------- 財經快報 (news/<date>): written each morning by the scheduled task via tools/weekly.py news-write ----------
   doc {date, at, items:[{id, tag, co, t, what, credit, wealth, src:[{n,u}]}], ask:{q,a}, star:[ids]}; star is the only field the page writes */
function nwDoc(d){ return pending.get("news/"+d) || S.news[d] || null; }
function nwDates(){ return Object.keys(S.news).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort(); }
function nwTag(k){ return (T("nw_tags")||{})[k] || k || ""; }
function nwUrl(u){ return /^https:\/\//.test(u||"") ? u : ""; }
function nwStarred(){ const out=[]; nwDates().reverse().forEach(d=>{ const x=nwDoc(d)||{}, st=x.star||[]; (x.items||[]).forEach(it=>{ if (st.includes(it.id)) out.push({...it, date:d}); }); }); return out; }
function nwToggle(d,id){ const x=clone(nwDoc(d)||{}); if (!x.items) return; const st=new Set(x.star||[]); st.has(id)?st.delete(id):st.add(id); x.star=[...st]; save("news/"+d, x, 200); }
function nwItem(it, d, st){ const on=st.includes(it.id), src=(it.src||[]).filter(s=>nwUrl(s.u));
  return `<article class="nw-it">
    <div class="nw-top"><span class="cf-chip nw-tag nw-${esc(it.tag||"")}">${esc(nwTag(it.tag))}</span>${it.co?`<span class="nw-co">${esc(it.co)}</span>`:""}
      <button class="icon-btn nw-star" data-act="nw-star" data-date="${d}" data-id="${esc(it.id)}" aria-pressed="${on}" title="${on?T("nw_unstar"):T("nw_star")}" aria-label="${on?T("nw_unstar"):T("nw_star")}">${on?"★":"☆"}</button></div>
    <h4>${esc(it.t)}</h4>
    ${it.what?`<p>${esc(it.what)}</p>`:""}
    <dl class="nw-dl">${it.credit?`<dt>🏦 ${T("nw_credit")}</dt><dd>${esc(it.credit)}</dd>`:""}${it.wealth?`<dt>💰 ${T("nw_wealth")}</dt><dd>${esc(it.wealth)}</dd>`:""}</dl>
    ${src.length?`<p class="nw-src">${T("nw_src")}：${src.map(s=>`<a href="${esc(nwUrl(s.u))}" target="_blank" rel="noopener">${esc(s.n||s.u)}</a>`).join("、")}</p>`:""}
  </article>`; }
function viewNews(){ const t=today(), ds=S.nwDay||t, x=nwDoc(ds), st=(x&&x.star)||[], ns=crNewsOn(t), nit=crItem(t,"news"), log=crNewsLog();
  const dates=nwDates(), i=dates.indexOf(ds), prev=i>0?dates[i-1]:(i<0?dates.filter(d=>d<ds).pop():null), next=i>=0&&i<dates.length-1?dates[i+1]:(i<0?dates.find(d=>d>ds):null);
  const fav=nwStarred(), tags=[...new Set(fav.map(f=>f.tag))], tg=tags.includes(S.nwTag)?S.nwTag:"all", favL=fav.filter(f=>tg==="all"||f.tag===tg);
  const hm=x&&x.at?new Date(x.at).toTimeString().slice(0,5):"";
  return `<section class="block nw">
    <div class="card nw-head"><p class="cn-note">${T("nw_intro")}</p>
      <div class="nw-nav"><button class="icon-btn" data-act="nw-day" data-d="${prev||""}" ${prev?"":"disabled"} aria-label="${T("nw_prev")}">←</button>
        <b>${md(ds)} ${dow(ds)}</b>${hm?`<span class="sub">${T("nw_made",hm)}</span>`:""}
        <button class="icon-btn" data-act="nw-day" data-d="${next||""}" ${next?"":"disabled"} aria-label="${T("nw_next")}">→</button>
        ${ds!==t?`<button class="ghost mini" data-act="nw-day" data-d="${t}">${T("nw_today")}</button>`:""}</div></div>
    <div class="nw-grid">
      <div class="nw-main">${x&&x.items&&x.items.length?x.items.map(it=>nwItem(it,ds,st)).join(""):`<div class="card"><p class="sub">${ds===t?T("nw_wait"):T("nw_none")}</p></div>`}
        ${x&&x.ask&&x.ask.q?`<div class="card nw-ask"><h3>${T("nw_ask")}</h3><p>${esc(x.ask.q)}</p>${x.ask.a?`<details><summary>${T("nw_ans")}</summary><p>${esc(x.ask.a)}</p></details>`:""}</div>`:""}</div>
      <div class="nw-side">
        ${ds===t?`<div class="card"><h3>${T("nw_mine")}</h3><p class="sub">${ns?T("nw_mine_sub"):T("nw_mine_off")}</p>
          ${ns?(nit?`<p>✓ ${esc(nit.note||T("cr_news_done"))}</p>`:`<form class="wb-nf" data-act="cr-news" data-date="${t}"><input id="cr-news-in" type="text" placeholder="${esc(parse(t).getDay()===6?T("cr_news_ph_sat"):T("cr_news_ph"))}"><button class="primary" type="submit">${T("cr_news_save")}</button></form>`):""}
          ${log.length?`<h4>${T("cr_news_log")}</h4><ul class="wb-log">${log.slice(0,7).map(y=>`<li><span class="tc-dd">${md(y[0])}</span>${esc(y[1])}</li>`).join("")}</ul>`:""}</div>`:""}
        <div class="card" id="nw-bank"><h3>${T("nw_bank")} <span class="sub">${T("nw_n",fav.length)}</span></h3><p class="sub">${T("nw_bank_sub")}</p>
          ${tags.length>1?`<p class="cf-meta">${["all",...tags].map(k=>`<button class="cf-chip nw-f" data-act="nw-tag" data-v="${esc(k)}" aria-pressed="${tg===k}">${k==="all"?T("nw_all"):esc(nwTag(k))}</button>`).join("")}</p>`:""}
          ${favL.length?`<ul class="nw-fav">${favL.map(f=>`<li><span class="tc-dd">${md(f.date)}</span><div><b>${esc(f.t)}</b>${f.credit?`<span class="sub">🏦 ${esc(f.credit)}</span>`:""}${f.wealth?`<span class="sub">💰 ${esc(f.wealth)}</span>`:""}</div><button class="icon-btn nw-star" data-act="nw-star" data-date="${f.date}" data-id="${esc(f.id)}" aria-pressed="true" aria-label="${T("nw_unstar")}" title="${T("nw_unstar")}">★</button></li>`).join("")}</ul>`:`<p class="sub">${T("nw_bank_none")}</p>`}</div>
      </div></div></section>`; }
function viewBreak(){ const c=crCfg(), t=today(), w=c.wb, ty=wbType(t), after=t>w.end, first=t<w.start?w.start:t, fty=wbType(first)||"wk", L=after?crTasks(t).map(x=>["",0,x.ic,x.t,x.key==="news"?"news":x.key.startsWith("x")?"wb-xs":"wb-more"]):wbBlocks(ty||fty, ty?t:first);
  const tts=["wk","feb","sat","sun","comp"].map(k=>({k, L:wbBlocks(k)}));
  const tot=tts.reduce((o,x)=>(o[x.k]=wbMins(x.L),o),{});
  const ns=crNewsOn(t), nit=crItem(t,"news"), log=crNewsLog();
  const sun=crNextSun(t), parts=sun?crRevParts(sun):[];
  const XS=crSessions(), xsDone=XS.filter(d=>crItem(d,"xs")).length;
  const cvRow=v=>{ const it=crItem(v.date,"cv_"+v.id); return `<li class="tc-day ${v.date===t?"today":""} ${it?"done":v.date<t?"miss":""}"><span class="tc-dd">${md(v.date)} ${dow(v.date)}</span><label><input type="checkbox" data-act="cr-toggle" data-key="cv_${v.id}" data-date="${v.date}" ${it?"checked":""}> <span>${esc(T("cr_t").cv[v.id](v.mins))}</span></label></li>`; };
  return `<section class="block brk">
    <div class="tc-head card"><div class="tc-big"><b>${after?T("wb_over"):ty?wbHm(wbMins(L)):T("cr_starts",md(w.start))}</b><span class="sub">${after?T("wb_over_sub"):ty?T("wb_today_is",T("wb_ty")[ty]+(ty==="lite"?"（"+((c.lite||[]).find(x=>x&&x.date===t)||{}).why+"）":"")):T("wb_preview",md(first))}</span></div>
      <div class="tc-st"><span class="sub">${T("wb_ty").wk}</span><b>${wbHm(tot.wk)}</b></div><div class="tc-st"><span class="sub">${T("wb_ty").feb}</span><b>${wbHm(tot.feb)}</b></div>
      <div class="tc-st"><span class="sub">${T("wb_ty").sat}</span><b>${wbHm(tot.sat)}</b></div><div class="tc-st"><span class="sub">${T("wb_ty").sun}</span><b>${wbHm(tot.sun)}</b></div></div>
    <div class="cf-grid">
      <div class="card wb-today"><h3>${after?T("wb_today_job"):ty?T("wb_today"):T("wb_first",md(first)+" "+dow(first))}</h3><p class="sub">${T("wb_today_sub")}</p>${L.length?wbTable(L):`<p class="sub">${T("wb_none")}</p>`}</div>
      <div class="card"><h3>${T("wb_week")}</h3><p class="sub">${T("wb_week_sub")}</p>
        ${tts.map(x=>`<details class="wb-ty"><summary><b>${T("wb_ty")[x.k]}</b><span class="sub">${esc(T("wb_ty_when")[x.k])}</span><span class="wb-mn">${wbHm(tot[x.k])}</span></summary>${wbTable(x.L)}</details>`).join("")}
        <p class="sub wb-note">${T("wb_special")}</p></div>
      <div class="card" id="wb-rev"><h3>${T("cr_rev_h")}</h3><p class="sub">${sun?T("cr_rev_sub",md(sun)+" "+dow(sun)):T("cr_rev_none")}</p>
        ${sun?`<ol class="wb-rv">${parts.map(p=>`<li><span>${p.ic}</span><div>${esc(p.t)}${p.go?` <button class="ghost mini" data-act="sk-go" data-date="${p.go}">${T("cr_go")}</button>`:""}${p.qs?`<ol class="wb-cm">${p.qs.map(q=>`<li>${esc(q.q)} <details><summary>${T("cr_ans")}</summary>${esc(String(Math.round(q.a*100)/100))}</details></li>`).join("")}</ol>`:""}</div></li>`).join("")}</ol>
        <h4>${T("cr_rev_notes")}</h4>${crCheat("wk_"+sun, T("cr_rev_ph"), 5)}`:""}</div>
      <div class="card" id="wb-news"><div class="cf-h"><div><h3>${T("cr_news_h")}</h3><p class="sub">${T("cr_news_sub")}</p></div><button class="ghost mini" data-act="nav" data-tab="news">${T("nw_open")}</button></div>
        <p class="cf-meta"><a class="cf-chip" href="https://money.udn.com/money/index" target="_blank" rel="noopener">經濟日報</a><a class="cf-chip" href="https://www.cbc.gov.tw/tw/lp-302-1.html" target="_blank" rel="noopener">${T("cr_cbc")}</a><span class="cf-chip">${T("cr_news_when", md(c.news.start), md(c.news.end))}</span></p>
        ${ns?(nit?`<p>✓ ${esc(nit.note||T("cr_news_done"))}</p>`:`<form class="wb-nf" data-act="cr-news" data-date="${t}"><input id="cr-news-in" type="text" placeholder="${esc(parse(t).getDay()===6?T("cr_news_ph_sat"):T("cr_news_ph"))}"><button class="primary" type="submit">${T("cr_news_save")}</button></form>`):`<p class="sub">${T("cr_news_off")}</p>`}
        ${log.length?`<h4>${T("cr_news_log")}</h4><ul class="wb-log">${log.map(x=>`<li><span class="tc-dd">${md(x[0])}</span>${esc(x[1])}</li>`).join("")}</ul>`:""}</div>
      <div class="card" id="wb-more"><div class="cf-h"><div><h3>${T("cr_cv_h")}</h3><p class="sub">${T("cr_cv_sub")}</p></div><button class="icon-btn" data-act="cr-edit" title="${T("cr_edit")}">✎</button></div>
        ${S.crEdit?crForm():""}
        <ul class="tc-week">${(c.cv||[]).map(cvRow).join("")}</ul>
        <details class="tc-plan"><summary><h4>${T("cr_cv_how")}</h4></summary><ul class="tc-basis-l">${T("cr_cv_steps").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
        <h4>${T("cr_more_h")}</h4><ul class="tc-week">${[[w.retro,"retro"],...(c.spss||[]).map((d,i)=>[d,"spss"+i])].filter(x=>x[0]).map(([d,k])=>{ const it=crItem(d,k), tk=crTasks(d).find(z=>z.key===k); return tk?`<li class="tc-day ${d===t?"today":""} ${it?"done":d<t?"miss":""}"><span class="tc-dd">${md(d)} ${dow(d)}</span><label><input type="checkbox" data-act="cr-toggle" data-key="${k}" data-date="${d}" ${it?"checked":""}> <span>${tk.ic} ${esc(tk.t)}</span></label></li>`:""; }).join("")}</ul>
        <h4>${T("cr_spss_cheat")}</h4>${crCheat("spss", T("cr_cheat_ph"))}</div>
      <div class="card" id="wb-xs"><h3>${T("cr_xs_h")}</h3><p class="sub">${T("cr_xs_sub", XS[0]?md(XS[0]):"—", XS.length?md(XS[XS.length-1]):"—", xsDone, XS.length)}</p>
        <p class="cf-meta"><a class="cf-chip" href="${CR_DATA}" target="_blank" rel="noopener">${T("cr_data")}</a><a class="cf-chip" href="https://www.kaggle.com/learn/intro-to-sql" target="_blank" rel="noopener">Kaggle Intro to SQL</a><a class="cf-chip" href="https://sqlitebrowser.org/" target="_blank" rel="noopener">DB Browser for SQLite</a></p>
        <ol class="wb-xs">${XS.map((d,i)=>{ const it=crItem(d,"xs"); return `<li class="${it?"done":""} ${d===t?"today":""}"><details><summary><span class="tc-dd">S${i+1} · ${md(d)} ${dow(d)}</span> <label><input type="checkbox" data-act="cr-toggle" data-key="xs" data-date="${d}" ${it?"checked":""}></label> <span>${esc(crL(CR_XS[i]).split("｜")[0].split(" | ")[0])}</span></summary><p>${esc(crL(CR_XS[i]))}</p>${crCheat("xs"+(i+1), T("cr_cheat_ph"))}</details></li>`; }).join("")}</ol>
        <p class="sub">${T("cr_xs_after")}</p></div>
      <div class="card" id="wb-iv"><h3>${T("cr_iv_h")}</h3><p class="sub">${T("cr_iv_sub")}</p>
        <form class="tc-form wb-iv" data-act="cr-iv"><input type="date" id="cr-iv-d" aria-label="${T("cr_iv_date")}"><input type="text" id="cr-iv-n" placeholder="${T("cr_iv_ph")}"><button class="primary" type="submit">${T("cr_iv_add")}</button></form>
        <ul class="tc-week">${(c.iv||[]).slice().sort((a,b)=>a.date<b.date?-1:1).map(v=>`<li class="tc-day ${v.date<t?"done":""}"><span class="tc-dd">${md(v.date)} ${dow(v.date)}</span><span>${esc(v.name||"")}｜${T("cr_iv_rows",md(addDays(v.date,-3)),md(addDays(v.date,-1)))}</span><button class="ghost mini" data-act="cr-iv-del" data-id="${v.id}">✕</button></li>`).join("")||`<li class="sub">${T("cr_iv_none")}</li>`}</ul></div>
    </div>
    <details class="card tc-plan tc-basis"><summary><h3>${T("cr_changes_h")}</h3></summary><ul>${T("cr_changes").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
    <details class="card tc-plan tc-basis"><summary><h3>${T("tc_basis")}</h3></summary><ul>${T("cr_basis").map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>
  </section>`; }

