/* ---------- readings: one doc per paper in papers/<id> ---------- */
const PP_ST=["todo","reading","read","noted"];
function paper(id){ return pending.get("papers/"+id) || S.papers[id]; }
function allPapers(){ const ids=new Set(Object.keys(S.papers)); for (const p of pending.keys()) if (p.startsWith("papers/")) ids.add(p.slice(7)); return [...ids].map(paper).filter(Boolean); }
function ppLink(u){ u=String(u||"").trim(); if (!u) return ""; if (/^10\.\d{4,}\//.test(u)) return "https://doi.org/"+u; return /^https?:\/\//i.test(u) ? u : ""; }
function viewPapers(){
  const all=allPapers(), projs=courseList(), f=S.ppF, crs=x=>projs.includes(x.proj)?x.proj:"";
  const cnt=st=>all.filter(x=>(x.status||"todo")===st).length;
  const shown=all.filter(x=>(f.st==="all"||(x.status||"todo")===f.st) && (f.proj==="all"||crs(x)===f.proj));
  const groups=[...projs, ""].map(p=>({p, list:shown.filter(x=>crs(x)===p)
    .sort((a,b)=>PP_ST.indexOf(a.status||"todo")-PP_ST.indexOf(b.status||"todo") || (b.createdAt||0)-(a.createdAt||0))})).filter(g=>g.list.length);
  const chip=(k,v,label,n)=>`<button class="chip" data-act="pp-f" data-k="${k}" data-v="${esc(v)}" aria-pressed="${f[k]===v}">${esc(label)}${n!=null?` <small>${n}</small>`:""}</button>`;
  const row=x=>{ const st=x.status||"todo", op=!!S.ppOpen[x.id], url=ppLink(x.link);
    return `<li class="pp ${st}">
      <div class="pp-r"><button class="pp-st ${st}" data-act="pp-st" data-id="${x.id}" title="${T("pp_st_tip")}">${T("pp_st_"+st)}</button>
        <button class="pp-t linkish" data-act="pp-open" data-id="${x.id}" aria-expanded="${op}"><b>${esc(x.title)}</b>${x.author?`<span class="sub"> · ${esc(x.author)}</span>`:""}${(x.pages||x.at)?`<span class="pp-pr">${ppProg(x)}</span>`:""}${x.bm&&!op?`<span class="pp-peek">🔖 ${esc(x.bm)}</span>`:x.note&&!op?`<span class="pp-peek">${esc(x.note.split("\n")[0].slice(0,80))}</span>`:""}</button>
        ${st==="read"||st==="noted"?"":ppOnDay(x.id,today())?`<span class="pp-today on" title="${T("pp_today_on")}">${T("pp_today_on")}</span>`:`<button class="ghost mini pp-today" data-act="pp-today" data-id="${x.id}">${T("pp_today")}</button>`}
        ${url?`<a class="icon-btn" href="${esc(safeUrl(url))}" target="_blank" rel="noopener" title="${T("pp_open")}">↗</a>`:""}
        <button class="icon-btn" data-act="pp-del" data-id="${x.id}" title="${T("del")}">${S.confirmDel==="pp:"+x.id?T("confirm_del"):"✕"}</button></div>
      ${op?`<div class="pp-body">
        <div class="pp-meta"><input type="text" value="${esc(x.title)}" data-act="pp-field" data-f="title" data-id="${x.id}" aria-label="${T("pp_add_title")}" autocomplete="off">
          <input type="text" value="${esc(x.author||"")}" placeholder="${T("pp_add_author")}" data-act="pp-field" data-f="author" data-id="${x.id}" aria-label="${T("pp_add_author")}" autocomplete="off">
          <select data-act="pp-field" data-f="proj" data-id="${x.id}" aria-label="${T("pp_add_proj")}">${projs.map(p=>`<option ${p===x.proj?"selected":""}>${esc(p)}</option>`).join("")}<option value="" ${crs(x)?"":"selected"}>${T("pp_none_proj")}</option></select>
          <input type="text" value="${esc(x.link||"")}" placeholder="${T("pp_link_ph")}" data-act="pp-field" data-f="link" data-id="${x.id}" aria-label="${T("pp_link")}" autocomplete="off"></div>
        <div class="pp-read"><label>${T("pp_total")} <input type="number" inputmode="numeric" min="0" value="${x.pages||""}" data-act="pp-pages" data-id="${x.id}" aria-label="${T("pp_total")}"></label>
          <label>${T("pp_at_lbl")} <input type="number" inputmode="numeric" min="0" value="${+x.at||0}" data-act="pp-at" data-id="${x.id}" aria-label="${T("pp_at_lbl")}"></label>
          <label class="pp-bml">${T("pp_bm")} <input type="text" value="${esc(x.bm||"")}" placeholder="${T("pp_bm_ph")}" data-act="pp-field" data-f="bm" data-id="${x.id}" aria-label="${T("pp_bm")}" autocomplete="off"></label></div>
        ${(x.log||[]).length?`<div class="pp-log"><span class="pp-nl">${T("pp_log")}</span>${[...x.log].reverse().slice(0,8).map(l=>`<span>${md(l.d)} ${T("pp_log_row",l.from,l.to)}</span>`).join("")}</div>`:""}
        <label class="pp-nl">${T("pp_note")}</label><textarea id="ppn-${x.id}" data-act="pp-note" data-id="${x.id}" placeholder="${T("pp_note_ph")}" rows="5">${esc(x.note||"")}</textarea>
      </div>`:""}</li>`; };
  return `<section class="block papers">
    <p class="sub pp-head"><b>${T("pp_count",cnt("todo"),cnt("reading"),cnt("read"),cnt("noted"))}</b>　${T("pp_sub")}</p>
    <form class="card pp-add" data-act="pp-add">
      <input type="text" id="pp-title" placeholder="${T("pp_add_title")}" autocomplete="off" aria-label="${T("pp_add_title")}">
      <input type="text" id="pp-author" placeholder="${T("pp_add_author")}" autocomplete="off" aria-label="${T("pp_add_author")}">
      <select id="pp-proj" aria-label="${T("pp_add_proj")}">${projs.map(p=>`<option ${p===(f.proj!=="all"?f.proj:S.ppLast)?"selected":""}>${esc(p)}</option>`).join("")}<option value="" ${f.proj===""?"selected":""}>${T("pp_none_proj")}</option></select>
      <button class="primary" type="submit">${T("pp_add_btn")}</button></form>
    <div class="chips pp-f">${chip("st","all",T("pp_all"),all.length)}${PP_ST.map(st=>chip("st",st,T("pp_st_"+st),cnt(st))).join("")}</div>
    <div class="chips pp-f">${chip("proj","all",T("pp_all"))}${projs.map(p=>chip("proj",p,p,all.filter(x=>crs(x)===p).length)).join("")}${chip("proj","",T("pp_none_proj"),all.filter(x=>!crs(x)).length)}</div>
    ${groups.length?groups.map(g=>`<div class="card pp-g"><h3>${esc(g.p||T("pp_none_proj"))} <span class="cnt">${g.list.length}</span></h3><ul class="pp-l">${g.list.map(row).join("")}</ul></div>`).join("")
      :`<p class="empty">${all.length?T("pp_empty_f"):T("pp_empty")}</p>`}
  </section>`;
}
/* reading progress: pages (total), at (page reached), bm (bookmark), log [{d,from,to}] */
function ppProg(x){ const n=+x.pages||0, a=Math.min(+x.at||0, n||Infinity); return n ? `<span class="pp-prog"><i style="width:${Math.round(a/n*100)}%"></i></span><span class="pp-pn">${T("pp_pages",a,n)}</span>` : (a?`<span class="pp-pn">${T("pp_at_only",a)}</span>`:""); }
function ppSetAt(id, v){ const x=paper(id); if (!x) return; const at=Math.max(0, Math.round(+v||0)), n=+x.pages||0, prev=+x.at||0; if (at===prev) return;
  const c=clone(x), t=today(); c.at=n?Math.min(at,n):at; c.log=[...(c.log||[])];
  const last=c.log[c.log.length-1]; if (last && last.d===t) last.to=c.at; else c.log.push({d:t, from:prev, to:c.at});
  c.log=c.log.filter(l=>l.to!==l.from);
  if (c.status!=="noted") c.status = n && c.at>=n ? "read" : c.at>0 ? "reading" : "todo";
  save("papers/"+id, c, 300);
  if (n && c.at>=n){ // finished: tick its open items on the day cards
    allDayKeys().forEach(ds=>{ const d=day(ds); if (!(d.items||[]).some(i=>i.pp===id && !i.d)) return; const cp=dayCopy(ds); cp.items.forEach(i=>{ if (i.pp===id && !i.d){ i.d=true; i.dn=t; i.dc=t; } }); save("days/"+ds,cp,300); });
    toast(T("pp_finished")); } }
function ppOnDay(id, ds){ return (day(ds).items||[]).some(i=>i.pp===id); }
function ppAddToDay(id, ds){ const x=paper(id); if (!x || ppOnDay(id,ds)) return false; const d=dayCopy(ds); d.items.push({id:uid(), t:"📖 "+x.title, d:false, pp:id}); save("days/"+ds,d,50); return true; }
/* the line under a reading item on a day card: page input, shared with the readings page */
function ppDay(it){ const x=it.pp && paper(it.pp); if (!x) return "";
  return `<span class="pp-day"><label>${T("pp_at_lbl")} <input type="number" inputmode="numeric" min="0" ${x.pages?`max="${+x.pages}"`:""} value="${+x.at||0}" data-act="pp-at" data-id="${x.id}" aria-label="${T("pp_at_lbl")}"></label><span class="pp-of">${x.pages?`/ ${+x.pages} `:""}${T("pp_page_u")}</span>${ppProg(x).replace(/<span class="pp-pn">.*$/,"")}${x.bm?`<span class="pp-bm" title="${T("pp_bm")}">🔖 ${esc(x.bm)}</span>`:""}</span>`; }
/* readings are filed by this term's courses (names from the class schedule), plus 其他 */
function courseList(){ return [...new Set(classList().map(c=>(c.name||"").trim()).filter(Boolean))]; }
function ppSave(id, fn){ const x=paper(id); if (!x) return; const c=clone(x); fn(c); save("papers/"+id, c, 600); }


