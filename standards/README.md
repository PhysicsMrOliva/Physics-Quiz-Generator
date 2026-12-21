# Standards: the master list

These two files are the one official list of standards and skills. The generator, grading keys and the tracker all take their standards from here.

| File | One row per | Columns |
| --- | --- | --- |
| `standards.csv` | standard | code, standard (wording), unit, level (All or Honors), unit_type, status (active, proposed or retired) |
| `skills.csv` | skill | skill, standard it belongs to, description, level (All or Honors), unit |

Questions in the generator are tagged with **skills**, not standards. Each skill belongs to exactly one standard, so moving a skill to a different standard is a one-cell change here. No questions need editing, and past scores can be regrouped because the tracker keeps skill-level entries.

## Making a change

1. Edit the CSV files: on GitHub (pencil icon), in Excel or Google Sheets (save as CSV), or by asking Claude in the Physics For All project.
2. Run `python3 tools/build.py`. It checks the list, rebuilds `standards.js` and the generator, and writes `tracker-standards.csv`.
3. Run `node tools/check-unit.js . U9` (and any other standards-graded unit). It lists every question that refers to a skill or standard that no longer exists, and every Honors skill used in a question for all students.
4. Commit and push, with a message saying what changed and why (for example: "Move E9 proportional reasoning from EN3 to EN2"). GitHub's history is the record of what each standard meant on each date.
5. Every other teacher runs `git pull` in their project folder (or Fetch and Pull in GitHub Desktop).

After that, each teacher's Mac carries the change everywhere on its next 15-minute check: the tracker's **Standards** tab (and so the Tracker app) gets the new list and wording, and each Canvas Standards assignment's name and description are updated. New standards get their Canvas column at the next **Start a unit** or the first quiz that assesses them. Nothing needs pasting by hand.

## Rules

- **Don't reuse or delete a code.** To stop using a standard, set its status to `retired`. Old scores still point to it.
- **Rewording a standard** keeps its code. **Splitting one** means new codes, with its skills reassigned to them.
- `proposed` standards (like the draft Momentum standards, MO1–MO5h) work like active ones but are flagged in the key, so they're easy to review.
- `standards.js` and `tracker-standards.csv` are generated. Don't edit them by hand.

The Claude spreadsheet "Physics For All standards map" is the planning workspace (curriculum coverage, notes, problem bank). When the two disagree, these CSV files win.
