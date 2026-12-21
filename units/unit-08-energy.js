/* =====================================================================
   units/unit-08-energy.js   (+Physics Unit 11: Energy; SI spring semester)
   Question bank for the Energy unit, built from the Physics For All
   Energy problem bank. Every group carries the standards (EN1–EN6h, SM2, SM8, SM9) and
   skills (E1–E19) it gives evidence for; these go into the
   grading key so scores can roll up into standards tracking.
   Conventions: Ei + W − L = Ef, Loss is positive and leaves the system,
   g = 9.81 N/kg. Regular students don't use trig (trig groups are Honors).
   ===================================================================== */
(() => {
"use strict";

/* ---------------- local helpers ---------------- */
const J = x => fmtJ(x) + " J";
function fmtJ(x) { // thousands as 9,630 (3 s.f.) instead of 9.63 × 10³ in question text
  const v = sf3(x);
  if (Math.abs(v) >= 1000 && Math.abs(v) < 1e6 && Number.isInteger(v)) return v.toLocaleString("en-US").replace("-", "−");
  return fmt3(v);
}
const r10 = x => Math.round(x / 10) * 10, r100 = x => Math.round(x / 100) * 100;
const nice = x => sf3(Math.abs(x) >= 1000 ? r100(x) : Math.abs(x) >= 100 ? r10(x) : Math.abs(x) >= 10 ? Math.round(x) : x);
const K = "KE", GP = "GPE", EP = "EPE";
const P = (tag, prompt, value, unit, expr, deps, eq, solved, skills) => numS(tag, prompt, value, unit, expr, deps, { eq, solved, skills });
const state = (label, desc, e = {}) => ({ label, desc, GPE: e.GPE || 0, KE: e.KE || 0, EPE: e.EPE || 0 });
const flow = (from, to, W = 0, L = 0) => ({ from, to, W, L });
const qual = (label, desc, modes) => ({ label, desc, GPE: modes.includes("G"), KE: modes.includes("K"), EPE: modes.includes("E") });
const qflow = (from, to, w, l) => ({ from, to, W: !!w, L: !!l });
function body(statement, ask, fig, inner) {
  return `<div class="qbody"><div class="qtext"><p>${statement}</p>${ask ? `<p class="ask">${ask}</p>` : ""}</div>${fig ? `<div class="fig">${fig}</div>` : ""}</div><div class="inner">${inner}</div>`;
}

/* ---------------- figures ---------------- */
const S = `stroke="#333" fill="none" stroke-width="1.4"`;
const T = (x, y, s, a = "start", sz = 10) => `<text x="${x}" y="${y}" ${SVGF} font-size="${sz}" text-anchor="${a}" fill="#333">${s}</text>`;
const refLine = (x1, x2, y) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#2457c5" stroke-dasharray="4 3"/>${T(x1 + 2, y - 3, "reference level", "start", 8)}`;
const svg = (w, h, inner) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
function rampSVG(hLab, sLab) {
  return svg(190, 110, `<polygon points="20,95 170,95 20,25" ${S}/><rect x="24" y="12" width="20" height="11" ${S} transform="rotate(25 34 18)"/>
    ${hLab ? T(8, 62, hLab, "end", 9).replace('x="8"', 'x="16"') : ""}${sLab ? T(100, 54, sLab, "start", 9) : ""}${refLine(10, 180, 95)}`);
}
function hillSVG(labels = ["a", "b", "c"], shape = "up") {
  const path = shape === "up" ? "M10,90 C60,90 70,20 100,20 C130,20 140,90 190,90" : shape === "down" ? "M10,20 C60,20 80,90 110,90 C150,90 170,55 190,55" : "M10,25 C80,25 120,90 190,90";
  const pts = shape === "up" ? [[18, 86], [100, 20], [182, 86]] : shape === "down" ? [[22, 24], [110, 86], [182, 51]] : [[22, 29], [182, 86]];
  return svg(200, 112, `<g transform="translate(0,6)"><path d="${path}" ${S}/>${pts.map((p, i) => labels[i] ? `<circle cx="${p[0]}" cy="${p[1] - 4}" r="4" fill="#2457c5"/>${T(p[0], p[1] - 12, labels[i], "middle", 10)}` : "").join("")}${refLine(5, 195, 95)}</g>`);
}
function ladderSVG(marks) {
  let s = `<line x1="40" y1="18" x2="40" y2="150" stroke="#555" stroke-width="2"/><line x1="52" y1="18" x2="52" y2="150" stroke="#555" stroke-width="2"/>`;
  for (let y = 26; y < 150; y += 11) s += `<line x1="40" y1="${y}" x2="52" y2="${y}" stroke="#777"/>`;
  s += `<line x1="40" y1="18" x2="95" y2="18" stroke="#333" stroke-width="3"/><rect x="88" y="146" width="55" height="9" fill="#cfe3f7" stroke="#4a86c5"/>`;
  for (const [lab, f] of marks) { const y = 18 + 132 * f; s += `<line x1="100" y1="${y}" x2="116" y2="${y}" stroke="#2457c5"/>${T(121, y + 4, lab, "start", 10)}`; }
  s += T(30, 152, "A", "end", 10) + refLine(8, 160, 150);
  return svg(165, 165, s);
}
function springCartSVG(opts = {}) {
  const coils = n => { let d = "M14,62"; for (let i = 0; i < n; i++) d += ` l4,-8 l4,16 l4,-8`; return d; };
  return svg(200, 90, `<line x1="10" y1="40" x2="10" y2="74" stroke="#333" stroke-width="3"/><path d="${coils(opts.long ? 8 : 4)}" ${S}/>
    <rect x="${opts.long ? 112 : 64}" y="50" width="46" height="22" rx="3" ${S}/><circle cx="${opts.long ? 122 : 74}" cy="76" r="4" ${S}/><circle cx="${opts.long ? 148 : 100}" cy="76" r="4" ${S}/>
    <line x1="5" y1="80" x2="195" y2="80" stroke="#333"/>${opts.ramp ? `<path d="M160,80 Q185,78 195,40" ${S}/>` : ""}${opts.label ? T(100, 20, opts.label, "middle", 9) : ""}`);
}
function stairsSVG() {
  let d = "M10,100"; for (let i = 0; i < 8; i++) d += ` h14 v-10`;
  return svg(190, 112, `<path d="${d} h40" ${S}/><circle cx="20" cy="84" r="4" ${S}/><line x1="20" y1="88" x2="20" y2="98" stroke="#333"/>${refLine(5, 185, 100)}`);
}
function bungeeSVG() {
  return svg(170, 150, `<rect x="10" y="12" width="70" height="10" ${S}/><path d="M60,22 C62,50 58,80 60,100" stroke="#2457c5" stroke-width="1.4" fill="none" stroke-dasharray="3 2"/><circle cx="60" cy="104" r="4" ${S}/>
    <rect x="0" y="135" width="170" height="14" fill="#cfe3f7" stroke="#4a86c5"/>${T(150, 132, "water", "end", 8)}`);
}
function pendulumSVG() {
  return svg(150, 115, `<line x1="20" y1="10" x2="130" y2="10" stroke="#333" stroke-width="2"/><line x1="75" y1="10" x2="40" y2="78" stroke="#333"/><circle cx="40" cy="82" r="6" ${S}/>
    <line x1="75" y1="10" x2="75" y2="98" stroke="#999" stroke-dasharray="3 2"/><circle cx="75" cy="102" r="6" stroke="#999" fill="none"/><path d="M75,40 A30,30 0 0 0 62,37" ${S}/>${T(70, 52, "θ", "end", 10)}${refLine(5, 145, 108)}`);
}

/* ===================== A1: energy identification (LOL) ===================== */
const ID_SCEN = {
  pendulum: { text: "A student pulls a pendulum bob to the side and releases it from rest. It swings through its lowest point and up the other side. The reference level is at the bob's lowest point. Neglect loss.",
    states: [qual("a", "released", "G"), qual("b", "lowest point", "K"), qual("c", "top, other side", "G")], flows: [qflow("a", "b"), qflow("b", "c")], closed: "Yes" },
  track: { text: "A student releases a physics cart from rest at the top of a curved track. It rolls down to the bottom (the reference level) and partway up the next rise. Neglect loss.",
    states: [qual("a", "released", "G"), qual("b", "bottom", "K"), qual("c", "partway up", "GK")], flows: [qflow("a", "b"), qflow("b", "c")], closed: "Yes" },
  drop: { text: "A student drops a ball from rest off the top of a building. Neglect air resistance. The reference level is the ground, and (c) is just before the ball hits the ground.",
    states: [qual("a", "released", "G"), qual("b", "halfway down", "GK"), qual("c", "just before impact", "K")], flows: [qflow("a", "b"), qflow("b", "c")], closed: "Yes" },
  slingshot: { text: "A student holds a rock at rest in a stretched slingshot, then releases it. Its height doesn't change (the reference level is at the rock). Neglect loss.",
    states: [qual("a", "held, band stretched", "E"), qual("b", "just after release", "K")], flows: [qflow("a", "b")], closed: "Yes" },
  springcart: { text: "A cart with a compressed spring is at rest on a level track. A student presses a button, and the spring pushes off the wall. At (b) the spring is back to its natural length. Neglect loss.",
    states: [qual("a", "at rest, spring compressed", "E"), qual("b", "spring at natural length", "K")], flows: [qflow("a", "b")], closed: "Yes" },
  cannon: { text: "A student fires a cannonball straight up. The explosion pushes the ball along the barrel (a → b). Neglect the ball's starting height and air resistance. (c) is the highest point.",
    states: [qual("a", "at rest in barrel", ""), qual("b", "rising", "GK"), qual("c", "highest point", "G")], flows: [qflow("a", "b", 1, 0), qflow("b", "c")], closed: "No" },
  coast: { text: "A bicyclist starts at rest at the top of a hill and coasts down to the bottom (the reference level) without pedaling. Friction and drag act on her.",
    states: [qual("a", "at rest at top", "G"), qual("b", "bottom", "K")], flows: [qflow("a", "b", 0, 1)], closed: "No" },
  push: { text: "A cart is at rest on a level track. A student pushes it to the right, and then lets go so it rolls on its own. Neglect loss.",
    states: [qual("a", "at rest", ""), qual("b", "just after the push", "K"), qual("c", "rolling later", "K")], flows: [qflow("a", "b", 1, 0), qflow("b", "c")], closed: "No" },
  bungee: { text: "A student steps off a platform on a bungee cord. (b) is when the cord first becomes straight, (c) is while it stretches, and (d) is her lowest point, at the reference level. Neglect loss and the work of the jump.",
    states: [qual("a", "at rest on platform", "G"), qual("b", "cord just straight", "GK"), qual("c", "cord stretching", "GKE"), qual("d", "lowest point", "E")], flows: [qflow("a", "b"), qflow("b", "c"), qflow("c", "d")], closed: "Yes" },
  pedalup: { text: "A bicyclist starts at rest at the bottom of a hill, pedals to the top, and then coasts down the other side to the bottom. Friction and drag act the whole time.",
    states: [qual("a", "at rest, bottom", ""), qual("b", "top, still moving", "GK"), qual("c", "bottom, other side", "K")], flows: [qflow("a", "b", 1, 1), qflow("b", "c", 0, 1)], closed: "No" },
  lift: { text: "A ball is at rest on the ground. A student lifts it and holds it at rest above her head, then drops it. (c) is just before it hits the ground (the reference level). Neglect loss.",
    states: [qual("a", "at rest on ground", ""), qual("b", "held overhead", "G"), qual("c", "just before landing", "K")], flows: [qflow("a", "b", 1, 0), qflow("b", "c")], closed: "No" },
};
function genA1(rng, variant) {
  const s = ID_SCEN[variant];
  const spec = [
    energyPart("a", "Energy flow (LOL) diagram", s.states, s.flows, false, ["E1", "E3"]),
    choice("b", `Is the total energy of the system the same at (${s.states[0].label}) and (${s.states[s.states.length - 1].label})?`, ["Yes", "No"], s.closed),
    explain("c", "Explain your answer to (b) using Work and Loss.", s.closed === "Yes" ? "No energy enters or leaves the system (no Work, no Loss), so the total stays the same; it only changes form." :
      `Energy ${s.flows.some(f => f.W) ? "enters the system as Work" : ""}${s.flows.some(f => f.W) && s.flows.some(f => f.L) ? " and " : ""}${s.flows.some(f => f.L) ? "leaves the system as Loss" : ""}, so the total changes.`,
      ["Work adds energy to the system; Loss removes it", "With no Work or Loss, energy only changes form and the total is constant"]),
  ];
  spec[1].skills = ["E2", "E6"];
  const html = body(s.text, "(a) Complete the energy flow diagram: show the energy present at each time and any Work or Loss between times. Then answer (b) and (c).", "",
    energyBlock(spec[0]) + choiceRows([spec[1]]) + explainBlock(spec[2], 2));
  return { html, statement: s.text, givens: {}, spec, summary: variant };
}

/* ===================== A2: compare cases ===================== */
function genA2(rng, variant) {
  const C = ["Case A", "Case B", "Equal"], other = c => c === "Case A" ? "Case B" : "Case A";
  const big = rng.pick(["Case A", "Case B"]);
  let text, rows, model, ideas;
  if (variant === "ramps") {
    const h = sf3(rng.uni(0.4, 1.2));
    text = `Two identical carts are released from rest at the top of two frictionless ramps that are both ${fmt3(h)} m tall. The ramp in ${big} is steeper and shorter.`;
    rows = [choice("a", "Which cart has more GPE at the top?", C, "Equal"), choice("b", "Which cart reaches the bottom in less time?", C, big), choice("c", "Which cart is faster at the bottom?", C, "Equal")];
    model = "Same mass and same height, so the same GPE turns into the same KE: the final speeds are equal. Only the time differs."; ideas = ["GPE depends on height, not ramp length", "All the GPE becomes KE, so equal GPE gives equal speed"];
  } else if (variant === "mass") {
    const h = sf3(rng.uni(0.4, 1.2));
    text = `Two carts are released from rest at the top of identical frictionless ramps, ${fmt3(h)} m tall. The cart in ${big} has twice the mass.`;
    rows = [choice("a", "Which cart has more GPE at the top?", C, big), choice("b", "Which cart has more KE at the bottom?", C, big), choice("c", "Which cart is faster at the bottom?", C, "Equal")];
    model = "The heavier cart has more GPE and more KE, but mgh = ½mv² gives v = √(2gh): mass cancels, so the speeds are equal."; ideas = ["GPE and KE are both proportional to mass", "Mass cancels in mgh = ½mv², so the speed depends only on height"];
  } else if (variant === "push") {
    const F = sf3(rng.uni(10, 40)), d = sf3(rng.uni(1, 3));
    text = `Two students each push a cart from rest with the same ${fmt3(F)} N force for the same ${fmt3(d)} m on a level, frictionless track. The cart in ${big} has more mass.`;
    rows = [choice("a", "On which cart is more work done?", C, "Equal"), choice("b", "Which cart has more KE at the end?", C, "Equal"), choice("c", "Which cart is faster at the end?", C, other(big))];
    model = "W = F·d is the same, so both carts gain the same KE. With equal KE, the cart with less mass must be moving faster."; ideas = ["Equal force and distance give equal work", "Equal KE with less mass means more speed (KE = ½mv²)"];
  } else {
    const t1 = sf3(rng.uni(5, 9)), t2 = sf3(t1 * rng.uni(1.3, 1.8));
    const fast = big;
    text = `Two students with the same mass climb the same flight of stairs. The student in ${fast} takes ${fmt3(t1)} s and the student in ${other(fast)} takes ${fmt3(t2)} s.`;
    rows = [choice("a", "Which student does more work?", C, "Equal"), choice("b", "Which student has the greater power output?", C, fast), choice("c", "Which student gains more GPE?", C, "Equal")];
    model = "Both gain the same GPE (same mass and height), so they do the same work. Power is work divided by time, so the faster student has more power."; ideas = ["Work = gain in GPE = mgh, the same for both", "P = W/t: less time means more power"];
  }
  rows.forEach(r => r.skills = variant === "stairs" ? ["E13"] : ["E5", "E9"]);
  const spec = [...rows, explain("d", "Justify your answer to (c) using energy.", model, ideas)];
  const html = body(text, "", "", choiceRows(rows) + explainBlock(spec[3], 3));
  return { html, statement: text, givens: {}, spec, summary: `${variant}, ${big}` };
}

/* ===================== B1: energy accounting (bar charts) ===================== */
function genB1(rng, variant) {
  let text, states, flows, spec, givens, fig;
  const eqA = "E<sub>i</sub> + W − L = E<sub>f</sub>";
  if (variant === "pedalcoast") {
    const W = nice(rng.uni(400, 700)), L1 = nice(rng.uni(30, 100)), GB = nice(rng.uni(0.5, 0.8) * (W - L1)), L2 = nice(rng.uni(40, Math.min(150, 0.8 * GB)));
    const KB = W - L1 - GB, KC = W - L1 - L2;
    text = `A bicyclist starts at rest at the bottom of a hill (A), pedals to the top (B), then coasts down to the bottom on the other side (C). From A to B she does ${J(W)} of work and ${J(L1)} is lost. At B her GPE is ${J(GB)}. From B to C, ${J(L2)} is lost.`;
    states = [state("A", "at rest, bottom"), state("B", "top", { GPE: GB, KE: KB }), state("C", "bottom", { KE: KC })]; flows = [flow("A", "B", W, L1), flow("B", "C", 0, L2)];
    givens = { W: { value: W, unit: "J" }, L_AB: { value: L1, unit: "J" }, GPE_B: { value: GB, unit: "J" }, L_BC: { value: L2, unit: "J" } };
    spec = [P("b", "KE at B", KB, "J", "W - L_AB - GPE_B", [], `E<sub>A</sub> + W − L = GPE<sub>B</sub> + KE<sub>B</sub>`, `KE<sub>B</sub> = W − L − GPE<sub>B</sub>`, ["E6"]),
      P("c", "KE at C", KC, "J", "GPE_B + {b} - L_BC", ["b"], `GPE<sub>B</sub> + KE<sub>B</sub> − L = KE<sub>C</sub>`, `KE<sub>C</sub> = GPE<sub>B</sub> + KE<sub>B</sub> − L`, ["E6"])];
    fig = hillSVG(["A", "B", "C"], "up");
  } else if (variant === "coastpedal") {
    const Ga = nice(rng.uni(300, 500)), L1 = nice(rng.uni(50, 140)), W = nice(rng.uni(50, 150)), L2 = nice(rng.uni(30, 100));
    const Kb = Ga - L1, Gc = nice((Kb + W - L2) * rng.uni(0.2, 0.6)), Kc = Kb + W - L2 - Gc;
    text = `A bicyclist starts at rest at the top of a hill (a) and coasts down into a valley (b), then pedals up a smaller hill (c). At (a) her GPE is ${J(Ga)}. From a to b, ${J(L1)} is lost. From b to c she does ${J(W)} of work and ${J(L2)} is lost. At (c) her GPE is ${J(Gc)}.`;
    states = [state("a", "at rest, top", { GPE: Ga }), state("b", "valley", { KE: Kb }), state("c", "smaller hill", { GPE: Gc, KE: Kc })]; flows = [flow("a", "b", 0, L1), flow("b", "c", W, L2)];
    givens = { GPE_a: { value: Ga, unit: "J" }, L_ab: { value: L1, unit: "J" }, W: { value: W, unit: "J" }, L_bc: { value: L2, unit: "J" }, GPE_c: { value: Gc, unit: "J" } };
    spec = [P("b", "KE at b", Kb, "J", "GPE_a - L_ab", [], `GPE<sub>a</sub> − L = KE<sub>b</sub>`, `KE<sub>b</sub> = GPE<sub>a</sub> − L`, ["E6"]),
      P("c", "KE at c", Kc, "J", "{b} + W - L_bc - GPE_c", ["b"], `KE<sub>b</sub> + W − L = GPE<sub>c</sub> + KE<sub>c</sub>`, `KE<sub>c</sub> = KE<sub>b</sub> + W − L − GPE<sub>c</sub>`, ["E6"])];
    fig = hillSVG(["a", "b", "c"], "down");
  } else if (variant === "findwork") {
    const Ki = rng.next() < 0.5 ? 0 : nice(rng.uni(1000, 5000)), L = nice(rng.uni(200, 1500)), Gf = nice(rng.uni(2000, 8000)), Kf = nice(rng.uni(500, 3000));
    const W = Gf + Kf + L - Ki;
    text = Ki ? `A cyclist moving with ${J(Ki)} of kinetic energy pedals up a hill. During the climb, ${J(L)} is lost to friction and drag. At the top, her GPE is ${J(Gf)} and her KE is ${J(Kf)}. How much work did she do?`
      : `A cyclist starts at rest and pedals up a hill. During the climb, ${J(L)} is lost to friction and drag. At the top, her GPE is ${J(Gf)} and her KE is ${J(Kf)}. How much work did she do?`;
    states = [state("i", "start", { KE: Ki }), state("f", "top", { GPE: Gf, KE: Kf })]; flows = [flow("i", "f", W, L)];
    givens = { KE_i: { value: Ki, unit: "J" }, L: { value: L, unit: "J" }, GPE_f: { value: Gf, unit: "J" }, KE_f: { value: Kf, unit: "J" } };
    spec = [P("b", "Work done by the cyclist", W, "J", "GPE_f + KE_f + L - KE_i", [], eqA, "W = E<sub>f</sub> + L − E<sub>i</sub>", ["E6"])];
    fig = hillSVG(["i", "", "f"], "up");
  } else if (variant === "findloss") {
    const Gi = nice(rng.uni(5000, 9000)), Kf = nice(rng.uni(0.5, 0.85) * Gi), m = sf3(rng.uni(55, 90));
    text = `A ${fmt3(m)} kg bicyclist starts at rest at the top of a hill, where her GPE is ${J(Gi)}. She coasts to the bottom (the reference level), where her KE is ${J(Kf)}.`;
    states = [state("i", "top, at rest", { GPE: Gi }), state("f", "bottom", { KE: Kf })]; flows = [flow("i", "f", 0, Gi - Kf)];
    givens = { m: { value: m, unit: "kg" }, GPE_i: { value: Gi, unit: "J" }, KE_f: { value: Kf, unit: "J" } };
    spec = [P("b", "Energy lost", Gi - Kf, "J", "GPE_i - KE_f", [], eqA, "L = GPE<sub>i</sub> − KE<sub>f</sub>", ["E6"]),
      P("c", "Speed at the bottom", Math.sqrt(2 * Kf / m), "m/s", "sqrt(2 * KE_f / m)", [], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
    fig = hillSVG(["i", "f"], "slope");
  } else { // slingshot
    const W = nice(rng.uni(100, 500)), m = sf3(rng.uni(0.05, 0.3));
    text = `A student does ${J(W)} of work pulling back a slingshot (a → b) and holds the ${fmt3(m)} kg rock at rest. She then releases it (b → c). Neglect loss and any change in height.`;
    states = [state("a", "at rest, unstretched"), state("b", "held, stretched", { EPE: W }), state("c", "just after release", { KE: W })]; flows = [flow("a", "b", W, 0), flow("b", "c")];
    givens = { W: { value: W, unit: "J" }, m: { value: m, unit: "kg" } };
    spec = [P("b", "EPE at b", W, "J", "W", [], eqA, "EPE<sub>b</sub> = W", ["E6", "E11"]),
      P("c", "Launch speed at c", Math.sqrt(2 * W / m), "m/s", "sqrt(2 * {b} / m)", ["b"], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
    fig = "";
  }
  spec.unshift(energyPart("a", "Energy bar charts", states, flows, true, ["E3", "E4"]), GU);
  const html = body(text, `(a) Complete the bar charts with values in joules, including Work and Loss between states. Then find ${spec.slice(2).map(p => `(${p.tag})`).join(", ")}.`, fig,
    energyBlock(spec[0]) + guBlock() + workTableSym(spec));
  return { html, statement: text, givens, spec, summary: variant };
}

/* ===================== B2: Bellyflop Benny ===================== */
function genB2(rng, variant) {
  const m = sf3(rng.int(60, 110)), GB = nice(m * G * rng.uni(8, 15)), h = GB / (m * G);
  const marks = [["B", 0], ["C", 0.25], ["E", 0.5], ["G", 1]];
  const givens = { m: { value: m, unit: "kg" }, GPE_B: { value: GB, unit: "J" }, g: { value: G, unit: "m/s^2" } };
  let text, spec, ask;
  if (variant === "energy") {
    const KF = nice(rng.uni(0.58, 0.9) * GB), GD = nice(rng.uni(0.53, 0.72) * GB), KX = nice(rng.uni(0.3, 0.8) * GB);
    Object.assign(givens, { KE_F: { value: KF, unit: "J" }, GPE_D: { value: GD, unit: "J" }, KE_x: { value: KX, unit: "J" } });
    marks.push(["D", 1 - GD / GB], ["F", KF / GB]);
    text = `Bellyflop Benny (mass ${fmt3(m)} kg) climbs a ladder from the ground (A) to a diving platform (B) and steps off. His GPE at B is ${J(GB)}. C is a quarter of the way down, E is halfway down, and G is just before he hits the water at the reference level. At F his KE is ${J(KF)}, and at D his GPE is ${J(GD)}. Neglect air resistance.`;
    spec = [
      energyPart("a", "Energy bar charts", [state("B", "platform", { GPE: GB }), state("C", "¼ of the way down", { GPE: .75 * GB, KE: .25 * GB }), state("E", "halfway down", { GPE: .5 * GB, KE: .5 * GB }), state("G", "just before water", { KE: GB })],
        [flow("B", "C"), flow("C", "E"), flow("E", "G")], true, ["E4", "E6"]), GU,
      P("b", "GPE at F", GB - KF, "J", "GPE_B - KE_F", [], "E<sub>total</sub> = GPE + KE", "GPE<sub>F</sub> = E<sub>total</sub> − KE<sub>F</sub>", ["E6"]),
      P("c", "KE at D", GB - GD, "J", "GPE_B - GPE_D", [], "E<sub>total</sub> = GPE + KE", "KE<sub>D</sub> = E<sub>total</sub> − GPE<sub>D</sub>", ["E6"]),
      P("d", "Height of the platform", h, "m", "GPE_B / (m * g)", [], "GPE = mgh", "h = GPE / (mg)", ["E5"]),
      P("e", "Height of D", GD / (m * G), "m", "GPE_D / (m * g)", [], "GPE = mgh", "h = GPE / (mg)", ["E5"]),
      P("f", `Height when his KE is ${J(KX)}`, (GB - KX) / (m * G), "m", "(GPE_B - KE_x) / (m * g)", [], "E<sub>total</sub> = mgh + KE", "h = (E<sub>total</sub> − KE) / (mg)", ["E5", "E6"]),
    ];
    ask = "(a) Complete the bar charts with values in joules. Then find (b)–(f).";
  } else {
    const GX = nice(rng.uni(0.2, 0.8) * GB), vI = Math.sqrt(2 * GB / m), vx = sf3(rng.uni(0.3, 0.8) * vI), hy = sf3(rng.uni(0.2, 0.8) * h);
    Object.assign(givens, { GPE_x: { value: GX, unit: "J" }, v_x: { value: vx, unit: "m/s" }, h_y: { value: hy, unit: "m" } });
    text = `Bellyflop Benny (mass ${fmt3(m)} kg) steps off a diving platform where his GPE is ${J(GB)}, and falls into the pool at the reference level. Neglect air resistance.`;
    spec = [GU,
      P("a", "Impact speed at the water", vI, "m/s", "sqrt(2 * GPE_B / m)", [], "GPE<sub>top</sub> = KE<sub>bottom</sub> = ½mv²", "v = √(2KE / m)", ["E5", "E6"]),
      P("b", "Speed halfway down", Math.sqrt(GB / m), "m/s", "sqrt(GPE_B / m)", [], "KE = ½ E<sub>total</sub> = ½mv²", "v = √(2KE / m)", ["E5", "E6", "E9"]),
      P("c", `Speed when his GPE is ${J(GX)}`, Math.sqrt(2 * (GB - GX) / m), "m/s", "sqrt(2 * (GPE_B - GPE_x) / m)", [], "E<sub>total</sub> = GPE + ½mv²", "v = √(2(E<sub>total</sub> − GPE) / m)", ["E5", "E6"]),
      P("d", `Height when he is moving at ${fmt3(vx)} m/s`, (GB - 0.5 * m * vx * vx) / (m * G), "m", "(GPE_B - 0.5 * m * v_x^2) / (m * g)", [], "E<sub>total</sub> = mgh + ½mv²", "h = (E<sub>total</sub> − ½mv²) / (mg)", ["E5", "E6"]),
      P("e", `Speed when he is ${fmt3(hy)} m above the water`, Math.sqrt(2 * (GB - m * G * hy) / m), "m/s", "sqrt(2 * (GPE_B - m * g * h_y) / m)", [], "E<sub>total</sub> = mgh + ½mv²", "v = √(2(E<sub>total</sub> − mgh) / m)", ["E5", "E6"]),
    ];
    ask = "Find (a)–(e). Hint: find the energies first, then the speed or height.";
  }
  const inner = (spec[0].type === "energy" ? energyBlock(spec[0]) : "") + guBlock() + workTableSym(spec);
  return { html: body(text, ask, ladderSVG(marks), inner), statement: text, givens, spec, summary: `${variant}; m ${fmt3(m)} kg, GPE_B ${fmtJ(GB)} J` };
}

/* ===================== C1: embedded math ===================== */
function genC1(rng, variant) {
  const items = {
    v: n => { const m = sf3(rng.uni(40, 90)), KE = nice(rng.uni(500, 4000)); return { text: `A ${fmt3(m)} kg cyclist has ${J(KE)} of kinetic energy.`, givens: { [`m_${n}`]: { value: m, unit: "kg" }, [`KE_${n}`]: { value: KE, unit: "J" } },
      parts: [t => P(t, "Her speed", Math.sqrt(2 * KE / m), "m/s", `sqrt(2 * KE_${n} / m_${n})`, [], "KE = ½mv²", "v = √(2KE / m)", ["E5"])] }; },
    KE: n => { const m = sf3(rng.uni(40, 90)), v = sf3(rng.uni(3, 14)); return { text: `A ${fmt3(m)} kg runner moves at ${fmt3(v)} m/s.`, givens: { [`m_${n}`]: { value: m, unit: "kg" }, [`v_${n}`]: { value: v, unit: "m/s" } },
      parts: [t => P(t, "Her kinetic energy", 0.5 * m * v * v, "J", `0.5 * m_${n} * v_${n}^2`, [], "KE = ½mv²", "", ["E5"])] }; },
    h: n => { const m = sf3(rng.uni(40, 90)), GPE = nice(m * G * rng.uni(3, 20)); return { text: `A ${fmt3(m)} kg student on a balcony has ${J(GPE)} of gravitational potential energy.`, givens: { [`m_${n}`]: { value: m, unit: "kg" }, [`GPE_${n}`]: { value: GPE, unit: "J" } },
      parts: [t => P(t, "Height of the balcony", GPE / (m * G), "m", `GPE_${n} / (m_${n} * g)`, [], "GPE = mgh", "h = GPE / (mg)", ["E5"])] }; },
    GPE: n => { const m = sf3(rng.uni(40, 90)), h = sf3(rng.uni(3, 20)); return { text: `A ${fmt3(m)} kg student stands ${fmt3(h)} m above the reference level.`, givens: { [`m_${n}`]: { value: m, unit: "kg" }, [`h_${n}`]: { value: h, unit: "m" } },
      parts: [t => P(t, "Her gravitational potential energy", m * G * h, "J", `m_${n} * g * h_${n}`, [], "GPE = mgh", "", ["E5"])] }; },
    F: n => { const W = nice(rng.uni(100, 600)), d = sf3(rng.uni(0.5, 3)); return { text: `A student does ${J(W)} of work pushing a cart ${fmt3(d)} m.`, givens: { [`W_${n}`]: { value: W, unit: "J" }, [`d_${n}`]: { value: d, unit: "m" } },
      parts: [t => P(t, "Average force of her push", W / d, "N", `W_${n} / d_${n}`, [], "W = F·d", "F = W / d", ["E7"])] }; },
    thrust: n => { const Ft = sf3(rng.uni(60, 150)), Fd = sf3(Ft * rng.uni(0.1, 0.5)), d = sf3(rng.uni(40, 120)); return { text: `A cyclist pedals ${fmt3(d)} m. Her pedaling produces ${fmt3(Ft)} N of thrust, and she experiences ${fmt3(Fd)} N of drag.`,
      givens: { [`F_t${n}`]: { value: Ft, unit: "N" }, [`F_d${n}`]: { value: Fd, unit: "N" }, [`d_${n}`]: { value: d, unit: "m" } },
      parts: [t => P(t, "Work done by her pedaling", Ft * d, "J", `F_t${n} * d_${n}`, [], "W = F·d", "", ["E7"]), t => P(t, "Energy lost to drag", Fd * d, "J", `F_d${n} * d_${n}`, [], "L = F·d", "", ["E7"])] }; },
  };
  const sets = { set1: ["v", "h", "thrust"], set2: ["KE", "h", "F"], set3: ["v", "GPE", "F"], set4: ["KE", "thrust", "h"] }[variant];
  const tags = "abcdefg".split(""); let ti = 0; const givens = {}, spec = [GU], texts = [];
  sets.forEach((k, i) => { const it = items[k](i + 1); Object.assign(givens, it.givens);
    const ps = it.parts.map(f => f(tags[ti++])); spec.push(...ps); texts.push(`(${ps.map(p => p.tag).join(", ")}) ${it.text}`); });
  givens.g = { value: G, unit: "m/s^2" };
  const text = texts.join(" ");
  const html = body(texts.map(t => t).join("<br>"), "Find each unknown. Start from the definition equation, solve it for the unknown, then substitute.", "", guBlock() + workTableSym(spec));
  return { html, statement: text, givens, spec, summary: variant };
}

/* ===================== D1: complete problems 1 (no Work or Loss) ===================== */
function genD1(rng, variant) {
  let text, spec, givens, fig, states;
  if (variant === "ramp") {
    const m = sf3(rng.uni(1, 3)), h = sf3(rng.uni(0.3, 1.0)), s = sf3(rng.uni(1.5, 3)), GPE = m * G * h;
    text = `A ${fmt3(m)} kg cart is released from rest at the top of a ramp that is ${fmt3(h)} m tall and ${fmt3(s)} m long. Neglect friction and drag. Find the cart's speed at the bottom.`;
    givens = { m: { value: m, unit: "kg" }, h: { value: h, unit: "m" }, s: { value: s, unit: "m", note: "not needed" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "top, at rest", { GPE }), state("f", "bottom", { KE: GPE })];
    spec = [P("b", "GPE at the top", GPE, "J", "m * g * h", [], "GPE = mgh", "", ["E5"]), P("c", "KE at the bottom", GPE, "J", "{b}", ["b"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "KE<sub>f</sub> = GPE<sub>i</sub>", ["E6"]),
      P("d", "Speed at the bottom", Math.sqrt(2 * G * h), "m/s", "sqrt(2 * {c} / m)", ["c"], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
    fig = rampSVG(`${fmt3(h)} m`, `${fmt3(s)} m`);
  } else if (variant === "wrecking") {
    const m = sf3(rng.uni(40, 100)), v = sf3(rng.uni(8, 16)), hf = sf3(rng.uni(2, 7)), KE = 0.5 * m * v * v, Gf = m * G * hf;
    text = `An engineer needs a ${fmt3(m)} kg wrecking ball to be moving at ${fmt3(v)} m/s when it hits a building at a point ${fmt3(hf)} m above the ground (the reference level). From what height must the ball be released from rest? Neglect drag.`;
    givens = { m: { value: m, unit: "kg" }, v: { value: v, unit: "m/s" }, h_f: { value: hf, unit: "m" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "released", { GPE: KE + Gf }), state("f", "hits building", { GPE: Gf, KE })];
    spec = [P("b", "KE when it hits", KE, "J", "0.5 * m * v^2", [], "KE = ½mv²", "", ["E5"]), P("c", "GPE when it hits", Gf, "J", "m * g * h_f", [], "GPE = mgh", "", ["E5"]),
      P("d", "GPE at release", KE + Gf, "J", "{b} + {c}", ["b", "c"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "GPE<sub>i</sub> = GPE<sub>f</sub> + KE<sub>f</sub>", ["E6"]),
      P("e", "Release height", (KE + Gf) / (m * G), "m", "{d} / (m * g)", ["d"], "GPE = mgh", "h = GPE / (mg)", ["E5"])];
    fig = pendulumSVG();
  } else if (variant === "coaster") {
    const m = sf3(rng.uni(200, 600)), h1 = sf3(rng.uni(20, 45)), v1 = sf3(rng.uni(2, 8)), h2 = sf3(rng.uni(5, 0.6 * h1));
    const G1 = m * G * h1, K1 = 0.5 * m * v1 * v1, G2 = m * G * h2, K2 = G1 + K1 - G2;
    text = `A ${fmt3(m)} kg roller coaster car passes over the top of a hill ${fmt3(h1)} m high at ${fmt3(v1)} m/s. It rolls down and over the top of a second hill ${fmt3(h2)} m high. Neglect friction and drag. Find its speed at the top of the second hill.`;
    givens = { m: { value: m, unit: "kg" }, h_1: { value: h1, unit: "m" }, v_1: { value: v1, unit: "m/s" }, h_2: { value: h2, unit: "m" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "top of first hill", { GPE: G1, KE: K1 }), state("f", "top of second hill", { GPE: G2, KE: K2 })];
    spec = [P("b", "GPE at the first hill", G1, "J", "m * g * h_1", [], "GPE = mgh", "", ["E5"]), P("c", "KE at the first hill", K1, "J", "0.5 * m * v_1^2", [], "KE = ½mv²", "", ["E5"]),
      P("d", "GPE at the second hill", G2, "J", "m * g * h_2", [], "GPE = mgh", "", ["E5"]),
      P("e", "KE at the second hill", K2, "J", "{b} + {c} - {d}", ["b", "c", "d"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "KE<sub>f</sub> = GPE<sub>i</sub> + KE<sub>i</sub> − GPE<sub>f</sub>", ["E6"]),
      P("f", "Speed at the second hill", Math.sqrt(2 * K2 / m), "m/s", "sqrt(2 * {e} / m)", ["e"], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
    fig = hillSVG(["i", "", "f"], "down");
  } else {
    const m = sf3(rng.uni(0.5, 2)), v = sf3(rng.uni(1, 4)), KE = 0.5 * m * v * v;
    text = `A student releases the spring on a ${fmt3(m)} kg cart at rest. When the spring returns to its natural length, the cart is moving at ${fmt3(v)} m/s. Neglect friction and drag. How much energy was stored in the spring?`;
    givens = { m: { value: m, unit: "kg" }, v: { value: v, unit: "m/s" } };
    states = [state("i", "at rest, compressed", { EPE: KE }), state("f", "spring at natural length", { KE })];
    spec = [P("b", "KE after the launch", KE, "J", "0.5 * m * v^2", [], "KE = ½mv²", "", ["E5"]), P("c", "Energy stored in the spring", KE, "J", "{b}", ["b"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "EPE<sub>i</sub> = KE<sub>f</sub>", ["E6", "E11"])];
    fig = springCartSVG();
  }
  spec.unshift(energyPart("a", "Energy bar charts", states, [flow(states[0].label, states[1].label)], true, ["E3", "E4"]), GU);
  return { html: body(text, `(a) Complete the bar charts with values. Then find ${spec.slice(2).map(p => `(${p.tag})`).join(", ")}.`, fig, energyBlock(spec[0]) + guBlock() + workTableSym(spec)),
    statement: text, givens, spec, summary: variant };
}

/* ===================== D2: complete problems 2–3 (Work and Loss) ===================== */
function genD2(rng, variant) {
  let text, spec, givens, fig = "", states, flows;
  if (variant === "cannon") {
    const m = sf3(rng.uni(20, 80)), F = sf3(rng.uni(30000, 80000)), d = sf3(rng.uni(0.4, 0.9)), W = F * d;
    text = `A cannon fires a ${fmt3(m)} kg ball straight up. The cannon exerts an average force of ${fmtJ(F)} N on the ball along its ${fmt3(d)} m barrel. Neglect the ball's starting height and air resistance. Find the ball's maximum height.`;
    givens = { m: { value: m, unit: "kg" }, F: { value: F, unit: "N" }, d: { value: d, unit: "m" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "at rest in barrel"), state("f", "highest point", { GPE: W })]; flows = [flow("i", "f", W, 0)];
    spec = [P("b", "Work done by the cannon", W, "J", "F * d", [], "W = F·d", "", ["E7"]), P("c", "GPE at the highest point", W, "J", "{b}", ["b"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "GPE<sub>f</sub> = W", ["E6"]),
      P("d", "Maximum height", W / (m * G), "m", "{c} / (m * g)", ["c"], "GPE = mgh", "h = GPE / (mg)", ["E5"])];
  } else if (variant === "coastdrag" || variant === "finddrag") {
    const m = sf3(rng.uni(55, 90)), h = sf3(rng.uni(10, 25)), s = sf3(rng.uni(50, 100)), GPE = m * G * h;
    if (variant === "coastdrag") {
      const Fd = sf3(rng.uni(0.2, 0.6) * GPE / s), L = Fd * s, KE = GPE - L;
      text = `A ${fmt3(m)} kg bicyclist starts at rest at the top of a hill ${fmt3(h)} m high and coasts ${fmt3(s)} m down the slope to the bottom. She experiences ${fmt3(Fd)} N of drag the whole way. Find her speed at the bottom.`;
      givens = { m: { value: m, unit: "kg" }, h: { value: h, unit: "m" }, s: { value: s, unit: "m" }, F_d: { value: Fd, unit: "N" }, g: { value: G, unit: "m/s^2" } };
      states = [state("i", "top, at rest", { GPE }), state("f", "bottom", { KE })]; flows = [flow("i", "f", 0, L)];
      spec = [P("b", "GPE at the top", GPE, "J", "m * g * h", [], "GPE = mgh", "", ["E5"]), P("c", "Energy lost to drag", L, "J", "F_d * s", [], "L = F·d", "", ["E7"]),
        P("d", "KE at the bottom", KE, "J", "{b} - {c}", ["b", "c"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "KE<sub>f</sub> = GPE<sub>i</sub> − L", ["E6"]),
        P("e", "Speed at the bottom", Math.sqrt(2 * KE / m), "m/s", "sqrt(2 * {d} / m)", ["d"], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
    } else {
      const v = sf3(Math.sqrt(2 * GPE * rng.uni(0.4, 0.8) / m)), KE = 0.5 * m * v * v, L = GPE - KE;
      text = `A ${fmt3(m)} kg bicyclist starts at rest at the top of a hill ${fmt3(h)} m high and coasts ${fmt3(s)} m down the slope, reaching ${fmt3(v)} m/s at the bottom. Find the average drag force on her.`;
      givens = { m: { value: m, unit: "kg" }, h: { value: h, unit: "m" }, s: { value: s, unit: "m" }, v: { value: v, unit: "m/s" }, g: { value: G, unit: "m/s^2" } };
      states = [state("i", "top, at rest", { GPE }), state("f", "bottom", { KE })]; flows = [flow("i", "f", 0, L)];
      spec = [P("b", "GPE at the top", GPE, "J", "m * g * h", [], "GPE = mgh", "", ["E5"]), P("c", "KE at the bottom", KE, "J", "0.5 * m * v^2", [], "KE = ½mv²", "", ["E5"]),
        P("d", "Energy lost", L, "J", "{b} - {c}", ["b", "c"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "L = GPE<sub>i</sub> − KE<sub>f</sub>", ["E6"]),
        P("e", "Average drag force", L / s, "N", "{d} / s", ["d"], "L = F·d", "F = L / d", ["E7"])];
    }
    fig = rampSVG("", "");
  } else if (variant === "thrust") {
    const m = sf3(rng.uni(55, 90)), h = sf3(rng.uni(5, 20)), s = sf3(rng.uni(60, 120)), v = sf3(rng.uni(1, 4)), Fd = sf3(rng.uni(10, 30));
    const GPE = m * G * h, KE = 0.5 * m * v * v, L = Fd * s, W = GPE + KE + L;
    text = `A ${fmt3(m)} kg bicyclist starts at rest and pedals ${fmt3(s)} m up a hill ${fmt3(h)} m high, reaching ${fmt3(v)} m/s at the top despite ${fmt3(Fd)} N of drag. Find the average thrust her pedaling produces.`;
    givens = { m: { value: m, unit: "kg" }, h: { value: h, unit: "m" }, s: { value: s, unit: "m" }, v: { value: v, unit: "m/s" }, F_d: { value: Fd, unit: "N" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "bottom, at rest"), state("f", "top", { GPE, KE })]; flows = [flow("i", "f", W, L)];
    spec = [P("b", "GPE at the top", GPE, "J", "m * g * h", [], "GPE = mgh", "", ["E5"]), P("c", "KE at the top", KE, "J", "0.5 * m * v^2", [], "KE = ½mv²", "", ["E5"]),
      P("d", "Energy lost to drag", L, "J", "F_d * s", [], "L = F·d", "", ["E7"]),
      P("e", "Work done by her pedaling", W, "J", "{b} + {c} + {d}", ["b", "c", "d"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "W = E<sub>f</sub> + L", ["E6"]),
      P("f", "Average thrust", W / s, "N", "{e} / s", ["e"], "W = F·d", "F = W / d", ["E7"])];
    fig = rampSVG("", "");
  } else { // hike
    const m = sf3(rng.uni(55, 95)), h = sf3(rng.uni(300, 1500)), s = sf3(rng.uni(2000, 10000)), Fd = sf3(rng.uni(2, 10)), eff = sf3(rng.uni(20, 30));
    const GPE = m * G * h, L = Fd * s, W = GPE + L, food = W / (eff / 100);
    text = `A ${fmt3(m)} kg teacher hikes up a mountain ${fmt3(h)} m high along a ${fmtJ(s)} m trail, against ${fmt3(Fd)} N of drag. He starts and ends at rest. His body turns food energy into work with ${fmt3(eff)}% efficiency. How many food Calories (kilocalories) does he burn? (1 kcal = 4,184 J)`;
    givens = { m: { value: m, unit: "kg" }, h: { value: h, unit: "m" }, s: { value: s, unit: "m" }, F_d: { value: Fd, unit: "N" }, eff: { value: eff, unit: "%" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "bottom, at rest"), state("f", "summit, at rest", { GPE })]; flows = [flow("i", "f", W, L)];
    spec = [P("b", "GPE at the summit", GPE, "J", "m * g * h", [], "GPE = mgh", "", ["E5"]), P("c", "Energy lost to drag", L, "J", "F_d * s", [], "L = F·d", "", ["E7"]),
      P("d", "Work done by the hiker", W, "J", "{b} + {c}", ["b", "c"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "W = GPE<sub>f</sub> + L", ["E6"]),
      P("e", "Food energy used", food, "J", "{d} / (eff / 100)", ["d"], "efficiency = W / E<sub>food</sub>", "E<sub>food</sub> = W / efficiency", ["E16"]),
      P("f", "Food Calories burned", food / 4184, "kcal", "{e} / 4184", ["e"], "1 kcal = 4,184 J", "", ["E16"])];
  }
  spec.unshift(energyPart("a", "Energy bar charts", states, flows, true, ["E3", "E4"]), GU);
  return { html: body(text, `(a) Complete the bar charts with values, including Work and Loss. Then find ${spec.slice(2).map(p => `(${p.tag})`).join(", ")}.`, fig, energyBlock(spec[0]) + guBlock() + workTableSym(spec)),
    statement: text, givens, spec, summary: variant };
}

/* ===================== E1: Hooke's law ===================== */
function genE1(rng, variant) {
  let text, spec, givens;
  if (variant === "hang") {
    const L0 = sf3(rng.uni(0.2, 0.4)), k = sf3(rng.uni(100, 600)), m1 = sf3(rng.uni(1, 5));
    const L1 = sf3(L0 + m1 * G / k), x1 = L1 - L0, F1 = m1 * G, kk = F1 / x1;
    const L2 = sf3(L0 + x1 * rng.uni(1.5, 2.5)), m3 = sf3(rng.uni(1, 5));
    text = `Identical springs have a natural length of ${fmt3(L0)} m. When a ${fmt3(m1)} kg mass hangs at rest from one spring, the spring is ${fmt3(L1)} m long.`;
    givens = { L_0: { value: L0, unit: "m" }, m_1: { value: m1, unit: "kg" }, L_1: { value: L1, unit: "m" }, L_2: { value: L2, unit: "m" }, m_3: { value: m3, unit: "kg" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "Stretch of the spring", x1, "m", "L_1 - L_0", [], "Δx = L − L<sub>0</sub>", "", ["E10"]),
      P("b", "Spring force (the mass hangs at rest)", F1, "N", "m_1 * g", [], "F<sub>el</sub> = mg", "", ["E10"]),
      P("c", "Spring constant", kk, "N/m", "{b} / {a}", ["a", "b"], "F<sub>el</sub> = kΔx", "k = F / Δx", ["E10"]),
      P("d", `Mass that makes the spring ${fmt3(L2)} m long`, kk * (L2 - L0) / G, "kg", "{c} * (L_2 - L_0) / g", ["c"], "mg = kΔx", "m = kΔx / g", ["E10"]),
      P("e", `Length of the spring with a ${fmt3(m3)} kg mass`, L0 + m3 * G / kk, "m", "L_0 + m_3 * g / {c}", ["c"], "mg = kΔx", "L = L<sub>0</sub> + mg / k", ["E10"])];
  } else if (variant === "scale") {
    const k = sf3(rng.uni(50, 400)), F1 = sf3(rng.uni(5, 20)), x1c = sf3(F1 / k * 100), kk = F1 / (x1c / 100);
    const F2 = sf3(rng.uni(2, 25)), x3c = sf3(rng.uni(2, 12));
    text = `The spring in a hanging spring scale stretches ${fmt3(x1c)} cm when a ${fmt3(F1)} N weight hangs from it at rest.`;
    givens = { dx_1: { value: x1c, unit: "cm" }, F_1: { value: F1, unit: "N" }, F_2: { value: F2, unit: "N" }, dx_3: { value: x3c, unit: "cm" } };
    spec = [GU, P("a", "Spring constant (in N/m)", kk, "N/m", "F_1 / (dx_1 / 100)", [], "F<sub>el</sub> = kΔx", "k = F / Δx", ["E10"]),
      P("b", `Stretch with a ${fmt3(F2)} N weight (in cm)`, F2 / kk * 100, "cm", "F_2 / {a} * 100", ["a"], "F<sub>el</sub> = kΔx", "Δx = F / k", ["E10"]),
      P("c", `Weight that stretches it ${fmt3(x3c)} cm`, kk * x3c / 100, "N", "{a} * dx_3 / 100", ["a"], "F<sub>el</sub> = kΔx", "", ["E10"])];
  } else if (variant === "seat") {
    const L0 = sf3(rng.uni(8, 15)), m1 = sf3(rng.uni(50, 80)), k = sf3(rng.uni(20000, 60000)), L1 = sf3(L0 - m1 * G / k * 100);
    const x1 = (L0 - L1) / 100, kk = m1 * G / x1, m2 = sf3(rng.uni(45, 95)), L3 = sf3(L0 - (L0 - L1) * rng.uni(1.2, 1.8));
    text = `A chair cushion sits on a spring ${fmt3(L0)} cm tall. When a ${fmt3(m1)} kg student sits still on it, the spring is ${fmt3(L1)} cm tall.`;
    givens = { L_0: { value: L0, unit: "cm" }, m_1: { value: m1, unit: "kg" }, L_1: { value: L1, unit: "cm" }, m_2: { value: m2, unit: "kg" }, L_3: { value: L3, unit: "cm" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "Compression of the spring (in m)", x1, "m", "(L_0 - L_1) / 100", [], "Δx = L<sub>0</sub> − L", "", ["E10"]),
      P("b", "Spring force (the student sits still)", m1 * G, "N", "m_1 * g", [], "F<sub>el</sub> = mg", "", ["E10"]),
      P("c", "Spring constant", kk, "N/m", "{b} / {a}", ["a", "b"], "F<sub>el</sub> = kΔx", "k = F / Δx", ["E10"]),
      P("d", `Height of the spring with a ${fmt3(m2)} kg student (in cm)`, L0 - m2 * G / kk * 100, "cm", "L_0 - m_2 * g / {c} * 100", ["c"], "mg = kΔx", "L = L<sub>0</sub> − mg / k", ["E10"]),
      P("e", `Mass of a student who compresses it to ${fmt3(L3)} cm`, kk * (L0 - L3) / 100 / G, "kg", "{c} * (L_0 - L_3) / 100 / g", ["c"], "mg = kΔx", "m = kΔx / g", ["E10"])];
  } else {
    const L0 = sf3(rng.uni(0.35, 0.5)), k = sf3(rng.uni(300, 1500)), F1 = sf3(rng.uni(30, 80)), L1 = sf3(L0 - F1 / k), x1 = L0 - L1, kk = F1 / x1;
    const L2 = sf3(L0 - x1 * rng.uni(1.4, 2.2)), F3 = sf3(F1 * rng.uni(0.4, 0.8));
    text = `A spring has a natural length of ${fmt3(L0)} m. A student holds it compressed to ${fmt3(L1)} m with a ${fmt3(F1)} N force.`;
    givens = { L_0: { value: L0, unit: "m" }, F_1: { value: F1, unit: "N" }, L_1: { value: L1, unit: "m" }, L_2: { value: L2, unit: "m" }, F_3: { value: F3, unit: "N" } };
    spec = [GU, P("a", "Compression of the spring", x1, "m", "L_0 - L_1", [], "Δx = L<sub>0</sub> − L", "", ["E10"]),
      P("b", "Spring constant", kk, "N/m", "F_1 / {a}", ["a"], "F<sub>el</sub> = kΔx", "k = F / Δx", ["E10"]),
      P("c", `Force needed to compress it to ${fmt3(L2)} m`, kk * (L0 - L2), "N", "{b} * (L_0 - L_2)", ["b"], "F<sub>el</sub> = kΔx", "", ["E10"]),
      P("d", `Length of the spring under a ${fmt3(F3)} N force`, L0 - F3 / kk, "m", "L_0 - F_3 / {b}", ["b"], "F<sub>el</sub> = kΔx", "L = L<sub>0</sub> − F / k", ["E10"])];
  }
  return { html: body(text, "Find each unknown. Remember: Δx is the change from the natural length.", "", guBlock() + workTableSym(spec)),
    statement: text, givens, spec, summary: variant };
}

/* ===================== E2: spring energy ===================== */
function genE2(rng, variant) {
  let text, spec, givens, fig, states, flows;
  if (variant === "launch" || variant === "measured") {
    const m = sf3(rng.uni(0.25, 1)), k = sf3(rng.uni(30, 80)), xc = sf3(rng.uni(1, 5)), x = xc / 100, EPE = 0.5 * k * x * x, v = Math.sqrt(2 * EPE / m);
    givens = { m: { value: m, unit: "kg" }, k: { value: k, unit: "N/m" }, dx: { value: xc, unit: "cm" } };
    if (variant === "launch") {
      text = `A ${fmt3(m)} kg cart is held against a spring (k = ${fmt3(k)} N/m) compressed ${fmt3(xc)} cm, then released on a level track. Neglect friction. Find the launch speed.`;
      states = [state("i", "held, compressed", { EPE }), state("f", "just after launch", { KE: EPE })]; flows = [flow("i", "f")];
      spec = [P("b", "EPE stored in the spring", EPE, "J", "0.5 * k * (dx/100)^2", [], "EPE = ½kΔx²", "", ["E11"]),
        P("c", "Launch speed", v, "m/s", "sqrt(2 * {b} / m)", ["b"], "EPE<sub>i</sub> = KE<sub>f</sub> = ½mv²", "v = √(2EPE / m)", ["E12", "E14"])];
    } else {
      const vm = sf3(v * rng.uni(0.7, 0.95)), KE = 0.5 * m * vm * vm;
      givens.v_meas = { value: vm, unit: "m/s" };
      text = `A ${fmt3(m)} kg cart is held against a spring (k = ${fmt3(k)} N/m) compressed ${fmt3(xc)} cm, then released on a level track. A motion sensor measures the launch speed as ${fmt3(vm)} m/s.`;
      states = [state("i", "held, compressed", { EPE }), state("f", "just after launch", { KE })]; flows = [flow("i", "f", 0, EPE - KE)];
      spec = [P("b", "EPE stored in the spring", EPE, "J", "0.5 * k * (dx/100)^2", [], "EPE = ½kΔx²", "", ["E11"]),
        P("c", "KE just after launch", KE, "J", "0.5 * m * v_meas^2", [], "KE = ½mv²", "", ["E5"]),
        P("d", "Energy lost", EPE - KE, "J", "{b} - {c}", ["b", "c"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "L = EPE<sub>i</sub> − KE<sub>f</sub>", ["E12"]),
        P("e", "Percent of the energy lost", 100 * (EPE - KE) / EPE, "%", "100 * {d} / {b}", ["b", "d"], "% lost = L / E<sub>i</sub> × 100", "", ["E12", "E16"])];
    }
    fig = springCartSVG();
  } else if (variant === "ramp") {
    const k = sf3(rng.uni(200, 800)), xc = sf3(rng.uni(5, 15)), x = xc / 100, m = sf3(rng.uni(0.1, 0.5)), EPE = 0.5 * k * x * x, h = EPE / (m * G);
    text = `A spring (k = ${fmt3(k)} N/m) compressed ${fmt3(xc)} cm launches a ${fmt3(m)} kg block, which slides up a frictionless ramp. Find the maximum height it reaches.`;
    givens = { k: { value: k, unit: "N/m" }, dx: { value: xc, unit: "cm" }, m: { value: m, unit: "kg" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "held, compressed", { EPE }), state("f", "highest point", { GPE: EPE })]; flows = [flow("i", "f")];
    spec = [P("b", "EPE stored in the spring", EPE, "J", "0.5 * k * (dx/100)^2", [], "EPE = ½kΔx²", "", ["E11"]),
      P("c", "Maximum height", h, "m", "{b} / (m * g)", ["b"], "EPE<sub>i</sub> = GPE<sub>f</sub> = mgh", "h = EPE / (mg)", ["E6"])];
    fig = springCartSVG({ ramp: true });
  } else if (variant === "intospring") {
    let m, v, k, L0, x;
    do { m = sf3(rng.uni(0.5, 2)); v = sf3(rng.uni(1, 3)); k = sf3(rng.uni(300, 900)); L0 = sf3(rng.uni(0.25, 0.4)); x = v * Math.sqrt(m / k); } while (x > 0.6 * L0);
    const KE = 0.5 * m * v * v;
    text = `A ${fmt3(m)} kg cart moving at ${fmt3(v)} m/s runs into a spring (k = ${fmt3(k)} N/m) with a natural length of ${fmt3(L0)} m. Neglect loss. Find the spring's length at maximum compression and the spring force then.`;
    givens = { m: { value: m, unit: "kg" }, v: { value: v, unit: "m/s" }, k: { value: k, unit: "N/m" }, L_0: { value: L0, unit: "m" } };
    states = [state("i", "moving, before spring", { KE }), state("f", "maximum compression", { EPE: KE })]; flows = [flow("i", "f")];
    spec = [P("b", "KE before the collision", KE, "J", "0.5 * m * v^2", [], "KE = ½mv²", "", ["E5"]),
      P("c", "Maximum compression", Math.sqrt(2 * KE / k), "m", "sqrt(2 * {b} / k)", ["b"], "KE<sub>i</sub> = EPE<sub>f</sub> = ½kΔx²", "Δx = √(2EPE / k)", ["E11", "E14"]),
      P("d", "Length at maximum compression", L0 - Math.sqrt(2 * KE / k), "m", "L_0 - {c}", ["c"], "L = L<sub>0</sub> − Δx", "", ["E10"]),
      P("e", "Spring force at maximum compression", k * Math.sqrt(2 * KE / k), "N", "k * {c}", ["c"], "F<sub>el</sub> = kΔx", "", ["E10"])];
    fig = springCartSVG({ long: true });
  } else if (variant === "slingshot") {
    const L0 = sf3(rng.uni(0.1, 0.2)), L1 = sf3(L0 * rng.uni(2, 4)), F = sf3(rng.uni(50, 150)), m = sf3(rng.uni(0.05, 0.2)), x = L1 - L0, k = F / x, EPE = 0.5 * k * x * x;
    text = `A slingshot's bands are ${fmt3(L0)} m long when relaxed. A student pulls a ${fmt3(m)} kg rock back until the bands are ${fmt3(L1)} m long and holds it there with a ${fmt3(F)} N force. Neglect loss and height changes. Find the launch speed.`;
    givens = { L_0: { value: L0, unit: "m" }, L_1: { value: L1, unit: "m" }, F: { value: F, unit: "N" }, m: { value: m, unit: "kg" } };
    states = [state("i", "held, stretched", { EPE }), state("f", "just after launch", { KE: EPE })]; flows = [flow("i", "f")];
    spec = [P("b", "Stretch of the bands", x, "m", "L_1 - L_0", [], "Δx = L − L<sub>0</sub>", "", ["E10"]), P("c", "Spring constant of the bands", k, "N/m", "F / {b}", ["b"], "F<sub>el</sub> = kΔx", "k = F / Δx", ["E10"]),
      P("d", "EPE stored", EPE, "J", "0.5 * {c} * {b}^2", ["b", "c"], "EPE = ½kΔx²", "", ["E11"]),
      P("e", "Launch speed", Math.sqrt(2 * EPE / m), "m/s", "sqrt(2 * {d} / m)", ["d"], "EPE<sub>i</sub> = KE<sub>f</sub> = ½mv²", "v = √(2EPE / m)", ["E5", "E6"])];
    fig = "";
  } else { // bungee: find mass
    let H, L0, k, mAns;
    do { H = sf3(rng.uni(40, 150)); L0 = sf3(H * rng.uni(0.3, 0.6)); k = sf3(rng.uni(15, 60)); mAns = k * (H - L0) ** 2 / (2 * G * H); } while (mAns < 45 || mAns > 100);
    const mt = sf3(mAns * (rng.next() < 0.5 ? rng.uni(0.8, 0.95) : rng.uni(1.05, 1.2))), x = H - L0;
    text = `An engineer needs to find the mass of a jumper who will just barely touch the water when bungee jumping from a bridge ${fmt3(H)} m above it. The cord is ${fmt3(L0)} m long when relaxed and has k = ${fmt3(k)} N/m. Neglect drag and the work of the jump.`;
    givens = { H: { value: H, unit: "m" }, L_0: { value: L0, unit: "m" }, k: { value: k, unit: "N/m" }, m_test: { value: mt, unit: "kg" }, g: { value: G, unit: "m/s^2" } };
    states = [state("i", "on the bridge", { GPE: k * x * x / 2 }), state("f", "touching the water", { EPE: k * x * x / 2 })]; flows = [flow("i", "f")];
    spec = [P("b", "Stretch of the cord at the water", x, "m", "H - L_0", [], "Δx = H − L<sub>0</sub>", "", ["E10"]),
      P("c", "EPE in the cord at the water", k * x * x / 2, "J", "0.5 * k * {b}^2", ["b"], "EPE = ½kΔx²", "", ["E11"]),
      P("d", "Mass of the jumper", mAns, "kg", "{c} / (g * H)", ["c"], "GPE<sub>i</sub> = EPE<sub>f</sub>, mgH = EPE", "m = EPE / (gH)", ["E6"]),
      choice("e", `Would a ${fmt3(mt)} kg jumper hit the water?`, ["Yes", "No"], mt > mAns ? "Yes" : "No", "m_test > {d}", ["d"])];
    spec[spec.length - 1].skills = ["E6", "E9"];
    fig = bungeeSVG();
  }
  spec.unshift(energyPart("a", "Energy bar charts", states, flows, true, ["E3", "E4"]), GU);
  return { html: body(text, `(a) Complete the bar charts with values. Then find ${spec.slice(2).map(p => `(${p.tag})`).join(", ")}.`, fig, energyBlock(spec[0]) + guBlock() + workTableSym(spec)),
    statement: text, givens, spec, summary: variant };
}

/* ===================== F1: power ===================== */
function genF1(rng, variant) {
  let text, spec, givens, fig = "";
  if (variant === "stairs") {
    const m = sf3(rng.uni(50, 90)), h = sf3(rng.uni(3, 6)), s = sf3(rng.uni(6, 12)), t = sf3(rng.uni(3, 8)), W = m * G * h;
    text = `A ${fmt3(m)} kg student runs up a flight of stairs ${fmt3(h)} m high and ${fmt3(s)} m long in ${fmt3(t)} s, starting and ending at rest. Neglect loss. Find her average power.`;
    givens = { m: { value: m, unit: "kg" }, h: { value: h, unit: "m" }, s: { value: s, unit: "m", note: "not needed" }, t: { value: t, unit: "s" }, g: { value: G, unit: "m/s^2" } };
    spec = [P("a", "Work she does (her gain in GPE)", W, "J", "m * g * h", [], "W = GPE<sub>f</sub> = mgh", "", ["E5", "E6"]), P("b", "Average power", W / t, "W", "{a} / t", ["a"], "P = W / t", "", ["E13"])];
    fig = stairsSVG();
  } else if (variant === "accel") {
    const m = sf3(rng.uni(60, 100)), Pw = sf3(rng.uni(150, 400)), t = sf3(rng.uni(5, 15)), W = Pw * t;
    text = `A ${fmt3(m)} kg cyclist (with bike) starts at rest on level ground and pedals with ${fmt3(Pw)} W of power for ${fmt3(t)} s. Neglect loss. Find her final speed.`;
    givens = { m: { value: m, unit: "kg" }, P: { value: Pw, unit: "W" }, t: { value: t, unit: "s" } };
    spec = [P("a", "Work done", W, "J", "P * t", [], "P = W / t", "W = P·t", ["E13"]), P("b", "Final speed", Math.sqrt(2 * W / m), "m/s", "sqrt(2 * {a} / m)", ["a"], "W = KE<sub>f</sub> = ½mv²", "v = √(2W / m)", ["E5", "E6"])];
  } else if (variant === "drag") {
    const m = sf3(rng.uni(60, 100)), v = sf3(rng.uni(4, 10)), F = sf3(rng.uni(10, 40)), t = sf3(rng.uni(30, 300));
    text = `A ${fmt3(m)} kg cyclist rides at a constant ${fmt3(v)} m/s on level ground against ${fmt3(F)} N of drag. Neglect other friction.`;
    givens = { m: { value: m, unit: "kg", note: "not needed" }, v: { value: v, unit: "m/s" }, F_d: { value: F, unit: "N" }, t: { value: t, unit: "s" } };
    spec = [P("a", "Thrust from her pedaling (constant speed)", F, "N", "F_d", [], "F<sub>net</sub> = 0, so thrust = drag", "", ["E13"]), P("b", "Her power output", F * v, "W", "{a} * v", ["a"], "P = F·v", "", ["E13"]),
      P("c", `Energy she uses in ${fmt3(t)} s`, F * v * t, "J", "{b} * t", ["b"], "P = W / t", "W = P·t", ["E13"])];
  } else {
    const Pw = sf3(rng.uni(500, 2000)), th = sf3(rng.uni(2, 8)), Pb = sf3(rng.uni(40, 100)), pct = sf3(rng.uni(10, 40));
    const Ein = Pw * th * 3600, Eout = Ein * (1 - pct / 100);
    text = `A windmill captures ${fmtJ(Pw)} W of wind power for ${fmt3(th)} hours. The energy is stored in a battery and later used by a ${fmt3(Pb)} W light bulb. ${fmt3(pct)}% of the energy is lost along the way. How many hours can the bulb run?`;
    givens = { P_w: { value: Pw, unit: "W" }, t_h: { value: th, unit: "h" }, P_b: { value: Pb, unit: "W" }, pct: { value: pct, unit: "%" } };
    spec = [P("a", "Energy captured", Ein, "J", "P_w * t_h * 3600", [], "W = P·t", "", ["E13"]), P("b", "Energy delivered to the bulb", Eout, "J", "{a} * (1 - pct/100)", ["a"], "E<sub>out</sub> = E<sub>in</sub> − L", "", ["E16"]),
      P("c", "Time the bulb can run", Eout / (Pb * 3600), "h", "{b} / (P_b * 3600)", ["b"], "P = W / t", "t = W / P", ["E13"])];
  }
  spec.unshift(GU);
  return { html: body(text, "Find each unknown.", fig, guBlock() + workTableSym(spec)), statement: text, givens, spec, summary: variant };
}

/* ===================== G1: proportional reasoning ===================== */
function genG1(rng, variant) {
  let text, spec, givens;
  if (variant === "height") {
    const h = sf3(rng.uni(10, 30)), v = sf3(Math.sqrt(2 * G * h / 100)), k = rng.pick([2, 3, 4, 9, 0.25]);
    text = `A cart released from rest at a height of ${fmt3(h)} cm reaches ${fmt3(v)} m/s at the bottom of a frictionless track. It is released again from ${k === 0.25 ? "one-quarter of" : k + " times"} that height.`;
    givens = { h: { value: h, unit: "cm" }, v: { value: v, unit: "m/s" }, k: { value: k, unit: "" } };
    spec = [choice("a", "How does the speed depend on the height?", ["v ∝ h", "v ∝ h²", "v ∝ √h", "v doesn't depend on h"], "v ∝ √h"),
      P("b", "New speed at the bottom (use proportional reasoning)", v * Math.sqrt(k), "m/s", "v * sqrt(k)", [], "v ∝ √h", "v<sub>new</sub> = v·√(h<sub>new</sub>/h)", ["E9", "E14"])];
  } else if (variant === "spring") {
    const a = rng.pick([0.5, 2, 3, 4]), b = rng.pick([0.5, 2, 3]), v = sf3(rng.uni(1, 3));
    text = `A spring launcher sends a cart off at ${fmt3(v)} m/s. The spring is replaced with one whose spring constant is ${fmtK(a) || a + " times"} as large${a === 0.5 ? "" : ""}, and the compression is changed to ${fmtK(b) || b + " times"} the original. Neglect loss.`;
    givens = { v: { value: v, unit: "m/s" }, k_factor: { value: a, unit: "" }, x_factor: { value: b, unit: "" } };
    spec = [P("a", "New launch speed (solve symbolically first)", v * b * Math.sqrt(a), "m/s", "v * x_factor * sqrt(k_factor)", [], "½kΔx² = ½mv²", "v = Δx·√(k/m)", ["E9", "E14"])];
  } else if (variant === "launcher") {
    const xc = sf3(rng.uni(3, 10)), h = sf3(rng.uni(0.5, 3)), k = rng.pick([2, 3, 0.5]);
    text = `A spring launcher compressed ${fmt3(xc)} cm shoots a ball straight up to a height of ${fmt3(h)} m. The launcher is then compressed ${k === 0.5 ? "half as far" : fmtK(k) + " as far"}. Neglect loss.`;
    givens = { dx: { value: xc, unit: "cm" }, h: { value: h, unit: "m" }, k: { value: k, unit: "" } };
    spec = [choice("a", "How does the height depend on the compression?", ["h ∝ Δx", "h ∝ Δx²", "h ∝ √Δx", "h doesn't depend on Δx"], "h ∝ Δx²"),
      P("b", "New height (use proportional reasoning)", h * k * k, "m", "h * k^2", [], "½kΔx² = mgh", "h ∝ Δx²", ["E9", "E14"])];
  } else {
    const H = nice(rng.uni(5000, 20000)), k = rng.pick([2, 3, 0.5]);
    text = `In trial 1, a car moving at speed v brakes to a stop and produces ${J(H)} of heat. In trial 2, the same car brakes to a stop from ${k === 0.5 ? "half that speed" : k + " times that speed"}. Neglect drag.`;
    givens = { Q_1: { value: H, unit: "J" }, k: { value: k, unit: "" } };
    spec = [choice("a", "The heat produced is proportional to…", ["v", "v²", "√v", "1/v"], "v²"), P("b", "Heat produced in trial 2", H * k * k, "J", "Q_1 * k^2", [], "L = KE<sub>i</sub> = ½mv²", "L ∝ v²", ["E9"])];
  }
  spec.forEach(p => p.skills = p.skills || ["E9"]);
  return { html: body(text, "Use proportional reasoning: write the relationship, then scale.", "", choiceRows(spec.filter(p => p.type === "choice")) + workTableSym(spec.filter(p => p.type === "num"))),
    statement: text, givens, spec, summary: variant };
}

/* ===================== H1: Honors complex (EN6h) ===================== */
function genH1(rng, variant) {
  let text, spec, givens, fig = "";
  if (variant === "kissegg") {
    let m, k, d, j, x, r;
    do { m = sf3(rng.uni(0.1, 0.3)); k = sf3(rng.uni(20, 60)); d = sf3(rng.uni(1.5, 2.5)); j = sf3(rng.uni(0.08, 0.15)); x = Math.sqrt(2 * m * G * (d - j) / k); r = d - j - x; } while (r < 0.2);
    const xe = m * G / k, vmax = Math.sqrt(2 * G * (r + xe) - k * xe * xe / m);
    text = `Kiss the Egg: a ${fmt3(m)} kg jumper hangs from a spring (k = ${fmt3(k)} N/m) by a non-stretching rope of length r. The jumper is released from rest at the attachment point, ${fmt3(d)} m above an egg. The jumper is ${fmt3(j)} m long, measured from the attachment point to the head. Find r so the jumper's head just touches the egg. Treat the spring and rope as massless and neglect loss.`;
    givens = { m: { value: m, unit: "kg" }, k: { value: k, unit: "N/m" }, d: { value: d, unit: "m" }, j: { value: j, unit: "m" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "Total distance the attachment point falls", d - j, "m", "d - j", [], "L = d − j", "", ["E15"]),
      P("b", "Spring stretch at the lowest point", x, "m", "sqrt(2 * m * g * {a} / k)", ["a"], "mgL = ½kΔx²", "Δx = √(2mgL / k)", ["E14", "E15"]),
      P("c", "Rope length r", r, "m", "{a} - {b}", ["a", "b"], "L = r + Δx", "r = L − Δx", ["E15"]),
      P("d", "Challenge: maximum speed (where kΔx = mg)", vmax, "m/s", "sqrt(2 * g * ({c} + m*g/k) - k * (m*g/k)^2 / m)", ["c"], "mg(r + Δx<sub>eq</sub>) = ½kΔx<sub>eq</sub>² + ½mv²", "v = √(2g(r + Δx<sub>eq</sub>) − kΔx<sub>eq</sub>²/m)", ["E14", "E15"])];
    fig = "";
  } else if (variant === "rough") {
    const k = sf3(rng.uni(300, 800)), xc = sf3(rng.uni(8, 15)), x = xc / 100, m = sf3(rng.uni(0.2, 0.5)), s = sf3(rng.uni(0.3, 1)), EPE = 0.5 * k * x * x;
    const f = sf3(rng.uni(0.2, 0.6) * EPE / s), KE = EPE - f * s;
    text = `A spring (k = ${fmt3(k)} N/m) compressed ${fmt3(xc)} cm launches a ${fmt3(m)} kg block across a rough patch ${fmt3(s)} m long, where the average friction force is ${fmt3(f)} N. The block then slides up a frictionless ramp.`;
    givens = { k: { value: k, unit: "N/m" }, dx: { value: xc, unit: "cm" }, m: { value: m, unit: "kg" }, s: { value: s, unit: "m" }, f: { value: f, unit: "N" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "EPE stored in the spring", EPE, "J", "0.5 * k * (dx/100)^2", [], "EPE = ½kΔx²", "", ["E11"]), P("b", "Energy lost on the rough patch", f * s, "J", "f * s", [], "L = F·d", "", ["E7"]),
      P("c", "Speed after the rough patch", Math.sqrt(2 * KE / m), "m/s", "sqrt(2 * ({a} - {b}) / m)", ["a", "b"], "EPE − L = ½mv²", "v = √(2(EPE − L) / m)", ["E15"]),
      P("d", "Maximum height on the ramp", KE / (m * G), "m", "({a} - {b}) / (m * g)", ["a", "b"], "EPE − L = mgh", "h = (EPE − L) / (mg)", ["E15"])];
    fig = springCartSVG({ ramp: true });
  } else if (variant === "bungee") {
    const m = sf3(rng.uni(60, 90)), L0 = sf3(rng.uni(10, 20)), k = sf3(rng.uni(100, 300));
    const x = (m * G + Math.sqrt((m * G) ** 2 + 2 * k * m * G * L0)) / k;
    const H = sf3((L0 + x) / rng.uni(0.75, 1.1));
    text = `A ${fmt3(m)} kg bungee jumper steps off a bridge ${fmt3(H)} m above the water. The cord is ${fmt3(L0)} m long unstretched, with k = ${fmt3(k)} N/m. Neglect loss and the work of the jump.`;
    givens = { m: { value: m, unit: "kg" }, H: { value: H, unit: "m" }, L_0: { value: L0, unit: "m" }, k: { value: k, unit: "N/m" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "Maximum stretch of the cord", x, "m", "(m*g + sqrt((m*g)^2 + 2*k*m*g*L_0)) / k", [], "mg(L<sub>0</sub> + Δx) = ½kΔx²", "Δx = [mg + √((mg)² + 2kmgL<sub>0</sub>)] / k", ["E14", "E15"]),
      P("b", "Height of her lowest point above the water", H - L0 - x, "m", "H - L_0 - {a}", ["a"], "clearance = H − L<sub>0</sub> − Δx", "", ["E15"]),
      choice("c", "Does she get wet?", ["Yes", "No"], H - L0 - x < 0 ? "Yes" : "No", "{b} < 0", ["b"])];
    spec[3].skills = ["E15"];
    fig = bungeeSVG();
  } else { // puck
    const k = sf3(rng.uni(400, 700)), xm = sf3(rng.uni(10, 20)), x = xm / 1000, mg = sf3(rng.uni(30, 80)), m = mg / 1000, p1 = sf3(rng.uni(5, 20)), p2 = sf3(rng.uni(1, 5));
    const EPE = 0.5 * k * x * x, KE = EPE * (1 - p1 / 100), GPE = KE * (1 - p2 / 100);
    text = `A spring (k = ${fmt3(k)} N/m) is compressed ${fmt3(xm)} mm and launches a ${fmt3(mg)} g puck up a curved ramp. ${fmt3(p1)}% of the energy is lost during the launch, and another ${fmt3(p2)}% of what remains is lost while the puck rises.`;
    givens = { k: { value: k, unit: "N/m" }, dx: { value: xm, unit: "mm" }, m: { value: mg, unit: "g" }, p_1: { value: p1, unit: "%" }, p_2: { value: p2, unit: "%" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "EPE stored in the spring", EPE, "J", "0.5 * k * (dx/1000)^2", [], "EPE = ½kΔx²", "", ["E11"]),
      P("b", "KE just after launch", KE, "J", "{a} * (1 - p_1/100)", ["a"], "KE = EPE − L", "", ["E16"]),
      P("c", "Launch speed", Math.sqrt(2 * KE / m), "m/s", "sqrt(2 * {b} / (m/1000))", ["b"], "KE = ½mv²", "v = √(2KE / m)", ["E5"]),
      P("d", "Maximum height", GPE / (m * G), "m", "{b} * (1 - p_2/100) / ((m/1000) * g)", ["b"], "GPE = KE − L = mgh", "h = GPE / (mg)", ["E15", "E16"])];
    fig = springCartSVG({ ramp: true });
  }
  return { html: body(text, "Find each unknown. Solve symbolically before substituting.", fig, guBlock() + workTableSym(spec)),
    statement: text, givens, spec, summary: variant };
}

/* ===================== H2: Honors trig and oscillators ===================== */
function genH2(rng, variant) {
  let text, spec, givens, fig = "";
  if (variant === "pendulum") {
    const m = sf3(rng.uni(1, 6)), L = sf3(rng.uni(0.5, 2)), th = sf3(rng.uni(15, 60)), h = L * (1 - Math.cos(th * Math.PI / 180));
    text = `A ${fmt3(m)} kg pendulum bob on a ${fmt3(L)} m string is released from rest at ${fmt3(th)}° from vertical. Neglect loss.`;
    givens = { m: { value: m, unit: "kg" }, L: { value: L, unit: "m" }, theta: { value: th, unit: "deg" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "Height above the lowest point", h, "m", "L * (1 - cos(theta))", [], "h = L − L cos θ", "", ["E15"]), P("b", "GPE at release", m * G * h, "J", "m * g * {a}", ["a"], "GPE = mgh", "", ["E5"]),
      P("c", "Maximum speed", Math.sqrt(2 * G * h), "m/s", "sqrt(2 * g * {a})", ["a"], "mgh = ½mv²", "v = √(2gh)", ["E5", "E6"])];
    fig = pendulumSVG();
  } else if (variant === "oscillator") {
    const m = sf3(rng.uni(0.5, 2)), k = sf3(rng.uni(200, 800)), xc = sf3(rng.uni(5, 15)), x = xc / 100;
    text = `A ${fmt3(m)} kg cart on a frictionless track is attached to a spring (k = ${fmt3(k)} N/m). A student pulls it ${fmt3(xc)} cm from equilibrium and releases it.`;
    givens = { m: { value: m, unit: "kg" }, k: { value: k, unit: "N/m" }, dx: { value: xc, unit: "cm" } };
    spec = [GU, choice("a", "Where is the cart's acceleration greatest?", ["At equilibrium", "At each end"], "At each end"),
      P("b", "Maximum acceleration", k * x / m, "m/s²", "k * (dx/100) / m", [], "F<sub>el</sub> = kΔx = ma", "a = kΔx / m", ["E10"]),
      choice("c", "Where is the cart's speed greatest?", ["At equilibrium", "At each end"], "At equilibrium"),
      P("d", "Maximum speed", x * Math.sqrt(k / m), "m/s", "(dx/100) * sqrt(k / m)", [], "½kΔx² = ½mv²", "v = Δx·√(k / m)", ["E11", "E14"])];
    spec[1].skills = ["E10"]; spec[3].skills = ["E11"];
    fig = springCartSVG({ long: true });
  } else if (variant === "incline") {
    const m = sf3(rng.uni(2, 20)), d = sf3(rng.uni(2, 8)), th = sf3(rng.uni(15, 40)), h = d * Math.sin(th * Math.PI / 180);
    const f = sf3(rng.uni(0.1, 0.6) * m * G * h / d), Gi = m * G * h, L = f * d, KE = Gi - L;
    text = `A ${fmt3(m)} kg box starts from rest at the top of a ramp ${fmt3(d)} m long, tilted ${fmt3(th)}° above horizontal. Friction removes energy with an average force of ${fmt3(f)} N along the ramp. Find the box's speed at the bottom.`;
    givens = { m: { value: m, unit: "kg" }, d: { value: d, unit: "m" }, theta: { value: th, unit: "deg" }, f: { value: f, unit: "N" }, g: { value: G, unit: "m/s^2" } };
    spec = [GU, P("a", "Height of the top of the ramp", h, "m", "d * sin(theta)", [], "h = d sin θ", "", ["E15"]), P("b", "GPE at the top", Gi, "J", "m * g * {a}", ["a"], "GPE = mgh", "", ["E5"]),
      P("c", "Energy lost to friction", L, "J", "f * d", [], "L = F·d", "", ["E7"]),
      P("d", "KE at the bottom", KE, "J", "{b} - {c}", ["b", "c"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "KE<sub>f</sub> = GPE<sub>i</sub> − L", ["E6"]),
      P("e", "Speed at the bottom", Math.sqrt(2 * KE / m), "m/s", "sqrt(2 * {d} / m)", ["d"], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
    fig = rampSVG("", "");
  } else {
    const m = sf3(rng.uni(10, 40)), F = sf3(rng.uni(50, 150)), th = sf3(rng.uni(15, 45)), d = sf3(rng.uni(3, 10));
    const W = F * d * Math.cos(th * Math.PI / 180), f = sf3(rng.uni(10, 0.6 * F * Math.cos(th * Math.PI / 180))), L = f * d, KE = W - L;
    text = `A ${fmt3(m)} kg box starts at rest and is pulled ${fmt3(d)} m across a level floor by a ${fmt3(F)} N force at ${fmt3(th)}° above horizontal. Friction removes energy with an average force of ${fmt3(f)} N.`;
    givens = { m: { value: m, unit: "kg" }, F: { value: F, unit: "N" }, theta: { value: th, unit: "deg" }, d: { value: d, unit: "m" }, f: { value: f, unit: "N" } };
    spec = [GU, P("a", "Work done by the pull", W, "J", "F * d * cos(theta)", [], "W = F·d·cos θ", "", ["E18"]), P("b", "Energy lost to friction", L, "J", "f * d", [], "L = F·d", "", ["E7"]),
      P("c", "Final KE", KE, "J", "{a} - {b}", ["a", "b"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "KE<sub>f</sub> = W − L", ["E6"]),
      P("d", "Final speed", Math.sqrt(2 * KE / m), "m/s", "sqrt(2 * {c} / m)", ["c"], "KE = ½mv²", "v = √(2KE / m)", ["E5"])];
  }
  return { html: body(text, "Find each unknown.", fig, guBlock() + workTableSym(spec)), statement: text, givens, spec, summary: variant };
}

/* ---------------- groups ---------------- */
const L = (l, n, p) => [l, n, p];
// ---------- I1: graphs (slope and area) ----------
// A force graph on a grid, so values can be read exactly. Students find the slope or the area; nothing is shaded.
function graphSVG(pts, xmax, ymax, xdiv, ydiv, xlab, ylab, xfmt = v => +v.toFixed(2), yfmt = v => +v.toFixed(1)) {
  const W = 270, H = 190, L = 46, B = 34, R = 12, Tp = 12, gw = W - L - R, gh = H - B - Tp;
  const X = x => L + x / xmax * gw, Y = y => Tp + gh - y / ymax * gh;
  let g = "";
  for (let i = 0; i <= xdiv; i++) {
    const x = X(xmax * i / xdiv);
    g += `<line x1="${x}" y1="${Tp}" x2="${x}" y2="${Tp + gh}" stroke="#ccc" stroke-width="0.7"/>` + T(x, Tp + gh + 13, String(xfmt(xmax * i / xdiv)), "middle", 9);
  }
  for (let j = 0; j <= ydiv; j++) {
    const y = Y(ymax * j / ydiv);
    g += `<line x1="${L}" y1="${y}" x2="${L + gw}" y2="${y}" stroke="#ccc" stroke-width="0.7"/>` + T(L - 4, y + 3, String(yfmt(ymax * j / ydiv)), "end", 9);
  }
  g += `<line x1="${L}" y1="${Tp + gh}" x2="${L + gw}" y2="${Tp + gh}" stroke="#333" stroke-width="1.2"/><line x1="${L}" y1="${Tp}" x2="${L}" y2="${Tp + gh}" stroke="#333" stroke-width="1.2"/>`;
  g += `<polyline points="${pts.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}" fill="none" stroke="#2457c5" stroke-width="2.2"/>`;
  g += T(L + gw / 2, H - 4, xlab, "middle", 10) + `<text x="12" y="${Tp + gh / 2}" ${SVGF} font-size="10" text-anchor="middle" fill="#333" transform="rotate(-90 12 ${Tp + gh / 2})">${ylab}</text>`;
  return svg(W, H, g);
}

function genI1(rng, variant) {
  let text, spec, givens, fig;
  if (variant === "springgraph" || variant === "launcher") {
    // a straight line through the origin: slope = spring constant, area = elastic energy
    const xmax = 0.40, Fmax = rng.pick([20, 40, 60, 80, 100, 120, 160, 200]), k = Fmax / xmax;
    const x1 = rng.pick([0.10, 0.15, 0.20, 0.25, 0.30, 0.35]), x2 = rng.pick([0.05, 0.10, 0.15, 0.20, 0.25, 0.30].filter(v => v !== x1));
    fig = graphSVG([[0, 0], [xmax, Fmax]], xmax, Fmax, 8, 4, variant === "launcher" ? "compression Δx (m)" : "stretch Δx (m)", "force F (N)");
    if (variant === "springgraph") {
      text = `The graph shows the force needed to stretch a spring by different amounts.`;
      givens = { F_graph: { value: Fmax, unit: "N" }, dx_graph: { value: xmax, unit: "m" }, dx_1: { value: x1, unit: "m" }, dx_2: { value: x2, unit: "m" } };
      spec = [P("a", "Spring constant (from the slope)", k, "N/m", "F_graph / dx_graph", [], "k = ΔF / Δx (slope)", "", ["E19"]),
        P("b", `Energy stored when the spring is stretched ${fmt3(x1)} m (from the area)`, 0.5 * k * x1 * x1, "J", "0.5 * {a} * dx_1^2", ["a"], "EPE = area = ½·Δx·F", "", ["E17"]),
        P("c", `Force needed to stretch it ${fmt3(x2)} m`, k * x2, "N", "{a} * dx_2", ["a"], "F<sub>el</sub> = kΔx", "", ["E10"])];
    } else {
      const m = rng.pick([0.05, 0.08, 0.10, 0.12, 0.15, 0.20, 0.25]), xc = x1, E = 0.5 * k * xc * xc;
      text = `The graph shows the force needed to compress the spring in a toy launcher. The spring is compressed ${fmt3(xc)} m and launches a ${fmt3(m)} kg ball across a smooth, level table.`;
      givens = { F_graph: { value: Fmax, unit: "N" }, dx_graph: { value: xmax, unit: "m" }, dx_c: { value: xc, unit: "m" }, m: { value: m, unit: "kg" } };
      spec = [P("a", "Spring constant (from the slope)", k, "N/m", "F_graph / dx_graph", [], "k = ΔF / Δx (slope)", "", ["E19"]),
        P("b", "Energy stored in the compressed spring (from the area)", E, "J", "0.5 * {a} * dx_c^2", ["a"], "EPE = area = ½·Δx·F", "", ["E17"]),
        P("c", "Launch speed of the ball", Math.sqrt(2 * E / m), "m/s", "sqrt(2 * {b} / m)", ["b"], "EPE<sub>i</sub> = KE<sub>f</sub>", "v = √(2·EPE / m)", ["E12"])];
    }
  } else {
    // a varying push on a cart starting from rest on a smooth floor: area = work = KE gained
    const F1 = rng.pick([20, 30, 40, 50, 60]), d1 = rng.pick([2, 3, 4]), d2 = d1 + rng.pick([2, 3, 4]);
    const m = rng.pick([5, 8, 10, 12, 15, 20]);
    const pts = variant === "pushwork" ? [[0, F1], [d1, F1], [d2, 0]] : [[0, 0], [d1, F1], [d2, F1]];
    const W1 = variant === "pushwork" ? F1 * d1 : 0.5 * F1 * d1;
    const W2 = variant === "pushwork" ? 0.5 * F1 * (d2 - d1) : F1 * (d2 - d1);
    const Wt = W1 + W2;
    fig = graphSVG(pts, 8, 60, 8, 6, "position x (m)", "force F (N)", v => v, v => v);
    text = variant === "pushwork"
      ? `A student pushes a ${fmt3(m)} kg cart, starting from rest on a smooth, level floor. The graph shows the push along the direction of motion: steady at first, then easing off to zero.`
      : `A winch pulls a ${fmt3(m)} kg sled, starting from rest across smooth, level ice. The graph shows the pull along the direction of motion: it builds up, then stays steady.`;
    givens = { F_1: { value: F1, unit: "N" }, x_1: { value: d1, unit: "m" }, x_2: { value: d2, unit: "m" }, m: { value: m, unit: "kg" } };
    spec = [P("a", `Work done from x = 0 to x = ${d1} m (from the area)`, W1, "J", variant === "pushwork" ? "F_1 * x_1" : "0.5 * F_1 * x_1", [], "W = area under F vs. x", "", ["E17"]),
      P("b", `Total work from x = 0 to x = ${d2} m`, Wt, "J", variant === "pushwork" ? "{a} + 0.5 * F_1 * (x_2 - x_1)" : "{a} + F_1 * (x_2 - x_1)", ["a"], "W = area under F vs. x", "", ["E17"]),
      P("c", `Speed at x = ${d2} m`, Math.sqrt(2 * Wt / m), "m/s", "sqrt(2 * {b} / m)", ["b"], "E<sub>i</sub> + W − L = E<sub>f</sub>", "v = √(2W / m)", ["E6"])];
  }
  spec.unshift(GU);
  return { html: body(text, "Use the graph. Show how you found each slope or area.", fig, guBlock() + workTableSym(spec)), statement: text, givens, spec, summary: variant };
}

const groups = [
  { id: "A1", tier: 1, version: 1, minutes: 5, level: "All", standards: ["EN1"], skills: ["E1", "E2", "E3"], title: "Energy identification (LOL)", desc: "Energy present at each time; Work and Loss", def: 1,
    objective: "Identify the energy storage modes present at each time, and whether Work adds or Loss removes energy from the system.",
    variants: Object.keys(ID_SCEN), gen: genA1, lessons: [L("11.3", "Energy Identification 1", "#1–7"), L("11.4", "Energy Identification 2", "#1–12")],
    vlabels: { pendulum: "Pendulum", track: "Cart on a track", drop: "Dropped ball", slingshot: "Slingshot", springcart: "Spring cart", cannon: "Cannon (Work)", coast: "Coasting cyclist (Loss)", push: "Pushed cart (Work)", bungee: "Bungee jumper", pedalup: "Pedal up, coast down", lift: "Lift then drop" } },
  { id: "A2", tier: 1, version: 1, minutes: 5, level: "All", standards: ["EN2", "EN3", "EN5"], skills: ["E5", "E9", "E13"], title: "Compare cases", desc: "Ramps, masses, pushes and stairs", def: 0,
    objective: "Compare energy, speed, work and power in two cases and justify the comparison with energy.",
    variants: ["ramps", "mass", "push", "stairs"], gen: genA2, lessons: [L("11.15", "Vocabulary and Concepts", "#12–18")],
    vlabels: { ramps: "Equal-height ramps", mass: "Different masses", push: "Equal pushes", stairs: "Stair climb times" } },
  { id: "B1", tier: 1, version: 1, minutes: 7, level: "All", standards: ["EN1", "EN3"], skills: ["E3", "E4", "E6"], title: "Energy accounting", desc: "Bar charts with Work and Loss", def: 1,
    objective: "Use Ei + W − L = Ef and bar charts to find unknown energies, Work and Loss.",
    variants: ["pedalcoast", "coastpedal", "findwork", "findloss", "slingshot"], gen: genB1, lessons: [L("11.6", "Conservation of Energy", "#1–14")],
    vlabels: { pedalcoast: "Pedal up, coast down", coastpedal: "Coast down, pedal up", findwork: "Find the Work", findloss: "Find the Loss", slingshot: "Work → EPE → KE" } },
  { id: "B2", tier: 2, version: 1, minutes: 12, level: "All", standards: ["EN1", "EN2", "EN3"], skills: ["E4", "E5", "E6", "E9"], title: "Bellyflop Benny", desc: "Energies, heights and speeds on a dive", def: 1,
    objective: "Use conservation of energy to find energies, heights and speeds at points along a fall.",
    variants: ["energy", "speed"], gen: genB2, lessons: [L("11.7", "Bellyflop Benny", "#1–2")],
    vlabels: { energy: "Levels 1–2: energies and heights", speed: "Levels 3–5: speeds and heights" } },
  { id: "C1", tier: 1, version: 1, minutes: 6, level: "All", standards: ["EN2", "EN3", "EN4"], skills: ["E5", "E7", "E14"], title: "Embedded math", desc: "KE, GPE and W = F·d, solved for any variable", def: 0,
    objective: "Use the definitions of KE, GPE, work and loss, solving each for any variable.",
    variants: ["set1", "set2", "set3", "set4"], gen: genC1, lessons: [L("11.5", "Embedded Math", "#1–7")],
    vlabels: { set1: "Speed, height, thrust & drag", set2: "KE, height, force", set3: "Speed, GPE, force", set4: "KE, thrust & drag, height" } },
  { id: "D1", tier: 2, version: 1, minutes: 9, level: "All", standards: ["EN1", "EN2", "EN3"], skills: ["E3", "E4", "E5", "E6", "E11"], title: "Complete problems 1", desc: "No Work or Loss: ramp, wrecking ball, spring", def: 1,
    objective: "Solve a complete energy problem with no Work or Loss: identify energies, calculate the knowns, apply conservation, find the unknown.",
    variants: ["ramp", "wrecking", "springcart", "coaster"], gen: genD1, lessons: [L("11.8", "Complete Problems 1", "#1–3")],
    vlabels: { ramp: "Cart down a ramp", wrecking: "Wrecking ball release height", springcart: "Energy stored in a spring", coaster: "Coaster between two hills" } },
  { id: "D2", tier: 2, version: 1, minutes: 11, level: "All", standards: ["EN1", "EN3", "EN4", "EN5"], skills: ["E3", "E4", "E6", "E7", "E16"], title: "Complete problems 2–3", desc: "Work and Loss from forces", def: 1,
    objective: "Solve a complete energy problem in which forces add Work or cause Loss, including finding a force or an efficiency.",
    variants: ["cannon", "coastdrag", "finddrag", "thrust", "hike"], gen: genD2, lessons: [L("11.9", "Complete Problems 2", "#1–2"), L("11.10", "Complete Problems 3", "#1–2")],
    vlabels: { cannon: "Cannon barrel", coastdrag: "Coasting with drag", finddrag: "Find the drag", thrust: "Find the thrust", hike: "Hike Calories" } },
  { id: "E1", tier: 1, version: 1, minutes: 7, level: "All", standards: ["EN2"], skills: ["E10"], title: "Hooke's law", desc: "Lengths, stretches and spring constants", def: 0,
    objective: "Apply Hooke's law, finding stretch or compression from spring lengths.",
    variants: ["hang", "compress", "scale", "seat"], gen: genE1, lessons: [L("11.11", "Hooke's Law", "#1–2")],
    vlabels: { hang: "Hanging masses", compress: "Compressed spring", scale: "Spring scale", seat: "Chair spring" } },
  { id: "E2", tier: 2, version: 1, minutes: 9, level: "All", standards: ["EN2", "EN3"], skills: ["E5", "E6", "E10", "E11", "E12"], title: "Spring energy", desc: "Launches, collisions, slingshots, bungee", def: 0,
    objective: "Use elastic potential energy and conservation of energy to solve spring problems.",
    variants: ["launch", "measured", "ramp", "intospring", "slingshot", "bungee"], gen: genE2, lessons: [L("11.12", "Spring Energy Problems", "#1–3"), L("11.13", "Lab: EPE", "#1")],
    vlabels: { launch: "Launch speed", measured: "Measured speed and loss", ramp: "Launch up a ramp", intospring: "Cart into a spring", slingshot: "Slingshot", bungee: "Bungee: find the mass" } },
  { id: "F1", tier: 2, version: 1, minutes: 7, level: "All", standards: ["EN2", "EN3", "EN5"], skills: ["E5", "E6", "E13", "E16"], title: "Power", desc: "Stairs, cycling and a windmill", def: 0,
    objective: "Calculate power with P = W/t and P = F·v, and use it to find energy, speed or time.",
    variants: ["stairs", "accel", "drag", "windmill"], gen: genF1, lessons: [L("11.14", "Power Problems", "#1–4")],
    vlabels: { stairs: "Running up stairs", accel: "Cyclist speeding up", drag: "Constant speed with drag", windmill: "Windmill and bulb" } },
  { id: "G1", tier: 2, version: 1, minutes: 5, level: "All", standards: ["EN3"], skills: ["E9", "E14"], title: "Proportional reasoning", desc: "Scale height, spring or speed", def: 0,
    objective: "Use proportional reasoning to predict how speed or energy changes when one quantity is scaled.",
    variants: ["height", "spring", "braking", "launcher"], gen: genG1, lessons: [L("11.16", "Challenge", "#1, #6"), L("11.17", "Multiple Choice Challenge", "#1, #3, #11")],
    vlabels: { height: "Drop height and speed", spring: "Spring constant and compression", braking: "Braking heat", launcher: "Launcher height" } },
  { id: "I1", tier: 2, version: 1, minutes: 7, level: "All", standards: ["SM9", "EN2", "EN3"], skills: ["E19", "E17", "E10", "E12", "E6"], title: "Graphs: slope and area", desc: "Spring constant from a slope; work and energy from an area", def: 0,
    objective: "Find a spring constant from the slope of a force graph, and work or elastic energy from the area under it.",
    variants: ["springgraph", "launcher", "pushwork", "risingpush"], gen: genI1, lessons: [L("11.12", "Spring Energy Problems", "graph practice")],
    vlabels: { springgraph: "Spring force graph", launcher: "Launcher force graph", pushwork: "Push that eases off", risingpush: "Pull that builds up" } },
  { id: "H1", tier: 3, version: 1, minutes: 13, level: "Honors", standards: ["EN3", "EN5", "EN6h"], skills: ["E14", "E15", "E16"], title: "Honors: multistage energy", desc: "Kiss the Egg, rough patch, bungee, puck", def: 0,
    objective: "Solve complex, multistage energy problems symbolically, combining springs, gravity and Loss.",
    variants: ["kissegg", "rough", "bungee", "puck"], gen: genH1, lessons: [L("11.16", "Challenge", "#2, #5")],
    vlabels: { kissegg: "Kiss the Egg", rough: "Spring, rough patch, ramp", bungee: "Bungee lowest point", puck: "Puck with percent losses" } },
  { id: "H2", tier: 3, version: 1, minutes: 9, level: "Honors", standards: ["EN3", "EN4", "EN6h"], skills: ["E14", "E15", "E18"], title: "Honors: trig and oscillators", desc: "Pendulum, spring oscillator, angled pull", def: 0,
    objective: "Use trigonometry and spring forces in energy problems: pendulum heights, oscillator extremes and work by a force at an angle.",
    variants: ["pendulum", "oscillator", "angled", "incline"], gen: genH2, lessons: [L("11.16", "Challenge", "#3–4")],
    vlabels: { pendulum: "Pendulum from an angle", oscillator: "Spring oscillator", angled: "Pull at an angle", incline: "Ramp with friction (height from trig)" } },
];

QB.registerUnit({
  id: "U9", number: 9, title: "Energy", version: "1.0",
  source: "+Physics Unit 11 (Energy)",
  scoring: "standards", // standards come from standards/skills.csv (the master list), not from this file
  instructions: sf => `Show all work: the bar charts or energy flow diagram, the given and unknown values, the starting equation, the equation solved for the unknown (symbols only), and your substitution with units. Report answers to ${sf} significant figures, with units in the Units box. Use g = 9.81 N/kg. Mark boxes with an X.`,
  lessons: { "11.3": "Energy Identification 1", "11.4": "Energy Identification 2", "11.5": "Embedded Math", "11.6": "Conservation of Energy", "11.7": "Bellyflop Benny",
    "11.8": "Complete Problems 1", "11.9": "Complete Problems 2", "11.10": "Complete Problems 3", "11.11": "Hooke's Law", "11.12": "Spring Energy Problems", "11.13": "Lab: EPE",
    "11.14": "Power Problems", "11.15": "Vocabulary and Concepts", "11.16": "Challenge", "11.17": "Multiple Choice Challenge" },
  groups,
});
})();
