/* ---------- basics (財管基本功, was 管顧基本功), shown on the speaking page: weekdays = 5 finance questions generated from the date (FIN_UNITS, easy → hard; before 2026-12-29 case math) (speak/cm_<date> {type:"cm",date,ans,ok,sec,done});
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
/* old case math (kept for days answered before 2026-12-29): 5 of 7 question types, numbers picked from the date so a day's set never changes */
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
/* finance practice (財管): weekdays from 2026-12-29 on. One unit per 4 practice days, easy → hard, then mixed review.
   Each day: 1 shared business-math question (break-even, margin, growth) + 3 from this unit + 1 from an earlier unit (spaced review).
   Days answered before the switch keep their old case-math set (saved record without v). */
const FIN_UNITS=[
 {zh:"貨幣時間價值：單筆", en:"Time value of money: single sums", G:[
  r=>{ const p=r.pk([10000,20000,50000,100000]), i=r.pk([2,4,5,10]), n=r.pk([2,3]); const a=p*(1+i/100)**n; return {q:`把 ${r.f(p)} 元存 ${n} 年，年利率 ${i}%、每年複利。${n} 年後的終值（FV）是多少元？`, a, f:"FV = PV ×（1 + r）ⁿ", how:`${r.f(p)} × ${(1+i/100).toFixed(2)}^${n} = ${r.f(a)}`}; },
  r=>{ const p=r.pk([10000,20000,50000]), i=r.pk([2,5,10]), n=r.pk([2,3,5]); const a=p*i/100*n; return {q:`${r.f(p)} 元、年利率 ${i}%、${n} 年，用「單利」算總共賺多少利息？`, a, f:"單利利息 = 本金 × r × n（利息不再生利息）", how:`${r.f(p)} × ${i}% × ${n} = ${r.f(a)}`}; },
  r=>{ const fv=r.pk([11000,12100,50000,100000]), i=r.pk([5,10]), n=r.pk([1,2]); const a=fv/(1+i/100)**n; return {q:`${n} 年後會拿到 ${r.f(fv)} 元，折現率 ${i}%。這筆錢的現值（PV）是多少元？`, a, f:"PV = FV ÷（1 + r）ⁿ", how:`${r.f(fv)} ÷ ${(1+i/100).toFixed(2)}^${n} = ${r.f(a)}`}; },
  r=>{ const i=r.pk([3,4,6,8,9,12]); return {q:`年報酬率 ${i}%，大約幾年錢會翻倍？`, a:72/i, tol:0.1, f:"72 法則：翻倍年數 ≈ 72 ÷ 年報酬率（%）", how:`72 ÷ ${i} = ${r.f(72/i)}`}; } ]},
 {zh:"年金與永續年金", en:"Annuities and perpetuities", G:[
  r=>{ const c=r.pk([1000,2000,5000,12000]), i=r.pk([4,5,8,10]); return {q:`每年永遠領 ${r.f(c)} 元（永續年金），折現率 ${i}%。現值是多少元？`, a:c/(i/100), f:"永續年金 PV = C ÷ r", how:`${r.f(c)} ÷ ${i}% = ${r.f(c/(i/100))}`}; },
  r=>{ const c=r.pk([1000,2000,3000]), i=r.pk([8,10,12]), g=r.pk([2,3,4]); const a=c/((i-g)/100); return {q:`明年起每年領 ${r.f(c)} 元，之後每年成長 ${g}%，永遠持續。折現率 ${i}%，現值是多少元？`, a, f:"成長永續年金 PV = C₁ ÷（r − g）", how:`${r.f(c)} ÷（${i}% − ${g}%）= ${r.f(a)}`}; },
  r=>{ const c=r.pk([10000,20000,30000]), i=r.pk([5,10]), n=r.pk([3,5]); const fac=(1-(1+i/100)**-n)/(i/100), x=Number(fac.toFixed(3)); return {q:`每年年底領 ${r.f(c)} 元、共 ${n} 年，折現率 ${i}%。年金現值因子（PVIFA）= ${x}。現值是多少元？`, a:c*x, f:"年金 PV = 每期金額 × PVIFA", how:`${r.f(c)} × ${x} = ${r.f(c*x)}`}; },
  r=>{ const c=r.pk([5000,10000,12000]), i=r.pk([5,10]), n=r.pk([3,5]); const fac=((1+i/100)**n-1)/(i/100), x=Number(fac.toFixed(3)); return {q:`每年年底存 ${r.f(c)} 元、共 ${n} 年，年利率 ${i}%。年金終值因子（FVIFA）= ${x}。最後會有多少元？`, a:c*x, f:"年金 FV = 每期金額 × FVIFA", how:`${r.f(c)} × ${x} = ${r.f(c*x)}`}; },
  r=>{ const i=r.pk([6,12,24]); const a=((1+i/1200)**12-1)*100; return {q:`年利率 ${i}%、每月複利。有效年利率（EAR）是多少 %？`, a, tol:0.02, f:"EAR =（1 + 年利率 ÷ 12）¹² − 1", how:`（1 + ${i}% ÷ 12）¹² − 1 = ${r.f(a)}%`}; } ]},
 {zh:"NPV 與回收期", en:"NPV and payback", G:[
  r=>{ const inv=r.pk([1000,2000,5000]), i=r.pk([5,10]), k=r.pk([1.1,1.2,1.05,1.15]); const cf=inv*k, a=cf/(1+i/100)-inv; return {q:`今天投入 ${r.f(inv)} 萬，1 年後回收 ${r.f(cf)} 萬，資金成本 ${i}%。NPV 是多少萬？`, a, tol:0.02, f:"NPV = 未來現金流的現值 − 期初投入", how:`${r.f(cf)} ÷ ${(1+i/100).toFixed(2)} − ${r.f(inv)} = ${r.f(a)}（大於 0 就值得做）`}; },
  r=>{ const inv=r.pk([600,900,1200,1500]), cf=r.pk([200,300,400]); return {q:`投入 ${r.f(inv)} 萬，之後每年固定回收 ${cf} 萬。回收期（payback period）是幾年？`, a:inv/cf, f:"回收期 = 期初投入 ÷ 每年現金流（每年一樣時）", how:`${r.f(inv)} ÷ ${cf} = ${r.f(inv/cf)} 年`}; },
  r=>{ const inv=r.pk([1000,2000]), cf=r.pk([300,500,600]), x=r.pk([3.791,3.170,4.212]); const a=cf*x-inv; return {q:`投入 ${r.f(inv)} 萬，每年回收 ${cf} 萬。用資金成本算出的年金現值因子 = ${x}。NPV 是多少萬？`, a, tol:0.02, f:"NPV = 每年現金流 × PVIFA − 期初投入", how:`${cf} × ${x} − ${r.f(inv)} = ${r.f(a)}`}; },
  r=>{ const inv=r.pk([1000,2000,4000]), k=r.pk([1.1,1.25,0.9,1.4]); const pv=inv*k; return {q:`投入 ${r.f(inv)} 萬，未來現金流的現值合計 ${r.f(pv)} 萬。獲利指數（PI）是多少？`, a:k, f:"PI = 未來現金流現值 ÷ 期初投入；大於 1 才值得做", how:`${r.f(pv)} ÷ ${r.f(inv)} = ${k}`}; } ]},
 {zh:"IRR 與報酬率", en:"IRR and returns", G:[
  r=>{ const inv=r.pk([100,200,500,1000]), g=r.pk([5,8,10,12,20]); return {q:`今天投入 ${r.f(inv)} 萬，1 年後拿回 ${r.f(inv*(1+g/100))} 萬。IRR 是多少 %？`, a:g, f:"一期的 IRR = 拿回 ÷ 投入 − 1", how:`${r.f(inv*(1+g/100))} ÷ ${r.f(inv)} − 1 = ${g}%`}; },
  r=>{ const inv=r.pk([100,1000,2500]), g=r.pk([5,10,20]); const fv=inv*(1+g/100)**2; return {q:`今天投入 ${r.f(inv)} 萬，2 年後一次拿回 ${r.f(fv)} 萬，中間沒有現金流。IRR 是多少 %？`, a:g, f:"IRR =（拿回 ÷ 投入）^(1/n) − 1", how:`（${r.f(fv)} ÷ ${r.f(inv)}）^½ − 1 = ${g}%`}; },
  r=>{ const p=r.pk([90,95,96,98]); const a=(100/p-1)*100; return {q:`一張 1 年後還 100 元的零息債券，今天價格 ${p} 元。到期殖利率（YTM）是多少 %？`, a, tol:0.02, f:"零息債 YTM = 面額 ÷ 價格 − 1", how:`100 ÷ ${p} − 1 = ${r.f(a)}%`}; },
  r=>{ const inv=r.pk([500,800,1000,2000]), c=r.pk([40,50,60,100]); const a=c/inv*100; return {q:`花 ${r.f(inv)} 萬買一個每年永遠收 ${c} 萬租金的店面。報酬率（IRR）是多少 %？`, a, f:"永續現金流的 IRR = 每年現金流 ÷ 投入", how:`${c} ÷ ${r.f(inv)} = ${r.f(a)}%`}; },
  r=>{ const b=r.pk([50,80,100]), e=r.pk([55,60,90,110,120]), d=r.pk([0,2,3,5]); const a=(e+d-b)/b*100; return {q:`股票 ${b} 元買進，1 年後 ${e} 元賣出，中間領了 ${d} 元股利。持有期間報酬率是多少 %？`, a, f:"持有報酬率 =（賣價 − 買價 + 股利）÷ 買價", how:`（${e} − ${b} + ${d}）÷ ${b} = ${r.f(a)}%`}; } ]},
 {zh:"資金成本", en:"Cost of capital", G:[
  r=>{ const k=r.pk([4,5,6,8]), t=r.pk([20,25]); const a=k*(1-t/100); return {q:`借款利率 ${k}%，公司稅率 ${t}%。稅後負債成本是多少 %？`, a, f:"稅後負債成本 = 利率 ×（1 − 稅率）；利息可以抵稅", how:`${k}% ×（1 − ${t}%）= ${r.f(a)}%`}; },
  r=>{ const rf=r.pk([1,1.5,2]), b=r.pk([0.8,1,1.2,1.5]), mp=r.pk([5,6,8]); const a=rf+b*mp; return {q:`無風險利率 ${rf}%，β = ${b}，市場風險溢酬 ${mp}%。用 CAPM 算股東要求報酬率是多少 %？`, a, f:"CAPM：Re = Rf + β × 市場風險溢酬", how:`${rf}% + ${b} × ${mp}% = ${r.f(a)}%`}; },
  r=>{ const we=r.pk([40,50,60,70]), re=r.pk([10,12,14]), rd=r.pk([3,4,5]); const a=we/100*re+(100-we)/100*rd; return {q:`股東權益占 ${we}%、要求報酬 ${re}%；負債占 ${100-we}%、稅後成本 ${rd}%。WACC 是多少 %？`, a, f:"WACC = 權益比重 × Re + 負債比重 × 稅後 Rd", how:`${we}% × ${re}% + ${100-we}% × ${rd}% = ${r.f(a)}%`}; },
  r=>{ const d=r.pk([2,3,4,5]), p=r.pk([50,60,80,100]), g=r.pk([2,3,5]); const a=d/p*100+g; return {q:`明年預期股利 ${d} 元，股價 ${p} 元，股利每年成長 ${g}%。股東要求報酬率是多少 %？`, a, f:"股利成長模型：Re = D₁ ÷ P + g", how:`${d} ÷ ${p} + ${g}% = ${r.f(a)}%`}; } ]},
 {zh:"財務比率", en:"Financial ratios", G:[
  r=>{ const ca=r.pk([300,450,600,800]), cl=r.pk([200,250,300,400]); return {q:`流動資產 ${ca} 億，流動負債 ${cl} 億。流動比率是幾倍？`, a:ca/cl, f:"流動比率 = 流動資產 ÷ 流動負債（看短期償債能力）", how:`${ca} ÷ ${cl} = ${r.f(ca/cl)} 倍`}; },
  r=>{ const ta=r.pk([500,800,1000,1200]), dr=r.pk([30,40,55,60]); const d=ta*dr/100; return {q:`總資產 ${r.f(ta)} 億，總負債 ${r.f(d)} 億。負債比率是多少 %？`, a:dr, f:"負債比率 = 總負債 ÷ 總資產", how:`${r.f(d)} ÷ ${r.f(ta)} = ${dr}%`}; },
  r=>{ const e=r.pk([200,400,500,800]), ni=r.pk([20,30,40,60,80]); const a=ni/e*100; return {q:`淨利 ${ni} 億，股東權益 ${e} 億。ROE 是多少 %？`, a, f:"ROE = 淨利 ÷ 股東權益", how:`${ni} ÷ ${e} = ${r.f(a)}%`}; },
  r=>{ const cogs=r.pk([365,730,1095,1460]), inv=r.pk([73,146,182.5,365]); const tv=cogs/inv; return {q:`銷貨成本 ${r.f(cogs)} 億，平均存貨 ${r.f(inv)} 億。存貨週轉天數是幾天？（一年 365 天）`, a:365/tv, f:"存貨週轉率 = 銷貨成本 ÷ 平均存貨；週轉天數 = 365 ÷ 週轉率", how:`週轉率 ${r.f(cogs)} ÷ ${r.f(inv)} = ${r.f(tv)}，365 ÷ ${r.f(tv)} = ${r.f(365/tv)} 天`}; },
  r=>{ const m=r.pk([5,8,10]), t=r.pk([0.8,1,1.2,1.5]), em=r.pk([1.5,2,2.5]); const a=m*t*em; return {q:`淨利率 ${m}%，總資產週轉率 ${t} 次，權益乘數 ${em}。用杜邦分析算 ROE 是多少 %？`, a, f:"杜邦：ROE = 淨利率 × 總資產週轉率 × 權益乘數", how:`${m}% × ${t} × ${em} = ${r.f(a)}%`}; } ]},
 {zh:"營運與財務槓桿", en:"Operating and financial leverage", G:[
  r=>{ const cm=r.pk([400,500,600,900]), k=r.pk([2,2.5,3,4]); const ebit=cm/k; return {q:`邊際貢獻（營收 − 變動成本）${cm} 萬，EBIT ${r.f(ebit)} 萬。營運槓桿度（DOL）是多少？`, a:k, f:"DOL = 邊際貢獻 ÷ EBIT", how:`${cm} ÷ ${r.f(ebit)} = ${k}`}; },
  r=>{ const ebit=r.pk([200,300,400,500]), k=r.pk([1.25,1.5,2]); const it=ebit-ebit/k; return {q:`EBIT ${ebit} 萬，利息費用 ${r.f(it)} 萬。財務槓桿度（DFL）是多少？`, a:k, f:"DFL = EBIT ÷（EBIT − 利息）", how:`${ebit} ÷（${ebit} − ${r.f(it)}）= ${k}`}; },
  r=>{ const dol=r.pk([1.5,2,3]), dfl=r.pk([1.2,1.5,2]); return {q:`DOL = ${dol}，DFL = ${dfl}。總槓桿度（DTL）是多少？`, a:dol*dfl, f:"DTL = DOL × DFL", how:`${dol} × ${dfl} = ${r.f(dol*dfl)}`}; },
  r=>{ const dol=r.pk([2,2.5,3,4]), s=r.pk([5,10,-10,20]); return {q:`DOL = ${dol}。營收成長 ${s}% 時，EBIT 大約變動多少 %？`, a:dol*s, f:"EBIT 變動 % ≈ DOL × 營收變動 %", how:`${dol} × ${s}% = ${r.f(dol*s)}%`}; },
  r=>{ const dtl=r.pk([2,3,4.5]), s=r.pk([5,10,-10]); return {q:`DTL = ${dtl}。營收掉 / 漲 ${s}% 時，每股盈餘（EPS）大約變動多少 %？`, a:dtl*s, f:"EPS 變動 % ≈ DTL × 營收變動 %", how:`${dtl} × ${s}% = ${r.f(dtl*s)}%`}; } ]} ];
