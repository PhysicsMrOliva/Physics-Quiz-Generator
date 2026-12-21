# Physics Quiz Generator

Makes a unique paper quiz or exam for every student (different questions and numbers), in seating-chart order, with printed answer keys and a grading key for AI-assisted grading.

## Running it

- **On your computer:** open `index.html` in Chrome, Edge, Firefox or Safari. No internet connection or installation is needed.
- **On GitHub Pages:** push this folder to a repository and turn on Pages. Rosters are read in the browser and are never uploaded, so don't commit roster files.
- **As one file:** run `python3 tools/build.py` to create `dist/quiz-generator.html`, a single file you can email or put on a USB drive.

## Folder layout

| Path | What it is |
|---|---|
| `index.html`, `styles.css` | The page and its styles |
| `engine/core.js` | Registry, course settings, random numbers, number formatting, part types |
| `engine/figures.js` | Reusable drawings: people, boxes, vehicles, graphs, QR codes |
| `engine/app.js` | Roster, blueprints, quiz assembly and printing, answer keys, preview |
| `course.js` | Course-wide settings (g, sig figs, tolerance, page budget) and saved blueprints |
| `units/units.js` | **The list of units to load**, in course order |
| `units/unit-06-forces.js` | Unit 6 question bank |
| `units/unit-07-friction.js` | Unit 7 question bank (11 groups) |
| `units/unit-08-energy.js` | Unit 9 Energy question bank (file name kept from the first draft) (13 groups, tagged with standards and skills) |
| `units/_unit-template.js` | Starting point for a new unit (not loaded) |
| `blueprints/` | Saved quiz and exam layouts (JSON) |
| `tools/check-unit.js` | Checks every version of every group in a unit (run with Node) |
| `tools/build.py` | Bundles everything into one HTML file |
| `grading-instructions.md` | Instructions for grading scans with Claude |

## Blueprints: quizzes, midterms and finals

A blueprint is a saved layout: which question groups, how many from each, the title, page budget, tolerance and work space. A unit quiz draws from one unit; a midterm or final is just a blueprint that draws from several units.

- **Save** in the app downloads the current layout as a `.json` file. **Load…** opens one.
- To put a blueprint in the "Start from a saved blueprint" menu, paste it into `presets` in `course.js`.
- The blueprint panel shows the total points and estimated minutes as you choose groups.

## Adding a unit

1. Copy `units/_unit-template.js` to `units/unit-NN-topic.js` (for example `unit-03-forces.js`).
2. Set the unit's `id` (`U3`), `number`, `title` and `version`, and write its groups. `unit-07-friction.js` has complete examples of every part type.
3. Add the file name to `units/units.js`.
4. Open `test.html`. Fix anything marked **Fail**, and review anything marked **Check**.

Group IDs only need to be unique within a unit; the app combines them with the unit ID (`U3-A1`, `U7-A1`).

## Versions: keeping old answer keys valid

A student's numbers come from the Quiz ID, the student's name, and the group ID. If a group's generator changes, regenerating an old quiz gives different numbers. So:

- **Keep the downloaded grading-key JSON with your scans.** It is the permanent record of what each student saw.
- **Bump a group's `version`** whenever you change what students see or the correct answers. The version is recorded in every grading key and saved blueprint, and loading an old blueprint warns you about groups that have changed.
- Use Git tags (for example `2026-fall-unit7`) so any past quiz can be reproduced exactly.

## Course rules for question writers

These are in `course.js` and are checked where possible by `test.html`:

- Equations go on the separate reference sheet, not in question text, unless the teacher asks.
- Given values and required answers use the course's significant figures (3).
- Every numeric part has a work point (equation and substitution) and an answer point (value, sig figs, units).

## Printing

Print with margins set to Default, scale 100%, two-sided. Each quiz takes an even number of pages, so students never share a sheet.

## Unit 9: Energy (added Dec 2026)

- 13 question groups from the Physics For All Energy problem bank. Each group lists its `standards` (EN1–EN6h, SM2, SM8, SM9) and `skills` (E1–E18), and these go into the grading key so scores can roll up into standards tracking.
- Groups H1 and H2 are Honors-only (`level: "Honors"`): multistage problems, and anything that uses trig.
- New part types: **energy bar charts / LOL diagrams** (`energyPart`), and numeric rows with a **Solve for the unknown (symbols)** cell (`numS`, `workTableSym`), worth a separate `symbolic` point.
- Four saved blueprints for practice sets are in `course.js` (page budget 4).
- Check a unit after editing it: `node tools/check-unit.js . U9` loads the generator in Node, builds every variant 200 times, and checks that every value is finite, every `expr` reproduces its answer (so error carried forward works), and every bar chart balances (Ei + W − L = Ef).

## Standards tracker (shared Google Sheet)

- `tracker/Physics For All standards tracker.xlsx` is the template; `tracker/Code.gs` is its Apps Script. The owner sets these up once; see the **Standards tracker setup guide**.
- `grader/send_to_tracker.py` sends a graded batch's `tracker entries.csv` and `skill entries.csv` to the tracker. It reads `grader/settings.json` (copy `settings.example.json`). SI blocks web apps that anyone can reach without signing in, so the sender signs in with Google (`grader/google_auth.py`, standard library only) using a Desktop app OAuth client from the SI Video Lessons Cloud project. The saved sign-in is kept in `grader/google_token.json`. Run `python3 grader/send_to_tracker.py --test` to sign in and check the connection, and `--sign-out` to forget the saved sign-in. `.gitignore` keeps settings.json, google_token.json, CSVs and rosters out of GitHub.

## Teacher secret (optional)

The **Teacher secret** field mixes a private value into the random numbers, so someone with only this public code can't recreate a student's quiz or its answers.

- Click **New** for a strong random secret, and tick **Remember on this computer** if you want the browser to keep it. Store a copy somewhere safe, such as a password manager. Never put it in the repository, a blueprint or a shared document.
- The same Quiz ID plus the same secret always gives the same quizzes. Quiz codes and QR codes don't change, and the secret never appears on paper or in the grading key, which only records `teacher_secret_used: true`.
- Leaving it blank gives exactly the numbers the generator made before this feature existed.
- If you lose the secret, the downloaded grading-key JSON still grades those papers. Only regenerating them needs the secret.

## Standards: the master list

`standards/standards.csv` and `standards/skills.csv` are the one official list of standards and skills. Questions are tagged with skills, and each skill belongs to one standard. `tools/build.py` turns the CSVs into `standards/standards.js` (used by the generator) and `standards/tracker-standards.csv` (for the tracker's Standards tab), and stops if the list has a problem. `tools/check-unit.js` flags any question that uses a skill or standard missing from the list. See `standards/README.md` for how to make a change.
