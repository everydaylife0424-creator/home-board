/* ---------- speaking: settings.speak {start,stage}; speak/<date> {type:"script",date,mode:"read"|"retell"|"answer",title,text,q?,tips?,sample?,fb?,steps:{},tries:[{at,acc,wpm,n,miss,said}],done}
   scripts are written by the Monday run (tools/weekly.py speak-write); Saturday redoes the week's weakest script; a day's task becomes a real item {sp:date} when done ---------- */
const SP={rec:null};
function spCfg(){ const c=settings().speak; return c && c.start ? c : null; }
function spDoc(ds){ if (String(ds).startsWith("cs_")) return cnCaseDoc(ds.slice(3)); return pending.get("speak/"+ds) || S.speak[ds] || null; }
/* settings.speak.off = [{from,to,why}] pauses practice; settings.speak.end (optional) is the last practice day */
function spOff(c, ds){ return (c.off||[]).find(o=>o && ds>=o.from && ds<=o.to) || null; }
function spSrcDate(ds){ const c=spCfg(); if (!c || ds<c.start || (c.end && ds>c.end) || spOff(c,ds)) return null; const wd=parse(ds).getDay(); if (wd===0) return null;
  if (wd!==6) return spDoc(ds) ? ds : null;
  const mon=addDays(ds,-5); let best=null, bv=2; for (let d=mon; d<ds; d=addDays(d,1)){ const x=spDoc(d); if (!x) continue; const v=spScore(x); if (v<bv){ bv=v; best=d; } } return best; }
function spScore(x){ const t=(x.tries||[]).filter(r=>r.acc!=null); if (t.length) return Math.max(...t.map(r=>r.acc))/100; return (x.tries||[]).length ? 0.9 : 0; }
function spTask(ds){ const src=spSrcDate(ds); if (!src) return null; return parse(ds).getDay()===6 ? T("sk_task_sat") : T("sk_task", spDoc(src).title||""); }
function spItem(ds){ return (day(ds).items||[]).find(i=>i.sp); }
function spSet(ds, on){ const d=dayCopy(ds), i=d.items.findIndex(x=>x.sp);
  if (on){ if (i<0) d.items.push({id:uid(), t:"🗣 "+spTask(ds), d:true, sp:ds, dn:today()<ds?ds:today(), dc:ds}); else { d.items[i].d=true; d.items[i].dn=today(); d.items[i].dc=ds; } }
  else if (i>=0) d.items.splice(i,1);
  save("days/"+ds,d,200); }
function spVirtualLi(ds){ const tk=spTask(ds); if (!tk || spItem(ds)) return "";
  return `<li class="item tc-v"><input type="checkbox" data-act="sk-toggle" data-date="${ds}" aria-label="${T("done")}"><span class="t">🗣 ${esc(tk)}</span><span class="acts"><button class="ghost mini" data-act="sk-go" data-date="${ds}">${T("sk_go")}</button></span></li>`; }