/* shared with competitions and case interviews: break-even, margin, growth */
const FIN_BASE=[
  r=>{ const fx=r.pk([60,90,120,150,240]), p=r.pk([40,50,60,80,100]), c=r.pk([10,15,20,25,30]); return {q:`固定成本 ${fx} 萬，售價 ${p} 元、每單位變動成本 ${p-c} 元。損益兩平要賣幾萬個？`, a:fx/c, f:"損益兩平量 = 固定成本 ÷（售價 − 變動成本）", how:`${fx} 萬 ÷ ${c} = ${r.f(fx/c)} 萬個`}; },
  r=>{ const rv=r.pk([800,1200,2400,3600,5000]), m=r.pk([10,12.5,15,20,25,30,35]); return {q:`營收 ${r.f(rv)} 萬，銷貨成本 ${r.f(rv*(1-m/100))} 萬。毛利率是多少 %？`, a:m, f:"毛利率 =（營收 − 銷貨成本）÷ 營收", how:`（${r.f(rv)} − ${r.f(rv*(1-m/100))}）÷ ${r.f(rv)} = ${m}%`}; },
  r=>{ const a0=r.pk([40,60,80,120,250,400]), g=r.pk([5,10,15,20,25,-10,-20]); return {q:`營收從 ${a0} 億變成 ${r.f(a0*(1+g/100))} 億。成長率是多少 %？`, a:g, f:"成長率 =（新 − 舊）÷ 舊", how:`（${r.f(a0*(1+g/100))} − ${a0}）÷ ${a0} = ${g}%`}; } ];
