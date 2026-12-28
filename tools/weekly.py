#!/usr/bin/env python3
"""Weekly recap helper for Claude's scheduled Monday run.

  python3 tools/weekly.py dump [YYYY-MM-DD]     # print last week's records (or the week of that Monday) as JSON
  python3 tools/weekly.py write MONDAY tips.json  # save Claude's suggestions to users/<uid>/weekly/<MONDAY>
  python3 tools/weekly.py toeic-dump [MONDAY]     # TOEIC plan tasks for that week (default: this week), errors, mocks, words already used
  python3 tools/weekly.py toeic-write sets.json   # save daily question sets to users/<uid>/toeic/set_<date> (answered sets are kept)
  python3 tools/weekly.py speak-dump [MONDAY]     # speaking: stage, which weekdays need scripts, last weeks' tries (accuracy, missed words, transcripts)
  python3 tools/weekly.py speak-audio-todo [--all] > todo.json   # scripts that still need natural-voice audio (sentences split like the app)
  python3 tools/weekly.py speak-audio-write audio.json          # save tools/tts.py output to speakaudio/<date>
  python3 tools/weekly.py speak-write scripts.json  # save speak/<date> scripts, or {"date","fb"} feedback on past ones (practice records are kept)
  python3 tools/weekly.py write-dump              # writing page: submitted drafts (speak/wr_<date>) that still need Claude's feedback + past error tags
  python3 tools/weekly.py backup DIR             # full copy of users/<uid> (all collections and subcollections) as DIR/<collection>.json + manifest.json
  python3 tools/weekly.py write-fb fb.json        # save [{"date","fb":{sum,score,fix,better,tags}}] onto speak/wr_<date>, or {"kind":"jr","date","fb":{line,note,rh:[{was,now,why}],try}} onto a shared speak/jr_<date> (text kept)
  python3 tools/weekly.py notes-dump              # 筆記庫: notes asking for Claude questions (ask true): text + existing cards
  python3 tools/weekly.py notes-write cards.json  # add [{"id","cards":[{t,q,a,opts,ans,why,src,ctx}],"drop":[card ids]}] to notes/<id> (review history kept)
  python3 tools/weekly.py radar-dump              # opportunity radar: items already found (with Adam's status) + titles of HOME events/tasks, to avoid repeats
  python3 tools/weekly.py radar-write finds.json  # upsert radar/<id> finds; "cal": true also puts the deadline (and key date) on the HOME calendar
  python3 tools/weekly.py news-dump               # finance brief: last 10 days' headlines (to avoid repeats) + starred tags
  python3 tools/weekly.py news-write brief.json   # save {"date","items":[{tag,co,t,what,credit,wealth,src:[{n,u}]}],"ask":{q,a}} to news/<date> (stars kept)

Needs the env var FIREBASE_SA: the Firebase service-account key JSON (raw or base64).
Optional HOME_UID to pick the user when the project has more than one.
The page (index.html) shows users/<uid>/weekly/<monday>.tips in the weekly review.
"""
import base64, datetime as dt, json, os, re, subprocess, sys

def ensure_sdk():
    try:
        import firebase_admin  # noqa: F401
    except ImportError:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "firebase-admin"])

def connect():
    ensure_sdk()
    import firebase_admin
    from firebase_admin import auth, credentials, firestore
    raw = os.environ.get("FIREBASE_SA", "").strip()
    if not raw:
        sys.exit("FIREBASE_SA is not set: add the Firebase service-account key to the cloud environment.")
    if not raw.startswith("{"):
        raw = base64.b64decode(raw).decode()
    firebase_admin.initialize_app(credentials.Certificate(json.loads(raw)))
    uid = os.environ.get("HOME_UID")
    if not uid:
        users = [u for u in auth.list_users().iterate_all()]
        if len(users) != 1:
            sys.exit(f"{len(users)} users in this project; set HOME_UID.")
        uid = users[0].uid
    return firestore.client().collection("users").document(uid)

TZ = dt.timezone(dt.timedelta(hours=8))  # Asia/Taipei

def monday(d):
    return d - dt.timedelta(days=d.weekday())

