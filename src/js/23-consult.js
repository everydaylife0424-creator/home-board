/* ---------- consulting basics (管顧基本功), shown on the speaking page: weekdays = 5 case-math questions generated from the date (speak/cm_<date> {type:"cm",date,ans,ok,sec,done});
   Sundays = one 2-minute English case or market-sizing answer, answer first (speak/cs_<date> {type:"case",date,k,tries,checks,done}; prompts in CN_CASES).
   Dates follow settings.consult {start,end,off} or, when unset, the speaking plan; settings.consult.stop=true hides it. TOEIC make-up days (toeic.moves) and the exam day get no case. ---------- */
const CN={draft:{}, t0:{}};
function cnCfg(){ const c=settings().consult; if (c && c.stop) return null; if (c && c.start) return c; return spCfg(); }
function cnOn(ds){ const c=cnCfg(); return !!c && ds>=c.start && (!c.end || ds<=c.end) && !spOff(c,ds); }
function cnKind(ds){ if (!cnOn(ds)) return null; const wd=parse(ds).getDay(); if (wd>=1 && wd<=5) return "cm";
  if (wd===0){ const tc=settings().toeic||{}; if ((tc.moves||{})[ds] || tc.date===ds) return null; return "cs"; } return null; }
function cnCaseIdx(ds){ const c=cnCfg(); let k=0; for (let d=addDays(c.start,(7-parse(c.start).getDay())%7); d<ds; d=addDays(d,7)) if (cnKind(d)==="cs") k++; return k%CN_CASES.length; }
function cnSaved(id){ return pending.get("speak/"+id) || S.speak[id] || null; }
function cnCaseDoc(ds){ if (cnKind(ds)!=="cs") return null; const k=cnCaseIdx(ds), s=cnSaved("cs_"+ds)||{}; return {...CN_CASES[k], ...s, id:"cs_"+ds, type:"case", date:ds, mode:"case", k}; }
function cnDone(ds){ const k=cnKind(ds); return !!k && !!(cnSaved(k+"_"+ds)||{}).done; }
function cnNext(ds){ for (let d=ds, i=0; i<120; d=addDays(d,1), i++) if (cnKind(d)) return d; return null; }
function cnVirtualLi(ds){ const k=cnKind(ds); if (!k) return ""; const done=cnDone(ds);
  return `<li class="item tc-v ${done?"done":""}"><input type="checkbox" data-act="cn-toggle" data-date="${ds}" ${done?"checked":""} aria-label="${T("done")}"><span class="t">${k==="cm"?"🧮 "+esc(T("cn_task_cm")):"💼 "+esc(T("cn_task_cs", CN_CASES[cnCaseIdx(ds)].title))}</span><span class="acts"><button class="ghost mini" data-act="cn-go" data-date="${ds}">${T("sk_go")}</button></span></li>`; }
