#!/usr/bin/env python3
"""Turn the master standards list into files the rest of the system uses.

The master list is two CSV files you edit (on GitHub, in Excel, or by asking Claude):
  standards/standards.csv  code, standard, unit, level (All/Honors), unit_type, status (active/proposed/retired)
  standards/skills.csv     skill, standard, description, level, unit

Running this (tools/build.py runs it for you) writes:
  standards/standards.js           loaded by the generator (don't edit by hand)
  standards/tracker-standards.csv  paste into the tracker Sheet's Standards tab
"""
import csv, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "standards"

def read(name):
    with open(D / name, newline="", encoding="utf-8-sig") as f:
        return [{k.strip(): (v or "").strip() for k, v in r.items()} for r in csv.DictReader(f) if any((v or "").strip() for v in r.values())]

def load():
    stds, skills, problems = read("standards.csv"), read("skills.csv"), []
    codes = {}
    for r in stds:
        c = r["code"]
        if c in codes: problems.append(f"standards.csv: {c} appears twice")
        if r.get("level") not in ("All", "Honors"): problems.append(f"standards.csv: {c} level must be All or Honors")
        if r.get("status") not in ("active", "proposed", "retired"): problems.append(f"standards.csv: {c} status must be active, proposed or retired")
        codes[c] = r
    seen = set()
    for r in skills:
        s = r["skill"]
        if s in seen: problems.append(f"skills.csv: {s} appears twice")
        seen.add(s)
        if r["standard"] not in codes: problems.append(f"skills.csv: {s} belongs to {r['standard']}, which isn't in standards.csv")
        elif codes[r["standard"]]["status"] == "retired": problems.append(f"skills.csv: {s} belongs to retired standard {r['standard']}")
        if r.get("level") not in ("All", "Honors"): problems.append(f"skills.csv: {s} level must be All or Honors")
    return stds, skills, problems

def main():
    stds, skills, problems = load()
    if problems:
        print("Problems in the standards list:\n  " + "\n  ".join(problems)); sys.exit(1)
    data = {"standards": stds, "skills": skills}
    js = ("/* GENERATED from standards/standards.csv and standards/skills.csv by tools/standards.py.\n"
          "   Don't edit this file: edit the CSV files, then run python3 tools/build.py. */\n"
          f"QB.setStandards({json.dumps(data, ensure_ascii=False, indent=1)});\n")
    (D / "standards.js").write_text(js, encoding="utf-8")
    used = []
    for r in skills:
        if r["standard"] not in used: used.append(r["standard"])
    # habit standards (scored from Canvas, not from questions) are always in the tracker's list
    for s in stds:
        if s.get("unit_type", "").strip().lower() == "habit" and s.get("status", "active") != "retired" and s["code"] not in used:
            used.append(s["code"])
    order = [s["code"] for s in stds]
    used.sort(key=order.index)
    by = {s["code"]: s for s in stds}
    with open(D / "tracker-standards.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["standard", "description", "level"])
        for c in used: w.writerow([c, by[c]["standard"], by[c]["level"]])
    print(f"Standards: {len(stds)} standards, {len(skills)} skills; tracker list has {len(used)} standards.")

if __name__ == "__main__":
    main()