def dump(arg=None):
    u = connect()
    mon = dt.date.fromisoformat(arg) if arg else monday(dt.datetime.now(TZ).date()) - dt.timedelta(days=7)
    sun = mon + dt.timedelta(days=6)
    lo, hi = (mon - dt.timedelta(days=21)).isoformat(), (sun + dt.timedelta(days=14)).isoformat()
    inwk = lambda s: bool(s) and mon.isoformat() <= s <= sun.isoformat()
    days = {d.id: d.to_dict() for d in u.collection("days").stream() if lo <= d.id <= sun.isoformat()}
    def items(d):
        out = [dict(t=i.get("t"), done=bool(i.get("d")), doneOn=i.get("dn"), src="To-do") for i in d.get("items", []) if not i.get("k")]
        for p in d.get("projects", []):
            out += [dict(t=i.get("t"), done=bool(i.get("d")), doneOn=i.get("dn"), src=p.get("name")) for i in p.get("items", []) if not i.get("k")]
        return out
    week_days = [dict(date=k, mood=v.get("mood"), review=v.get("review"), weekNote=v.get("weekNote"), items=items(v)) for k, v in sorted(days.items()) if inwk(k)]
    prev = []
    for w in range(1, 4):
        a, b = (mon - dt.timedelta(days=7 * w)).isoformat(), (sun - dt.timedelta(days=7 * w)).isoformat()
        its = [i for k, v in days.items() if a <= k <= b for i in items(v)]
        prev.append(dict(week=a, planned=len(its), done=sum(i["done"] for i in its)))
    tasks = [t.to_dict() for t in u.collection("tasks").stream()]
    ms = lambda t: dt.datetime.fromtimestamp(t / 1000, TZ).date().isoformat() if t else None
    board = dict(
        doneThisWeek=[dict(title=t.get("title"), due=t.get("due")) for t in tasks if t.get("done") and inwk(ms(t.get("doneAt")) or t.get("due"))],
        open=[dict(title=t.get("title"), due=t.get("due"), column=t.get("bucket")) for t in tasks if not t.get("done") and not t.get("k")],
    )
    events = sorted([dict(date=e.get("date"), title=e.get("title"), kind=e.get("kind")) for e in (x.to_dict() for x in u.collection("events").stream())
                     if lo <= (e.get("date") or "") <= hi], key=lambda e: e["date"])
    gym = []
    for m in {mon.strftime("%Y-%m"), sun.strftime("%Y-%m")}:
        g = u.collection("gymlog").document(m).get()
        if g.exists:
            gym += [dict(date=e.get("date"), ex=e.get("exName"), sets=e.get("sets"), weight=e.get("weight"), rpe=e.get("rpe")) for e in g.to_dict().get("entries", []) if inwk(e.get("date")) and not e.get("base")]
    plan = (u.collection("gym").document("plan").get().to_dict() or {})
    spend = []
    for m in {mon.strftime("%Y-%m"), sun.strftime("%Y-%m")}:
        x = u.collection("expenses").document(m).get()
        if x.exists:
            spend += [dict(date=e.get("date"), amount=e.get("amount"), cat=e.get("cat"), note=e.get("note")) for e in x.to_dict().get("entries", []) if inwk(e.get("date")) and e.get("type") != "in"]
    out = dict(week=dict(monday=mon.isoformat(), sunday=sun.isoformat()), days=week_days, previousWeeks=prev, board=board,
               calendarMarks=events, gym=dict(entries=sorted(gym, key=lambda e: e["date"] or ""), program=plan.get("program")),
               spending=spend, kinds={"deadline": "⚑ deadline", "event": "★ key event", "busy": "◆ all-day plan"})
    print(json.dumps(out, ensure_ascii=False, indent=1, default=str))

def write(mon, path):
    dt.date.fromisoformat(mon)
    tips = json.load(open(path, encoding="utf-8"))
    if isinstance(tips, dict):
        tips = tips.get("tips", [])
    tips = [str(t).strip() for t in tips if str(t).strip()][:8]
    if not tips:
        sys.exit("no tips to write")
    u = connect()
    u.collection("weekly").document(mon).set(dict(monday=mon, tips=tips, by="Claude", at=int(dt.datetime.now().timestamp() * 1000)))
    print(f"saved {len(tips)} tips to weekly/{mon}")


