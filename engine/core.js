/* =====================================================================
   engine/core.js
   Shared by every unit: the question registry, course settings, seeded
   randomness, number formatting, and the building blocks for parts
   (numeric rows, choices, free-body diagrams, explanations).
   Load order (see index.html): lib/qrcode.min.js, engine/core.js,
   engine/figures.js, course.js, units/*.js, engine/app.js
   ===================================================================== */
"use strict";

/* ---------------- Registry ---------------- */
const QB = {
  ENGINE_VERSION: "2.0.0",
  KEY_FORMAT: "physics-quiz-key/2",
  BLUEPRINT_FORMAT: "physics-quiz-blueprint/1",
  course: { name: "Physics", g: 9.81, sigFigs: 3, tolerancePct: 2, workSpace: 1, pageBudget: 2, presets: [] },
  units: [],      // in course order
  groups: [],     // every group from every unit, each with .uid ("U7-A1") and .unit
  byUid: {},
  setCourse(c) { Object.assign(this.course, c); G = this.course.g; },
  registerUnit(u) {
    for (const k of ["id", "number", "title", "version", "groups"]) if (u[k] === undefined) throw new Error(`Unit is missing "${k}"`);
    if (this.units.some(x => x.id === u.id)) throw new Error(`Unit ${u.id} is registered twice`);
    for (const g of u.groups) {
      g.uid = `${u.id}-${g.id}`;
      g.unit = u;
      if (this.byUid[g.uid]) throw new Error(`Duplicate group ${g.uid}`);
      this.byUid[g.uid] = g;
    }
    this.units.push(u);
    this.units.sort((a, b) => a.number - b.number);
    this.groups = this.units.flatMap(x => x.groups);
  },
};
let G = 9.81; // gravitational field strength; set from course.js through QB.setCourse
const KEY_FORMAT = QB.KEY_FORMAT;

/* ---------------- Seeded randomness ---------------- */
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
function makeRng(key) {
  let a = cyrb53(key) % 4294967296;
  const next = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    uni: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * next()),
    pick: arr => arr[Math.floor(next() * arr.length)],
    shuffle: arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  };
}

/* ---------------- Numbers & text ---------------- */
// The "3" in these names is historical: they use the course's significant figures (QB.course.sigFigs).
const SF = () => QB.course.sigFigs;
const sf3 = x => Number(Number(x).toPrecision(SF()));
const r4 = x => x === 0 ? 0 : Number(Number(x).toPrecision(SF() + 1));
function fmt3(x) {
  if (x === 0) return "0";
  const s = Number(x).toPrecision(SF());
  if (!/e/.test(s)) return s.replace("-", "−");
  const [m, e] = s.split("e");
  return `${m.replace("-", "−")} × 10<sup>${parseInt(e, 10)}</sup>`;
}
const accept = (v, tol) => v === 0 ? [0, 0] : [r4(Math.min(v * (1 - tol), v * (1 + tol))), r4(Math.max(v * (1 - tol), v * (1 + tol)))];
const rangeText = (v, tol) => v === 0 ? "exactly 0" : accept(v, tol).map(fmt3).join(" – ");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plain = h => String(h).replace(/<sub>(.*?)<\/sub>/g, "_$1").replace(/<sup>(.*?)<\/sup>/g, "^$1").replace(/<br\s*\/?>/g, " ")
  .replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/−/g, "-").replace(/\s+/g, " ").trim();
const MU_S = "μ<sub>s</sub>", MU_K = "μ<sub>k</sub>";
const CODE_ABC = "ACDEFHJKMNPRTUVWXY3479"; // no look-alike characters (0/O, 1/I/L, 2/Z, 5/S, 8/B, 6/G)

/* ---------------- Parts: one model drives the quiz page, the printed key and the JSON key ----------------
   Part types: num, choice, fbd, gu (given & unknown), explanation, row (table row).
   expr strings use given symbols and {tag} for another part of the same question (for error carried forward). */