function finName(U){ return S.lang==="en"?U.en:U.zh; }
function finDayNo(ds){ const c=cnCfg(); if (!c) return 0; let n=0; for (let d=c.start>FIN_FROM?c.start:FIN_FROM, i=0; d<ds && i<400; d=addDays(d,1), i++) if (cnKind(d)==="cm") n++; return n; }
const FIN_DAYS=4, FIN_FROM="2026-12-29";
function finUnit(ds){ return Math.floor(finDayNo(ds)/FIN_DAYS); }
function finSet(ds){ let seed=[...("fin"+ds)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7); const rnd=()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x6d2b79f5|0)>>>0)/4294967296;
  const r={pk:a=>a[Math.floor(rnd()*a.length)], f:n=>Number(n.toFixed(2)).toLocaleString("en-US")}, shuf=a=>a.map(x=>[rnd(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
  const u=finUnit(ds), out=[r.pk(FIN_BASE)(r)];
  if (u<FIN_UNITS.length){ const now=shuf(FIN_UNITS[u].G); out.push(...now.slice(0, u?3:4).map(g=>({...g(r), u})));
    if (u){ const pu=Math.floor(rnd()*u); out.push({...r.pk(FIN_UNITS[pu].G)(r), u:pu, rev:true}); } }
  else shuf(FIN_UNITS.map((x,i)=>i)).slice(0,4).forEach(i=>out.push({...r.pk(FIN_UNITS[i].G)(r), u:i, rev:true}));
  return out.map((q,i)=>i===0?{...q, base:true}:q); }
/* the set a day shows: old case-math set if that day was answered before the switch */
function cmFor(ds){ const x=cnSaved("cm_"+ds); return x && x.ans && !x.v ? cmSet(ds) : finSet(ds); }
function cmNum(s){ const v=parseFloat(String(s||"").replace(/[,\s%$]/g,"").replace(/[^\d.\-]/g,"")); return isNaN(v)?null:v; }
function cmOk(q, s){ const v=cmNum(s); return v!=null && Math.abs(v-q.a)<=Math.max((q.tol||0.01)*Math.abs(q.a),0.05); }
function cmView(ds){ const qs=cmFor(ds), x=cnSaved("cm_"+ds), graded=!!(x&&x.ans), dr=CN.draft[ds]||[], fin=!(graded&&!x.v), u=finUnit(ds), U=FIN_UNITS[u];
  const hist=Object.values(S.speak).filter(r=>r&&r.type==="cm"&&r.ans).sort((a,b)=>b.date<a.date?-1:1).slice(0,7);
  const tag=q=>q.base?T("cn_tag_base"):q.rev?T("cn_tag_rev", finName(FIN_UNITS[q.u])):"";
  return `${fin?`<p class="cn-unit"><b>${U?T("cn_unit", u+1, FIN_UNITS.length, finName(U), finDayNo(ds)%FIN_DAYS+1):T("cn_unit_mix")}</b></p>`:""}<p class="cn-note">${T(fin?"cn_fin_intro":"cn_cm_intro")}</p><ol class="cm-qs">${qs.map((q,i)=>{ const a=graded?x.ans[i]:(dr[i]||""), ok=graded&&cmOk(q,a);
    return `<li class="cm-q ${graded?(ok?"ok":"bad"):""}">${tag(q)?`<span class="cn-tag">${esc(tag(q))}</span>`:""}<span>${esc(q.q)}</span>${q.f&&!graded?`<details class="cn-f"><summary>${T("cn_formula")}</summary>${esc(q.f)}</details>`:""}<input class="cm-in" inputmode="decimal" autocomplete="off" data-d="${ds}" data-i="${i}" value="${esc(a)}" ${graded?"readonly":""} aria-label="${esc(q.q)}">${graded?`<div class="cn-note">${ok?"✓":"✗ "+T("cn_ans")+" "+Number(q.a.toFixed(2))}｜${q.f?esc(q.f)+"：":""}${esc(q.how)}</div>`:""}</li>`; }).join("")}</ol>
    <div class="sp-tools">${graded?`<b>${T("cn_cm_res",x.ok,qs.length,x.sec)}</b><button class="ghost mini" data-act="cm-redo" data-date="${ds}">${T("cn_redo")}</button>`:`<button class="primary" data-act="cm-check" data-date="${ds}">${T("cn_check")}</button>`}</div>
    ${hist.length?`<p class="sub">${T("cn_hist")} ${hist.map(r=>`${md(r.date)} ${r.ok}/5 · ${r.sec}s`).join("｜")}</p>`:""}`; }
function cmCheck(ds){ const qs=finSet(ds), dr=[...document.querySelectorAll(`.cm-in[data-d="${ds}"]`)].map(e=>e.value.trim()), ans=qs.map((q,i)=>dr[i]||(CN.draft[ds]||[])[i]||"");
  if (!ans.some(Boolean)){ toast(T("cn_empty")); return; }
  const ok=qs.filter((q,i)=>cmOk(q,ans[i])).length, sec=Math.max(1,Math.round((Date.now()-(CN.t0[ds]||Date.now()))/1000));
  save("speak/cm_"+ds, {id:"cm_"+ds, type:"cm", date:ds, ans, ok, sec, at:Date.now(), done:true, v:2}, 200); delete CN.draft[ds]; delete CN.t0[ds]; render(); }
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
