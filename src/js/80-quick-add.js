/* ---------- quick add: "12/7 18:30 EMBA餐聚（老師生日）" → date, time, title, note ---------- */
const QK_WD="日一二三四五六", QK_PM=/^(下午|晚上|傍晚|中午|pm)$/i;
function qkParse(raw, t0){
  const z=n=>String(n).padStart(2,"0"), base=t0||today(), b=parse(base); let s=" "+String(raw||"").replace(/\s+/g," ")+" ", date=null, time=null, end=null; const notes=[];
  s=s.replace(/[（(]([^）)]*)[）)]/g,(m,x)=>{ x=x.trim(); if (!x || /^(週|周|星期|禮拜)?[一二三四五六日天]$|^(mon|tue|wed|thu|fri|sat|sun)\w*\.?$/i.test(x)) return " "; notes.push(x); return " "; });
  const ok=(y,m,d)=>{ const dt=new Date(y,m-1,d); return dt.getMonth()===m-1 && dt.getDate()===d ? ymd(dt) : null; };
  const take=(re,f)=>{ if (date) return; const m=s.match(re); if (!m) return; const v=f(m); if (v){ date=v; s=s.replace(m[0]," "); } };
  // a span of days: 1/5~1/7, 1/5-7, 1月5日到7日, 12/30~1/2 (into next year)
  let until=null; { const R=s.match(/(?<![\d:：])(?:(\d{4})\s*[\/\-.年]\s*)?(\d{1,2})\s*(?:\/|月)\s*(\d{1,2})[日號号]?\s*(?:~|～|〜|-|–|—|到|至)\s*(?:(\d{4})\s*[\/\-.年]\s*)?(?:(\d{1,2})\s*(?:\/|月)\s*)?(\d{1,2})(?![\d:：\/月])[日號号]?/);
    if (R){ let a=ok(R[1]?+R[1]:b.getFullYear(),+R[2],+R[3]); if (a && !R[1] && a<addDays(base,-7)) a=ok(b.getFullYear()+1,+R[2],+R[3]);
      if (a){ const ay=+a.slice(0,4); let e=ok(R[4]?+R[4]:ay, R[5]?+R[5]:+R[2], +R[6]); if (e && !R[4] && e<=a) e=ok(ay+1, R[5]?+R[5]:+R[2], +R[6]);
        if (e && e>a && daysBetween(a,e)<=366){ date=a; until=e; s=s.replace(R[0]," "); } } } }
  take(/(\d{4})\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})\s*[日號号]?/, m=>ok(+m[1],+m[2],+m[3]));
  take(/(?<![\d:：])(\d{1,2})\s*(?:\/|月)\s*(\d{1,2})(?![\d:：])[日號号]?/, m=>{ let v=ok(b.getFullYear(),+m[1],+m[2]); if (v && v<addDays(base,-7)) v=ok(b.getFullYear()+1,+m[1],+m[2]); return v; });
  take(/(大後天|後天|后天|明天|明日|今天|今日|今晚|tomorrow|today|tonight)/i, m=>{ const w=m[1].toLowerCase(); return addDays(base, /大後/.test(w)?3:/後|后/.test(w)?2:/明|tomorrow/.test(w)?1:0); });
  take(/(下下|下個?|這個?|这个?|本)?\s*(?:週|周|星期|禮拜|礼拜)([一二三四五六日天])/, m=>{ const wd=m[2]==="天"?0:QK_WD.indexOf(m[2]), cur=b.getDay(), mon=(cur+6)%7;
    const off=(wd+6)%7-mon; if (!m[1]) return addDays(base, off>=0?off:off+7); const wk=/下下/.test(m[1])?2:/下/.test(m[1])?1:0; return addDays(base, off+7*wk); });
  if (/今晚|tonight/i.test(raw||"")) time="19:00";
  const T1=/(上午|早上|中午|下午|晚上|傍晚|凌晨)?\s*(\d{1,2})\s*(?:[:：](\d{2})|[點点時](半|(\d{1,2})\s*分?)?)\s*(am|pm)?/i, T2=/(\d{1,2})(?:[:：](\d{2}))?\s*(am|pm)/i;
  const hhmm=(ap,h,mi,ap2)=>{ h=+h; mi=+mi||0; const a=ap||ap2||""; if (QK_PM.test(a) && h<12 && !(a==="中午" && h>=11)) h+=12; if (/^(凌晨|am)$/i.test(a) && h===12) h=0; if (!a && h>=1 && h<=6) h+=12; return h<24&&mi<60 ? z(h)+":"+z(mi) : null; };
  let m=s.match(T1), mm=m&&hhmm(m[1],m[2],m[3]||(m[4]==="半"?30:m[5]),m[6]);
  if (!mm){ m=s.match(T2); mm=m&&hhmm(null,m[1],m[2],m[3]); }
  if (mm){ time=mm; const at=s.indexOf(m[0]), rest=s.slice(at+m[0].length), r=rest.match(/^\s*(?:-|~|～|–|—|到|至)\s*/);
    if (r){ const r2=rest.slice(r[0].length), n=r2.match(new RegExp("^"+T1.source,"i")), nn=n&&hhmm(n[1]||(QK_PM.test(m[1]||"")&&+n[2]<12?m[1]:null),n[2],n[3]||(n[4]==="半"?30:n[5]),n[6]);
      if (nn){ end=nn; s=s.slice(0,at)+" "+r2.slice(n[0].length); } else s=s.slice(0,at)+" "+rest; } else s=s.slice(0,at)+" "+rest; }
  const title=s.replace(/\s+/g," ").replace(/^[\s,，、:：\-–—]+|[\s,，、:：\-–—]+$/g,"").trim();
  return {title, note:notes.join("；"), date, time, end, until};
}
// back to one line, for editing in place
function qkPhrase(x){ const u=qkU(x); return [x.due?md(x.due)+(u?"~"+md(u):""):"", x.time?(x.time+(x.end?"-"+x.end:"")):"", (x.title||"")+(x.note?"（"+x.note+"）":"")].filter(Boolean).join(" "); }
// last day of a span (only if after the first day), and the last day a task is still open
function qkU(x){ return x && x.due && x.until && x.until>x.due ? x.until : null; }
function tEnd(x){ return qkU(x) || x.due; }
function qkSpan(ds, u){ return md(ds)+" "+dow(ds)+(u?" – "+md(u)+" "+dow(u):""); }
// time-only means today; a picked first day wins, a picked last day too
function qkRead(raw, dateIn, untilIn){ const r=qkParse(raw); if (dateIn) r.date=dateIn; if (untilIn) r.until=untilIn; if (!r.date && r.time) r.date=today(); if (r.until && (!r.date || r.until<=r.date)) r.until=null; return r; }
function qkWhen(x){ return x.time ? x.time+(x.end?"–"+x.end:"") : ""; }
/* iOS Reminders can't be written from a web page; a one-time Shortcut named 「HOME 提醒」 takes three lines (title, date time, note) and adds the reminder */
const QK_SC="HOME 提醒";
function qkUrl(x){ const when=(x.due||today())+" "+(x.time||"09:00"), txt=[x.title, when, x.note||""].join("\n");
  return "shortcuts://run-shortcut?name="+encodeURIComponent(QK_SC)+"&input=text&text="+encodeURIComponent(txt); }
