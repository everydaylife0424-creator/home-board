const S = {
  tab:"home", lang:"zh", theme:"system",
  weekStart: mondayOf(new Date()), reviewDate: ymd(new Date()), month: ymd(new Date()).slice(0,7),
  calMonth: ymd(new Date()).slice(0,7), calSel: null, gcalMonth: ymd(new Date()).slice(0,7), gcalSel: null, ctx:null, gymR:null, gymOpen:{}, gymlog:{}, gymPlan:null, events:{}, wpOpen:false, wpAdj:null, cm:null, gymAsc:(()=>{ try{ return localStorage.getItem("home.gymAsc")==="1"; }catch(_){ return false; } })(), wpBusy:false, confirmDel:null,
  tasks:{}, days:{}, expenses:{}, weekly:{}, radar:{}, rdOpen:null, settings:null, inbox:{}, toeic:{}, tcEdit:false, speak:{}, spDay:null, news:{}, nwDay:null, nwTag:"all", papers:{}, notes:{}, jpc:{}, ppF:{st:"all",proj:"all"}, ppOpen:{}, pgEdit:null, chkOpen:false, volAll:{}, volFix:null, split:null, qc:false, wkRev: mondayOf(new Date()),
  showDone:{}, expType:"out", showSettings:false, edit:false,
};
function lsGet(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
function lsSet(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
S.tab = lsGet("home.tab") || "home"; S.lang = lsGet("home.lang") || "zh"; S.theme = lsGet("home.theme") || "system"; S.style = lsGet("home.style") || "default";
const hostTheme = document.documentElement.getAttribute("data-theme");
const PHONE = matchMedia("(max-width:700px)");
const STYLES=["default","atelier","walnut","oak","hinoki","teak","charred","birch"];
/* swatch for the 風格 submenu: [light ground, accent] */
const STYLE_DOT={default:["#f7f7f5","#2f5d8a"],atelier:["#efe9e0","#3f5a7d"],walnut:["#f4e8de","#6b462f"],oak:["#f4eee2","#435738"],hinoki:["#f5f2e8","#385171"],teak:["#f5eadb","#753f2e"],charred:["#ebe7e4","#584e46"],birch:["#f5f4f0","#395462"]};
function applyStyle(){ const r=document.documentElement; if (!STYLES.includes(S.style)) S.style="default"; if (S.style!=="default" && S.style!=="atelier") r.setAttribute("data-style",S.style); else if (S.style==="atelier"){ r.setAttribute("data-style","atelier"); if(!document.getElementById("fontAtelier")){ const l=document.createElement("link"); l.id="fontAtelier"; l.rel="stylesheet"; l.href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@400;500&family=Newsreader:opsz,wght@6..72,400&display=swap"; document.head.appendChild(l); } } else r.removeAttribute("data-style"); }
function applyTheme(){ applyStyle(); const r=document.documentElement; if (S.theme==="system"){ hostTheme ? r.setAttribute("data-theme",hostTheme) : r.removeAttribute("data-theme"); } else r.setAttribute("data-theme", S.theme); }
applyTheme();

function T(k, ...a){ const o = (settings().texts||{})[S.lang]; if (o && typeof o[k]==="string" && o[k]) return o[k];
  const v = (I18N[S.lang]||I18N.zh)[k] ?? I18N.zh[k] ?? k; return typeof v==="function" ? v(...a) : v; }

/* editable text: wraps a label so edit mode can change it in place */
function L(k, ...a){ if ((settings().hideTk||{})[k]) return ""; const v=T(k,...a), d=a.length?((I18N[S.lang]||I18N.zh)[k]):null; return `<span data-tk="${k}"${typeof d==="function"?` data-def="${esc(d(...a))}"`:""}${S.edit?' contenteditable="plaintext-only" spellcheck="false"':""}>${esc(v)}</span>`; }

let db = null;
const pending = new Map(), timers = new Map(), inflight = new Set();

