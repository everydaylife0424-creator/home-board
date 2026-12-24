/* ---------- REVIEW ---------- */
function viewReview(){ return viewWeekReview(); } // daily writing removed 2026-11-20 (Adam has no time); old reviews stay in the data

/* ---------- MONEY ---------- */
function viewMoney(){
  const m=S.month, data=month(m), st=settings();
  const ent=[...data.entries].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.ts||0)-(a.ts||0));
  const out=ent.filter(e=>e.type!=="in").reduce((s,e)=>s+e.amount,0), inn=ent.filter(e=>e.type==="in").reduce((s,e)=>s+e.amount,0);
  const byCat={}; ent.filter(e=>e.type!=="in").forEach(e=>byCat[e.cat]=(byCat[e.cat]||0)+e.amount);
  const cats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]), max=cats.length?cats[0][1]:1;
  const groups={}; ent.forEach(e=>(groups[e.date]=groups[e.date]||[]).push(e));
  const [y,mo]=m.split("-").map(Number);
  const catList=S.expType==="in"?st.incomeCategories:st.categories;
  return `<div class="sec-h"><h2>${T("cal_title",y,mo)}</h2><span class="sp"></span>
      <button class="ghost" data-act="month" data-n="-1" aria-label="${T("prev_month")}">←</button><button class="ghost" data-act="month" data-n="0">${T("this_month")}</button><button class="ghost" data-act="month" data-n="1" aria-label="${T("next_month")}">→</button></div>
    <div class="stats">
      <div class="stat"><div class="k">${L("m_out")}</div><div class="v neg">${money(out)}</div></div>
      <div class="stat"><div class="k">${L("m_in")}</div><div class="v pos">${money(inn)}</div></div>
      <div class="stat"><div class="k">${L("m_bal")}</div><div class="v ${inn-out<0?"neg":"pos"}">${money(inn-out)}</div></div>
    </div>
    <div class="money-grid">
      <div class="card">
        <form class="exp" data-act="exp-add">
          <div class="seg full" role="group" aria-label="${T("m_type")}"><button type="button" data-act="exp-type" data-t="out" aria-pressed="${S.expType==="out"}">${L("m_out")}</button><button type="button" data-act="exp-type" data-t="in" aria-pressed="${S.expType==="in"}">${L("m_in")}</button></div>
          <label>${L("m_amt")}<input id="exp-amt" type="number" inputmode="decimal" min="0" step="1" required placeholder="0"></label>
          <label>${L("m_date")}<input id="exp-date" type="date" value="${m===today().slice(0,7)?today():m+"-01"}"></label>
          <label class="full">${L("m_cat")}<select id="exp-cat">${catList.map(c=>`<option>${esc(c)}</option>`).join("")}</select></label>
          <label class="full">${L("m_note")}<input id="exp-note" type="text" placeholder="${T("m_note_ph")}" autocomplete="off"></label>
          <button class="primary full" type="submit">${L("m_submit")}</button>
        </form>
        <div class="sec-h" style="margin-top:22px"><h2>${L("m_cats")}</h2></div>
        ${cats.length?`<div class="bars">${cats.map(([c,v])=>`<div class="bar"><span>${esc(c)}</span><span class="track"><i style="width:${v/max*100}%"></i></span><span class="amt">${money(v)}</span></div>`).join("")}</div>`:`<p class="empty">${T("m_cats_empty")}</p>`}
      </div>
      <div class="card ledger">
        <div class="sec-h"><h2>${L("m_ledger")}</h2><span class="sub">${T("m_count",ent.length)}</span></div>
        ${ent.length? Object.entries(groups).map(([dt,es])=>{ const dsum=es.filter(e=>e.type!=="in").reduce((s,e)=>s+e.amount,0);
          return `<div class="dh"><span>${md(dt)} ${dow(dt)}</span><span>${dsum?"-"+money(dsum):""}</span></div>` +
          es.map(e=>`<div class="row"><span class="cat">${esc(e.cat)}</span><span class="note" data-cmr="${esc(JSON.stringify({k:"exp",id:e.id}))}">${esc(e.note||"")}</span><span class="amt ${e.type==="in"?"in":""}">${e.type==="in"?"+":"-"}${money(e.amount)}</span><button class="icon-btn" data-act="exp-del" data-id="${e.id}" title="${T("del")}">✕</button></div>`).join("");
        }).join("") : `<p class="empty">${T("m_ledger_empty")}</p>`}
      </div>
    </div>
    ${viewSubs()}`;
}