// a real link click: the page itself is never replaced, so nothing unsaved can be lost
/* HOME can't read Reminders, so it remembers what it already sent (x.rem = title|date|time) and doesn't offer it twice */
function remKey(x){ return [x.title||"", x.due||"", x.time||""].join("|"); }
function remMark(id){ const x=task(id); if (x && x.rem!==remKey(x)) save("tasks/"+id,{...x,rem:remKey(x)},50); }
function remBtn(x, btn){ if (!x || !x.due || x.done || x.k) return ""; if (x.rem===remKey(x)) return `<p class="empty mini">✓ ${T("qk_rem_sent")}</p>`;
  return btn("qk-rem",`⏰ ${T(x.rem?"qk_rem_again":"qk_rem_go")}`,`data-id="${esc(x.id)}"`); }
function qkRemind(x){ remMark(x.id);  const a=document.createElement("a"); a.href=qkUrl(x); a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove(); }
function qkPreview(){ const ti=document.getElementById("cd-t"), di=document.getElementById("cd-d"), ui=document.getElementById("cd-u"), pv=document.getElementById("cd-pv"); if (!ti || !pv) return;
  if (!ti.value.trim()){ pv.textContent=T("cd_hint"); pv.classList.remove("qk-on","qk-bad"); return; }
  const r=qkRead(ti.value, di&&di.value, ui&&ui.value); pv.classList.add("qk-on"); pv.classList.toggle("qk-bad", !r.date||!r.title);
  pv.textContent = !r.title ? T("qk_need_t") : !r.date ? T("qk_need_d") : "→ "+[qkSpan(r.date, r.until)+(r.until?" · "+T("qk_days", daysBetween(r.date,r.until)+1):"")+(r.time?(r.until?" · ":" ")+qkWhen(r):""), r.title, r.note?T("qk_note")+r.note:""].filter(Boolean).join(" · "); }
