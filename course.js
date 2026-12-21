/* =====================================================================
   course.js: settings for the whole course, and saved blueprints.
   Every unit inherits these. Edit this file to change course-wide rules.
   ===================================================================== */
"use strict";
QB.setCourse({
  name: "Physics",
  g: 9.81,              // m/s², used by every unit
  sigFigs: 3,           // given values and required answers
  tolerancePct: 2,      // default answer tolerance (2–5 available in the app)
  workSpace: 1,         // 0.8 compact, 1 standard, 1.3 roomy
  pageBudget: 2,        // warn when a quiz runs longer than this
  // Authoring rules for every unit (for whoever writes new question groups):
  rules: [
    "Equations are on a separate reference sheet. Do not print equations in question text unless the teacher asks.",
    "Given values use the course's significant figures, and answers must be reported to the same.",
    "Every numeric part has a work point (equation and substitution) and an answer point (value, sig figs, units).",
  ],
  // Blueprints shown in the "Start from a saved blueprint" menu. Save more from the app
  // (Save button) and paste them here, or keep them as files in /blueprints.
  presets: [
    {
      format: "physics-quiz-blueprint/1", name: "Unit 6 quiz (standard)", title: "Unit 6 Quiz: Introduction to Forces",
      pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U6-A1", count: 1, version: 1 }, { group: "U6-B1", count: 1, version: 1 },
        { group: "U6-C1", count: 1, version: 1 }, { group: "U6-D1", count: 1, version: 1 },
      ],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 6 quiz (challenge)", title: "Unit 6 Quiz: Introduction to Forces (Challenge)",
      pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U6-B3", count: 1, version: 2 }, { group: "U6-D3", count: 1, version: 1 },
        { group: "U6-E1", count: 1, version: 1 },
      ],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 7 quiz (standard)", title: "Unit 7 Quiz: Friction",
      pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U7-A1", count: 1, version: 1 }, { group: "U7-B2", count: 1, version: 1 },
        { group: "U7-C2", count: 1, version: 1 }, { group: "U7-D2", count: 1, version: 1 },
      ],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 7 quiz (challenge)", title: "Unit 7 Quiz: Friction (Challenge)",
      pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U7-D3", count: 1, version: 1 }, { group: "U7-E1", count: 1, version: 1 },
      ],
    },
    // Unit 8 quizzes: 2 pages, 15-20 minutes. Points make the grade; standards go to the tracker.
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 quiz 1: energy accounting", title: "Unit 8 Quiz 1: Energy Accounting",
      mode: "quiz", pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [{ group: "U8-A1", count: 1, version: 1 }, { group: "U8-B1", count: 1, version: 1 }, { group: "U8-C1", count: 1, version: 1 }],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 quiz 2: conservation of energy", title: "Unit 8 Quiz 2: Conservation of Energy",
      mode: "quiz", pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [{ group: "U8-D1", count: 1, version: 1 }, { group: "U8-G1", count: 1, version: 1 }, { group: "U8-A2", count: 1, version: 1 }],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 quiz 3: work, loss and power", title: "Unit 8 Quiz 3: Work, Loss and Power",
      mode: "quiz", pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [{ group: "U8-D2", count: 1, version: 1 }, { group: "U8-F1", count: 1, version: 1 }],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 quiz 3 (Honors)", title: "Unit 8 Quiz 3: Work, Loss and Power (Honors)",
      mode: "quiz", pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [{ group: "U8-D2", count: 1, version: 1 }, { group: "U8-H2", count: 1, version: 1 }],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 quiz 4: springs", title: "Unit 8 Quiz 4: Springs",
      mode: "quiz", pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [{ group: "U8-E1", count: 1, version: 1 }, { group: "U8-I1", count: 1, version: 1 }],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 quiz 4 (Honors)", title: "Unit 8 Quiz 4: Springs (Honors)",
      mode: "quiz", pageBudget: 2, tolerancePct: 2, workSpace: 1,
      items: [{ group: "U8-I1", count: 1, version: 1 }, { group: "U8-H1", count: 1, version: 1 }],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 practice 1: energy accounting", title: "Unit 8 Practice 1: Conservation of Energy",
      mode: "practice", pageBudget: 4, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U8-A1", count: 1, version: 1 }, { group: "U8-B1", count: 1, version: 1 },
        { group: "U8-B2", count: 1, version: 1 }, { group: "U8-D1", count: 1, version: 1 },
      ],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 practice 2: work, loss and power", title: "Unit 8 Practice 2: Work, Loss and Power",
      mode: "practice", pageBudget: 4, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U8-C1", count: 1, version: 1 }, { group: "U8-D2", count: 1, version: 1 },
        { group: "U8-F1", count: 1, version: 1 }, { group: "U8-A2", count: 1, version: 1 },
      ],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 practice 3: springs", title: "Unit 8 Practice 3: Springs",
      mode: "practice", pageBudget: 4, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U8-E1", count: 1, version: 1 }, { group: "U8-E2", count: 1, version: 1 },
        { group: "U8-I1", count: 1, version: 1 }, { group: "U8-G1", count: 1, version: 1 },
      ],
    },
    {
      format: "physics-quiz-blueprint/1", name: "Unit 8 Honors challenge", title: "Unit 8 Practice: Honors Challenge",
      mode: "practice", pageBudget: 4, tolerancePct: 2, workSpace: 1,
      items: [
        { group: "U8-H1", count: 1, version: 1 }, { group: "U8-H2", count: 1, version: 1 },
      ],
    },
  ],
});