function spSave(x){ if (x.type==="case"){ const y={id:x.id, type:"case", date:x.date, k:x.k, tries:x.tries||[], checks:x.checks||{}, done:!!x.done}; save("speak/"+x.id, y, 300); return; } save("speak/"+x.date, x, 300); }
function spWords(t){ return String(t||"").toLowerCase().replace(/[’']/g,"'").replace(/\bcan't\b/g,"cannot").replace(/\bwon't\b/g,"will not").replace(/n't\b/g," not").replace(/'re\b/g," are").replace(/'ve\b/g," have").replace(/'ll\b/g," will").replace(/'m\b/g," am").replace(/'d\b/g," would").replace(/\bcan not\b/g,"cannot").replace(/'/g,"").replace(/[^a-z0-9%$ ]+/g," ").split(/\s+/).filter(Boolean); }
function spSentences(t){ return String(t||"").match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g)||[t]; }
/* word-level LCS: which script words were said */
function spCompare(text, said){ const a=spWords(text), b=spWords(said), n=a.length, m=b.length; const L=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for (let i=n-1;i>=0;i--) for (let j=m-1;j>=0;j--) L[i][j]= a[i]===b[j] ? L[i+1][j+1]+1 : Math.max(L[i+1][j],L[i][j+1]);
  const ok=new Array(n).fill(false), mt=[]; let i=0,j=0; while(i<n&&j<m){ if (a[i]===b[j]){ ok[i]=true; mt.push([i,j]); i++; j++; } else if (L[i+1][j]>=L[i][j+1]) i++; else j++; }
  return {ok, a, b, mt, acc: n?Math.round(L[0][0]/n*100):0, miss:a.filter((w,k)=>!ok[k])}; }
/* instant advice after a recording: words heard as something else, dropped small words, weakest sentences, pace, trend */
const SP_FUNC=new Set("a an the to of in on at for and or but is am are was were be been it its i you he she we they my your our their this that with as by from so do does did have has had will would can could".split(" "));
function spAdvice(x, last, prev){ const out=[]; if (!last) return "";
  const pace = last.wpm<100 ? T("sk_adv_slow",last.wpm) : last.wpm>165 ? T("sk_adv_fast",last.wpm) : T("sk_adv_pace_ok",last.wpm);
  if ((x.mode||"read")==="read" && last.said && x.text){ const c=spCompare(x.text,last.said), subs=[], drop=[], ends=[];
    const anchors=[[-1,-1],...c.mt,[c.a.length,c.b.length]];
    for (let k=1;k<anchors.length;k++){ const [pi,pj]=anchors[k-1],[i,j]=anchors[k]; const ga=c.a.slice(pi+1,i), gb=c.b.slice(pj+1,j);
      ga.forEach((w,q)=>{ const h=gb[q]; if (h===undefined){ drop.push(w); return; } if (w.length>=4 && h.slice(0,3)===w.slice(0,3) && Math.abs(h.length-w.length)<=2) ends.push([w,h]); else subs.push([w,h]); }); }
    const say=w=>`<button class="icon-btn" data-act="sk-say" data-w="${esc(w)}" title="🔊">🔊</button>`;
    const real=subs.filter(([w])=>!SP_FUNC.has(w)).slice(0,6);
    if (real.length) out.push(`<li><b>${T("sk_adv_subs")}</b><ul class="sp-pairs">${real.map(([w,h])=>`<li>${say(w)}<b>${esc(w)}</b> <span class="sub">${T("sk_adv_heard",esc(h))}</span></li>`).join("")}</ul></li>`);
    if (ends.length) out.push(`<li><b>${T("sk_adv_ends")}</b> ${ends.slice(0,5).map(([w,h])=>`${esc(h)} → <b>${esc(w)}</b>`).join("、")}<div class="sub">${T("sk_adv_ends_tip")}</div></li>`);
    const fd=drop.filter(w=>SP_FUNC.has(w)); if (fd.length>=2) out.push(`<li><b>${T("sk_adv_small")}</b> ${esc([...new Set(fd)].slice(0,6).join(", "))}<div class="sub">${T("sk_adv_small_tip")}</div></li>`);
    let k=0; const sens=spSentences(x.text).map((sen,si)=>{ const n=spWords(sen).length; let g=0; for (let q=0;q<n;q++,k++) if (c.ok[k]) g++; return {si, n, r:n?g/n:1, sen}; }).filter(z=>z.n>=4 && z.r<0.9).sort((p,q)=>p.r-q.r).slice(0,2);
    if (sens.length) out.push(`<li><b>${T("sk_adv_sens")}</b><ul class="sp-pairs">${sens.map(z=>`<li><button class="icon-btn" data-act="sk-sen" data-i="${z.si}" title="▶">▶</button>${esc(z.sen.trim())} <span class="sub">${Math.round(z.r*100)}%</span></li>`).join("")}</ul></li>`);
    if (!out.length) out.push(`<li>${T("sk_adv_clean")}</li>`); }
  else if (last.said){ const w=spWords(last.said), fill=w.filter(t=>/^(um|uh|like|so|actually|basically)$/.test(t)).length; if (fill>=3) out.push(`<li>${T("sk_adv_fill",fill)}</li>`); if (last.n<60) out.push(`<li>${T("sk_adv_short")}</li>`); }
  out.push(`<li>${pace}</li>`);
  if (prev && prev.acc!=null && last.acc!=null) out.push(`<li>${last.acc>prev.acc?T("sk_adv_up",prev.acc,last.acc):last.acc<prev.acc?T("sk_adv_down",prev.acc,last.acc):T("sk_adv_same")}</li>`);
  return `<div class="sp-adv"><h4>${T("sk_adv")}</h4><ul>${out.join("")}</ul></div>`; }
function spMarked(text, ok){ let k=0; return spSentences(text).map((sen,si)=>`<span class="sp-s" data-act="sk-sen" data-i="${si}">${sen.split(/(\s+)/).map(tok=>{ if (!tok.trim()) return tok; const w=spWords(tok); if (!w.length) return esc(tok); let miss=false; w.forEach(()=>{ if (ok && ok[k]===false) miss=true; k++; }); return miss?`<span class="sp-w miss">${esc(tok)}</span>`:esc(tok); }).join("")}</span>`).join(""); }
function spStreak(){ let n=0, d=today(); if (!(spItem(d)||{}).d) d=addDays(d,-1); for(;;){ const wd=parse(d).getDay(); if (wd===0){ d=addDays(d,-1); continue; } if ((spItem(d)||{}).d){ n++; d=addDays(d,-1); } else break; if (n>400) break; } return n; }
function spAllTries(){ const out=[]; Object.keys(S.speak).concat([...pending.keys()].filter(p=>p.startsWith("speak/")).map(p=>p.slice(6))).forEach(id=>{ const x=spDoc(id); if (x&&x.type==="script") (x.tries||[]).forEach(r=>out.push({...r, date:x.date, title:x.title, mode:x.mode})); });
  const seen=new Set(); return out.filter(r=>{ const k=r.date+r.at; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a,b)=>b.at-a.at); }
function spCanNext(c){ const tr=spAllTries(); if (c.stage===1){ const r=tr.filter(x=>x.acc!=null).slice(0,5); return r.length>=5 && r.reduce((s,x)=>s+x.acc,0)/5>=95; }
  if (c.stage===2){ const r=tr.filter(x=>x.mode==="retell" && x.sec && x.sec<=125).slice(0,5); return r.length>=5 && r.every(x=>x.n>=220); } return false; }
function viewSpeakCard(ds){ const src=spSrcDate(ds), x=src&&spDoc(src), c=spCfg(); if (src) spAudio(src);
  const head=`<div class="tq-h"><h3>${md(ds)} ${dow(ds)}${x?" · "+esc(x.title||""):""}</h3>${x&&x.kind?`<span class="tc-ph">${esc(T("sk_kind")[x.kind]||"")}</span>`:""}${x&&src!==ds?`<span class="sub">${md(src)} ${dow(src)}</span>`:""}</div>`;
  if (!x) return head+`<p class="sub">${parse(ds).getDay()===0?T("sk_rest"):T("sk_none")}</p>`;
  const mode=x.mode||"read", st=x.steps||{}, last=(x.tries||[])[(x.tries||[]).length-1], live=SP.rec&&SP.rec.date===src;
  const how=`<aside class="sp-how"><h4>${T("sk_how")}</h4><ol>${T("sk_how_"+mode).map(h=>`<li>${esc(h)}</li>`).join("")}</ol><p class="sp-done">${T("sk_done_"+mode)}</p></aside>`;
  const turns=x.turns||[], ti=SP.turn&&SP.turn.date===src?SP.turn.i:0;
  const partner=mode==="talk"&&turns.length?`<div class="sp-tools"><button class="ghost mini" data-act="sk-turn" data-date="${src}">${ti>=turns.length?T("sk_partner_again"):T("sk_partner")}</button><span class="sub">${T("sk_partner_n",Math.min(ti+1,turns.length),turns.length)}</span></div>`:"";
  const steps=mode==="read"?`<div class="sp-steps">${T("sk_steps").map((s,i)=>`<label><input type="checkbox" data-act="sk-step" data-date="${src}" data-day="${ds}" data-i="${i}" ${st[i]?"checked":""}> ${i+1}. ${esc(s)}</label>`).join("")}</div>`:"";
  const hide=mode!=="read" && !S.spShow;
  const cmp=mode==="read"&&last&&last.acc!=null&&!live ? spCompare(x.text,last.said||"") : null;
  const text=x.text?`<div class="sp-text ${hide?"hide":""}">${spMarked(x.text, cmp&&cmp.ok)}</div>`:"";
  const sr=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
  const tools=`<div class="sp-tools">${x.text?`<button class="ghost mini" data-act="sk-play" data-date="${src}">${T("sk_play")}</button><button class="ghost mini" data-act="sk-play" data-date="${src}" data-slow="1">${T("sk_slow")}</button>`:""}
    ${mode!=="read"&&(x.text||(x.turns||[]).length)?`<button class="ghost mini" data-act="sk-show">${S.spShow?T("sk_hide_text"):T("sk_show_text")}</button>`:""}
    ${live?`<button class="primary" data-act="sk-stop">${T("sk_stop")}</button>`:`<button class="primary" data-act="sk-rec" data-date="${src}" data-day="${ds}">${mode==="read"?T("sk_rec"):T("sk_rec_free")}</button>`}
    ${mode!=="read"?`<span class="sp-timer" id="sp-timer" data-for="${src}">${live?"":(mode==="answer"?"2:00":mode==="talk"?"0:00":(S.spLen||4)+":00")}</span>${!live&&mode==="retell"?[4,3,2].map(m=>`<button class="ghost mini" data-act="sk-len" data-m="${m}" ${(S.spLen||4)===m?'aria-pressed="true"':""}>${m}:00</button>`).join(""):""}`:""}
    ${SP.url&&SP.urlDate===src&&!live?`<button class="ghost mini" data-act="sk-replay">${T("sk_replay")}</button>`:""}</div>
    ${sr?"":`<p class="sub">${T("sk_no_sr")}</p>`}<div class="sp-live" id="sp-live" data-for="${src}">${live?T("sk_listening"):""}</div>`;
  const res=last&&!live?`<div class="sp-res"><b>${last.acc!=null?T("sk_result",last.acc,last.wpm):T("sk_result_free",last.n,last.wpm)}</b>${last.miss&&last.miss.length?`<div class="sub">${T("sk_missed")}${esc(last.miss.slice(0,20).join(", "))}</div>`:""}${last.acc==null&&last.said?`<div class="sub">${T("sk_said")}${esc(last.said)}</div>`:""}</div>`:"";
  const ans=mode==="answer"?`<div class="sp-q">${esc(x.q||"")}</div>${(x.tips||[]).length?`<ul class="sp-tips">${x.tips.map(t=>`<li>${esc(t)}</li>`).join("")}</ul>`:""}`:"";
  const adv=last&&!live?spAdvice(x,last,(x.tries||[])[(x.tries||[]).length-2]):"";
  const fb=x.fb?`<div class="sp-fb"><b>${T("sk_fb")}</b><br>${esc(x.fb).replace(/\n/g,"<br>")}</div>`:"";
  const text2=mode==="talk"?`<div class="sp-text ${hide?"hide":""}">${turns.map((t,i)=>`<p><b>${esc(t.who||"Partner")}:</b> ${esc(t.say)}${t.hint?`<br><span class="sub">↳ ${esc(t.hint)}</span>`:""}</p>`).join("")}</div>`:text;
  return head+`<div class="sp-body"><div class="sp-main">`+(mode==="read"?`<p class="sub">${T("sk_tap")}</p>`:"")+steps+ans+partner+tools+res+adv+fb+text2+(x.sample?`<details><summary>${T("sk_sample")}</summary><div class="sp-text">${esc(x.sample)}</div></details>`:"")+`</div>${how}</div>`; }
function viewSpeak(){ const c=spCfg(), t=today();
  if (!c) return `<section class="block speak"><div class="card sp-card"><h3>${T("nav_speak")}</h3><p>${T("sk_intro")}</p><button class="primary" data-act="sk-start">${T("sk_start")}</button>
    <details class="sp-why"><summary>${T("sk_why")}</summary><p>${T("sk_why_txt")}</p></details></div></section>`;
  const tr=spAllTries(), wk=tr.filter(r=>r.date>=mondayOf(new Date())), a7=tr.filter(r=>r.acc!=null).slice(0,7), w7=tr.slice(0,7);
  const avg=(arr,k)=>arr.length?Math.round(arr.reduce((s,r)=>s+(+r[k]||0),0)/arr.length):"—";
  const mon=mondayOf(new Date()), week=Array.from({length:7},(_,i)=>addDays(mon,i));
  const row=ds=>{ const tk=spTask(ds), it=spItem(ds); if (!tk) return `<li class="tc-day rest ${ds===t?"today":""}"><span class="tc-dd">${md(ds)} ${dow(ds)}</span><span class="sub">${parse(ds).getDay()===0?T("sk_rest"):esc((spOff(c,ds)||{}).why||"—")}</span></li>`;
    return `<li class="tc-day ${ds===t?"today":""} ${it&&it.d?"done":ds<t?"miss":""} ${(S.spDay||t)===ds?"sel":""}"><button class="linkish tc-dd" data-act="sk-day" data-date="${ds}">${md(ds)} ${dow(ds)}</button><label><input type="checkbox" data-act="sk-toggle" data-date="${ds}" ${it&&it.d?"checked":""}> <span>${esc(tk)}</span></label></li>`; };
  const can=spCanNext(c);
  return `<section class="block speak">
    <div class="sp-head card"><div class="sp-stg"><b>${T("sk_stage",c.stage)}</b><span class="sub">${T("sk_stage_how",c.stage)}</span></div>
      <div class="tc-st"><span class="sub">${T("sk_streak")}</span><b>${T("sk_days",spStreak())}</b></div>
      <div class="tc-st"><span class="sub">${T("sk_acc")}</span><b>${avg(a7,"acc")}${a7.length?"%":""}</b></div>
      <div class="tc-st"><span class="sub">${T("sk_wpm")}</span><b>${avg(w7,"wpm")}</b></div>
      <div class="sp-next">${c.stage<3?`<span>${T("sk_next",c.stage)}</span>`:""}${can?`<button class="primary mini" data-act="sk-stage" data-d="1">${T("sk_go_next")}</button>`:""}${c.stage>1?`<button class="ghost mini" data-act="sk-stage" data-d="-1">${T("sk_go_prev")}</button>`:""}</div></div>
    <div class="card sp-card" id="spc">${viewSpeakCard(S.spDay||t)}</div>
    ${viewConsult()}
    <div class="card sp-voice"><label>${T("sk_voice")} <select data-act="sk-voice">${ttsVoices().map(v=>`<option value="${esc(v.name)}" ${ttsPick()[0]===v?"selected":""}>${esc(v.name)}${ttsScore(v)>=120?" ★★":ttsScore(v)>=100?" ★":""}</option>`).join("")||`<option>${T("tq_no_voice")}</option>`}</select></label><button class="ghost mini" data-act="sk-voice-try">${T("sk_voice_try")}</button>
      ${(()=>{ const src=spSrcDate(S.spDay||t), au=src&&spAudio(src); return au?`<span class="sub">${T("sk_voice_natural")}</span>`:""; })()}
      <details class="sp-why"><summary>${T("sk_voice_how")}</summary><p>${T("sk_voice_how_txt")}</p></details></div>
    <div class="tc-grid">
      <div class="card"><h3>${T("sk_week_list")}</h3><ul class="tc-week">${week.map(row).join("")}</ul></div>
      <div class="card"><h3>${T("sk_hist")}</h3>${tr.length?`<ul class="sp-hist">${tr.slice(0,12).map(r=>`<li><span class="tc-dd">${md(r.date)}</span><span class="t">${esc(r.title||"")}</span><b>${r.acc!=null?r.acc+"%":r.n+" w"}</b><span class="sub">${r.wpm} ${T("sk_wpm_u")}</span></li>`).join("")}</ul>`:`<p class="empty mini">${T("sk_hist_none")}</p>`}
        <details class="sp-why"><summary>${T("sk_why")}</summary><p>${T("sk_why_txt")}</p></details></div>
    </div></section>`; }
/* natural voice: speakaudio/<date> {sens:[base64 mp3 per sentence], turns:[...], voice} recorded by the Monday run; device voice is the fallback */
SP.aud={};
function spAudio(date){ if (date in SP.aud) return SP.aud[date]; SP.aud[date]=null; if (!db) return null;
  try { let un=null; un=db.doc("speakaudio/"+date).onSnapshot(sn=>{ const had=!!SP.aud[date]; SP.aud[date]=sn.exists?sn.data():null; if (sn.exists && !had && S.tab==="speak") setTimeout(softRender,0); if (sn.exists || !sn.metadata.fromCache){ if (un) un(); un=()=>{}; } }, ()=>{}); } catch(e){} return null; }
function spClip(b64, rate, onend){ const a=new Audio("data:audio/mpeg;base64,"+b64); a.playbackRate=rate||1; a.preservesPitch=true; SP.player=a; a.onended=()=>{ if (SP.player===a){ SP.player=null; onend&&onend(); } }; a.play().catch(()=>{ SP.player=null; onend&&onend(); }); }
function spStopAll(){ if (window.speechSynthesis) speechSynthesis.cancel(); if (SP.player){ const a=SP.player; SP.player=null; a.pause(); } TTS.on=false; document.querySelectorAll(".sp-s.on").forEach(e=>e.classList.remove("on")); }
function spPlay(ds, slow, only, btn){ const x=spDoc(ds); if (!x||!x.text) return; if (TTS.on){ spStopAll(); return; }
  const sens=spSentences(x.text), list=only!=null?[[only,sens[only]]]:sens.map((s,i)=>[i,s]); let k=0; const au=spAudio(ds), clips=au&&Array.isArray(au.sens)&&au.sens.length===sens.length?au.sens:null; TTS.on=true;
  const next=()=>{ document.querySelectorAll(".sp-s.on").forEach(e=>e.classList.remove("on")); if (k>=list.length || !TTS.on){ TTS.on=false; return; } const [i,s]=list[k++]; document.querySelector(`.sp-s[data-i="${i}"]`)?.classList.add("on");
    if (clips && clips[i]) spClip(clips[i], slow?0.8:1, next); else { ttsPlay([["W",s]], null, slow?0.75:0.95, next); TTS.on=true; } };
  next(); if (only==null && x.mode!=="answer"){ const y=clone(x); y.steps={...(y.steps||{}),0:true}; spSave(y); } }
async function spRec(src, ds){ const x=spDoc(src); if (!x) return; const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if (TTS.on) spStopAll();
  const R={date:src, day:ds, said:"", t0:Date.now(), chunks:[]}; SP.rec=R; if (SP.url){ URL.revokeObjectURL(SP.url); SP.url=null; }
  try { R.stream=await navigator.mediaDevices.getUserMedia({audio:true}); if (window.MediaRecorder){ R.mr=new MediaRecorder(R.stream); R.mr.ondataavailable=e=>R.chunks.push(e.data); R.mr.start(); } } catch(e){ if (!SR){ SP.rec=null; toast(T("sk_mic_fail")); return; } }
  if (SR){ const r=new SR(); R.sr=r; r.lang="en-US"; r.continuous=true; r.interimResults=true; let fin="";
    r.onresult=e=>{ let interim=""; for (let i=e.resultIndex;i<e.results.length;i++){ const t=e.results[i][0].transcript; if (e.results[i].isFinal) fin+=t+" "; else interim+=t; } R.said=fin; R.interim=interim; const l=document.querySelector(`.sp-live[data-for="${R.date}"]`)||document.getElementById("sp-live"); if (l) l.textContent=(fin+interim).slice(-240); };
    r.onerror=e=>{ if (e.error==="not-allowed") toast(T("sk_mic_fail")); };
    r.onend=()=>{ if (SP.rec===R && !R.stopping){ try{ r.start(); }catch(e){} } };
    try { r.start(); } catch(e){} }
  const mode=x.mode||"read", lim=mode==="answer"||mode==="case"?120:mode==="retell"?(S.spLen||4)*60:0;
  R.tick=setInterval(()=>{ const el=document.querySelector(`.sp-timer[data-for="${R.date}"]`)||document.getElementById("sp-timer"); const s=Math.floor((Date.now()-R.t0)/1000); if (el){ const v=lim?Math.max(0,lim-s):s; el.textContent=Math.floor(v/60)+":"+String(v%60).padStart(2,"0"); } if (lim && s>=lim) spStop(); },250);
  render(); }
function spStop(){ const R=SP.rec; if (!R) return; R.stopping=true; clearInterval(R.tick);
  const finish=()=>{ if (SP.rec!==R) return; SP.rec=null; const sec=Math.max(1,(Date.now()-R.t0)/1000), said=(R.said+" "+(R.interim||"")).trim();
    if (R.mr){ try{ const blob=new Blob(R.chunks,{type:R.mr.mimeType||"audio/mp4"}); if (blob.size){ SP.url=URL.createObjectURL(blob); SP.urlDate=R.date; } }catch(e){} }
    if (R.stream) R.stream.getTracks().forEach(t=>t.stop());
    const x=clone(spDoc(R.date)); if (!x) return render(); const n=spWords(said).length, wpm=Math.round(n/(sec/60));
    let tr={at:Date.now(), n, wpm, sec:Math.round(sec), said:said.slice(0,3000)};
    if ((x.mode||"read")==="read" && said){ const c=spCompare(x.text, said); tr={...tr, acc:c.acc, miss:c.miss.slice(0,40)}; x.steps={...(x.steps||{}),3:true}; }
    if (said || !(window.SpeechRecognition||window.webkitSpeechRecognition)){ x.tries=[...(x.tries||[]), tr].slice(-30); x.done=true; spSave(x); if (spTask(R.day)) spSet(R.day,true); }
    render(); };
  if (R.mr && R.mr.state!=="inactive"){ R.mr.onstop=()=>setTimeout(finish,300); try{ R.mr.stop(); }catch(e){} }
  if (R.sr){ R.sr.onend=()=>setTimeout(finish,100); try{ R.sr.stop(); }catch(e){ finish(); } }
  setTimeout(finish, 1500); }