document.addEventListener("input", e=>{ if (e.target.id==="cd-t" || e.target.id==="cd-d" || e.target.id==="cd-u") qkPreview(); });
document.addEventListener("change", e=>{ if (e.target.id==="cd-d" || e.target.id==="cd-u") qkPreview(); if (e.target.id==="cd-rem") lsSet("home.qkRem", e.target.checked?"1":"0"); });

/* ---------- deadlines: quick add (→ 如鯁在喉 + calendar), countdown card ---------- */
// open board tasks with a due date + ⚑ deadline marks; overdue ones first
function deadlines(){ const t=today(), out=[];
  allTasks().forEach(x=>{ if (!x.k && !x.done && x.due) out.push({t:x.title, date:x.due, until:qkU(x), task:x.id}); });
  allEvents().forEach(e=>{ if (e.kind==="deadline" && e.date>=t) out.push({t:e.title, date:e.date, ev:e.id}); });
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0); }
/* weekly sweep of overdue tasks: once a week, a bar offers a one-minute clean-up (new date / move down / done / delete) */
function overdueTasks(){ const t=today(); return allTasks().filter(x=>!x.k && !x.done && x.due && tEnd(x)<t).sort((a,b)=>a.due<b.due?-1:1); }
function sweepBar(){ const n=overdueTasks().length; if (!n || lsGet("home.sweep")===mondayOf(today())) return "";
  return `<div class="sw-bar"><span>${T("sw_bar", n)}</span><span class="sp"></span><button class="primary mini" data-act="sw-open">${T("sw_go")}</button><button class="ghost mini" data-act="sw-skip">${T("sw_skip")}</button></div>`; }
function laterBucket(){ const bl=bucketList(); return (bl.find(b=>b.id==="later")||bl[bl.length-1]).id; }
const SW={el:null};
function swOpen(){ if (SW.el) return; const d=document.createElement("div"); d.className="sk"; d.innerHTML=`<div class="sk-box tr-box" role="dialog" aria-label="${T("sw_title")}"><div class="tr-h"><b>${T("sw_title")}</b><span class="sub">${T("sw_sub")}</span><button class="icon-btn" data-sw="close" title="${T("tr_close")}">✕</button></div><div class="sk-res" id="swRes"></div></div>`;
  document.body.appendChild(d); SW.el=d; swDraw();
  d.addEventListener("pointerdown", e=>{ if (e.target===d) swClose(); });
  d.addEventListener("change", e=>{ const i=e.target.closest("input[data-sw=date]"); if (!i || !i.value) return; const t=task(i.dataset.id); if (t){ save("tasks/"+t.id,{...t,due:i.value},50); toast(T("sw_moved", md(i.value))); swDraw(); render(); } });
  d.addEventListener("click", e=>{ const b=e.target.closest("button[data-sw]"); if (!b) return; const k=b.dataset.sw, t=b.dataset.id&&task(b.dataset.id);
    if (k==="close") return swClose();
    if (!t) return;
    if (k==="down") save("tasks/"+t.id,{...t,bucket:laterBucket(),due:null},50);
    else if (k==="done") save("tasks/"+t.id,{...t,done:true,doneAt:Date.now()},50);
    else if (k==="nodue") save("tasks/"+t.id,{...t,due:null},50);
    else if (k==="del") remove("tasks/"+t.id);
    swDraw(); render(); }); }
