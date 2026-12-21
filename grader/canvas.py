#!/usr/bin/env python3
"""Canvas helper for the Physics For All grader. Uses only the Python standard library.

  python3 grader/canvas.py setup                    list your courses and their sections (to fill in settings.json)
  python3 grader/canvas.py create FILE.json         create a Canvas assignment from an assignment file
  python3 grader/canvas.py list                     show the assignments this script has created
  python3 grader/canvas.py download [QUIZ_ID]       download work for periods whose due time has passed
        [--now] [--period NAME]                     --now: download right away, even before the due time
  python3 grader/canvas.py now                      Grade now: choose an assignment and period, download right away
  python3 grader/canvas.py return RETURNS.csv       post marked-up PDFs as comments and set Complete/Incomplete or quiz scores
  python3 grader/canvas.py release [QUIZ_ID]        send a paper quiz's marked-up PDFs and standards to Canvas (scores go right away)
  python3 grader/canvas.py hold [QUIZ_ID]           undo a release that hasn't been sent yet
  python3 grader/canvas.py roadmap [UNIT]           start a unit: put all its standards in the Standards group
  python3 grader/canvas.py habits [FILE]            score the habit standards (HL1 on-time work, HL2 weekly notes) from
                                                    Canvas over the last 4 weeks; post them; write tracker rows to FILE
  python3 grader/canvas.py roster [FILE]            save each student's name, Canvas ID and period (for scanned quizzes)
  python3 grader/canvas.py standards [--method M] [--decay W]
                                                    post current standard scores to the Standards group, using the
                                                    method chosen in the Tracker app (the Mac job passes it in)

Reads canvas_url, canvas_token, canvas_course_id and canvas_sections from settings.json (never commit it).
Keeps its own record in canvas_state.json next to this script (also git-ignored).
Times in assignment files are local school time (America/Los_Angeles unless settings.json says otherwise).
"""
import csv, json, mimetypes, os, re, sys, uuid, urllib.parse, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
STATE = HERE / "canvas_state.json"
SUBMISSIONS = HERE.parent / "submissions"


# ---------- settings and state ----------
def load_settings(need_course=True):
    p = HERE / "settings.json"
    if not p.exists():
        sys.exit(f"Missing {p}. Copy settings.example.json to settings.json and fill it in.")
    s = json.loads(p.read_text())
    for k in ["canvas_url", "canvas_token"] + (["canvas_course_id", "canvas_sections"] if need_course else []):
        v = s.get(k)
        if not v or (isinstance(v, str) and v.startswith("PASTE")):
            sys.exit(f"settings.json: fill in {k}." + ("  Run: python3 grader/canvas.py setup" if k.startswith("canvas_course") or k == "canvas_sections" else ""))
    s["canvas_url"] = s["canvas_url"].rstrip("/")
    if need_course:
        for name, sec in s["canvas_sections"].items():
            if not str(sec).isdigit():
                sys.exit(f'settings.json: canvas_sections "{name}" needs its section number. Run: python3 grader/canvas.py setup')
        if not str(s["canvas_course_id"]).isdigit():
            sys.exit("settings.json: canvas_course_id needs your course number. Run: python3 grader/canvas.py setup")
    return s


def load_state():
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"assignments": {}, "submissions": {}}


def save_state(st):
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(st, indent=2))
    tmp.replace(STATE)


# ---------- HTTP ----------
class Canvas:
    def __init__(self, s):
        self.base = s["canvas_url"] + "/api/v1"
        self.token = s["canvas_token"]

    def _req(self, method, url, data=None, headers=None, auth=True):
        if not url.startswith("http"):
            url = self.base + url
        req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
        if auth:
            # unredirected: never forward the Canvas token to file storage after a redirect
            req.add_unredirected_header("Authorization", "Bearer " + self.token)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read(), r.headers, r.status
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code == 401:
                sys.exit("Canvas refused the token (401). Check canvas_token in settings.json, or make a new token.")
            if e.code == 403:
                sys.exit(f"Canvas says you don't have permission (403) for {method} {url}. {body}")
            if e.code == 404:
                sys.exit(f"Canvas couldn't find {url} (404). Check canvas_course_id and canvas_sections in settings.json.")
            sys.exit(f"Canvas error {e.code} for {method} {url}: {body}")
        except urllib.error.URLError as e:
            sys.exit(f"Couldn't reach Canvas ({e.reason}). Check canvas_url and your internet connection.")
        except (TimeoutError, OSError) as e:  # a slow or dropped connection; the next run tries again
            sys.exit(f"Canvas didn't answer in time ({e.__class__.__name__}). It will try again on the next run.")

    def get(self, path, params=None):
        """GET that follows Canvas pagination and returns a list (or a single object)."""
        url = path + ("?" + urllib.parse.urlencode(params, doseq=True) if params else "")
        out, single = [], None
        while url:
            body, headers, _ = self._req("GET", url)
            data = json.loads(body or b"null")
            if isinstance(data, list):
                out.extend(data)
            else:
                single = data
                break
            url = None
            for part in (headers.get("Link") or "").split(","):
                if 'rel="next"' in part:
                    url = part[part.find("<") + 1:part.find(">")]
        return single if single is not None else out

    def send(self, method, path, payload=None, form=None):
        if form is not None:
            data, ctype = urllib.parse.urlencode(form, doseq=True).encode(), "application/x-www-form-urlencoded"
        else:
            data, ctype = json.dumps(payload or {}).encode(), "application/json"
        body, _, _ = self._req(method, path, data=data, headers={"Content-Type": ctype})
        return json.loads(body or b"null")

    def download(self, url, dest):
        body, _, _ = self._req("GET", url)
        dest.write_bytes(body)

    def upload_comment_file(self, course, assignment, user, path):
        """Canvas 3-step upload for a submission-comment attachment. Returns the file id."""
        path = Path(path)
        ctype = mimetypes.guess_type(path.name)[0] or "application/pdf"
        step1 = self.send("POST", f"/courses/{course}/assignments/{assignment}/submissions/{user}/comments/files",
                          form={"name": path.name, "size": path.stat().st_size, "content_type": ctype})
        boundary = "----pfa" + uuid.uuid4().hex
        parts = []
        for k, v in (step1.get("upload_params") or {}).items():
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\n'
                     f"Content-Type: {ctype}\r\n\r\n".encode() + path.read_bytes() + b"\r\n")
        parts.append(f"--{boundary}--\r\n".encode())
        # the upload URL carries its own permission; don't send the Canvas token there
        req = urllib.request.Request(step1["upload_url"], data=b"".join(parts), method="POST",
                                     headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})

        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None
        opener = urllib.request.build_opener(NoRedirect)
        try:
            r = opener.open(req, timeout=120)
            status, headers, body = r.status, r.headers, r.read()
        except urllib.error.HTTPError as e:
            status, headers, body = e.code, e.headers, e.read()
        if status in (301, 302, 303, 307, 308):
            confirm, _, _ = self._req("GET", headers["Location"])
            return json.loads(confirm)["id"]
        if status in (200, 201):
            data = json.loads(body)
            if "id" in data:
                return data["id"]
            if data.get("location"):
                confirm, _, _ = self._req("GET", data["location"])
                return json.loads(confirm)["id"]
        sys.exit(f"Canvas file upload failed ({status}) for {path.name}: {body[:200]!r}")