# ---- TOEIC: keep these tables in step with tc_t in index.html (zh) ----
TC_T = dict(
    base=['🎧 Part 2 二十題（注意同音陷阱、間接回答）｜✏️ 單字 20｜🌙 Part 3 聽寫一段：寫下→對稿→再聽→跟讀', '🎧 Part 3 兩組｜✏️ Part 5 十題（詞性、文法題看空格前後就選）｜🌙 Part 4 聽寫一段＋跟讀', '🎧 Part 4 兩組｜✏️ 單字 20｜🌙 Part 3 聽寫一段＋跟讀（換英、澳口音）', '🎧 Part 2 二十題｜✏️ Part 5 十題｜🌙 Part 6 一篇＋Part 7 單篇 2 篇', '🎧 Part 3、4 各一組｜✏️ 單字 20｜🌙 錯題本＋本週最弱的 Part 一組', 'YouTube 完整聽力測驗一回（計時 45 分鐘）＋下午檢討錯題', '本週單字複習（30 分鐘）'],
    strat=['🎧 Part 2 二十題｜✏️ 單字 20｜🌙 Part 5 三十題限時 10 分鐘（單字題不確定就選，不要卡）', '🎧 Part 3 兩組＋錯句跟讀｜✏️ Part 5 十題｜🌙 Part 6 兩篇＋Part 7 單篇 2 篇（先看題目劃關鍵字）', '🎧 Part 4 兩組＋錯句跟讀｜✏️ 單字 20｜🌙 Part 7 雙篇、三篇各一組（計時）', '🎧 Part 3 兩組｜✏️ Part 5 十題｜🌙 Part 7 單篇 4 篇計時（「何者為非」留最後）', '🎧 Part 4 兩組｜✏️ 單字 20｜🌙 錯題本＋本週最弱的 Part 一組', '官方題本閱讀半份（計時 75 分鐘）＋下午檢討錯題', '本週單字複習（30 分鐘）'],
    mock=['🎧 Part 2 二十題｜✏️ 單字 20｜🌙 Part 5 三十題＋Part 6 兩篇，限時 20 分鐘', '🎧 Part 3 兩組｜✏️ Part 5 十題｜🌙 Part 7 單篇 3 篇＋多篇 1 組（計時）', '🎧 Part 4 兩組｜✏️ 單字 20｜🌙 上次模考錯最多的聽力 Part 聽寫一段＋跟讀', '🎧 Part 3 兩組｜✏️ Part 5 十題｜🌙 Part 7 多篇 2 組（計時）', '🎧 Part 2 二十題｜✏️ 單字 20｜🌙 錯題本重做，早點睡', '官方題本整份模考（早上計時 2 小時）＋下午檢討錯題', '錯題本重做＋本週單字複習（30 分鐘）'],
    diag='官方題本整份模考（起點，早上計時 2 小時）＋下午檢討錯題、記下分數', eve='只複習錯題本和單字，早點睡', exam='多益考試 💪')
WHYS = ["單字", "文法", "沒聽懂", "換句話說沒對到", "時間不夠", "粗心"]

def tc_off(c, d):
    # settings.toeic.off = [{from,to,why}]: paused days get no task; each full 7 paused days shift later phases by one week
    return next((o for o in c.get("off") or [] if o and o["from"] <= d.isoformat() <= o["to"]), None)

def tc_off_n(c, d):
    n, start = 0, dt.date.fromisoformat(c["start"])
    for o in c.get("off") or []:
        if not o: continue
        a, b = max(dt.date.fromisoformat(o["from"]), start), min(dt.date.fromisoformat(o["to"]), d - dt.timedelta(days=1))
        if b >= a: n += (b - a).days + 1
    return n