const tagSpan = (t, cls = "") => `<span class="ctag ${cls}"><span class="qnum"></span>${t}</span>`;
const cbOpt = o => `<span class="opt" data-opt="${esc(o)}"><span class="cb"></span>${o}</span>`;
function num(tag, prompt, value, unit, expr, deps = [], note = "") { return { tag, type: "num", prompt, value, unit, expr, deps, note, pts: { work: 1, answer: 1 } }; }
function choice(tag, prompt, options, answer, expr = "", deps = []) { return { tag, type: "choice", prompt, options, answer, expr, deps, pts: { answer: 1 } }; }
function fbdPart(forces, when) { return { tag: "a", type: "fbd", prompt: `Free-body diagram ${when}`, forces, pts: { fbd: 2 } }; }
const GU = { tag: "gu", type: "gu", prompt: "Given and unknown values listed", pts: { work: 1 } };
const withEq = (spec, map) => { for (const p of spec) if (map[p.tag]) p.eq = map[p.tag]; return spec; };
const SUB = (a, b) => `${a}<sub>${b}</sub>`;
const ptsOf = p => Object.values(p.pts).reduce((a, b) => a + b, 0);

function setupBlock(fig) {
  return `<div class="setup${fig ? " withfig" : ""}"><div class="fbd"><span class="l">Free-body diagram</span>${tagSpan("a")}</div>
    <div class="gu"><div><span class="l">Given</span>${tagSpan("gu")}</div><div><span class="l">Unknown</span></div></div>${fig ? `<div class="sfig">${fig}</div>` : ""}</div>`;
}
function workTable(spec) {
  let rows = "";
  for (const p of spec) {
    if (p.type === "choice") {
      rows += `<tr class="ch" data-tag="${p.tag}"><td class="p"><b>(${p.tag})</b> ${p.prompt}</td><td colspan="4" class="choice">${tagSpan(p.tag)}&nbsp;&nbsp; ${p.options.map(cbOpt).join("")}<small>(mark one)</small></td></tr>`;
    } else if (p.type === "num") {
      rows += `<tr data-tag="${p.tag}"><td class="p"><b>(${p.tag})</b> ${p.prompt}</td><td class="eq"></td><td class="sub"></td><td class="val">${tagSpan(p.tag, "corner")}</td><td class="unit"></td></tr>`;
    }
  }
  return `<table class="work"><colgroup><col style="width:27%"><col style="width:19%"><col style="width:28%"><col style="width:16%"><col style="width:10%"></colgroup>
    <thead><tr><th>Find</th><th>Equation</th><th>Substitute &amp; solve</th><th>Value (${SF()} s.f.)</th><th>Units</th></tr></thead><tbody>${rows}</tbody></table>`;
}
const STD_FORCES = (applied) => [
  { force: "Weight", symbol: "W or mg", label: "W", direction: "down" },
  { force: "Normal force", symbol: "N", label: "N", direction: "up" },
  { force: applied, symbol: "F_A or T", label: /tension/i.test(applied) ? "T" : "F_A", direction: "right" },
  { force: "Friction", symbol: "f", label: "f", direction: "left" },
];

/* ---------------- Helpers for the newer groups ---------------- */
function mcBlock(p, layout = "col") {
  return `<div class="mc" data-tag="${p.tag}"><div class="mcq"><b>(${p.tag})</b> ${p.prompt} ${tagSpan(p.tag)}${p.multi ? ` <small class="sans" style="color:#888">(mark ${p.multi})</small>` : ""}</div>
    <div class="mco ${layout}">${p.options.map(cbOpt).join("")}</div></div>`;
}
function explainBlock(p, n = 2) {
  return `<div class="mc"><div class="mcq"><b>(${p.tag})</b> ${p.prompt} ${tagSpan(p.tag)}</div><div class="lines" data-tag="${p.tag}">${"<div></div>".repeat(n)}</div></div>`;
}
function choiceRows(spec) {
  return `<table class="cmp">${spec.map(p => `<tr data-tag="${p.tag}"><td>(${p.tag}) ${p.prompt}</td><td class="opts">${tagSpan(p.tag)}&nbsp; ${p.options.map(cbOpt).join("")}</td></tr>`).join("")}</table>`;
}
const explain = (tag, prompt, model, ideas, fill) => ({ tag, type: "explanation", prompt, model, ideas, fill, pts: { explanation: 2 } });
const multiChoice = (tag, prompt, options, answers) => ({ tag, type: "choice", prompt, options, answer: answers, multi: answers.length, pts: { answer: 1 } });
const FRC = (force, label, direction) => ({ force, symbol: label, label, direction });
const fmtK = k => ({ 0.5: "half", [1 / 3]: "one-third", 2: "twice", 3: "three times" }[k]);

