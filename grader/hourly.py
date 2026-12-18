#!/usr/bin/env python3
"""Job on the teacher's Mac, every 15 minutes (started by launchd; see install_hourly.sh).

1. Send finished batches: for each submissions/<quiz_id>/<batch>/ folder with ready.txt and no sent.txt,
   send its tracker CSVs to the tracker, return the PDFs to Canvas, then write sent.txt.
2. Download new submissions for periods whose due time has passed (canvas.py download).
   Before the due time, work is downloaded only with Grade now.command.

Claude grades the downloaded folders in between (a scheduled task) and writes ready.txt when done.
Everything is logged to grader/hourly.log. Tokens never leave this Mac.
"""
import subprocess, sys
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
        if entries:
            code, out = run([str(HERE / "send_to_tracker.py"), *map(str, entries)])
            log(f"{name}: tracker: {out.splitlines()[-1] if out else ''}")
            if code:
                log(f"{name}: stopped; will retry next hour")
                continue
        returns = folder / "returns.csv"
        if returns.exists():
            code, out = run([str(HERE / "canvas.py"), "return", str(returns)])
            log(f"{name}: canvas: {out.splitlines()[-1] if out else ''}")
            if code:
                log(f"{name}: stopped; will retry next hour")
                continue
        (folder / "sent.txt").write_text(f"sent {datetime.now():%Y-%m-%d %H:%M}\n")


def main():
    try:
        send_ready()
        code, out = run([str(HERE / "canvas.py"), "download"])
        for line in out.splitlines():
            log("download: " + line)
    except Exception as e:  # never let launchd's job die silently
        log(f"error: {e!r}")
        raise


if __name__ == "__main__":
    main()
