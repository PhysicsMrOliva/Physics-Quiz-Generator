#!/usr/bin/env python3
"""Send graded standards entries to the shared tracker Google Sheet.

Usage:
  python3 send_to_tracker.py "1st U8-P1 tracker entries.csv" ["1st U8-P1 skill entries.csv"]
  python3 send_to_tracker.py --test        sign in (first time) and check the tracker answers
  python3 send_to_tracker.py --sign-out    forget the saved Google sign-in
  python3 send_to_tracker.py --canvas-method   print the score method chosen in the Tracker app for Canvas
  python3 send_to_tracker.py --standards [FILE]  put the master standards list into the tracker's Standards tab

Reads tracker_url and tracker_code from settings.json next to this script (never commit
settings.json to GitHub). Safe to run twice: rows already in the tracker are skipped.
Uses only the Python standard library.
"""
import csv, json, pathlib, re, sys, urllib.request, urllib.error
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import google_auth

HERE = pathlib.Path(__file__).resolve().parent
CHUNK = 500
NUMERIC = {"score", "questions_scored", "questions_skipped"}

def load_settings():
    p = HERE / "settings.json"
    if not p.exists():
        sys.exit(f"Missing {p}. Copy settings.example.json to settings.json and fill it in.")
    s = json.loads(p.read_text(encoding="utf-8"))
    for k in ("tracker_url", "tracker_code"):
        if not s.get(k) or "PASTE" in s[k]:
            sys.exit(f"settings.json: fill in {k}.")
    return s

def read_rows(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        # Canvas calls sections "1st Period"; the tracker knows them as "1st"
        if r.get("period"):
            r["period"] = re.sub(r"\s*period\s*$", "", r["period"].strip(), flags=re.I)
        for k in NUMERIC:
            v = (r.get(k) or "").strip()
            if v:
                try: r[k] = float(v) if "." in v else int(v)
                except ValueError: pass
    return rows

def auth_headers(s):
    """SI blocks unsigned requests to web apps, so send a Google sign-in when settings has a client ID."""
    if not s.get("google_client_id"):
        return {}
    try:
        return {"Authorization": "Bearer " + google_auth.access_token(s)}
    except google_auth.SignInError as e:
        sys.exit(str(e))

BLOCKED = ("The tracker sent back a web page instead of a result. Either the request wasn't signed in, "
           "Google needs a broader scope for signed-in calls (try google_scopes with "
           "https://www.googleapis.com/auth/drive.readonly, then run --test again), "
           "or the web app isn't deployed with 'Who has access: Anyone within SI'.")

def post(url, payload, headers=None):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "text/plain;charset=utf-8", **(headers or {})}, method="POST")
    # Apps Script answers a POST with a redirect to its result; urllib follows it with a GET.
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        if e.code in (400, 401, 403): sys.exit(f"The tracker returned HTTP {e.code}. " + BLOCKED)
        sys.exit(f"The tracker returned HTTP {e.code}. Check tracker_url in settings.json.")
    except urllib.error.URLError as e:
        sys.exit(f"Couldn't reach the tracker ({e.reason}). Check your internet connection and tracker_url.")
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        sys.exit(BLOCKED)

def test(s):
    req = urllib.request.Request(s["tracker_url"], headers=auth_headers(s))
    try:
        with urllib.request.urlopen(req, timeout=60) as r: body = r.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        sys.exit(f"Test failed: HTTP {e.code}. " + BLOCKED)
    except urllib.error.URLError as e:
        sys.exit(f"Test failed: couldn't reach the tracker ({e.reason}).")
    try: res = json.loads(body)
    except json.JSONDecodeError: sys.exit("Test failed. " + BLOCKED)
    print("Test passed: the tracker answered", res, f"(scopes: {' '.join(s.get('google_scopes') or ['openid', 'email']) if s.get('google_client_id') else 'not signed in'}).")

def main(argv):
    if not argv:
        sys.exit(__doc__)
    if argv[0] == "--sign-out":
        google_auth.sign_out(); print("Signed out. The next run will ask you to sign in."); return
    s = load_settings()
    if argv[0] == "--test":
        test(s); return
    if argv[0] == "--standards":
        # put the master standards list into the tracker's Standards tab (the Tracker app reads its wording there)
        rows = read_rows(argv[1] if len(argv) > 1 else str(pathlib.Path(__file__).resolve().parent.parent / "standards" / "tracker-standards.csv"))
        res = post(s["tracker_url"], {"code": s["tracker_code"], "action": "standards", "standards": rows}, auth_headers(s))
        if not res.get("ok"):
            print("Stopped:", res.get("error")); sys.exit(1)
        print(f"Standards tab updated: {res.get('standards')} standards."); return
    if argv[0] == "--canvas-method":
        # which score method this teacher chose in the Tracker app for the Canvas Standards assignments
        res = post(s["tracker_url"], {"code": s["tracker_code"], "action": "canvas_method"}, auth_headers(s))
        if not res.get("ok"):
            print("Stopped:", res.get("error")); sys.exit(1)
        print(json.dumps(res.get("canvas_method") or {})); return
    headers = auth_headers(s)
    entries, skills = [], []
    for path in argv:
        rows = read_rows(path)
        if rows and "skill" in rows[0]: skills += rows
        else: entries += rows
    total = {"added": 0, "replaced": 0, "duplicates_skipped": 0, "students_added": 0}
    for kind, rows in (("entries", entries), ("skill_entries", skills)):
        for i in range(0, len(rows), CHUNK):
            res = post(s["tracker_url"], {"code": s["tracker_code"], kind: rows[i:i + CHUNK]}, headers)
            part = res.get(kind) or {}
            for k in total: total[k] += part.get(k, 0) or 0
            if not res.get("ok"):
                print("Stopped:", res.get("error"))
                for e in part.get("errors", [])[:20]: print("  -", e)
                sys.exit(1)
    print(f"Done for {s.get('teacher_name', 'this teacher')}: {total['added']} rows added, {total['replaced']} earlier rows marked replaced, "
          f"{total['duplicates_skipped']} already in the tracker, {total['students_added']} new students.")

if __name__ == "__main__":
    main(sys.argv[1:])