const lessonShort = g => (g.lessons || []).map(l => l[0]).join(", ");
const lessonLong = g => (g.lessons || []).map(l => `${l[0]} ${l[1]} (${l[2]})`).join("; ");

/* ---------------- Energy and symbolic-solve support (added for Unit 8: Energy) ----------------
   numS: a numeric part whose row also has a "Solve for the unknown (symbols)" cell.
     opts.eq     starting equation, e.g. "KE = ½mv²"
     opts.solved the equation rearranged for the unknown, e.g. "v = √(2KE/m)". If it is the same as eq
                 (nothing to rearrange), the part has no symbolic point.
     opts.skills skill tags such as ["E5"]; opts.note as in num().
   energyPart: bar charts for each state of an event plus Work in / Loss out between states (an LOL diagram).
     states   [{ label: "A", desc: "at rest on the ground", GPE, KE, EPE }]  (values in J, or true/false when qualitative)
     flows    [{ from: "A", to: "B", W, L }]  (J, or true/false when qualitative)
     quantitative: numbers are expected on the bars and arrows. */
function numS(tag, prompt, value, unit, expr, deps = [], opts = {}) {
  const p = num(tag, prompt, value, unit, expr, deps, opts.note || "");
  p.eq = opts.eq || ""; p.solved = opts.solved || "";
  p.pts = p.solved && p.solved !== p.eq ? { work: 1, symbolic: 1, answer: 1 } : { work: 1, answer: 1 };
  if (opts.skills) p.skills = opts.skills;
  return p;
}
function energyPart(tag, prompt, states, flows, quantitative, skills) {
  return { tag, type: "energy", prompt, states, flows, quantitative, skills, pts: quantitative ? { bars: 1, flows: 1 } : { bars: 1, flows: 1 } };
}
const MODES = ["GPE", "KE", "EPE"];
function energyBlock(p, opts = {}) {
  const modes = opts.modes || MODES;
  const cell = s => `<div class="estate"><div class="ehead"><b>${s.label}</b>${s.desc ? ` <span>${s.desc}</span>` : ""}</div>
      <div class="ebars">${modes.map(m => `<div class="ecol"><div class="ebar"></div><div class="elab">${m}</div>${p.quantitative ? `<div class="eval"></div>` : ""}</div>`).join("")}</div></div>`;
  const flow = f => `<div class="eflow"><div class="earrow">→</div><div class="ewl"><span>W =</span><i></i><span>L =</span><i></i></div></div>`;
  let row = "";
  p.states.forEach((s, i) => { row += cell(s); if (i < p.states.length - 1) row += flow(p.flows[i] || {}); });
  return `<div class="energy" data-tag="${p.tag}"><div class="ehint"><span class="l">${p.prompt}</span>${tagSpan(p.tag)}
      <small>${p.quantitative ? "Write the value in joules under each bar, and the Work in and Loss out between states (0 if none)." : "Draw a bar for each energy present (relative sizes), and write W or L between states if energy enters or leaves (0 if none)."}</small></div>
    <div class="erow">${row}</div></div>`;
}
function workTableSym(spec) {
  let rows = "";
  for (const p of spec) {
    if (p.type === "choice") {
      rows += `<tr class="ch" data-tag="${p.tag}"><td class="p"><b>(${p.tag})</b> ${p.prompt}</td><td colspan="5" class="choice">${tagSpan(p.tag)}&nbsp;&nbsp; ${p.options.map(cbOpt).join("")}<small>(mark one)</small></td></tr>`;
    } else if (p.type === "num") {
      const noSolve = !(p.solved && p.solved !== p.eq);
      rows += `<tr data-tag="${p.tag}"><td class="p"><b>(${p.tag})</b> ${p.prompt}</td><td class="eq"></td><td class="sol${noSolve ? " nosolve" : ""}">${noSolve ? `<span class="na">already solved for it</span>` : ""}</td><td class="sub"></td><td class="val">${tagSpan(p.tag, "corner")}</td><td class="unit"></td></tr>`;
    }
  }
  return `<table class="work sym"><colgroup><col style="width:22%"><col style="width:16%"><col style="width:19%"><col style="width:22%"><col style="width:13%"><col style="width:8%"></colgroup>
    <thead><tr><th>Find</th><th>Starting equation</th><th>Solve for the unknown (symbols)</th><th>Substitute (with units)</th><th>Value (${SF()} s.f.)</th><th>Units</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function guBlock() {
  return `<div class="setup gu-only"><div class="gu"><div><span class="l">Given (symbol = value with units)</span>${tagSpan("gu")}</div><div><span class="l">Unknown</span></div></div></div>`;
}

/* ---------------- Standards-based scoring (Unit 8 onward) ----------------
   A unit with skillStandards (skill -> standard) is graded on standards, not points.
   Each part gives evidence for the standards of its skills; parts with no skills count
   toward the group's standards; the Given/Unknown box counts toward all of the question's. */
const STANDARDS_SCALE = {
  name: "5-6-8-10 (after Kelly O'Shea)",
  levels: [
    { score: 10, label: "Good understanding", meaning: "All relevant sub-skills are shown and the physics is right. Arithmetic, significant figures and units count only toward SM8, the calculation standard." },
    { score: 8, label: "Developing understanding", meaning: "Several sub-skills are shown, with some errors or omissions (for example a sign error, a wrong rearrangement, a missing Loss term)." },
    { score: 6, label: "Beginning understanding", meaning: "Some sub-skills are shown; significant conceptual errors may be present (for example treating GPE as KE, adding Loss instead of subtracting it)." },
    { score: 5, label: "No understanding shown", meaning: "Attempted, but the work shows no understanding of the skill. On assessments, a blank also scores 5." },
  ],
  no_evidence: "Practice only: a question left completely blank is 'skipped' for each of its standards. It is recorded but left out of averages. A question that is started counts in full: missing parts lower the score.",
};
/* The master standards list (standards/standards.csv and skills.csv), loaded from standards/standards.js. */
QB.standards = {}; QB.skills = {}; QB.skillStandards = {};
QB.setStandards = function (data) {
  for (const s of data.standards) QB.standards[s.code] = s;
  for (const k of data.skills) { QB.skills[k.skill] = k; QB.skillStandards[k.skill] = k.standard; }
};
const usesStandards = u => u.scoring === "standards";
/* Check a unit's groups against the master list. Returns a list of problems (empty = all good). */
QB.checkStandards = function (unit, samples = 3) {
  const out = [], known = c => QB.standards[c] && QB.standards[c].status !== "retired";
  for (const g of unit.groups) {
    for (const c of g.standards || []) if (!known(c)) out.push(`${g.uid}: standard ${c} isn't in standards.csv (or is retired)`);
    for (const v of g.variants) for (let i = 0; i < samples; i++) {
      const q = g.gen(makeRng(`check|${g.uid}|${v}|${i}`), v);
      for (const p of q.spec) for (const k of p.skills || []) {
        if (!QB.skills[k]) out.push(`${g.uid} (${v}) part ${p.tag}: skill ${k} isn't in skills.csv`);
        else if (!known(QB.skills[k].standard)) out.push(`${g.uid}: skill ${k} belongs to ${QB.skills[k].standard}, which isn't an active standard`);
        else if (QB.skills[k].level === "Honors" && g.level !== "Honors") out.push(`${g.uid} (${v}): Honors skill ${k} is used in a group for all students`);
      }
    }
  }
  return [...new Set(out)];
};
QB.CALC_SKILL = "M1";
function annotateStandards(q, g) {
  const map = usesStandards(g.unit) ? QB.skillStandards : g.unit.skillStandards;
  if (!map) return q;
  const std = p => { const s = (p.skills || []).map(k => map[k]).filter(Boolean); return [...new Set(s.length ? s : (g.standards || []))]; };
  for (const p of q.spec) if (p.type !== "gu") p.standards = std(p);
  // Every calculated answer is also evidence for the calculation standard (QB.CALC_SKILL, e.g. M1 → SM8):
  // arithmetic, significant figures and units. Content standards judge only the physics setup.
  const calc = usesStandards(g.unit) && map[QB.CALC_SKILL];
  if (calc) for (const p of q.spec) if (p.type === "num" && p.pts && p.pts.answer) {
    p.skills = [...new Set([...(p.skills || []), QB.CALC_SKILL])];
    p.standards = [...new Set([...p.standards, calc])];
  }
  const content = new Set(q.spec.filter(p => p.type !== "gu").flatMap(p => (p.standards || []).filter(s => s !== calc)));
  q.standards = [...new Set(q.spec.flatMap(p => p.standards || []))].sort();
  // The Given/Unknown box counts toward the question's content standards, not the calculation standard.
  for (const p of q.spec) if (p.type === "gu") p.standards = [...content].sort();
  return q;
}