function swDraw(){ const r=SW.el&&SW.el.querySelector("#swRes"); if (!r) return; const L_=overdueTasks();
  if (!L_.length){ lsSet("home.sweep", mondayOf(today())); r.innerHTML=`<p class="empty mini">${T("sw_clear")}</p>`; return; }
  r.innerHTML=L_.map(x=>`<div class="tr-i sw-i"><div class="tr-t"><span class="t">${esc(x.title)}</span><small>${esc(T("sw_was", md(x.due), bName(bucketList().find(b=>b.id===x.bucket)||bucketList()[0])))}</small></div>
    <div class="sw-acts"><input type="date" data-sw="date" data-id="${x.id}" aria-label="${T("sw_date")}" title="${T("sw_date")}"><button class="ghost mini" data-sw="nodue" data-id="${x.id}">${T("sw_nodue")}</button><button class="ghost mini" data-sw="down" data-id="${x.id}">${T("sw_down")}</button><button class="ghost mini" data-sw="done" data-id="${x.id}">✓ ${T("sw_done")}</button><button class="icon-btn" data-sw="del" data-id="${x.id}" title="${T("del")}">✕</button></div></div>`).join(""); }
function swClose(){ if (SW.el){ SW.el.remove(); SW.el=null; render(); } }
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && SW.el) swClose(); });
function urgBucket(){ const bl=bucketList(); return (bl.find(b=>b.id==="urgent")||bl.find(b=>/逼人/.test(b.name||""))||bl[0]).id; }
/* dated tasks in 如鯁在喉 move to 超級逼人 once the date is 10 days away or less (overdue too); moving one back by hand keeps it there until its date changes (keepB) */
const URG_DAYS=10;
function urgSoon(due){ return !!due && due<=addDays(today(),URG_DAYS); }
function mvB(t,to){ const x={...t,bucket:to}; if (to===nagBucket() && urgSoon(t.due)) x.keepB=t.due; else delete x.keepB; if (to!==t.bucket) delete x.ord; return x; }
/* hand order inside a column: tasks dragged into place carry ord and come first, in that order; the rest follow by due date as before */
function tOrd(L_){ return L_.map((t,i)=>[t,i]).sort((a,b)=>{ const x=a[0].ord, y=b[0].ord, hx=typeof x==="number", hy=typeof y==="number"; return hx&&hy ? x-y||a[1]-b[1] : hx ? -1 : hy ? 1 : a[1]-b[1]; }).map(p=>p[0]); }
function colOpen(bk){ const c=document.querySelector(`.col[data-bucket="${CSS.escape(bk)}"] .list`); return c ? [...c.querySelectorAll(":scope>li[data-task]")].map(li=>li.dataset.task) : []; }
/* put task id at position k of column bk (in what's on screen) and number the whole column */
function tPlace(id, bk, k){ const t=task(id); if (!t || t.done) return; const L_=colOpen(bk).filter(x=>x!==id); k=Math.max(0,Math.min(k,L_.length)); L_.splice(k,0,id);
  L_.forEach((x,i)=>{ const o=x===id ? mvB(t,bk) : task(x); if (!o) return; if (o.ord!==i || x===id) save("tasks/"+x,{...o,ord:i},50); }); }
function tSortDate(bk){ allTasks().forEach(t=>{ if (t.bucket===bk && typeof t.ord==="number"){ const x={...t}; delete x.ord; save("tasks/"+t.id,x,50); } }); }
/* a date typed in a task's title (12/18, 12月18日, 2026/12/18) becomes its due date, so it shows under 截止倒數 and on the calendars */
const TDATE=/\d{4}\s*[\/\-.年]\s*\d{1,2}\s*[\/\-.月]\s*\d{1,2}|(?<![\d:：.])\d{1,2}\s*(?:\/|月)\s*\d{1,2}(?![\d:：])/;
function tAdopt(t){ if (!t || t.k || t.done || t.due || !TDATE.test(t.title||"")) return null; const r=qkParse(t.title, t.createdAt?ymd(new Date(t.createdAt)):undefined); if (!r.date || !r.title) return null;
  const x={...t, title:r.title.replace(/[\s.。,，、:：\-–—]+$/,"")||r.title, due:r.date, qk:true}; if (r.until) x.until=r.until; if (r.time) x.time=r.time; if (r.end) x.end=r.end; if (r.note) x.note=r.note; return x; }
