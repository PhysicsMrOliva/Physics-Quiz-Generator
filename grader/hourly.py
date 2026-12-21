#!/usr/bin/env python3
"""Job on the teacher's Mac, every 15 minutes (started by launchd; see install_hourly.sh).

1. Send finished batches: for each submissions/<quiz_id>/<batch>/ folder with ready.txt and no sent.txt,
   send its tracker CSVs to the tracker, return the PDFs to Canvas, then write sent.txt.
2. Update the Standards assignments in Canvas (most recent quiz score per standard).
3. Take in scanned quizzes: each PDF saved in the scans/ folder becomes a batch in submissions/SCAN/,
   with a copy of the Canvas roster so pages can be matched to students.
4. Download new submissions for periods whose due time has passed (canvas.py download).
   Before the due time, work is downloaded only with Grade now.command.

Claude grades the downloaded folders in between (a scheduled task) and writes ready.txt when done.
Everything is logged to grader/hourly.log. Tokens never leave this Mac.
"""
import csv, json, shutil, subprocess, sys, time
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
LOG = HERE / "hourly.log"


def log(msg):
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"{datetime.now():%Y-%m-%d %H:%M} {msg}\n")


def run(args):
    r = subprocess.run([sys.executable, *args], cwd=ROOT, capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    return r.returncode, out


def take_scans():
    """Move each finished scan in scans/ into its own batch folder for grading."""
    inbox = ROOT / "scans"
    inbox.mkdir(exist_ok=True)
    found = 0
    for f in sorted(inbox.iterdir()):
        if f.suffix.lower() != ".pdf" or f.name.startswith("."):
            continue
        if time.time() - f.stat().st_mtime < 60:  # still being saved or copied; take it next run
            continue
        stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
        folder, n = ROOT / "submissions" / "SCAN" / stamp, 2
        while folder.exists():
            folder, n = ROOT / "submissions" / "SCAN" / f"{stamp}_{n}", n + 1
        folder.mkdir(parents=True)
        code, out = run([str(HERE / "canvas.py"), "roster", str(folder / "roster.csv")])
        if code:
            log(f"scan {f.name}: couldn't get the Canvas roster ({out.splitlines()[-1] if out else ''}); will retry")
            folder.rmdir()
            continue
        dest = folder / f.name
        shutil.move(str(f), dest)
        with open(folder / "manifest.csv", "w", newline="", encoding="utf-8") as m:
            w = csv.writer(m)
            w.writerow(["kind", "file", "received"])
            w.writerow(["scan", dest.name, datetime.now().isoformat(timespec="minutes")])
        log(f"scan {f.name}: ready for grading in {folder.relative_to(ROOT)}")
        found += 1
    return found


def sync_standards_tab():
    """When the master standards list changes (for example after a git pull), update the tracker's Standards tab."""
    import hashlib
    src = ROOT / "standards" / "tracker-standards.csv"
    mark = HERE / "standards_sent.txt"
    if not src.exists():
        return
    h = hashlib.sha256(src.read_bytes()).hexdigest()
    if mark.exists() and mark.read_text().strip() == h:
        return
    code, out = run([str(HERE / "send_to_tracker.py"), "--standards", str(src)])
    log("standards tab: " + (out.splitlines()[-1] if out else ""))
    if code == 0:
        mark.write_text(h)


def daily_habits():
    """Once a day: score the habit standards from Canvas, post them, and send changed scores to the tracker."""
    try:
        settings = json.loads((HERE / "settings.json").read_text())
    except (OSError, ValueError):
        return
    if not settings.get("habits_enabled", False):
        return  # habit standards stay off until the teacher turns them on in settings.json
    mark = HERE / "habits_day.txt"
    today = datetime.now().strftime("%Y-%m-%d")
    if mark.exists() and mark.read_text().strip() == today:
        return
    out = HERE / "habit_rows.csv"
    if out.exists():
        out.unlink()
    code, msg = run([str(HERE / "canvas.py"), "habits", str(out)])
    log("habits: " + (msg.splitlines()[-1] if msg else ""))
    if code:
        return  # try again next run
    if out.exists():
        code, msg = run([str(HERE / "send_to_tracker.py"), str(out)])
        log("habits tracker: " + (msg.splitlines()[-1] if msg else ""))
        if code:
            return
        run([str(HERE / "canvas.py"), "habits-sent", str(out)])
        out.unlink()
    mark.write_text(today)


def send_ready():
    base = ROOT / "submissions"
    if not base.exists():
        return
    for ready in sorted(base.glob("*/*/ready.txt")):
        folder = ready.parent
        if (folder / "sent.txt").exists():
            continue
        name = folder.relative_to(ROOT)
        entries = sorted(folder.glob("*tracker entries.csv")) + sorted(folder.glob("*skill entries.csv"))
        if entries and not (folder / "tracker-sent.txt").exists():
            code, out = run([str(HERE / "send_to_tracker.py"), *map(str, entries)])
            log(f"{name}: tracker: {out.splitlines()[-1] if out else ''}")
            if code:
                log(f"{name}: stopped; will retry next hour")
                continue
            (folder / "tracker-sent.txt").write_text(f"sent {datetime.now():%Y-%m-%d %H:%M}\n")
        returns = folder / "returns.csv"
        if returns.exists():
            code, out = run([str(HERE / "canvas.py"), "return", str(returns)])
            held = [l for l in out.splitlines() if l.startswith("Held ")]
            if code == 3 and held:
                # quiz scores are posted; the PDFs wait for the teacher's release. Log it once, then check quietly.
                posted = [l for l in out.splitlines() if l.startswith("Canvas:") and "posted" in l]
                for l in posted:
                    log(f"{name}: {l}")
                marker = folder / "held.txt"
                if not marker.exists() or marker.read_text() != "\n".join(held):
                    marker.write_text("\n".join(held))
                    for l in held:
                        log(f"{name}: canvas: {l}")
                continue
            log(f"{name}: canvas: {out.splitlines()[-1] if out else ''}")
            if code:
                log(f"{name}: stopped; will retry next hour")
                continue
        (folder / "sent.txt").write_text(f"sent {datetime.now():%Y-%m-%d %H:%M}\n")


def main():
    scans_only = "--scans" in sys.argv
    try:
        if scans_only:
            n = take_scans()
            print(f"{n} scan(s) ready for grading." if n else "No new scans in the scans folder.")
            return
        sync_standards_tab()
        send_ready()
        # use the score method chosen in the Tracker app ("Use for Canvas"); if the tracker can't be asked, keep the last one
        args = []
        code, out = run([str(HERE / "send_to_tracker.py"), "--canvas-method"])
        try:
            m = json.loads(out.strip().splitlines()[-1]) if code == 0 else None
        except (ValueError, IndexError):
            m = None
        cache = HERE / "canvas_method.json"
        if m and m.get("method"):
            cache.write_text(json.dumps(m))
        elif cache.exists():
            m = json.loads(cache.read_text())
        if m and m.get("method"):
            args = ["--method", m["method"], "--decay", str(m.get("decay", 0.65))]
        code, out = run([str(HERE / "canvas.py"), "standards", *args])
        if out and "up to date" not in out and "no quiz scores" not in out:
            for line in out.splitlines():
                log("standards: " + line)
        take_scans()
        daily_habits()
        code, out = run([str(HERE / "canvas.py"), "download"])
        for line in out.splitlines():
            log("download: " + line)
    except Exception as e:  # never let launchd's job die silently
        log(f"error: {e!r}")
        raise


if __name__ == "__main__":
    main()