# ---------- times ----------
def to_utc(text, tz_name):
    """'2027-01-12 08:00' (school time) -> '2027-01-12T16:00:00Z'."""
    from zoneinfo import ZoneInfo
    text = text.strip().replace("T", " ")
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %I:%M %p", "%Y-%m-%d %I:%M%p", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(text.upper() if "M" in text.upper()[-2:] else text, fmt)
            break
        except ValueError:
            continue
    else:
        sys.exit(f'Couldn\'t read the time "{text}". Use the form 2027-01-12 08:00 (24-hour) or 2027-01-12 8:00 AM.')
    if fmt == "%Y-%m-%d":
        dt = dt.replace(hour=23, minute=59)
    return dt.replace(tzinfo=ZoneInfo(tz_name)).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def local(iso, tz_name):
    if not iso:
        return "—"
    from zoneinfo import ZoneInfo
    dt = datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).astimezone(ZoneInfo(tz_name))
    return dt.strftime("%a %b %-d, %-I:%M %p")


# ---------- commands ----------
def cmd_setup(s):
    cv = Canvas(s)
    courses = cv.get("/courses", {"enrollment_type": "teacher", "state[]": ["available", "unpublished"], "per_page": 100})
    if not courses:
        print("Canvas lists no courses where you're a teacher.")
        return
    for c in courses:
        print(f'\n{c.get("name")}   canvas_course_id: {c["id"]}')
        for sec in cv.get(f'/courses/{c["id"]}/sections', {"per_page": 100}):
            print(f'    section "{sec["name"]}": {sec["id"]}')
    print('\nIn settings.json, set canvas_course_id to your physics course, and canvas_sections to\n'
          'a short name for each period with its section number, for example:\n'
          '  "canvas_sections": {"1st Period": 12345, "3rd Period": 12346}')