function autoAdopt(){ let n=0; allTasks().forEach(t=>{ const x=tAdopt(t); if (x){ save("tasks/"+t.id,x,300); n++; } }); return n>0; }
function autoUrgent(){ const nag=nagBucket(), urg=urgBucket(); if (nag===urg) return false; let n=0;
  allTasks().forEach(t=>{ if (t.done || t.k || t.bucket!==nag || !urgSoon(t.due) || t.keepB===t.due) return; const x={...t,bucket:urg}; delete x.keepB; delete x.ord; save("tasks/"+t.id,x,300); n++; });
  return n>0; }
function nagBucket(){ const bl=bucketList(); return (bl.find(b=>b.id==="nagging")||bl.find(b=>/如鯁/.test(b.name||""))||bl[1]||bl[0]).id; }
// time left until the end of the due day, in words
function cdText(ds, u){ if (u){ const t=today(); if (u<t) return T("cd_over", daysBetween(u,t)); if (ds<=t) return T("cd_live", daysBetween(t,u)+1); }
  const end=parse(addDays(ds,1)), ms=end-new Date(); if (ms<=0) return T("cd_over", Math.max(1,daysBetween(ds,today()))); const h=Math.floor(ms/36e5);
  if (ds===today()) return T("cd_today", h); const d=daysBetween(today(),ds); return d<=2 ? T("cd_dh", d, h-d*24) : T("cd_d", d); }
function viewDeadlineCard(){ const list=deadlines(), t=today(), over=list.filter(x=>(x.until||x.date)<t), up=list.filter(x=>(x.until||x.date)>=t);
  const cmr=x=>x.task?` data-cmr="${esc(JSON.stringify({k:"task",id:x.task}))}"`:x.ev?` data-cmr="${esc(JSON.stringify({k:"ev",id:x.ev}))}"`:"";
  const tk=x=>x.task&&task(x.task), sub=x=>{ const k=tk(x); if (!k||!(k.time||k.note)) return ""; const w=qkWhen(k); return k.note ? noteHtml("cd"+k.id,(w?w+" · ":"")+k.note) : `<small class="qk-sub">${esc(w)}</small>`; };
  const row=x=>`<li class="item"${x.task?` data-insp="${x.task}"`:""}>${x.task?`<input type="checkbox" data-act="task-toggle" data-id="${x.task}" aria-label="${T("done")}">`:""}<span class="cd-dt">${md(x.date)} ${dow(x.date)}${x.until?`<br>– ${md(x.until)} ${dow(x.until)}`:""}</span><span class="t"${cmr(x)}>${esc(x.t)}${sub(x)}</span><span class="cd-n ${(x.until||x.date)<t?"over":x.until&&x.date<=t?"live":""}" data-cd="${x.date}"${x.until?` data-cu="${x.until}"`:""}>${cdText(x.date, x.until)}</span></li>`;
  return `<div class="card cd-card">
    <div class="sec-h"><h2>${L("cd_title")}</h2><span class="sub">${list.length?T("cd_n",list.length):""}</span></div>
    <form class="cd-add" data-act="cd-add"><input type="text" id="cd-t" placeholder="${T("cd_ph")}" autocomplete="off" aria-label="${T("cd_ph")}"><span class="cd-dates"><input type="date" id="cd-d" aria-label="${T("due_title")}" title="${T("qk_date")}"><span class="cd-to" aria-hidden="true">~</span><input type="date" id="cd-u" aria-label="${T("qk_until")}" title="${T("qk_until_tip")}"></span><button class="primary mini" type="submit">${T("cd_add")}</button>
      <label class="cd-rem" title="${esc(T("qk_rem_tip"))}"><input type="checkbox" id="cd-rem" ${lsGet("home.qkRem")==="1"?"checked":""}> ${T("qk_rem")}</label></form>
    <p class="sub cd-hint" id="cd-pv" aria-live="polite">${T("cd_hint")}</p>
    ${S.qkLast&&task(S.qkLast)?`<div class="qk-bar"><span>${T("qk_added", esc(task(S.qkLast).title))}</span><a class="primary mini" href="${esc(qkUrl(task(S.qkLast)))}" data-act="qk-done">⏰ ${T("qk_rem_go")}</a><button class="icon-btn" data-act="qk-done" title="${T("tr_close")}">✕</button></div>`:""}
    ${up.length?`<ul class="list cd-list">${up.slice(0,6).map(row).join("")}</ul>`:`<p class="empty mini">${T("cd_empty")}</p>`}
    ${over.length?`<details class="cd-over"><summary>⚠ ${T("nf_over",over.length)}</summary><ul class="list cd-list">${over.map(row).join("")}</ul></details>`:""}
  </div>`; }