/* ---------- subscriptions (settings.subs) ---------- */
const SUB_RATE={TWD:1, USD:32, JPY:0.21, EUR:35};
function subs(){ return settings().subs||[]; }
function addMonthsKeep(ds, n, dom){ const [y,m]=ds.split("-").map(Number); const t=new Date(y, m-1+n, 1); const last=new Date(t.getFullYear(), t.getMonth()+1, 0).getDate(); return ymd(new Date(t.getFullYear(), t.getMonth(), Math.min(dom,last))); }
function subNext(sb){ const t=today(), st=sb.start||t, dom=+st.slice(8,10); let d=st;
  for (let k=1; d<t && k<2000; k++) d = sb.cycle==="week" ? addDays(st,7*k) : addMonthsKeep(st, sb.cycle==="year"?12*k:k, dom);
  return d; }
function subMonthly(sb){ const v=(+sb.amount||0)*(SUB_RATE[sb.cur||"TWD"]||1); return sb.cycle==="year"? v/12 : sb.cycle==="week" ? v*52/12 : v; }
function viewSubs(){
  const list=subs().map(sb=>({sb, next:subNext(sb)})).sort((a,b)=>(a.sb.paused?1:0)-(b.sb.paused?1:0) || (a.next<b.next?-1:1));
  const act=list.filter(x=>!x.sb.paused), mo=act.reduce((s,x)=>s+subMonthly(x.sb),0), t=today();
  const ed=S.subEdit && subs().find(x=>x.id===S.subEdit), cyc=c=>T("sub_"+(c||"month"));
  const amt=sb=>`${(sb.cur&&sb.cur!=="TWD")?sb.cur+" ":"$"}${(+sb.amount||0).toLocaleString("zh-TW")}`;
  const f=ed||{cycle:"month", cur:"TWD", start:t};
  return `<section class="block card subs" id="s-subs">
    <div class="sec-h"><h2>${L("sub_title")}</h2>${act.length?`<span class="sub">${T("sub_sum", money(mo), money(mo*12), act.length)}</span>`:""}</div>
    ${list.length?`<ul class="sub-list">${list.map(({sb,next})=>{ const n=daysBetween(t,next);
      return `<li class="sub-row ${sb.paused?"paused":""} ${!sb.paused&&n<=3?"soon":""}">
        <span class="sb-name">${esc(sb.name)}${sb.note?`<span class="sb-note">${esc(sb.note)}</span>`:""}</span>
        <span class="sb-amt">${amt(sb)}<small> / ${cyc(sb.cycle)}</small></span>
        <span class="sb-next">${sb.paused?T("sub_paused"):`${md(next)} ${dow(next)}<small>${T("sub_in",n)}</small>`}</span>
        <span class="sb-acts">${sb.paused?"":`<button class="ghost mini" data-act="sub-log" data-id="${sb.id}">${T("sub_log")}</button>`}<button class="ghost mini" data-act="sub-pause" data-id="${sb.id}">${sb.paused?T("sub_resume"):T("sub_pause")}</button><button class="ghost mini" data-act="sub-edit" data-id="${sb.id}">${T("sub_edit")}</button><button class="icon-btn" data-act="sub-del" data-id="${sb.id}" title="${T("del")}">${S.confirmDel==="sub:"+sb.id?T("confirm_del"):"✕"}</button></span>
      </li>`; }).join("")}</ul>`:`<p class="empty">${T("sub_empty")}</p>`}
    <form class="exp sub-form" data-act="sub-save">
      <label>${L("sub_name")}<input name="name" type="text" value="${esc(f.name||"")}" placeholder="${T("sub_name_ph")}" autocomplete="off" required></label>
      <label>${L("sub_amt")}<input name="amount" type="number" inputmode="decimal" min="0" step="any" value="${esc(f.amount??"")}" placeholder="0" required></label>
      <label>${L("sub_cur")}<select name="cur">${Object.keys(SUB_RATE).map(c=>`<option ${c===(f.cur||"TWD")?"selected":""}>${c}</option>`).join("")}</select></label>
      <label>${L("sub_cycle")}<select name="cycle">${["month","year","week"].map(c=>`<option value="${c}" ${c===f.cycle?"selected":""}>${cyc(c)}</option>`).join("")}</select></label>
      <label>${L("sub_next")}<input name="start" type="date" value="${ed?subNext(ed):f.start}"></label>
      <label>${L("sub_note")}<input name="note" type="text" value="${esc(f.note||"")}" placeholder="${T("sub_note_ph")}" autocomplete="off"></label>
      <div class="full sub-btns">${ed?`<button type="button" class="ghost" data-act="sub-cancel">${T("sub_cancel")}</button>`:""}<button class="primary" type="submit">${ed?T("sub_save"):T("sub_add")}</button></div>
    </form>
    ${list.some(x=>x.sb.cur&&x.sb.cur!=="TWD")?`<p class="sub" style="margin-top:8px">${T("sub_rate")}</p>`:""}
  </section>`;
}
function saveSubs(fn){ const st=clone(settings()); st.subs=fn([...(st.subs||[])]); save("settings/main",st,50); render(); }