def cmd_create(s, file):
    spec = json.loads(Path(file).read_text())
    tz = s.get("timezone", "America/Los_Angeles")
    st = load_state()
    qid = spec.get("quiz_id") or sys.exit("The assignment file needs a quiz_id (the generator's quiz ID, for example U8-P1).")
    if qid in st["assignments"]:
        a = st["assignments"][qid]
        sys.exit(f'{qid} already has a Canvas assignment (id {a["assignment_id"]}, "{a["title"]}"). '
                 f'Change it in Canvas, or use a new quiz_id.')
    cv = Canvas(s)
    sections = s["canvas_sections"]
    test_id = None
    if spec.get("test_student"):
        # only Canvas's Test Student (Student View) can see it, so it's safe to publish
        enr = cv.get(f'/courses/{s["canvas_course_id"]}/enrollments', {"type[]": "StudentViewEnrollment", "per_page": 100})
        if not enr:
            sys.exit("This course has no Test Student yet. In Canvas, open the course, click Student View once, "
                     "then Leave Student View, and run this again.")
        test_id = enr[0]["user_id"]
        periods = {"Test Student": spec["test_student"]}
    else:
        periods = spec.get("periods") or sys.exit("The assignment file needs periods, each with its dates.")
    overrides, summary = [], []
    for name, p in periods.items():
        if test_id:
            o = {"student_ids": [test_id], "title": "Test Student"}
        elif name not in sections:
            sys.exit(f'"{name}" isn\'t in canvas_sections in settings.json (you have: {", ".join(sections)}).')
        else:
            o = {"course_section_id": sections[name]}
        for key, field in (("available_from", "unlock_at"), ("due", "due_at"), ("available_until", "lock_at")):
            if p.get(key):
                o[field] = to_utc(p[key], tz)
        if not o.get("due_at"):
            sys.exit(f'{name} needs a "due" time.')
        if o.get("unlock_at") and o["unlock_at"] > o["due_at"]:
            sys.exit(f"{name}: available_from is after the due time.")
        if o.get("lock_at") and o["lock_at"] < o["due_at"]:
            sys.exit(f"{name}: available_until is before the due time.")
        overrides.append(o)
        summary.append((name, o))
    title = spec.get("title") or qid
    desc = spec.get("instructions") or (
        "<p>Upload your completed worksheet as one PDF (or photos of every page, in order). "
        "Make sure the QR code in the corner of each page is in the picture.</p>"
        "<p>You'll get your marked-up worksheet back as a comment on your submission.</p>")
    is_quiz = spec.get("type") == "quiz"
    if is_quiz:
        # a paper quiz: nothing to upload; graded by points (scaled to the Canvas total)
        desc = spec.get("instructions") or "<p>Paper quiz, taken in class. Your marked-up quiz will appear as a comment here.</p>"
        payload = {"assignment": {
            "name": title,
            "description": desc + f'<p style="color:#888;font-size:small">Quiz {qid}</p>',
            "submission_types": ["on_paper"],
            "grading_type": "points",
            "points_possible": spec.get("points", s.get("canvas_quiz_points", 20)),
            "only_visible_to_overrides": True,
            "assignment_overrides": overrides,
            "published": bool(spec.get("publish", False)),
        }}
    else:
        payload = {"assignment": {
            "name": title,
            "description": desc + f'<p style="color:#888;font-size:small">Worksheet set {qid}</p>',
            "submission_types": ["online_upload"],
            "allowed_extensions": spec.get("allowed_extensions", ["pdf", "jpg", "jpeg", "png", "heic"]),
            "grading_type": "pass_fail",
            "points_possible": spec.get("points", s.get("canvas_points", 5)),
            "only_visible_to_overrides": True,
            "assignment_overrides": overrides,
            "published": bool(spec.get("publish", False)),
        }}
    group = spec.get("assignment_group") or (s.get("canvas_quiz_group") if is_quiz else None) or s.get("canvas_assignment_group")
    if group:
        groups = cv.get(f'/courses/{s["canvas_course_id"]}/assignment_groups', {"per_page": 100})
        match = [g for g in groups if g["name"].strip().lower() == group.strip().lower()]
        if not match:
            sys.exit(f'No assignment group named "{group}" in this course. Groups: ' + ", ".join(g["name"] for g in groups))
        payload["assignment"]["assignment_group_id"] = match[0]["id"]
    a = cv.send("POST", f'/courses/{s["canvas_course_id"]}/assignments', payload)
    st["assignments"][qid] = {"assignment_id": a["id"], "course_id": s["canvas_course_id"], "title": title,
                              "periods": ({} if test_id else {n: sections[n] for n in periods}),
                              **({"test_student_id": test_id} if test_id else {}), "created": datetime.now().isoformat(timespec="seconds"),
                              "lock_at": max((o.get("lock_at") or o["due_at"]) for o in overrides), "open": not is_quiz,
                              **({"type": "quiz", "points": payload["assignment"]["points_possible"]} if is_quiz else {})}
    save_state(st)
    print(f'Created "{title}" ({qid}) in Canvas — {"published" if payload["assignment"]["published"] else "NOT published yet"}.')
    for name, o in summary:
        print(f'  {name}: available {local(o.get("unlock_at"), tz)} → due {local(o["due_at"], tz)}'
              f' → closes {local(o.get("lock_at"), tz)}')
    if a.get("html_url"):
        web = s.get("canvas_web_url", "").rstrip("/")
        link = a["html_url"]
        if web:
            link = re.sub(r"^https?://[^/]+", web, link)
        print("  " + link)
    if not payload["assignment"]["published"]:
        print("Check it in Canvas, then click Publish.")


def cmd_list(s):
    st, tz = load_state(), s.get("timezone", "America/Los_Angeles")
    if not st["assignments"]:
        print("No assignments yet. Make one with: python3 grader/canvas.py create FILE.json")
    for qid, a in st["assignments"].items():
        n = sum(1 for k in st["submissions"] if k.startswith(f'{a["assignment_id"]}:'))
        print(f'{qid}: "{a["title"]}" (Canvas id {a["assignment_id"]}), periods {", ".join(a["periods"])}, '
              f'closes {local(a.get("lock_at"), tz)}, {n} submissions seen, {"open" if a.get("open", True) else "finished"}'
              + (", PDFs released" if a.get("released") else ", PDFs waiting for release" if a.get("type") == "quiz" else ""))


def safe(text):
    return re.sub(r"[^A-Za-z0-9._-]+", "", text.replace(" ", "")) or "file"


def assignment_status(cv, st, a, test_period="Test"):
    """Live from Canvas: each student's period, each period's due time, and the submissions not yet downloaded."""
    course, aid = a["course_id"], a["assignment_id"]
    period_of, due_of = {}, {}
    sec_name = {int(sec): name for name, sec in a["periods"].items()}
    for name, sec in a["periods"].items():
        for e in cv.get(f"/sections/{sec}/enrollments", {"type[]": "StudentEnrollment", "per_page": 100}):
            period_of[e["user_id"]] = name
    if a.get("test_student_id"):
        # the tracker only accepts the teacher's own sections, so the Test Student is filed under the first one
        period_of[a["test_student_id"]] = test_period
    # due times come from Canvas each time, so a due date changed in Canvas is followed
    for o in cv.get(f"/courses/{course}/assignments/{aid}/overrides", {"per_page": 100}):
        if o.get("course_section_id") and int(o["course_section_id"]) in sec_name:
            due_of[sec_name[int(o["course_section_id"])]] = o.get("due_at")
        elif o.get("student_ids") and a.get("test_student_id") in o["student_ids"]:
            due_of[test_period] = o.get("due_at")
    subs = cv.get(f"/courses/{course}/assignments/{aid}/submissions", {"include[]": "user", "per_page": 100})
    waiting = []
    for sub in subs:
        if not sub.get("attachments") or sub.get("workflow_state") == "unsubmitted":
            continue
        seen = st["submissions"].get(f'{aid}:{sub["user_id"]}', {})
        if seen.get("downloaded_attempt") == sub.get("attempt"):
            continue
        waiting.append(sub)
    return period_of, due_of, waiting


