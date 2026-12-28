/* ---------- daily questions: toeic/set_<date> {type:"set",date,vocab:[{w,pos,zh,ex}],blocks:[{part,passage?,script?:[[spk,line]],qs:[{q,opts,a,why,tag}]}],ans:{"b-i":n},done,score}
   written by the Monday run; Sunday's word review is built here from the week's words ---------- */
const TQ_WHY={vocab:0,grammar:1,listen:2,paraphrase:3,time:4,careless:5};
function tqSet(ds){ const x=pending.get("toeic/set_"+ds) || S.toeic["set_"+ds]; if (x) return x;
  if (parse(ds).getDay()!==0 || !tcTask(ds)) return null;
  const mon=addDays(ds,-6), words=[]; for (let d=mon; d<ds; d=addDays(d,1)){ const st=pending.get("toeic/set_"+d)||S.toeic["set_"+d]; (st&&st.vocab||[]).forEach(v=>words.push(v)); }
  if (words.length<4) return null;
  let seed=[...ds].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7); const rnd=()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x6d2b79f5|0)>>>0)/4294967296;
  const pick=[...words].sort(()=>rnd()-.5).slice(0,30);
  return {id:"set_"+ds, type:"set", date:ds, review:true, vocab:[], blocks:pick.map(v=>{ const wrong=words.filter(o=>o.zh!==v.zh).sort(()=>rnd()-.5).slice(0,3).map(o=>o.zh), opts=[v.zh,...wrong].sort(()=>rnd()-.5);
    return {part:"vocab", qs:[{q:v.w+(v.pos?` (${v.pos})`:""), opts, a:opts.indexOf(v.zh), why:v.ex||"", tag:"vocab"}]}; })}; }
function tqSave(set){ set.id="set_"+set.date; save("toeic/"+set.id, set, 400); }
function tqCount(set){ return set.blocks.reduce((n,b)=>n+b.qs.length,0); }
/* read a script aloud with the device's English voices: two voices for a conversation */
const TTS={on:false};
/* rank English voices: downloaded premium/enhanced/neural voices first, Apple novelty voices last */
function ttsScore(v){ const n=v.name; let s=0; if (/premium|高音質|高級|高品質|neural|natural|online/i.test(n)) s+=120; else if (/enhanced|增強|加強|優化/i.test(n)) s+=100;
  if (/\b(ava|zoe|evan|nathan|joelle|noelle|samantha|allison|susan|tom|jenny|aria|guy|michelle|emma|brian|andrew|christopher|eric|google us english)\b/i.test(n)) s+=40;
  if (/albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|princess|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/i.test(n)) s-=200;
  if (/US/i.test(v.lang)) s+=10; return s; }
function ttsVoices(){ const v=(window.speechSynthesis&&speechSynthesis.getVoices()||[]).filter(x=>/^en[-_](US|GB|AU|CA|IE|NZ)/i.test(x.lang)); return v.sort((a,b)=>ttsScore(b)-ttsScore(a)); }
function ttsPick(){ const vs=ttsVoices(), want=lsGet("home.voice"); const f=vs.find(x=>x.name===want)||vs[0];
  const m=vs.find(x=>x!==f && ttsScore(x)>0 && /\b(evan|nathan|tom|guy|brian|andrew|christopher|eric|alex|daniel|aaron|male)\b/i.test(x.name))||vs.find(x=>x!==f && ttsScore(x)>=0)||f; return [f,m]; }
function ttsPlay(script, btn, rate, onend){ if (!window.speechSynthesis){ toast(T("tq_no_voice")); return; } speechSynthesis.cancel(); const vs=ttsVoices(); if (!vs.length){ toast(T("tq_no_voice")); return; }
  const [fem,male]=ttsPick();
  const who={}; TTS.on=true; if (btn) btn.textContent=T("tq_stop");
  script.forEach(([spk,line],i)=>{ const u=new SpeechSynthesisUtterance(line); const k=String(spk||"N").toUpperCase(); u.voice = k.startsWith("W")||k.startsWith("F") ? fem : k.startsWith("M") ? male : (who[k]=who[k]||(Object.keys(who).length%2?male:fem));
    u.lang=u.voice.lang; u.rate=rate||0.95; if (u.voice===fem && fem===male) u.pitch=1.25; if (i===script.length-1) u.onend=()=>{ TTS.on=false; if (btn) btn.textContent=T("tq_play"); if (onend) onend(); }; speechSynthesis.speak(u); }); }