function cnSetDone(ds, on){ const k=cnKind(ds); if (!k) return; const id=k+"_"+ds, x={...(cnSaved(id)||{}), id, type:k==="cm"?"cm":"case", date:ds, done:on}; save("speak/"+id, x, 200); }
/* case math: 5 of 7 question types, numbers picked from the date so a day's set never changes */
function cmSet(ds){ let seed=[...("cm"+ds)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,11); const rnd=()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x6d2b79f5|0)>>>0)/4294967296, pk=a=>a[Math.floor(rnd()*a.length)];
  const f=n=>Number(n.toFixed(2)).toLocaleString("en-US");
  const G=[
    ()=>{ const p=pk([12,15,18,24,35,45,65,72]), n=pk([640,820,1250,1800,2400,3600,4500]); return {q:`What is ${p}% of ${f(n)}?`, a:p*n/100, how:T("cn_how_pct",p,f(n),f(n/10))}; },
    ()=>{ const a=pk([40,60,80,120,250,400]), g=pk([5,10,15,20,25,30,-10,-20]); return {q:`Revenue went from ${f(a)} to ${f(a*(1+g/100))}. Growth rate (%)?`, a:g, how:T("cn_how_growth")}; },
    ()=>{ const r=pk([800,1200,2400,3600,5000]), m=pk([10,12.5,15,20,22.5,25,30,35]); return {q:`Revenue ${f(r)}, total cost ${f(r*(1-m/100))}. Profit margin (%)?`, a:m, how:T("cn_how_margin")}; },
    ()=>{ const fx=pk([0.6,0.9,1.2,1.5,2.4]), p=pk([40,50,60,80,100]), c=pk([10,15,20,25,30]); return {q:`Fixed cost $${fx}M, price $${p}, variable cost $${p-c} per unit. Break-even volume (thousand units)?`, a:fx*1000/c, how:T("cn_how_be",c)}; },
    ()=>{ const v=Math.floor(rnd()*3); if (v===0){ const x=pk([0.8,1.2,3.6,4.5,12,25]); return {q:`NT$${x} billion = how many 億?`, a:x*10, how:T("cn_how_b")}; }
      if (v===1){ const y=pk([350,1200,3200,4800,25000]); return {q:`${f(y)} 萬 = how many million?`, a:y/100, how:T("cn_how_w")}; }
      const z=pk([6,18,45,120,350]); return {q:`${z} 億 = how many billion?`, a:z/10, how:T("cn_how_y")}; },
    ()=>{ const r=pk([3,4,6,8,9,12,18]); return {q:`Growing ${r}% a year, about how many years to double?`, a:72/r, tol:0.1, how:T("cn_how_72")}; },
    ()=>{ const p=pk([23.4,19,13,8.5]), s=pk([12,18,25,38,42,65]); return {q:`${p} million people, ${s}% of them buy it. How many million buyers?`, a:p*s/100, tol:0.02, how:T("cn_how_est")}; } ];
  const order=G.map((g,i)=>[rnd(),i]).sort((a,b)=>a[0]-b[0]).slice(0,5).map(x=>x[1]).sort((a,b)=>a-b); return order.map(i=>G[i]()); }
function cmNum(s){ const v=parseFloat(String(s||"").replace(/[,\s%$]/g,"").replace(/[^\d.\-]/g,"")); return isNaN(v)?null:v; }
function cmOk(q, s){ const v=cmNum(s); return v!=null && Math.abs(v-q.a)<=Math.max((q.tol||0.01)*Math.abs(q.a),0.05); }
function cmView(ds){ const qs=cmSet(ds), x=cnSaved("cm_"+ds), graded=!!(x&&x.ans), dr=CN.draft[ds]||[];
  const hist=Object.values(S.speak).filter(r=>r&&r.type==="cm"&&r.ans).sort((a,b)=>b.date<a.date?-1:1).slice(0,7);
  return `<p class="cn-note">${T("cn_cm_intro")}</p><ol class="cm-qs">${qs.map((q,i)=>{ const a=graded?x.ans[i]:(dr[i]||""), ok=graded&&cmOk(q,a);
    return `<li class="cm-q ${graded?(ok?"ok":"bad"):""}"><span>${esc(q.q)}</span><input class="cm-in" inputmode="decimal" autocomplete="off" data-d="${ds}" data-i="${i}" value="${esc(a)}" ${graded?"readonly":""} aria-label="${esc(q.q)}">${graded?`<div class="cn-note">${ok?"✓":"✗ "+T("cn_ans")+" "+Number(q.a.toFixed(2))}｜${esc(q.how)}</div>`:""}</li>`; }).join("")}</ol>
    <div class="sp-tools">${graded?`<b>${T("cn_cm_res",x.ok,qs.length,x.sec)}</b><button class="ghost mini" data-act="cm-redo" data-date="${ds}">${T("cn_redo")}</button>`:`<button class="primary" data-act="cm-check" data-date="${ds}">${T("cn_check")}</button>`}</div>
    ${hist.length?`<p class="sub">${T("cn_hist")} ${hist.map(r=>`${md(r.date)} ${r.ok}/5 · ${r.sec}s`).join("｜")}</p>`:""}`; }