def cmd_download(s, only=None, now_mode=False, period=None):
    """Download new submissions (or new attempts) and write a manifest for the grader.
    Normally a period's work is downloaded only after that period's due time; now_mode downloads it right away."""
    st, cv, tz = load_state(), Canvas(s), s.get("timezone", "America/Los_Angeles")
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    total = 0
    for qid, a in st["assignments"].items():
        if only and qid != only:
            continue
        if not only and not a.get("open", True):
            continue
        course, aid = a["course_id"], a["assignment_id"]
        period_of, due_of, waiting = assignment_status(cv, st, a, next(iter(s["canvas_sections"]), "Test"))
        new, held = [], 0
        for sub in waiting:
            per = period_of.get(sub["user_id"], "")
            if period and per.lower() != period.lower():
                continue
            due = due_of.get(per)
            if not now_mode and (not due or now < due):
                held += 1  # not due yet for this period; graded after the due time, or with Grade now
                continue
            new.append(sub)
        if not new:
            # an assignment is finished once every period has closed and nothing new came in
            if a.get("lock_at") and a["lock_at"] < now and not only and not held:
                a["open"] = False
            continue
        stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
        folder, n = SUBMISSIONS / qid / stamp, 2
        while folder.exists():  # never add to an earlier batch, even one from the same minute
            folder, n = SUBMISSIONS / qid / f"{stamp}_{n}", n + 1
        folder.mkdir(parents=True)
        rows = []
        for sub in new:
            u = sub.get("user") or {}
            uid, login = sub["user_id"], safe((u.get("sortable_name") or u.get("name") or "student").lower())
            files = []
            for i, att in enumerate(sub["attachments"], 1):
                # same pattern as Canvas's own bulk download: name_userid_submissionid_file
                dest = folder / f'{login}_{uid}_{sub["id"]}_{i}_{safe(att.get("filename") or att.get("display_name") or "page")}'
                cv.download(att["url"], dest)
                files.append(dest.name)
            prior = st["submissions"].get(f"{aid}:{uid}", {})
            rows.append({"canvas_user_id": uid, "student_name": u.get("name", ""), "sortable_name": u.get("sortable_name", ""),
                         "period": period_of.get(uid, ""), "submission_id": sub["id"], "attempt": sub.get("attempt"),
                         "submitted_at": sub.get("submitted_at") or "", "late": bool(sub.get("late")),
                         "regrade": bool(prior.get("returned_attempt")), "files": ";".join(files)})
            st["submissions"][f"{aid}:{uid}"] = {**prior, "downloaded_attempt": sub.get("attempt"), "folder": str(folder)}
        with open(folder / "manifest.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0]))
            w.writeheader()
            w.writerows(rows)
        save_state(st)
        total += len(rows)
        print(f'{qid}: downloaded {len(rows)} new submission(s) to {folder.relative_to(HERE.parent)}')
    save_state(st)
    if not total:
        print("No new submissions.")


def cmd_now(s):
    """Teacher's 'Grade now': pick an open assignment and period, and download its work right away."""
    st, cv, tz = load_state(), Canvas(s), s.get("timezone", "America/Los_Angeles")
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    open_ones = [(q, a) for q, a in st["assignments"].items() if a.get("open", True)]
    if not open_ones:
        print("No open assignments.")
        return
    print("Open assignments:\n")
    info = []
    for n, (qid, a) in enumerate(open_ones, 1):
        period_of, due_of, waiting = assignment_status(cv, st, a, next(iter(s["canvas_sections"]), "Test"))
        counts = {}
        for sub in waiting:
            per = period_of.get(sub["user_id"], "?")
            counts[per] = counts.get(per, 0) + 1
        info.append((qid, a, due_of))
        print(f'  {n}. {a["title"]} ({qid})')
        for per, due in sorted(due_of.items()):
            when = local(due, tz) + (" (past)" if due and due < now else "")
            print(f'       {per}: due {when}, {counts.get(per, 0)} new submission(s) waiting')
    pick = input("\nWhich assignment? Type its number (or press Return to cancel): ").strip()
    if not pick.isdigit() or not 1 <= int(pick) <= len(info):
        print("Cancelled.")
        return
    qid, a, due_of = info[int(pick) - 1]
    periods = sorted(due_of)
    if len(periods) > 1:
        names = ", ".join(f"{i}. {p}" for i, p in enumerate(periods, 1))
        which = input(f"Which period? {names}, or press Return for all: ").strip()
        period = periods[int(which) - 1] if which.isdigit() and 1 <= int(which) <= len(periods) else None
    else:
        period = None
    cmd_download(s, qid, now_mode=True, period=period)


def cmd_roster(s, dest=None):
    """Write each student's name, Canvas ID and period, so scanned quizzes can be matched to Canvas students."""
    cv = Canvas(s)
    dest = Path(dest) if dest else HERE.parent / "rosters" / "canvas-roster.csv"
    dest.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    for name, sec in s["canvas_sections"].items():
        for e in cv.get(f"/sections/{sec}/enrollments", {"type[]": "StudentEnrollment", "include[]": "user", "per_page": 100}):
            u = e.get("user") or {}
            rows.append({"student_name": u.get("name", ""), "sortable_name": u.get("sortable_name", ""),
                         "canvas_user_id": e["user_id"], "period": name})
    with open(dest, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["student_name", "sortable_name", "canvas_user_id", "period"])
        w.writeheader()
        w.writerows(rows)
    print(f"Roster: {len(rows)} students in {len(s['canvas_sections'])} period(s).")
    return dest


def standards_text():
    p = HERE.parent / "standards" / "standards.csv"
    out = {}
    if p.exists():
        for r in csv.DictReader(open(p, newline="", encoding="utf-8")):
            out[r["code"]] = r["standard"]
    return out


# Score methods: the same rules as the Tracker app (tracker/App.html). Scores are oldest first.
def _avg(s):
    return sum(s) / len(s)


def _trend(s):
    # Marzano's power law: fit score = a*n^b through the scores in order and read it at the latest one
    if len(s) < 3:
        return _avg(s)
    import math
    n = len(s)
    xs = [math.log(i + 1) for i in range(n)]
    ys = [math.log(v) for v in s]
    sx, sy = sum(xs), sum(ys)
    sxx, sxy = sum(x * x for x in xs), sum(x * y for x, y in zip(xs, ys))
    b = (n * sxy - sx * sy) / (n * sxx - sx * sx)
    a = (sy - b * sx) / n
    return min(10.0, max(5.0, math.exp(a + b * math.log(n))))


def _median(s):
    t = sorted(s)
    m = len(t) // 2
    return t[m] if len(t) % 2 else (t[m - 1] + t[m]) / 2


def _decay(s, w):
    d = s[0]
    for x in s[1:]:
        d = w * x + (1 - w) * d
    return d


METHODS = {
    "recent": lambda s, w: s[-1],
    "average": lambda s, w: _avg(s),
    "decay": _decay,
    "high2": lambda s, w: max(s[-2:]),
    "avg3": lambda s, w: _avg(s[-3:]),
    "trend": lambda s, w: _trend(s),
    "median": lambda s, w: _median(s),
}
METHOD_NAMES = {"recent": "most recent", "average": "average", "decay": "decaying average", "high2": "highest of last 2",
                "avg3": "average of last 3", "trend": "trend line", "median": "median"}


def standards_info():
    """The master standards list and skills list (standards/standards.csv and skills.csv in the repo)."""
    root = HERE.parent / "standards"
    stds, skills = {}, []
    if (root / "standards.csv").exists():
        for r in csv.DictReader(open(root / "standards.csv", newline="", encoding="utf-8")):
            stds[r["code"].strip()] = r
    if (root / "skills.csv").exists():
        skills = list(csv.DictReader(open(root / "skills.csv", newline="", encoding="utf-8")))
    return stds, skills


def is_habit(code, stds):
    return stds.get(code, {}).get("unit_type", "").strip().lower() == "habit"


def standard_page(code, stds, skills, window_days=28):
    """The Canvas assignment's name and description for one standard: the standard, and what it looks like (its skills)."""
    r = stds.get(code, {})
    name = f"{code}: {r.get('standard', '')}".strip().rstrip(":")[:250]
    if is_habit(code, stds):
        return name, (f"<p><b>{code}</b>: {r.get('standard', '')}</p>"
                      f"<p>Your score is the share of this work you turned in on time over the last {window_days // 7} weeks: "
                      "95% or more is 10, 85% or more is 8, 70% or more is 6, and below that is 5. "
                      "Because it looks only at recent weeks, it goes up quickly when your habits improve. "
                      "It updates every day and doesn't count toward your grade.</p>")
    looks = [k["description"] for k in skills if k["standard"].strip() == code and k.get("description")]
    desc = (f"<p><b>{code}</b>: {r.get('standard', '')}</p>"
            + ("<p>What it looks like:</p><ul>" + "".join(f"<li>{x}</li>" for x in looks) + "</ul>" if looks else "")
            + "<p>Your score here is your current level on this standard from your quizzes: 10 good, 8 developing, "
              "6 beginning, 5 not yet. It updates after each quiz and doesn't count toward your grade.</p>")
    return name, desc


def ensure_standard_assignments(s, cv, st, codes):
    """Make sure each standard has its Canvas assignment in the Standards group, and that its name and
    description match the master standards list (so reworded standards update in Canvas too)."""
    course = s["canvas_course_id"]
    st.setdefault("standards", {})
    meta = st.setdefault("standards_meta", {})
    stds, skills = standards_info()
    regular = {str(x).lower() for x in s.get("canvas_regular_sections", [])}
    group_id, made = None, []
    for pos, code in enumerate(codes, 1):
        name, desc = standard_page(code, stds, skills, int(s.get("habits_window_days", 28)))
        honors_only = stds.get(code, {}).get("level", "").strip().lower() == "honors"
        if code not in st["standards"]:
            if group_id is None:
                gname = s.get("canvas_standards_group", "Standards")
                groups = cv.get(f"/courses/{course}/assignment_groups", {"per_page": 100})
                match = [g for g in groups if g["name"].strip().lower() == gname.lower()]
                if not match:
                    sys.exit(f'No assignment group named "{gname}" in this course. Groups: ' + ", ".join(g["name"] for g in groups))
                group_id = match[0]["id"]
            body = {"name": name, "description": desc, "submission_types": ["none"], "grading_type": "points",
                    "points_possible": 10, "assignment_group_id": group_id, "omit_from_final_grade": True,
                    "published": True, "position": pos}
            if honors_only and regular:
                # an Honors-only standard is shown only to the Honors periods
                body["only_visible_to_overrides"] = True
                body["assignment_overrides"] = [{"course_section_id": sec} for n, sec in s["canvas_sections"].items()
                                                if n.lower() not in regular]
            a = cv.send("POST", f"/courses/{course}/assignments", {"assignment": body})
            st["standards"][code] = a["id"]
            meta[code] = [name, desc]
            save_state(st)
            made.append(code)
        elif meta.get(code) != [name, desc]:
            cv.send("PUT", f'/courses/{course}/assignments/{st["standards"][code]}', {"assignment": {"name": name, "description": desc}})
            meta[code] = [name, desc]
            save_state(st)
            print(f"Standards: updated the wording of {code} in Canvas.")
    if made:
        print("Standards: created Canvas assignments for " + ", ".join(made) + ".")
    return made


def cmd_roadmap(s, unit=None):
    """Start a unit: create the Standards assignment for every standard in the unit, before any quiz,
    so students see the unit's road map. Scores fill in as quizzes are released."""
    stds, skills = standards_info()
    units = sorted({k["unit"] for k in skills if k.get("unit") and k["unit"] != "All units"})
    if not unit:
        if not units:
            sys.exit("No units in standards/skills.csv yet.")
        for n, u in enumerate(units, 1):
            print(f"  {n}. {u}")
        pick = input("\nWhich unit is starting? Type its number (or press Return to cancel): ").strip()
        if not pick.isdigit() or not 1 <= int(pick) <= len(units):
            sys.exit("Cancelled.")
        unit = units[int(pick) - 1]
    match = [u for u in units if u.lower() == unit.lower() or u.split(". ", 1)[-1].lower() == unit.lower()]
    if not match:
        sys.exit(f'No unit "{unit}". Units: ' + ", ".join(units))
    unit = match[0]
    order = list(stds)
    codes = {k["standard"].strip() for k in skills if k.get("unit") in (unit, "All units")}
    if s.get("habits_enabled"):
        codes |= {c for c in stds if is_habit(c, stds)}  # habits are part of every unit's road map once they're turned on
    codes = [c for c in order if c in codes and stds[c].get("status", "active").strip().lower() != "retired"]
    st, cv = load_state(), Canvas(s)
    made = ensure_standard_assignments(s, cv, st, codes)
    print(f"{unit}: {len(codes)} standards ({', '.join(codes)}). " +
          (f"{len(made)} new in Canvas; the rest were already there." if made else "All were already in Canvas."))


def cmd_standards(s, method=None, decay=None):
    """Post each student's current score on each standard to one Canvas assignment per standard (Standards group).
    Current = the score method chosen in the Tracker app (default: decaying average, newest score 65%), over the
    student's quiz (assessment) scores, from the batches this Mac has already returned to Canvas.
    These assignments are set to not count toward the final grade."""
    st, cv = load_state(), Canvas(s)
    course = s["canvas_course_id"]
    method = method or s.get("canvas_standards_method", "decay")
    if method not in METHODS:
        sys.exit(f'Unknown score method "{method}". Use one of: {", ".join(METHODS)}.')
    w = float(decay if decay is not None else s.get("canvas_decay_weight", 0.65))
    by_entry = {}  # entry_id -> (order, uid, standard, score); a later correction replaces an earlier row
    for f in sorted(SUBMISSIONS.glob("*/*/*tracker entries.csv")):
        if not (f.parent / "sent.txt").exists():
            continue
        for r in csv.DictReader(open(f, newline="", encoding="utf-8-sig")):
            if r.get("type", "").strip().lower() == "practice" or r.get("status", "").strip().lower() not in ("scored", "correction"):
                continue
            try:
                uid, score = int(r["canvas_user_id"]), float(r["score"])
            except (ValueError, KeyError):
                continue
            order = (r.get("assignment_date", ""), r.get("graded_on", ""), str(f.parent))
            eid = r.get("entry_id") or f"{uid}|{r['standard']}|{order}"
            if eid not in by_entry or order >= by_entry[eid][0]:
                by_entry[eid] = (order, uid, r["standard"].strip(), score)
    series = {}
    for order, uid, std, score in sorted(by_entry.values()):
        series.setdefault((uid, std), []).append(score)
    latest = {k: (None, round(METHODS[method](v, w), 1)) for k, v in series.items()}
    st.setdefault("standards", {})
    # keep every Standards assignment's wording in step with the master list (reworded standards update in Canvas)
    stds, _ = standards_info()
    known = [c for c in stds if c in st["standards"] or c in {k[1] for k in latest}]
    known += [c for c in sorted({k[1] for k in latest} | set(st["standards"])) if c not in known]
    if known:
        ensure_standard_assignments(s, cv, st, known)
    if not latest:
        print("Standards: no quiz scores yet.")
        return
    posted = st.setdefault("standards_posted", {})
    changed_total = 0
    for code in sorted({k[1] for k in latest}):
        aid = st["standards"][code]
        grades = {}
        for (uid, c), (_, score) in latest.items():
            if c == code and posted.get(f"{code}:{uid}") != score:
                grades[f"grade_data[{uid}][posted_grade]"] = f"{score:g}"
        if grades:
            cv.send("POST", f"/courses/{course}/assignments/{aid}/submissions/update_grades", form=grades)
            for kname in grades:
                uid = kname.split("[")[1].rstrip("]")
                posted[f"{code}:{uid}"] = float(grades[kname])
            save_state(st)
            changed_total += len(grades)
    label = METHOD_NAMES[method] + (f" ({round(w * 100)}% newest)" if method == "decay" else "")
    print(f"Standards: updated {changed_total} score(s) in Canvas ({label})." if changed_total else "Standards: Canvas is up to date.")


def habit_score(pct):
    return 10 if pct >= 95 else 8 if pct >= 85 else 6 if pct >= 70 else 5


def cmd_habits(s, out_csv=None):
    """Habit standards, scored from Canvas over a recent window (default 28 days), report-only:
    HL1 = share of practice/homework (the worksheets group) turned in on time; HL2 = the same for weekly notes
    assignments (titles containing "Notes", or habits_notes_match). Posts to the Standards group and writes
    tracker rows (one per student, habit and week; a changed score that week is sent as a correction)."""
    st, cv = load_state(), Canvas(s)
    course = s["canvas_course_id"]
    days = int(s.get("habits_window_days", 28))
    match = s.get("habits_notes_match", "Notes").lower()
    work_group = s.get("canvas_assignment_group", "Homework/Classwork").lower()
    stds, skills = standards_info()
    habit_codes = [c for c in stds if is_habit(c, stds) and stds[c].get("status", "active") != "retired"]
    if not habit_codes:
        print("Habits: no habit standards in the master list.")
        return
    now = datetime.now(timezone.utc)
    start = (now - __import__("datetime").timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    # never reach back before the semester's habits start date (habits_start_date, school time)
    start_limited = False
    if s.get("habits_start_date"):
        semester = to_utc(s["habits_start_date"] + " 00:00", s.get("timezone", "America/Los_Angeles"))
        start_limited = semester > start
        start = max(start, semester)
    nows = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    groups = {g["id"]: g["name"].strip().lower() for g in cv.get(f"/courses/{course}/assignment_groups", {"per_page": 100})}
    kinds = {}
    for a in cv.get(f"/courses/{course}/assignments", {"per_page": 100}):
        if not a.get("published"):
            continue
        if match and match in a.get("name", "").lower():
            kinds[a["id"]] = "HL2"
        elif groups.get(a.get("assignment_group_id")) == work_group:
            kinds[a["id"]] = "HL1"
    tally = {}  # (uid, code) -> [on time, counted]
    for aid, code in kinds.items():
        if code not in habit_codes:
            continue
        for sub in cv.get(f"/courses/{course}/assignments/{aid}/submissions", {"per_page": 100}):
            due = sub.get("cached_due_date")
            if not due or due > nows or due < start or sub.get("excused"):
                continue  # not due yet, outside the window, or excused
            t = tally.setdefault((sub["user_id"], code), [0, 0])
            t[1] += 1
            if sub.get("submitted_at") and not sub.get("late"):
                t[0] += 1
    names = {}
    for pname, sec in s["canvas_sections"].items():
        for e in cv.get(f"/sections/{sec}/enrollments", {"type[]": "StudentEnrollment", "include[]": "user", "per_page": 100}):
            names[e["user_id"]] = ((e.get("user") or {}).get("name", ""), re.sub(r"\s*period\s*$", "", pname, flags=re.I))
    scores = {k: (habit_score(100 * v[0] / v[1]), v) for k, v in tally.items() if v[1] and k[0] in names}
    # Canvas: one report-only column per habit, in the Standards group
    ensure_standard_assignments(s, cv, st, habit_codes)
    posted = st.setdefault("standards_posted", {})
    changed = 0
    for code in habit_codes:
        grades = {f"grade_data[{uid}][posted_grade]": f"{sc:g}" for (uid, c), (sc, _) in scores.items()
                  if c == code and posted.get(f"{code}:{uid}") != sc}
        if grades:
            cv.send("POST", f'/courses/{course}/assignments/{st["standards"][code]}/submissions/update_grades', form=grades)
            for kname, v in grades.items():
                posted[f'{code}:{kname.split("[")[1].rstrip("]")}'] = float(v)
            changed += len(grades)
    save_state(st)
    # tracker rows: one per student, habit and week
    iso = now.isocalendar()
    week = f"{iso[0]}W{iso[1]:02d}"
    sent = st.setdefault("habits_sent", {})
    rows = []
    for (uid, code), (sc, (ok, n)) in sorted(scores.items()):
        eid = f"HAB-{week}-{uid}-{code}"
        if sent.get(eid) == sc:
            continue
        name, period = names[uid]
        rows.append({"entry_id": eid, "graded_on": now.strftime("%Y-%m-%d"), "assignment_date": now.strftime("%Y-%m-%d"),
                     "teacher": s.get("teacher_name", ""), "course": "Physics", "period": period, "assignment_id": f"HABITS-{week}",
                     "assignment_title": f"Habits, week {iso[1]}", "type": "habit", "student_name": name, "canvas_user_id": uid,
                     "code": "", "seat": "", "standard": code, "score": sc,
                     "level": "Good" if sc >= 9 else "Developing" if sc >= 7 else "Beginning" if sc >= 5.5 else "No understanding",
                     "questions_scored": n, "questions_skipped": n - ok,
                     "evidence": f"{ok} of {n} on time " + (f"since {s['habits_start_date']}" if start_limited else f"in the last {days} days"), "status": "correction" if eid in sent else "scored", "note": ""})
    if rows and out_csv:
        with open(out_csv, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0]))
            w.writeheader()
            w.writerows(rows)
    print(f"Habits: {len(scores)} score(s) from the last {days} days; {changed} updated in Canvas; {len(rows)} tracker row(s).")
    return rows