def tc_task(c, d):
    start, date = dt.date.fromisoformat(c["start"]), dt.date.fromisoformat(c["date"])
    if d < start or d > date: return None
    if d == date: return TC_T["exam"]
    if d == date - dt.timedelta(days=1): return TC_T["eve"]
    mv = (c.get("moves") or {}).get(d.isoformat())
    if mv: d = dt.date.fromisoformat(mv)
    elif tc_off(c, d): return None
    first_sat = start + dt.timedelta(days=(5 - start.weekday()) % 7)
    while tc_off(c, first_sat): first_sat += dt.timedelta(days=7)
    if c.get("diag"): first_sat = dt.date.fromisoformat(c["diag"])  # settings.toeic.diag fixes the diagnostic mock's date
    if d == first_sat: return TC_T["diag"]
    if c.get("diag") and d.weekday() == 5 and d < first_sat: return TC_T["base"][5]  # Saturdays before it: free YouTube listening test
    if c.get("fullSat") and d.weekday() == 5: return TC_T["mock"][5]  # settings.toeic.fullSat: every Saturday is a full official mock
    W = max(1, -(-(date - start).days // 7) - tc_off_n(c, date) // 7); w = (d - start).days // 7 - tc_off_n(c, d) // 7; mock_w = min(4, W // 2) if W >= 6 else 1; base_w = max(1, (W - mock_w + 1) // 2)
    ph = "mock" if w >= W - mock_w else "base" if w < base_w else "strat"
    pf = c.get("phaseFrom") or {}
    if pf.get("strat") and pf.get("mock"):
        ph = "mock" if d.isoformat() >= pf["mock"] else "strat" if d.isoformat() >= pf["strat"] else "base"
    return TC_T[ph][d.weekday()]

def toeic_dump(arg=None):
    u = connect()
    c = (u.collection("settings").document("main").get().to_dict() or {}).get("toeic")
    if not c or not c.get("date"):
        print(json.dumps(dict(plan=None, note="No TOEIC plan yet (settings.toeic). Nothing to write."), ensure_ascii=False)); return
    c.setdefault("start", dt.datetime.now(TZ).date().isoformat())
    mon = dt.date.fromisoformat(arg) if arg else monday(dt.datetime.now(TZ).date())
    docs = [x.to_dict() for x in u.collection("toeic").stream()]
    sets = {x["date"]: x for x in docs if x.get("type") == "set"}
    week = []
    for i in range(7):
        d = mon + dt.timedelta(days=i); t = tc_task(c, d)
        week.append(dict(date=d.isoformat(), task=t, needsSet=bool(t) and (d.weekday() < 5 or "YouTube" in t) and "官方題本" not in t and t not in (TC_T["eve"], TC_T["exam"]),
                         hasSet=d.isoformat() in sets, answered=bool(sets.get(d.isoformat(), {}).get("done"))))
    errs = sorted([x for x in docs if x.get("type") == "err"], key=lambda x: x.get("at") or 0)
    since = (mon - dt.timedelta(days=14)).isoformat()
    recent = [x for x in errs if (x.get("date") or "") >= since]
    count = lambda xs, f: {k: sum(1 for x in xs if f(x) == k) for k in sorted({f(x) for x in xs})}
    out = dict(plan=dict(date=c["date"], start=c["start"], base=c.get("base"), target=c.get("target"), off=c.get("off") or []), week=week,
               errors=dict(total=len(errs), last14ByPart=count(recent, lambda x: f"Part {x.get('part')}"), last14ByWhy=count(recent, lambda x: WHYS[int(x.get("why") or 0)]),
                           recent=[dict(date=x.get("date"), part=x.get("part"), why=WHYS[int(x.get("why") or 0)], note=x.get("note")) for x in errs[-25:]]),
               mocks=sorted([dict(date=x.get("date"), L=x.get("L"), R=x.get("R")) for x in docs if x.get("type") == "mock"], key=lambda x: x["date"]),
               setScores=[dict(date=d, score=s.get("score"), of=sum(len(b.get("qs", [])) for b in s.get("blocks", []))) for d, s in sorted(sets.items()) if s.get("done")],
               wordsUsed=sorted({v.get("w") for s in sets.values() for v in s.get("vocab", []) if v.get("w")}),
               wordsMissed=sorted(((lambda l: {k: sum(1 for e in l if e.get("k") == k) for k in {e.get("k") for e in l}})(next((x.get("l") or [] for x in docs if x.get("type") == "vwerr"), []))).items(), key=lambda kv: -kv[1])[:20],
               listenUsed=[dict(date=d, **v) for d, s in sorted(sets.items()) for v in s.get("listen", [])])
    print(json.dumps(out, ensure_ascii=False, indent=1))

def toeic_write(path):
    data = json.load(open(path, encoding="utf-8"))
    sets = data.get("sets", data) if isinstance(data, dict) else data
    u = connect(); n = 0
    for st in sets:
        d = dt.date.fromisoformat(st["date"]).isoformat()
        blocks = []
        for b in st.get("blocks", []):
            qs = [q for q in b.get("qs", []) if q.get("q") is not None and isinstance(q.get("opts"), list) and 2 <= len(q["opts"]) <= 4 and isinstance(q.get("a"), int) and 0 <= q["a"] < len(q["opts"])]
            if qs: blocks.append({**{k: b[k] for k in ("part", "passage", "pzh", "script") if b.get(k)}, "qs": qs})
        vocab = [v for v in st.get("vocab", []) if v.get("w") and v.get("zh")]
        listen = [{k: str(v[k]) for k in ("title", "url", "note") if v.get(k)} for v in st.get("listen", [])
                  if re.match(r"https://(www\.youtube\.com/watch\?v=|youtu\.be/)[\w-]{11}", v.get("url") or "")]
        if not blocks and not vocab and not listen: print(f"skip {d}: nothing valid"); continue
        ref = u.collection("toeic").document("set_" + d); old = ref.get()
        if old.exists and old.to_dict().get("done"): print(f"keep {d}: already answered"); continue
        ref.set(dict(id="set_" + d, type="set", date=d, vocab=vocab, listen=listen, blocks=blocks, ans={}, done=False, by="Claude", at=int(dt.datetime.now().timestamp() * 1000)))
        n += 1; print(f"saved set_{d}: {len(vocab)} words, {len(listen)} videos, {sum(len(b['qs']) for b in blocks)} questions")
    print(f"{n} sets written")

SP_MODES = ("read", "retell", "answer", "talk")

def speak_dump(arg=None):
    u = connect()
    c = (u.collection("settings").document("main").get().to_dict() or {}).get("speak")
    if not c or not c.get("start"):
        print(json.dumps(dict(plan=None, note="Speaking not started yet (settings.speak). Nothing to write."), ensure_ascii=False)); return
    mon = dt.date.fromisoformat(arg) if arg else monday(dt.datetime.now(TZ).date())
    docs = {x.id: x.to_dict() for x in u.collection("speak").stream()}
    stage = int(c.get("stage") or 1)
    # only days inside the plan: from start, up to end (if set), outside settings.speak.off pauses
    on = lambda d: d >= c["start"] and (not c.get("end") or d <= c["end"]) and not any(o and o["from"] <= d <= o["to"] for o in c.get("off") or [])
    week = [dict(date=d, hasScript=d in docs) for d in ((mon + dt.timedelta(days=i)).isoformat() for i in range(5)) if on(d)]
    since = (mon - dt.timedelta(days=21)).isoformat()
    past = []
    for d, x in sorted(docs.items()):
        if d < since or d >= mon.isoformat(): continue
        past.append(dict(date=d, mode=x.get("mode"), kind=x.get("kind"), title=x.get("title"), hasFeedback=bool(x.get("fb")),
                         tries=[{k: t.get(k) for k in ("acc", "wpm", "n", "sec", "miss", "said")} for t in (x.get("tries") or [])][-3:]))
    print(json.dumps(dict(plan=dict(start=c["start"], end=c.get("end"), off=c.get("off") or [], stage=stage, since=c.get("since")), modeForStage={1: "read", 2: "retell", 3: "answer (job) / talk (conversation)"}[stage],
                          week=week, past=past, titlesUsed=sorted({x.get("title") for x in docs.values() if x.get("title")})), ensure_ascii=False, indent=1))

def speak_write(path):
    data = json.load(open(path, encoding="utf-8"))
    items = data.get("scripts", data) if isinstance(data, dict) else data
    u = connect(); n = f = 0
    for it in items:
        d = dt.date.fromisoformat(it["date"]).isoformat(); ref = u.collection("speak").document(d); old = ref.get(); o = old.to_dict() if old.exists else {}
        if set(it) <= {"date", "fb"}:
            if old.exists and it.get("fb"): ref.set({**o, "fb": it["fb"]}); f += 1; print(f"feedback {d}")
            continue
        mode = it.get("mode") or "read"
        if mode not in SP_MODES: print(f"skip {d}: bad mode {mode}"); continue
        body = {k: it[k] for k in ("title", "kind", "text", "q", "tips", "sample", "turns", "fb") if it.get(k)}
        if mode in ("read", "retell") and not body.get("text"): print(f"skip {d}: no text"); continue
        if mode == "answer" and not body.get("q"): print(f"skip {d}: no question"); continue
        if mode == "talk":
            body["turns"] = [t for t in body.get("turns", []) if t.get("say")]
            if not body["turns"]: print(f"skip {d}: no turns"); continue
        keep = {k: o[k] for k in ("tries", "steps", "done") if k in o}
        ref.set(dict(id=d, type="script", date=d, mode=mode, by="Claude", at=int(dt.datetime.now().timestamp() * 1000), **body, **keep))
        n += 1; print(f"saved speak/{d}: {mode} · {body.get('title','')}")
    print(f"{n} scripts written, {f} feedback notes")

SENT = re.compile(r'[^.!?]+[.!?]+["\u201d\u2019)]*\s*|[^.!?]+$')

def speak_audio_todo(all_=False):
    u = connect(); today = dt.datetime.now(TZ).date().isoformat()
    have = {d.id for d in u.collection("speakaudio").stream()}
    out = []
    for d in u.collection("speak").stream():
        x = d.to_dict()
        if x.get("type") != "script" or (d.id in have and not all_) or (d.id < today and not all_): continue
        it = dict(date=d.id)
        if x.get("text") and x.get("mode") in ("read", "retell", None): it["sens"] = SENT.findall(x["text"]) or [x["text"]]
        if x.get("turns"): it["turns"] = [dict(who=t.get("who", ""), say=t.get("say", "")) for t in x["turns"]]
        if len(it) > 1: out.append(it)
    print(json.dumps(out, ensure_ascii=False, indent=1))

def speak_audio_write(path):
    u = connect(); n = 0
    for it in json.load(open(path)):
        body = {k: it[k] for k in ("sens", "turns", "voice") if it.get(k)}
        size = len(json.dumps(body))
        if size > 950_000: print(f"skip {it['date']}: {size} bytes is too big for one document"); continue
        u.collection("speakaudio").document(it["date"]).set(dict(date=it["date"], at=int(dt.datetime.now().timestamp() * 1000), **body)); n += 1
        print(f"saved speakaudio/{it['date']}: {len(body.get('sens', []))} sentences, {len(body.get('turns', []))} turns, {size // 1024} KB")
    print(f"{n} audio docs written")

def write_dump():
    u = connect(); since = (dt.datetime.now(TZ).date() - dt.timedelta(days=14)).isoformat()
    docs = {x.id: x.to_dict() for x in u.collection("speak").stream() if x.id.startswith("wr_")}
    todo, tags = [], {}
    for i, x in sorted(docs.items()):
        for t in (x.get("fb") or {}).get("tags") or []: tags[t] = tags.get(t, 0) + 1
        if x.get("sub") and (x.get("draft") or "").strip() and not x.get("fb") and x.get("date", "") >= since:
            todo.append(dict(date=x["date"], session=(x.get("k") or 0) + 1, draft=x.get("draft"), rewrite=x.get("rw"), words=x.get("words"), minutes=round((x.get("sec") or 0) / 60)))
    # Chinese journal: only entries Adam ticked "Claude may read this one" (share), never the others
    jr = [dict(date=x.get("date"), text=x.get("text")) for x in (d.to_dict() for d in u.collection("speak").stream() if d.id.startswith("jr_"))
          if x.get("share") and (x.get("text") or "").strip() and not x.get("fb") and x.get("date", "") >= since]
    print(json.dumps(dict(todo=todo, journal=jr, pastTags=tags, note="session N = WR_TASKS[N-1] in index.html (brief zh/src/model). Keep tags short and reuse pastTags names. journal = private Chinese diary entries Adam chose to share: reply gently, never grade."), ensure_ascii=False, indent=1))

def write_fb(path):
    u = connect(); n = 0
    for it in json.load(open(path, encoding="utf-8")):
        d = dt.date.fromisoformat(it["date"]).isoformat(); jr = it.get("kind") == "jr"
        ref = u.collection("speak").document(("jr_" if jr else "wr_") + d); old = ref.get()
        if not old.exists or not it.get("fb") or (jr and not old.to_dict().get("share")): print(f"skip {d}"); continue
        if jr:
            fb = {k: it["fb"][k] for k in ("line", "note", "rh", "try") if it["fb"].get(k)}
            if fb.get("rh"): fb["rh"] = fb["rh"][:3]; fb["at"] = int(dt.datetime.now().timestamp() * 1000)
            ref.set({**old.to_dict(), "fb": fb}); n += 1; print(f"feedback jr_{d}"); continue
        fb = {k: it["fb"][k] for k in ("sum", "score", "fix", "better", "tags") if it["fb"].get(k) is not None}
        fb["fix"] = (fb.get("fix") or [])[:3]; fb["at"] = int(dt.datetime.now().timestamp() * 1000)
        ref.set({**old.to_dict(), "fb": fb}); n += 1; print(f"feedback wr_{d}: {len(fb['fix'])} fixes")
    print(f"{n} feedback notes written")

RD_KEYS = ("kind", "title", "org", "dl", "dlTbd", "date", "dateT", "url", "mail", "why", "note", "src")

def radar_dump():
    u = connect(); t = dt.datetime.now(TZ).date().isoformat()
    items = [x.to_dict() for x in u.collection("radar").stream()]
    evs = [dict(date=e.get("date"), title=e.get("title"), kind=e.get("kind")) for e in (x.to_dict() for x in u.collection("events").stream()) if (e.get("date") or "") >= t]
    tasks = [dict(title=k.get("title"), due=k.get("due")) for k in (x.to_dict() for x in u.collection("tasks").stream()) if not k.get("done") and (k.get("title") or "").strip()]
    print(json.dumps(dict(today=t, radar=[{k: x.get(k) for k in ("id", "kind", "title", "org", "dl", "dlTbd", "date", "url", "src", "found", "st")} for x in items],
        events=sorted(evs, key=lambda e: e["date"] or ""), openTasks=tasks,
        note="st: new = not decided yet, cal = on calendar, task = in tasks, skip = Adam skipped it (never re-add, never write again under a new id)."), ensure_ascii=False, indent=1))

def radar_write(path):
    u = connect(); t = dt.datetime.now(TZ).date().isoformat(); n = c = 0
    data = json.load(open(path, encoding="utf-8")); data = data.get("finds", data) if isinstance(data, dict) else data
    for it in data:
        rid = re.sub(r"[^a-z0-9_-]", "", (it.get("id") or "").lower())[:40]
        if not rid or not it.get("title"): print(f"skip (needs id and title): {it.get('title')}"); continue
        for k in ("dl", "date"):
            if it.get(k): it[k] = dt.date.fromisoformat(it[k]).isoformat()
        ref = u.collection("radar").document(rid); old = ref.get(); old = old.to_dict() if old.exists else None
        body = {k: it[k] for k in RD_KEYS if it.get(k) not in (None, "")}
        body["kind"] = body.get("kind") if body.get("kind") in ("comp", "sch", "intern", "other") else "other"
        doc = {**(old or {}), **body, "id": rid, "found": (old or {}).get("found") or t, "st": (old or {}).get("st") or "new", "seen": t}
        evs = []
        if doc.get("dl") and not doc.get("dlTbd"): evs.append(dict(id=f"rd_{rid}_d", date=doc["dl"], title="截止：" + doc["title"], kind="deadline"))
        if doc.get("date") and doc.get("date") != doc.get("dl"): evs.append(dict(id=f"rd_{rid}_e", date=doc["date"], title=(doc.get("dateT") + "：" if doc.get("dateT") else "") + doc["title"], kind="event"))
        put = doc["st"] == "cal" or (doc["st"] == "new" and it.get("cal") and evs)
        if put:
            for e in evs:
                er = u.collection("events").document(e["id"]); eo = er.get(); eo = eo.to_dict() if eo.exists else {}
                if all(eo.get(k) == e[k] for k in ("date", "title", "kind")): continue
                if not eo and (old or {}).get("st") == "cal": continue  # Adam deleted that mark himself: leave it gone
                er.set({**eo, **e, "radar": rid}); c += 1  # same date/title/kind keeps gcalId; a change makes HOME update Google
            doc["st"] = "cal"; doc["ev"] = [e["id"] for e in evs]
        ref.set(doc); n += 1
        print(f"{'new ' if not old else 'upd '}radar/{rid} [{doc['st']}] {doc['title']} {doc.get('dl') or 'TBA'}")
    print(f"{n} finds saved, {c} calendar marks written")
NEWS_TAGS = ("tw", "cbc", "fhc", "macro", "fx", "policy")

def news_dump():
    u = connect(); since = (dt.datetime.now(TZ).date() - dt.timedelta(days=10)).isoformat()
    recent, starred = [], {}
    for x in u.collection("news").stream():
        d = x.to_dict(); st = set(d.get("star") or [])
        for it in d.get("items") or []:
            if it.get("id") in st: starred[it.get("tag")] = starred.get(it.get("tag"), 0) + 1
            if x.id >= since: recent.append(dict(date=x.id, tag=it.get("tag"), co=it.get("co"), t=it.get("t")))
    print(json.dumps(dict(recent=sorted(recent, key=lambda r: r["date"]), starredTags=starred, tags=NEWS_TAGS), ensure_ascii=False, indent=1))

def news_write(path):
    u = connect(); b = json.load(open(path, encoding="utf-8"))
    d = dt.date.fromisoformat(b["date"]).isoformat(); ref = u.collection("news").document(d); old = ref.get()
    clip = lambda v, n: str(v or "").strip()[:n]
    items = []
    for i, it in enumerate((b.get("items") or [])[:8]):
        tag = it.get("tag") if it.get("tag") in NEWS_TAGS else "macro"
        src = [dict(n=clip(s.get("n"), 40), u=s["u"]) for s in it.get("src") or [] if str(s.get("u", "")).startswith("https://")][:3]
        items.append(dict(id=f"{d}-{i + 1}", tag=tag, co=clip(it.get("co"), 30), t=clip(it.get("t"), 80), what=clip(it.get("what"), 240),
                          credit=clip(it.get("credit"), 200), wealth=clip(it.get("wealth"), 200), src=src))
    if not items: sys.exit("no items")
    body = dict(date=d, at=int(dt.datetime.now().timestamp() * 1000), items=items)
    if (b.get("ask") or {}).get("q"): body["ask"] = dict(q=clip(b["ask"]["q"], 200), a=clip(b["ask"].get("a"), 500))
    keep = set(x["id"] for x in items)
    body["star"] = [s for s in ((old.to_dict() or {}).get("star") or []) if s in keep] if old.exists else []
    ref.set(body); print(f"saved news/{d}: {len(items)} items")

def notes_dump():
    u = connect(); todo = []
    for x in u.collection("notes").stream():
        if x.id.startswith("_"): continue
        n = x.to_dict()
        if not n.get("ask"): continue
        todo.append(dict(id=x.id, title=n.get("title"), subj=n.get("subj"), exam=n.get("exam"), text=n.get("text"),
                         cards=[dict(id=c.get("id"), t=c.get("t"), q=c.get("q"), a=c.get("a"), by=c.get("by"), reviewed=bool(c.get("n"))) for c in n.get("cards") or []]))
    print(json.dumps(dict(todo=todo, note="Write new cards only for notes in todo. Card t = qa | cloze | mcq (mcq needs opts list of 4 and ans index 0-3). Every card needs why (1-2 sentence explanation) and src (the note line it comes from). Ask for understanding: application, compare, why/how, calculation; not trivia copies of auto cards. drop may list auto card ids that are wrong or useless and never reviewed."), ensure_ascii=False, indent=1))

def notes_write(path):
    u = connect(); n = 0; now = int(dt.datetime.now().timestamp() * 1000)
    for it in json.load(open(path, encoding="utf-8")):
        ref = u.collection("notes").document(it["id"]); old = ref.get()
        if not old.exists: print(f"skip {it['id']}"); continue
        x = old.to_dict(); cards = x.get("cards") or []; drop = set(it.get("drop") or [])
        cards = [c for c in cards if not (c.get("id") in drop and c.get("by") == "auto" and not c.get("n"))]
        have = {(c.get("q") or "").strip() for c in cards}; add = 0
        for i, c in enumerate(it.get("cards") or []):
            q, a = (c.get("q") or "").strip(), (c.get("a") or "").strip()
            if not q or not a or q in have: continue
            t = c.get("t") if c.get("t") in ("qa", "cloze", "mcq") else "qa"
            card = dict(id=f"c{now:x}{i}", t=t, q=q, a=a, by="claude", n=0)
            for k in ("why", "src", "ctx"):
                if c.get(k): card[k] = str(c[k])
            if t == "mcq":
                opts = [str(o) for o in (c.get("opts") or [])]
                if len(opts) < 2 or not isinstance(c.get("ans"), int) or not 0 <= c["ans"] < len(opts): card["t"] = "qa"
                else: card["opts"], card["ans"] = opts, c["ans"]
            cards.append(card); have.add(q); add += 1
        x["cards"] = cards; x["ask"] = False; x["gen"] = dict(at=now, n=(x.get("gen") or {}).get("n", 0) + add)
        ref.set(x); n += 1; print(f"notes/{it['id']}: +{add} cards, dropped {len(drop)}")
    print(f"{n} notes updated")

def _plain(v):
    import base64 as b64
    if isinstance(v, dict): return {k: _plain(x) for k, x in v.items()}
    if isinstance(v, list): return [_plain(x) for x in v]
    if isinstance(v, bytes): return {"__bytes": b64.b64encode(v).decode()}
    if hasattr(v, "isoformat"): return {"__time": v.isoformat()}
    if hasattr(v, "latitude"): return {"__geo": [v.latitude, v.longitude]}
    if hasattr(v, "path") and hasattr(v, "id"): return {"__ref": v.path}
    return v

def _walk(col):
    out = {}
    for d in col.stream():
        x = {"data": _plain(d.to_dict())}
        sub = {c.id: _walk(c) for c in d.reference.collections()}
        if sub: x["sub"] = sub
        out[d.id] = x
    # documents that only hold subcollections
    for ref in col.list_documents():
        if ref.id not in out:
            sub = {c.id: _walk(c) for c in ref.collections()}
            if sub: out[ref.id] = {"sub": sub}
    return out

# speakaudio = recorded voice files (about 10 MB, tools/tts.py can make them again);
# private = the Google Calendar bridge address, which stays only in Firestore.
BACKUP_SKIP = {"speakaudio", "private"}

def backup(outdir):
    """Full copy of the user's HOME data: one JSON file per top-level collection, plus a manifest."""
    u = connect()
    os.makedirs(outdir, exist_ok=True)
    keep = set()
    counts = {}
    for c in u.collections():
        if c.id in BACKUP_SKIP:
            continue
        docs = _walk(c)
        name = c.id + ".json"
        keep.add(name)
        with open(os.path.join(outdir, name), "w", encoding="utf-8") as f:
            json.dump(docs, f, ensure_ascii=False, indent=1, sort_keys=True)
        counts[c.id] = len(docs)
    for f in os.listdir(outdir):  # a collection that no longer exists drops out of the backup
        if f.endswith(".json") and f != "manifest.json" and f not in keep:
            os.remove(os.path.join(outdir, f))
    with open(os.path.join(outdir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"at": dt.datetime.now(TZ).isoformat(timespec="seconds"), "collections": counts}, f, ensure_ascii=False, indent=1, sort_keys=True)
    print(json.dumps(counts, ensure_ascii=False))

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["dump"]:
        dump(a[1] if len(a) > 1 else None)
    elif a[:1] == ["write"] and len(a) == 3:
        write(a[1], a[2])
    elif a[:1] == ["toeic-dump"]:
        toeic_dump(a[1] if len(a) > 1 else None)
    elif a[:1] == ["toeic-write"] and len(a) == 2:
        toeic_write(a[1])
    elif a[:1] == ["speak-audio-todo"]:
        speak_audio_todo("--all" in a)
    elif a[:1] == ["speak-audio-write"] and len(a) == 2:
        speak_audio_write(a[1])
    elif a[:1] == ["speak-dump"]:
        speak_dump(a[1] if len(a) > 1 else None)
    elif a[:1] == ["speak-write"] and len(a) == 2:
        speak_write(a[1])
    elif a[:1] == ["write-dump"]:
        write_dump()
    elif a[:1] == ["write-fb"] and len(a) == 2:
        write_fb(a[1])
    elif a[:1] == ["radar-dump"]:
        radar_dump()
    elif a[:1] == ["radar-write"] and len(a) == 2:
        radar_write(a[1])
    elif a[:1] == ["news-dump"]:
        news_dump()
    elif a[:1] == ["news-write"] and len(a) == 2:
        news_write(a[1])
    elif a[:1] == ["notes-dump"]:
        notes_dump()
    elif a[:1] == ["notes-write"] and len(a) == 2:
        notes_write(a[1])
    elif a[:1] == ["backup"] and len(a) == 2:
        backup(a[1])
    else:
        sys.exit(__doc__)