function cmCheck(ds){ const qs=cmSet(ds), dr=[...document.querySelectorAll(`.cm-in[data-d="${ds}"]`)].map(e=>e.value.trim()), ans=qs.map((q,i)=>dr[i]||(CN.draft[ds]||[])[i]||"");
  if (!ans.some(Boolean)){ toast(T("cn_empty")); return; }
  const ok=qs.filter((q,i)=>cmOk(q,ans[i])).length, sec=Math.max(1,Math.round((Date.now()-(CN.t0[ds]||Date.now()))/1000));
  save("speak/cm_"+ds, {id:"cm_"+ds, type:"cm", date:ds, ans, ok, sec, at:Date.now(), done:true}, 200); delete CN.draft[ds]; delete CN.t0[ds]; render(); }
function csView(ds){ const x=cnCaseDoc(ds), live=SP.rec&&SP.rec.date===x.id, last=(x.tries||[])[(x.tries||[]).length-1], ch=x.checks||{};
  const sr=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
  const first=last&&last.said?spWords(last.said).slice(0,22).join(" "):"";
  return `<div class="tq-h"><h4>${esc(x.title)}</h4><span class="tc-ph">${T(x.kind==="size"?"cn_kind_size":"cn_kind_case")}</span></div>
    <p>${esc(x.zh)}</p><div class="sp-q">${esc(x.q)}</div><ul class="sp-tips">${x.data.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>
    <details><summary>${T("sk_tips")}</summary><ul class="sp-tips">${x.tips.map(t=>`<li>${esc(t)}</li>`).join("")}</ul></details>
    <div class="sp-tools">${live?`<button class="primary" data-act="sk-stop">${T("sk_stop")}</button>`:`<button class="primary" data-act="sk-rec" data-date="${x.id}" data-day="${ds}">${T("sk_rec_free")}</button>`}<span class="sp-timer" data-for="${x.id}">${live?"":"2:00"}</span>${SP.url&&SP.urlDate===x.id&&!live?`<button class="ghost mini" data-act="sk-replay">${T("sk_replay")}</button>`:""}</div>
    ${sr?"":`<p class="sub">${T("sk_no_sr")}</p>`}<div class="sp-live" data-for="${x.id}">${live?T("sk_listening"):""}</div>
    ${last&&!live?`<div class="sp-res"><b>${T("sk_result_free",last.n,last.wpm)}</b>${first?`<div class="sub">${T("cn_first")}「${esc(first)}…」</div>`:""}</div>${spAdvice(x,last,null)}`:""}
    <div class="cn-checks"><b>${T("cn_self")}</b>${T("cn_checks").map((c,i)=>`<label><input type="checkbox" data-act="cn-check" data-date="${ds}" data-i="${i}" ${ch[i]?"checked":""}> ${esc(c)}</label>`).join("")}</div>
    <details><summary>${T("sk_sample")}</summary><div class="sp-text">${esc(x.sample)}</div><p class="cn-note">${T("cn_again")}</p></details>`; }
function viewConsult(){ const t=today(), sel=S.cnDay||t, ds=cnKind(sel)?sel:cnNext(sel); if (!cnCfg()||!ds) return "";
  const kind=cnKind(ds), mon=mondayOf(parse(ds)), week=Array.from({length:7},(_,i)=>addDays(mon,i)).filter(d=>cnKind(d)); let prev=null; for (let d=addDays(mon,-1), i=0; i<60 && !prev; d=addDays(d,-1), i++) if (cnKind(d)) prev=d; const nxt=cnNext(addDays(mon,7));
  return `<div class="card sp-card cn-card" id="cnc"><div class="tq-h"><h3>${T("cn_title")}</h3><span class="sub">${md(ds)} ${dow(ds)}${ds!==sel?" · "+T("cn_next"):""}</span></div>
    <p class="cn-note">${T("cn_intro")}</p>
    ${week.length?`<div class="cn-week">${prev?`<button class="ghost mini" data-act="cn-day" data-date="${prev}" aria-label="${T("cn_prev")}">‹</button>`:""}${week.map(d=>`<button class="ghost mini ${cnDone(d)?"done":""}" data-act="cn-day" data-date="${d}" ${d===ds?'aria-pressed="true"':""}>${md(d)} ${cnKind(d)==="cm"?"🧮":"💼"}${cnDone(d)?" ✓":""}</button>`).join("")}${nxt?`<button class="ghost mini" data-act="cn-day" data-date="${nxt}" aria-label="${T("cn_next_w")}">›</button>`:""}</div>`:""}
    ${kind==="cm"?cmView(ds):csView(ds)}
    <details class="sp-why"><summary>${T("sk_why")}</summary><p>${T("cn_why")}</p></details></div>`; }