def cmd_return(s, file):
    """RETURNS.csv columns: quiz_id, canvas_user_id, attempt, pdf, comment, and complete (worksheets)
    or score and out_of (paper quizzes).
    Worksheets: the PDF comment and Complete/Incomplete go together.
    Paper quizzes: the score goes to Canvas right away; the marked-up PDF waits until the teacher
    releases the quiz (Release a quiz.command)."""
    st, cv = load_state(), Canvas(s)
    base = Path(file).resolve().parent
    rows = list(csv.DictReader(open(file, newline="", encoding="utf-8-sig")))
    need = {"quiz_id", "canvas_user_id", "pdf"}
    if rows and not (need <= set(rows[0]) and ({"complete"} <= set(rows[0]) or {"score", "out_of"} <= set(rows[0]))):
        sys.exit(f"{file} needs the columns: {', '.join(sorted(need))}, and either complete (worksheets) or score and out_of (quizzes), plus attempt and comment.")
    done = scored = skipped = 0
    held = set()
    for r in rows:
        qid = r["quiz_id"].strip()
        a = st["assignments"].get(qid) or sys.exit(f"{qid} isn't an assignment this script created.")
        aid, course, uid = a["assignment_id"], a["course_id"], int(r["canvas_user_id"])
        key = f"{aid}:{uid}"
        rec = st["submissions"].get(key, {})
        attempt = int(r["attempt"]) if r.get("attempt") else rec.get("downloaded_attempt")
        if rec.get("returned_attempt") == attempt:
            skipped += 1
            continue
        pdf = Path(r["pdf"]) if Path(r["pdf"]).is_absolute() else base / r["pdf"]
        if not pdf.exists():
            sys.exit(f"Can't find the marked-up PDF {pdf} (for Canvas user {uid}).")
        if a.get("type") == "quiz":
            # every student's percentage, scaled to the quiz's Canvas points (versions can carry different totals)
            earned, out_of = float(r["score"]), float(r["out_of"])
            if out_of <= 0 or earned < 0 or earned > out_of:
                sys.exit(f"Score {earned}/{out_of} for Canvas user {uid} doesn't make sense; nothing more was sent.")
            grade = f"{round(earned / out_of * a['points'], 1):g}"
            if rec.get("score_attempt") != attempt:
                cv.send("PUT", f"/courses/{course}/assignments/{aid}/submissions/{uid}", form={"submission[posted_grade]": grade})
                rec = {**rec, "score_attempt": attempt, "score_posted_at": datetime.now().isoformat(timespec="seconds")}
                st["submissions"][key] = rec
                save_state(st)
                scored += 1
            if not a.get("released"):
                held.add(qid)  # the PDF waits for the teacher's release
                continue
            form = {"submission[posted_grade]": grade}
            complete = None
        else:
            complete = r["complete"].strip().lower() in ("yes", "y", "true", "1", "complete")
            form = {"submission[posted_grade]": "complete" if complete else "incomplete"}
        form["comment[file_ids][]"] = [cv.upload_comment_file(course, aid, uid, pdf)]
        if r.get("comment", "").strip():
            form["comment[text_comment]"] = r["comment"].strip()
        if attempt and a.get("type") != "quiz":  # paper quizzes have no Canvas submission attempt
            form["comment[attempt]"] = attempt
        cv.send("PUT", f"/courses/{course}/assignments/{aid}/submissions/{uid}", form=form)
        st["submissions"][key] = {**rec, "returned_attempt": attempt,
                                  "returned_at": datetime.now().isoformat(timespec="seconds"),
                                  "complete": complete}
        save_state(st)
        done += 1
    parts = []
    if scored:
        parts.append(f"posted {scored} quiz score(s)")
    if done or not (scored or held):
        parts.append(f"returned {done} PDF(s)" + (f" ({skipped} already returned)" if skipped else ""))
    print("Canvas: " + "; ".join(parts) + ".")
    if held:
        for qid in sorted(held):
            print(f"Held {qid}: marked-up PDFs and standards wait until you release it (Release a quiz.command)")
        sys.exit(3)  # tells the Mac job to check again later