/* ---------- today's timeline: classes, timed Google events, free gaps, a "now" line ---------- */
function gcTimedList(ds){ const out=[]; for (const [k,list] of Object.entries(G.data||{})){ if (k.startsWith("holiday")) continue;
  for (const ev of list){ if (ev.status==="cancelled" || !ev.start?.dateTime || !ev.end?.dateTime || String(ev.id||"").startsWith("hbt")) continue;
    const a=new Date(ev.start.dateTime), b=new Date(ev.end.dateTime), d0=parse(ds), d1=parse(addDays(ds,1)); if (b<=d0 || a>=d1) continue;
    out.push({t:ev.summary||T("gc_untitled"), a:a<d0?0:a.getHours()*60+a.getMinutes(), b:b>=d1?1440:b.getHours()*60+b.getMinutes()}); } } return out.sort((x,y)=>x.a-y.a); }
const hm=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function viewTimeline(){ const t=today(), w=dayWin(), S0=Math.floor(toMin(w.s)/60)*60, E0=Math.ceil(toMin(w.e)/60)*60, span=E0-S0;
  const cls=classesOn(t).map(c=>({t:c.name||T("cls_title"), a:toMin(c.s), b:toMin(c.e)})), evs=gcTimedList(t), n=new Date(), now=n.getHours()*60+n.getMinutes();
  const busy=[...cls,...evs].map(x=>[x.a,x.b]).sort((a,b)=>a[0]-b[0]), free=[]; let cur=Math.max(S0, now);
  for (const [a,b] of busy){ if (a-cur>=30) free.push({a:cur,b:a}); cur=Math.max(cur,b); } if (E0-cur>=30) free.push({a:cur,b:E0});
  const pos=m=>((Math.min(Math.max(m,S0),E0)-S0)/span*100).toFixed(2), blk=(x,cls_,label)=>{ const l=pos(x.a), wd=Math.max(0.8,pos(x.b)-l); return `<div class="tl-b ${cls_} ${x.b<=now?"past":""}" style="left:${l}%;width:${wd}%" title="${esc(hm(x.a)+"–"+hm(x.b)+" "+label)}"><span>${wd>=5?esc(label):""}</span></div>`; };
  const hours=[]; for (let h=S0; h<E0; h+=60) hours.push(`<span style="left:${pos(h)}%">${String(h/60).padStart(2,"0")}</span>`);
  const lane=(name,items)=>`<div class="tl-lane"><b>${name}</b><div class="tl-track">${items}</div></div>`;
  const empty=!cls.length && !evs.length;
  return `<div class="card tl-card">
    <div class="sec-h"><h2>${L("tl_title")}</h2><span class="sub">${T("tl_sub",hm(S0),hm(E0))}</span></div>
    <div class="tl" data-s="${S0}" data-e="${E0}"><div class="tl-hrs"><b></b><div class="tl-track">${hours.join("")}</div></div>
      ${lane(T("tl_cls"), cls.map(x=>blk(x,"cls",x.t)).join(""))}
      ${lane(T("tl_ev"), evs.map(x=>blk(x,"ev",x.t)).join(""))}
      ${lane(T("tl_free"), free.map(x=>blk(x,"free",hrs(x.b-x.a))).join(""))}
      ${now>=S0&&now<=E0?`<div class="tl-nowwrap"><div class="tl-now" id="tlNow" style="left:${pos(now)}%"><span>${hm(now)}</span></div></div>`:""}
    </div>
    ${empty?`<p class="empty mini">${T("tl_empty")}</p>`:""}
  </div>`; }
// keep the countdowns and the now line moving without re-rendering
setInterval(()=>{ document.querySelectorAll("[data-cd]").forEach(el=>{ el.textContent=cdText(el.dataset.cd, el.dataset.cu); });
  const nl=document.getElementById("tlNow"), tl=nl&&nl.closest(".tl"); if (tl){ const n=new Date(), m=n.getHours()*60+n.getMinutes(), s=+tl.dataset.s, e=+tl.dataset.e; nl.style.left=((Math.min(Math.max(m,s),e)-s)/(e-s)*100).toFixed(2)+"%"; nl.firstChild.textContent=hm(m); } }, 30000);

