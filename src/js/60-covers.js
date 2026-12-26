/* ---------- covers & tint ---------- */
const WPS = [{"file": "bg/16.jpg", "name": "海峽電塔", "hue": 208, "sat": 34, "pos": 45}, {"file": "bg/17.jpg", "name": "海邊屋頂", "hue": 205, "sat": 28, "pos": 40}, {"file": "bg/18.jpg", "name": "紅燈塔", "hue": 210, "sat": 34, "pos": 50}, {"file": "bg/11.jpg", "name": "楓湖", "hue": 14, "sat": 40, "pos": 74}, {"file": "bg/19.jpg", "name": "逆光樹葉", "hue": 68, "sat": 28, "pos": 45}, {"file": "bg/20.jpg", "name": "葉間陽光", "hue": 73, "sat": 17, "pos": 45}, {"file": "bg/21.jpg", "name": "公園樹影", "hue": 69, "sat": 21, "pos": 60}, {"file": "bg/22.jpg", "name": "白楊光束", "hue": 52, "sat": 9, "pos": 40}].map(w=>({...w, thumb:w.file.replace("bg/","bg/t/")}));
const WP_DEFAULT = {home:"bg/16.jpg", review:"bg/17.jpg", money:"bg/18.jpg", gym:"bg/11.jpg"};
function wpList(){ return [...WPS.map(w=>({...w, src:w.file})), ...((settings().customWps)||[]).map(w=>({...w, src:w.url, file:w.url, custom:true}))]; }
const WP_SIZES=[1200,2000,3400];
function wpSrcset(src){ const m=/^bg\/(\d+)\.jpg$/.exec(src||""); return m && WPS.some(x=>x.file===src) ? WP_SIZES.map(n=>`bg/r/${m[1]}-${n}.jpg ${n}w`).join(", ") : ""; }
function wpFor(tab){ const key=((settings().wp)||{})[tab] || WP_DEFAULT[tab] || WPS[0].file; return wpList().find(w=>w.file===key) || {...WPS[0], src:WPS[0].file}; }
/* if a wallpaper fails to load (offline, slow host), try the copy on raw.githubusercontent, then hide the broken-image icon */
document.getElementById("heroImg").addEventListener("error", e=>{ const img=e.target, want=img.dataset.want||"", n=+(img.dataset.try||0); img.dataset.try=String(n+1);
  if (n===0 && /^bg\//.test(want)) { img.removeAttribute("srcset"); img.setAttribute("src", "https://raw.githubusercontent.com/everydaylife0424-creator/home-board/main/"+want); return; }
  img.style.visibility="hidden"; });
document.getElementById("heroImg").addEventListener("load", e=>{ e.target.style.visibility=""; });
const tintEl=document.createElement("style"); document.body.appendChild(tintEl);
function applyTint(h,s){
  const sl=Math.max(10,Math.min(30,s*0.75)), sa=Math.max(30,Math.min(55,s+12)), q=sl*0.6;
  const Lt=`--bg:hsl(${h} ${sl}% 97%);--surface:hsl(${h} ${q}% 99.4%);--line:hsl(${h} ${q}% 87.5%);--rail:hsl(${h} ${sl}% 94%);--accent:hsl(${h} ${sa}% 33%);--accent-soft:hsl(${h} ${sa}% 92%);--calm-soft:hsl(${h} ${q}% 92.5%);--muted:hsl(${h} 9% 41%);--fg:hsl(${h} 18% 13%);`;
  const Dk=`--bg:hsl(${h} 14% 9.5%);--surface:hsl(${h} 13% 12.5%);--line:hsl(${h} 11% 21%);--rail:hsl(${h} 14% 10.5%);--accent:hsl(${h} ${sa}% 72%);--accent-soft:hsl(${h} 28% 19%);--calm-soft:hsl(${h} 10% 16%);--muted:hsl(${h} 9% 64%);--fg:hsl(${h} 12% 91%);`;
  tintEl.textContent=`:root{${Lt}}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${Dk}}}:root[data-theme="dark"]{${Dk}}`;
}
/* remember each page's wallpaper on this device, so a fresh open shows it right away instead of the default until settings load */
function wpMemo(tab, w, pos){ let m={}; try{ m=JSON.parse(localStorage.getItem("home-wp")||"{}"); }catch(_){}
  if (!w) return m[tab]||null;
  const v={src:w.src, file:w.file, hue:w.hue, sat:w.sat, pos}; if (JSON.stringify(m[tab])!==JSON.stringify(v)){ m[tab]=v; try{ localStorage.setItem("home-wp", JSON.stringify(m)); }catch(_){} } return v; }
function renderHero(){
  const img=document.getElementById("heroImg"); let w;
  if (S.settingsSeen || pending.has("settings/main")){ w=wpFor(S.tab); wpMemo(S.tab, w, wpPos(w)); }
  else { const m=wpMemo(S.tab); w = m ? {...m, memo:true} : wpFor(S.tab); }
  if (img.dataset.want!==w.src){ img.dataset.want=w.src; img.dataset.try="0"; img.style.visibility="";
    // built-in wallpapers come in 1200/2000/3400px copies (bg/r/): a phone downloads ~200 KB instead of a 2–12 MB original
    const rs=wpSrcset(w.src); if (rs){ img.setAttribute("sizes","100vw"); img.setAttribute("srcset", rs); } else { img.removeAttribute("srcset"); img.removeAttribute("sizes"); }
    img.setAttribute("src", w.src); }
  const ps = S.wpAdj ? S.wpAdj.pos : w.memo ? w.pos : wpPos(w); img.style.objectPosition=`${ps[0]}% ${ps[1]}%`;
  document.getElementById("hero").classList.toggle("adjusting", !!S.wpAdj);
  applyTint(w.hue, w.sat); glassWall(w);
  document.getElementById("heroBtns").innerHTML = S.wpAdj
    ? `<span class="hero-hint">${T("wp_adjust_hint")}</span><button data-act="wp-adj-cancel">${T("wp_adjust_cancel")}</button><button class="on" data-act="wp-adj-save">${T("wp_adjust_done")}</button>`
    : `<button data-act="wp-adj">${T("wp_adjust")}</button><button data-act="wp-open">${T("wp_change")}</button><button data-act="wp-next">${T("wp_random")}</button>`;
  const m=document.getElementById("wpModal");
  m.hidden=!S.wpOpen;
  if (S.wpOpen){ const cur=wpFor(S.tab).file;
    m.innerHTML=`<div class="wp-box" role="dialog" aria-modal="true" aria-label="${T("wp_title")}">
      <div class="sec-h"><h2>${T("wp_title")}</h2><span class="sp"></span><button class="icon-btn" data-act="wp-close" aria-label="close">✕</button></div>
      <p class="sub" style="margin:0 0 12px">${T("wp_hint")}</p>
      <div class="wp-grid">${wpList().map(x=>`<div class="wp-item ${x.file===cur?"on":""}"><button class="wp-pick" data-act="wp-pick" data-file="${esc(x.file)}" aria-label="${esc(x.name)}"><img src="${esc(x.thumb||x.src)}" alt="" loading="lazy"><span>${esc(x.name)}</span></button>${x.custom?`<button class="icon-btn wp-del" data-act="wp-del" data-file="${esc(x.file)}" title="${T("del")}">✕</button>`:""}</div>`).join("")}
        <label class="wp-item wp-up"><input type="file" accept="image/*" id="wpFile" hidden><span>${S.wpBusy?T("wp_uploading"):"＋ "+T("wp_upload")}</span></label>
      </div></div>`; }
}
function wpPos(w){ const o=((settings().wpPos)||{})[w.file]; return o || [50, w.pos??50]; }
function setWp(file){ const st=clone(settings()); st.wp={...(st.wp||{}), [S.tab]:file}; save("settings/main",st,50); render(); }
function hueOf(src){ return new Promise(res=>{ const im=new Image(); im.onload=()=>{ try{ const c=document.createElement("canvas"); c.width=60; c.height=24; const x=c.getContext("2d"); x.drawImage(im,0,0,60,24); const d=x.getImageData(0,0,60,24).data; let sx=0,sy=0,ws=0,ss=0;
  for(let i=0;i<d.length;i+=4){ const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255, mx=Math.max(r,g,b), mn=Math.min(r,g,b), s=mx?(mx-mn)/mx:0; let h=0; if(mx!==mn){ h= mx===r?((g-b)/(mx-mn))%6 : mx===g?(b-r)/(mx-mn)+2 : (r-g)/(mx-mn)+4; h*=60; } const w=s*mx+0.001; sx+=Math.cos(h*Math.PI/180)*w; sy+=Math.sin(h*Math.PI/180)*w; ss+=s*w; ws+=w; }
  res({hue:Math.round((Math.atan2(sy,sx)*180/Math.PI+360)%360), sat:Math.round(ss/ws*100)}); }catch(e){ res({hue:210,sat:20}); } }; im.onerror=()=>res({hue:210,sat:20}); im.src=src; }); }
async function uploadWp(file){
  let assets=null; try{ assets=await window.claude?.use?.("assets"); }catch(e){}
  if (!assets){ toast(T("wp_no_upload")); return; }
  S.wpBusy=true; render();
  try { const a=await assets.upload(file); const c=await hueOf(a.url);
    const st=clone(settings()); st.customWps=[...(st.customWps||[]), {id:a.id, url:a.url, name:file.name.replace(/\.[^.]+$/,"").slice(0,20), hue:c.hue, sat:c.sat}];
    st.wp={...(st.wp||{}), [S.tab]:a.url}; save("settings/main",st,50);
  } catch(e){ toast(T("wp_upload_fail")); }
  S.wpBusy=false; render();
}