def main(argv):
    if not argv or argv[0] in ("-h", "--help", "help"):
        print(__doc__)
        return
    cmd = argv[0]
    if cmd == "setup":
        cmd_setup(load_settings(need_course=False))
    elif cmd == "create" and len(argv) == 2:
        cmd_create(load_settings(), argv[1])
    elif cmd == "list":
        cmd_list(load_settings())
    elif cmd == "download":
        args = [x for x in argv[1:]]
        now_mode = "--now" in args
        period = None
        if "--period" in args:
            i = args.index("--period")
            period = args[i + 1] if i + 1 < len(args) else sys.exit("--period needs a name, for example --period \"1st Period\"")
            del args[i:i + 2]
        args = [x for x in args if x != "--now"]
        cmd_download(load_settings(), args[0] if args else None, now_mode, period)
    elif cmd == "now":
        cmd_now(load_settings())
    elif cmd in ("hold", "release") and len(argv) in (1, 2):
        st = load_state()
        if len(argv) == 1:  # double-click shortcut: choose from the quizzes
            quizzes = [(q, a) for q, a in st["assignments"].items() if a.get("type") == "quiz"]
            if not quizzes:
                sys.exit("No paper quizzes yet.")
            tz = load_settings().get("timezone", "America/Los_Angeles")
            for n, (q, a) in enumerate(quizzes, 1):
                state = "released" if a.get("released") else "PDFs waiting for release"
                print(f"  {n}. {a['title']} ({q}): {state}")
            pick = input(f"\nWhich quiz to {cmd}? Type its number (or press Return to cancel): ").strip()
            if not pick.isdigit() or not 1 <= int(pick) <= len(quizzes):
                sys.exit("Cancelled.")
            argv = [cmd, quizzes[int(pick) - 1][0]]
        a = st["assignments"].get(argv[1]) or sys.exit(f"{argv[1]} isn't an assignment this script created.")
        a["released"] = cmd == "release"
        save_state(st)
        print(f"{argv[1]}: " + ("held again. Its marked-up PDFs and standards wait until you release it." if cmd == "hold"
              else "released. Its marked-up PDFs and standards go to Canvas on the Mac's next check (within 15 minutes)."))
    elif cmd == "roadmap":
        cmd_roadmap(load_settings(), " ".join(argv[1:]) or None)
    elif cmd == "habits":
        cmd_habits(load_settings(), argv[1] if len(argv) > 1 else None)
    elif cmd == "habits-sent":
        # called by the Mac job after the tracker accepted the habit rows
        st = load_state()
        for r in csv.DictReader(open(argv[1], newline="", encoding="utf-8")):
            st.setdefault("habits_sent", {})[r["entry_id"]] = float(r["score"])
        save_state(st)
    elif cmd == "roster":
        cmd_roster(load_settings(), argv[1] if len(argv) > 1 else None)
    elif cmd == "standards":
        args = argv[1:]
        opt = lambda name: args[args.index(name) + 1] if name in args and args.index(name) + 1 < len(args) else None
        d = opt("--decay")
        cmd_standards(load_settings(), opt("--method"), float(d) if d else None)
    elif cmd == "return" and len(argv) == 2:
        cmd_return(load_settings(), argv[1])
    else:
        print(__doc__)
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1:])