if (window.speechSynthesis) speechSynthesis.onvoiceschanged=()=>{ if (S.tab==="speak") softRender(); };
function viewQuiz(ds){ const tk=tcTask(ds), set=tqSet(ds), c=tcCfg(), W=T("wd");
  const head=`<div class="tq-h"><h3>${T("tq_title", md(ds)+" "+dow(ds))}</h3><span class="sub">${tk?esc(tk):""}</span>${set&&(set.vocab||[]).length&&(set.blocks||[]).length?`<button class="ghost mini" data-act="tq-jump">${T("tq_jump")}</button>`:""}</div>`;
  if (!tk) return head+`<p class="empty mini">${T("tq_rest")}</p>`;
  if (!set) return head+`<p class="empty mini">${/官方題本|official/i.test(tk)?T("tq_official"):T("tq_none")}</p>`;
  const ans=set.ans||{}, done=!!set.done, n=tqCount(set), got=Object.keys(ans).length; let k=0;
  const voc=(set.vocab||[]).length?`<details class="tq-voc" ${done||matchMedia("(max-width:700px)").matches?"":"open"}><summary>${T("tq_vocab")} <span class="cnt">${set.vocab.length}</span></summary>
    <button class="ghost mini" data-act="tq-zh">${S.tqHideZh?T("tq_show_zh"):T("tq_hide_zh")}</button>
    <table><tbody>${set.vocab.map(v=>`<tr><td><button class="icon-btn" data-act="tq-say" data-w="${esc(v.w)}" title="🔊">🔊</button><b>${esc(v.w)}</b> <span class="sub">${esc(v.pos||"")}</span></td><td class="${S.tqHideZh?"tq-blur":""}">${esc(v.zh||"")}</td><td class="tq-ex">${esc(v.ex||"")}</td></tr>`).join("")}</tbody></table></details>`:"";
  const yt=(set.listen||[]).filter(v=>/^https:\/\/(www\.youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}/.test(v.url||""));
  const lis=yt.length?`<div class="tq-yt"><b>${T("tq_yt")}</b>${yt.map(v=>`<p><a href="${esc(safeUrl(v.url))}" target="_blank" rel="noopener">▶ ${esc(v.title||v.url)}</a>${v.note?`<span class="sub"> ${esc(v.note)}</span>`:""}</p>`).join("")}<p class="sub">${T("tq_yt_how")}</p></div>`:"";
  const blocks=(set.blocks||[]).map((b,bi)=>{ const listen=!!(b.script&&b.script.length);
    return `<div class="tq-b">${b.part!=="vocab"?`<div class="tq-part">Part ${esc(String(b.part))}</div>`:""}
      ${listen?`<div class="tq-listen"><button class="ghost mini" data-act="tq-play" data-b="${bi}">${T("tq_play")}</button><span class="sub">${String(b.part)==="2"?T("tq_part2"):T("tq_listen_hint")}</span></div>
        ${done?`<details class="tq-scr"><summary>${T("tq_script")}</summary>${b.script.map(([sp,l])=>`<p><b>${esc(sp)}:</b> ${esc(l)}</p>`).join("")}</details>`:""}`:""}
      ${b.passage?`<div class="tq-pass">${esc(b.passage)}</div>`:""}
      ${done&&b.pzh?`<details class="tq-scr"><summary>${T("tq_pzh")}</summary><div class="tq-pzh">${esc(b.pzh)}</div></details>`:""}
      ${b.qs.map((q,qi)=>{ const key=bi+"-"+qi, my=ans[key], ok=my===q.a; k++;
        return `<div class="tq-q ${done?(ok?"ok":"bad"):""}"><p><b>${k}.</b> ${esc(q.q||"")}</p><div class="tq-opts">${q.opts.map((o,oi)=>`<label class="${done&&oi===q.a?"right":""} ${done&&oi===my&&!ok?"wrong":""}"><input type="radio" name="tq-${ds}-${key}" data-act="tq-pick" data-date="${ds}" data-k="${key}" value="${oi}" ${my===oi?"checked":""} ${done?"disabled":""}> <span>${"ABCD"[oi]}. ${esc(o)}</span></label>`).join("")}</div>
          ${done&&q.why?`<p class="tq-why"><b>${T("tq_why")}</b> ${esc(q.why)}</p>`:""}${done&&q.zh?`<p class="tq-zh"><b>${T("tq_zh")}</b> ${esc(q.zh)}</p>`:""}</div>`; }).join("")}</div>`; }).join("");
  return head+lis+voc+(set.review?`<p class="sub">${T("tq_review")}</p>`:"")+blocks+`<div class="tq-foot">${done?`<b class="tq-sc">${T("tq_score",set.score,n)}</b><button class="ghost mini" data-act="tq-redo" data-date="${ds}">${T("tq_redo")}</button>`:`<button class="primary" data-act="tq-submit" data-date="${ds}">${T("tq_submit")}</button>${got<n?`<span class="sub">${T("tq_left",n-got)}</span>`:""}`}</div>`; }
