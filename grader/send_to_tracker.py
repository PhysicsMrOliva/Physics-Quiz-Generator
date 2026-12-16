#!/usr/bin/env python3
"""Send graded standards entries to the shared tracker Google Sheet.

Usage:
  python3 send_to_tracker.py "1st U8-P1 tracker entries.csv" ["1st U8-P1 skill entries.csv"]

Reads tracker_url and tracker_code from settings.json next to this script (never commit
settings.json to GitHub). Safe to run twice: rows already in the tracker are skipped.
Uses only the Python standard library.
"""
import csv, json, pathlib, sys, urllib.request, urllib.error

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
        for k in NUMERIC:
            v = (r.get(k) or "").strip()
            if v:
                try: r[k] = float(v) if "." in v else int(v)
                except ValueError: pass
    return rows

def post(url, payload):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "text/plain;charset=utf-8"}, method="POST")
    # Apps Script answers a POST with a redirect to its result; urllib follows it with a GET.
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        sys.exit(f"The tracker returned HTTP {e.code}. Check tracker_url in settings.json.")
    except urllib.error.URLError as e:
        sys.exit(f"Couldn't reach the tracker ({e.reason}). Check your internet connection and tracker_url.")
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        sys.exit("The tracker sent back a web page instead of a result. The web app may need to be deployed "
                 "with 'Who has access: Anyone', or the URL may be wrong.")

def main(argv):
    if not argv:
        sys.exit(__doc__)
    s = load_settings()
    entries, skills = [], []
    for path in argv:
        rows = read_rows(path)
        if rows and "skill" in rows[0]: skills += rows
        else: entries += rows
    total = {"added": 0, "replaced": 0, "duplicates_skipped": 0, "students_added": 0}
    for kind, rows in (("entries", entries), ("skill_entries", skills)):
        for i in range(0, len(rows), CHUNK):
            res = post(s["tracker_url"], {"code": s["tracker_code"], kind: rows[i:i + CHUNK]})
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