document.addEventListener("focusin", e=>{ const el=e.target; if (el && el.classList && el.classList.contains("cm-in") && !el.readOnly) CN.t0[el.dataset.d]=CN.t0[el.dataset.d]||Date.now(); });
document.addEventListener("input", e=>{ const el=e.target; if (el && el.classList && el.classList.contains("cm-in")){ const a=CN.draft[el.dataset.d]=CN.draft[el.dataset.d]||[]; a[+el.dataset.i]=el.value; } });
document.addEventListener("keydown", e=>{ const el=e.target; if (e.key==="Enter" && !e.isComposing && el && el.classList && el.classList.contains("cm-in") && !el.readOnly){ e.preventDefault(); const nx=document.querySelector(`.cm-in[data-d="${el.dataset.d}"][data-i="${+el.dataset.i+1}"]`); if (nx) nx.focus(); else cmCheck(el.dataset.d); } });
/* Sunday prompts: numbers are assumptions given in the prompt, not facts */
const CN_CASES=[
 {kind:"case", title:"Bubble tea chain: profit down", zh:"一家台灣手搖飲連鎖店，營收持平，但利潤一年掉了兩成。老闆問你：為什麼？該怎麼辦？（數字都是假設）",
  q:"Our revenue is flat but profit fell 20%. Why, and what should we do?",
  data:["Revenue: NT$500M, same as last year","Ingredient cost: 40% → 46% of revenue (milk and tea prices up)","Rent and staff: flat","Cups sold: flat; average price NT$60"],
  tips:["Profit = revenue − cost. Revenue flat, so look at cost.","Split cost: ingredients (variable) vs rent/staff (fixed).","6% of NT$500M = NT$30M. Is that the whole drop?","Give a recommendation with 2–3 actions."],
  sample:"My answer: the profit drop comes almost entirely from higher ingredient costs, so I'd raise prices slightly and renegotiate milk supply. Three points. First, revenue and fixed costs are flat, so the change must be in variable costs. Second, ingredients went from 40% to 46% of revenue, which is NT$30 million, enough to explain the drop. Third, a NT$3 price rise on a NT$60 drink is 5%, which would recover about NT$25 million if volume holds. So: raise prices by NT$3, test a cheaper milk supplier, and track volume for one month."},
 {kind:"size", title:"Convenience-store coffee in Taiwan", zh:"估計台灣一年賣出多少杯超商咖啡。（用下面的假設數字，重點是拆解過程）",
  q:"How many cups of convenience-store coffee are sold in Taiwan each year?",
  data:["Population: about 23 million; adults about 19 million","Assume 40% of adults buy store coffee every week","Those buyers average 3 cups a week"],
  tips:["Start with the answer: say your estimate first, then the steps.","Adults × share who buy × cups per week × 52 weeks.","Round numbers so you can do it in your head.","End with one sanity check."],
  sample:"My estimate is about 1.2 billion cups a year. Here's how. First, about 19 million adults live in Taiwan. Second, if 40% buy store coffee weekly, that's about 7.6 million buyers. Third, at 3 cups a week, that's about 23 million cups a week, times 52 weeks, roughly 1.2 billion. As a check, that's about 3 million cups a day across some 13,000 stores, around 250 cups per store per day, which sounds reasonable."},
 {kind:"case", title:"Same-day delivery: launch or not?", zh:"一個台灣電商平台考慮在台北推出當日到貨。你要建議做或不做。（數字都是假設）",
  q:"Should we launch same-day delivery in Taipei?",
  data:["Today: 2 million orders a month, NT$80 margin per order","Expected: 200,000 extra orders a month","300,000 orders a month would choose same-day","Same-day costs NT$60 more per order; customers pay a NT$49 fee"],
  tips:["Answer yes or no in the first sentence.","Gain: new orders × margin. Loss: same-day orders × (60 − 49).","Compare the two numbers.","Add one risk and how to test it."],
  sample:"My recommendation is yes, launch it, starting with a three-month pilot. Three reasons. First, the 200,000 new orders bring about NT$16 million in margin a month. Second, each same-day order loses NT$11, so 300,000 of them cost about NT$3.3 million. Third, that leaves around NT$12.7 million a month in profit. The main risk is that fewer new orders show up than expected, so the pilot should track new customers, not just total orders."},
 {kind:"size", title:"Taiwan's gym membership market", zh:"估計台灣健身房會員市場一年有多大（新台幣）。（用下面的假設數字）",
  q:"How big is the gym membership market in Taiwan, in NT dollars per year?",
  data:["People aged 18–60: about 13 million","Assume 8% have a gym membership","Average fee: NT$1,500 a month"],
  tips:["Say the number first: about NT$__ billion.","Members = 13M × 8%. Revenue = members × fee × 12.","Convert billion and 億 out loud once.","Name one thing that would change your estimate."],
  sample:"My estimate is about NT$19 billion a year, or around 190 億. First, about 13 million people are aged 18 to 60. Second, at 8%, that's about 1 million members. Third, at NT$1,500 a month, each member pays NT$18,000 a year, so 1 million members pay about NT$19 billion. The biggest unknown is the 8%; if it's closer to 5%, the market is about NT$12 billion."},
 {kind:"case", title:"Men's skincare: enter Taiwan?", zh:"一個國際美妝品牌想進入台灣男性保養品市場。值得進嗎？（數字都是假設）",
  q:"Should our beauty brand enter Taiwan's men's skincare market?",
  data:["Market size: NT$6 billion, growing 8% a year","Top 3 brands hold 55% of the market","Our target: 5% share in 3 years","Our usual margin: 30%"],
  tips:["First sentence: enter or not, and how.","Market in 3 years ≈ 6 × 1.08³ ≈ 7.6 billion.","5% of that = revenue; × 30% = profit.","Say how you'd win against the top 3."],
  sample:"My answer is yes, enter, but online first with a small product line. Three reasons. First, the market grows 8% a year, so it should reach about NT$7.6 billion in three years. Second, 5% of that is about NT$380 million in revenue and, at a 30% margin, over NT$110 million in profit. Third, the top three hold only 55%, so there's room for a focused brand. I'd start online, where young men already shop, and expand to stores once we pass 2% share."},
 {kind:"size", title:"iPhones sold in Taiwan each year", zh:"估計台灣一年賣出多少支 iPhone。（用下面的假設數字）",
  q:"How many iPhones are sold in Taiwan each year?",
  data:["Smartphone users: about 20 million","Assume half use an iPhone","People replace their phone about every 3 years"],
  tips:["Say the number first.","iPhone users = 20M × 50%. Yearly sales = users ÷ 3.","Add a small extra for new users or second phones if you like.","Sanity-check per day."],
  sample:"My estimate is about 3.5 million iPhones a year. First, about 20 million people in Taiwan use a smartphone. Second, if half use an iPhone, that's 10 million users. Third, if they replace it every three years, about 3.3 million phones are sold a year; adding a few new users brings it to about 3.5 million. That's roughly 10,000 a day, which fits the number of phone stores in Taiwan."}];
