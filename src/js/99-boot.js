/* ---------- boot ---------- */
PHONE.addEventListener?.("change", ()=>render());
render();
function banner(msg){ const b=document.getElementById("banner"); b.textContent=msg; b.hidden=!msg; }
(async () => {
  if (window.HOME_READY){ await window.HOME_READY; render(); }
  try { db = window.claude && window.claude.use ? await window.claude.use("db") : null; } catch(e){ db=null; }
  if (!db){ banner(T("offline")); return; }
  for (const p of pending.keys()) flush(p);
  const waiting=new Set(["tasks","days","expenses","settings","events","gymlog","gym"]);
  const timer=setTimeout(()=>{ if (waiting.size) banner(T("loading")); }, 10000);
  const done=(k,snap)=>{ if (!snap.metadata.fromCache){ waiting.delete(k); if (!waiting.size){ clearTimeout(timer); banner(""); migrateGym(); } } };
  const fail=k=>e=>{ waiting.delete(k); if (e.code!=="revoked") banner(T("disconnected",e.code)); };
  const sub=(name)=>db.collection(name).onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); const ch=snapPut(name,o); done(name,snap); if (ch) queueRender(); }, fail(name));
  sub("tasks"); sub("days"); sub("expenses"); sub("events"); sub("gymlog");
  db.collection("speak").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("speak",o)) queueRender(); }, ()=>{});
  db.collection("toeic").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("toeic",o)) queueRender(); }, ()=>{});
  db.collection("notes").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("notes",o)) queueRender(); }, ()=>{});
  db.collection("jpc").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("jpc",o)) queueRender(); }, ()=>{});
  db.collection("papers").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("papers",o)) queueRender(); }, ()=>{});
  // Claude's Monday suggestions (written by the scheduled run, read-only here)
  db.collection("trash").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); const ch=snapPut("trash",o); trSweep(); if (ch){ trDraw(); queueRender(); } }, ()=>{});
  db.collection("radar").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("radar",o)) queueRender(); }, ()=>{});
  db.collection("news").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("news",o)) queueRender(); }, ()=>{});
  db.collection("weekly").onSnapshot(snap=>{ const o={}; snap.docs.forEach(d=>o[d.id]=d.data()); if (snapPut("weekly",o)) queueRender(); }, ()=>{});
  db.doc("gym/plan").onSnapshot(s=>{ const ch=snapPut("gymPlan", s.exists?s.data():null); done("gym",s); if (ch) queueRender(); }, fail("gym"));
  db.doc("settings/main").onSnapshot(s=>{ const ch=snapPut("settings", s.exists?s.data():null)||!S.settingsSeen; S.settingsSeen=true; done("settings",s); if (ch) queueRender(); }, fail("settings"));
})();
