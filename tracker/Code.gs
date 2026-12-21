/**
 * @OnlyCurrentDoc
 *
 * Physics For All standards tracker: Apps Script for the tracker Google Sheet.
 * The @OnlyCurrentDoc line above limits this script to THIS spreadsheet only.
 *
 * What it does
 *  - Adds a "Physics tracker" menu: Add teacher, Remove teacher, List teachers, Check setup.
 *  - Runs as a web app that the grading script on each teacher's computer sends rows to.
 *    Every request must carry that teacher's access code. Codes are stored (hashed) in the
 *    script's private properties, never in the sheet.
 *  - Only ADDS rows to Entries and Skill entries (and new students to Students). It never
 *    deletes data. A "correction" row marks the earlier rows for the same entry_id as "replaced".
 *  - Opening the web app URL with ?app shows the Tracker app. Only signed-in St. Ignatius
 *    accounts reach it, and it shows data only to a teacher whose email is registered
 *    (Physics tracker > Set teacher email), and then only that teacher's own classes.
 *    The spreadsheet's owner can look at any teacher's classes.
 *
 * Setup: see the "Standards tracker setup guide". Deploy > New deployment > Web app,
 * Execute as: Me, Who has access: Anyone. Paste the web app URL into each teacher's settings file.
 */

var VERSION = "1.0";
var PRACTICE_TAB = "Practice entries", PRACTICE_SKILL_TAB = "Practice skill entries", HABIT_TAB = "Habit entries";
var ENTRY_COLS = ["entry_id","graded_on","assignment_date","teacher","course","period","assignment_id","assignment_title","type","student_name","canvas_user_id","code","seat","standard","score","level","questions_scored","questions_skipped","evidence","status","note"];
var SKILL_COLS = ["entry_id","graded_on","assignment_date","teacher","course","period","assignment_id","assignment_title","type","student_name","canvas_user_id","code","seat","skill","standard","score","level","questions_scored","questions_skipped","evidence","status","note"];
var STUDENT_COLS = ["student_name","teacher","period","course","canvas_user_id"];
var STATUSES = ["scored","skipped","correction"];
var MAX_ROWS_PER_REQUEST = 2000;

/* ---------------- menu ---------------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Physics tracker")
    .addItem("Add teacher…", "menuAddTeacher")
    .addItem("Remove teacher…", "menuRemoveTeacher")
    .addItem("List teachers", "menuListTeachers")
    .addItem("Set teacher email (for the Tracker app)…", "menuSetTeacherEmail")
    .addSeparator()
    .addItem("Open the Tracker app", "menuOpenApp")
    .addItem("Check setup", "menuCheckSetup")
    .addToUi();
}

function menuAddTeacher() {
  var ui = SpreadsheetApp.getUi();
  var n = ui.prompt("Add teacher", "Teacher's name as it should appear in the tracker (for example: Oliva):", ui.ButtonSet.OK_CANCEL);
  if (n.getSelectedButton() !== ui.Button.OK) return;
  var name = n.getResponseText().trim();
  if (!name) { ui.alert("No name entered."); return; }
  var s = ui.prompt("Add teacher", "Sections (periods) this teacher may send entries for, separated by commas (for example: 1st, 3rd, 7th).\nLeave blank to allow any section.", ui.ButtonSet.OK_CANCEL);
  if (s.getSelectedButton() !== ui.Button.OK) return;
  var sections = s.getResponseText().split(",").map(function (x) { return x.trim(); }).filter(String);
  var code = addTeacher_(name, sections);
  ensureViewTab_(name);
  ui.alert("Access code for " + name,
    "Send this code to " + name + " privately (not by a shared document). It is shown only once.\n\n" + code +
    "\n\nThey paste it into tracker_code in their settings file. If it's lost, remove the teacher and add them again.", ui.ButtonSet.OK);
}

function menuRemoveTeacher() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt("Remove teacher", "Teacher's name (exactly as listed):", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var removed = removeTeacher_(r.getResponseText().trim());
  ui.alert(removed ? "Removed. Their access code no longer works. Their past entries stay in the tracker." : "No teacher with that name.");
}

function menuListTeachers() {
  var list = listTeachers_();
  SpreadsheetApp.getUi().alert("Teachers", list.length ? list.map(function (t) {
    return t.name + "  (sections: " + (t.sections.length ? t.sections.join(", ") : "any") + "; added " + t.added + ")";
  }).join("\n") : "No teachers yet. Use Physics tracker > Add teacher.", SpreadsheetApp.getUi().ButtonSet.OK);
}

function menuSetTeacherEmail() {
  var ui = SpreadsheetApp.getUi();
  var n = ui.prompt("Set teacher email", "Teacher's name, exactly as listed in List teachers:", ui.ButtonSet.OK_CANCEL);
  if (n.getSelectedButton() !== ui.Button.OK) return;
  var name = n.getResponseText().trim();
  var t = listTeachers_().filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0];
  if (!t) { ui.alert("No teacher with that name. Use List teachers to check the spelling."); return; }
  var e = ui.prompt("Set teacher email", "Their @siprep.org email. They'll sign in to the Tracker app with it:", ui.ButtonSet.OK_CANCEL);
  if (e.getSelectedButton() !== ui.Button.OK) return;
  var email = e.getResponseText().trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { ui.alert("That doesn't look like an email address."); return; }
  PropertiesService.getScriptProperties().setProperty("e_" + email, t.name);
  ui.alert(t.name + " can now open the Tracker app as " + email + ".");
}

function menuOpenApp() {
  // ScriptApp.getService().getUrl() can return an address that isn't the live deployment, so point to the real one.
  SpreadsheetApp.getUi().alert("Tracker app",
    "In Apps Script, open Deploy > Manage deployments and copy the Web app URL of the active deployment " +
    "(the same address as tracker_url in the grader settings). Add ?app to the end, open it, and bookmark it.",
    SpreadsheetApp.getUi().ButtonSet.OK);
}

function menuCheckSetup() {
  var problems = checkSheets_();
  SpreadsheetApp.getUi().alert("Check setup", problems.length ? problems.join("\n") :
    "The tabs and columns look right (" + listTeachers_().length + " teacher(s)). Version " + VERSION + ".", SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ---------------- teachers (private script properties) ---------------- */
function hash_(code) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(code).trim());
  return raw.map(function (b) { return ("0" + (b & 0xff).toString(16)).slice(-2); }).join("");
}
function addTeacher_(name, sections) {
  removeTeacher_(name); // one code per teacher
  var code = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 32);
  PropertiesService.getScriptProperties().setProperty("t_" + hash_(code),
    JSON.stringify({ name: name, sections: sections || [], added: new Date().toISOString().slice(0, 10) }));
  return code;
}
function removeTeacher_(name) {
  var props = PropertiesService.getScriptProperties(), all = props.getProperties(), found = false;
  Object.keys(all).forEach(function (k) {
    if (k.indexOf("t_") !== 0) return;
    try { if (JSON.parse(all[k]).name.toLowerCase() === String(name).toLowerCase()) { props.deleteProperty(k); found = true; } } catch (e) {}
  });
  return found;
}
function listTeachers_() {
  var all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all).filter(function (k) { return k.indexOf("t_") === 0; })
    .map(function (k) { return JSON.parse(all[k]); })
    .sort(function (a, b) { return a.name < b.name ? -1 : 1; });
}
var TEMPLATE_TAB = "Teacher view (template)";
function viewTabName_(name) { return "View – " + name; }
function ensureViewTab_(name) {
  var ss = SpreadsheetApp.getActive(), tab = ss.getSheetByName(viewTabName_(name));
  if (tab) return tab;
  var tpl = ss.getSheetByName(TEMPLATE_TAB);
  if (!tpl) return null;
  tab = tpl.copyTo(ss).setName(viewTabName_(name));
  tab.getRange("B1").setValue(name);
  ss.setActiveSheet(tab); ss.moveActiveSheet(2);
  return tab;
}
function teacherForCode_(code) {
  if (!code) return null;
  var v = PropertiesService.getScriptProperties().getProperty("t_" + hash_(code));
  return v ? JSON.parse(v) : null;
}

/* ---------------- web app ---------------- */
function doGet(e) {
  if (e && e.parameter && "app" in e.parameter) {
    return HtmlService.createHtmlOutputFromFile("App").setTitle("Physics standards tracker")
      .addMetaTag("viewport", "width=device-width, initial-scale=1");
  }
  return json_({ ok: true, service: "physics-tracker", version: VERSION });
}

/* ---------------- Tracker app (teachers) ---------------- */
// Who is looking: a registered teacher sees only their own rows; the sheet's owner may pick any teacher.
function appViewer_() {
  var email = String(Session.getActiveUser().getEmail() || "").toLowerCase();
  if (!email) return { email: "", error: "Sign in with your St. Ignatius Google account to use the Tracker app." };
  var owner = String(Session.getEffectiveUser().getEmail() || "").toLowerCase();
  var name = PropertiesService.getScriptProperties().getProperty("e_" + email);
  var teachers = listTeachers_().map(function (t) { return t.name; });
  if (email === owner) return { email: email, teacher: name || teachers[0] || "", teachers: teachers, owner: true };
  if (name && teachers.indexOf(name) >= 0) return { email: email, teacher: name, teachers: [name], owner: false };
  return { email: email, error: "This account (" + email + ") isn't set up for the Tracker app. Ask the tracker's owner to add your email (Physics tracker > Set teacher email)." };
}

function readTab_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return { head: [], rows: [] };
  var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  return { head: v[0].map(function (h) { return String(h).trim(); }), rows: v.slice(1) };
}

function setStandards_(rows) {
  if (!rows || !rows.length) return { ok: false, error: "No standards sent." };
  var clean = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], code = String(r.standard || "").trim();
    if (!/^[A-Za-z]{1,4}\d{1,3}[a-z]?$/.test(code)) return { ok: false, error: "Standard code '" + code + "' doesn't look right; nothing was changed." };
    clean.push([code, String(r.description || "").slice(0, 500), String(r.level || "All").slice(0, 20)]);
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: "Tracker is busy. Try again in a minute." };
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName("Standards");
    if (!sh) return { ok: false, error: "The Standards tab is missing." };
    var last = Math.max(sh.getLastRow(), 1);
    if (last > 1) sh.getRange(2, 1, last - 1, 3).clearContent();
    sh.getRange(2, 1, clean.length, 3).setValues(clean);
    return { ok: true, standards: clean.length };
  } finally { lock.releaseLock(); }
}

var METHOD_IDS = ["recent", "average", "decay", "high2", "avg3", "trend", "median"];
function canvasMethod_(teacherName) {
  var v = PropertiesService.getScriptProperties().getProperty("m_" + lc_(teacherName));
  try { var m = JSON.parse(v); if (m && METHOD_IDS.indexOf(m.method) >= 0) return m; } catch (e) {}
  return { method: "decay", decay: 0.65, set_by: "", set_on: "" };  // default until a teacher chooses
}

// Called by the app's "Use for Canvas" button: a teacher sets the method for their own Canvas Standards scores.
function setCanvasMethod(teacherName, method, decay) {
  var who = appViewer_();
  if (who.error) return { error: who.error };
  var teacher = who.owner && teacherName ? teacherName : who.teacher;
  if (!who.owner && teacherName && teacherName !== who.teacher) return { error: "You can only change your own Canvas method." };
  if (METHOD_IDS.indexOf(method) < 0) return { error: "Unknown method." };
  decay = Math.min(0.9, Math.max(0.5, Number(decay) || 0.65));
  var m = { method: method, decay: decay, set_by: who.email, set_on: new Date().toISOString().slice(0, 10) };
  PropertiesService.getScriptProperties().setProperty("m_" + lc_(teacher), JSON.stringify(m));
  return { ok: true, canvas_method: m };
}

// Called by the app page. Returns only the chosen teacher's rows, and never access codes.
function getAppData(teacherName) {
  var who = appViewer_();
  if (who.error) return { error: who.error };
  if (!who.owner && teacherName && teacherName !== who.teacher) return { error: "You can only see your own classes." };
  var teacher = who.owner && teacherName ? teacherName : who.teacher;
  var keep = ["assignment_date", "graded_on", "period", "assignment_id", "assignment_title", "type", "student_name",
              "standard", "score", "questions_scored", "questions_skipped", "evidence", "status", "note"];
  var out = [];
  [["Entries", "quiz"], [PRACTICE_TAB, "practice"], [HABIT_TAB, "habit"]].forEach(function (src) {
    var tab = readTab_(src[0]);
    var ix = {}; tab.head.forEach(function (h, i) { ix[h] = i; });
    if (ix.teacher === undefined) return;
    tab.rows.forEach(function (r) {
      if (lc_(r[ix.teacher]) !== lc_(teacher)) return;
      var st = lc_(r[ix.status]);
      if (st !== "scored" && st !== "correction" && st !== "skipped") return; // "replaced" rows are history
      var o = { source: src[1] };
      keep.forEach(function (k) {
        var v = ix[k] === undefined ? "" : r[ix[k]];
        o[k] = v instanceof Date ? Utilities.formatDate(v, "America/Los_Angeles", "yyyy-MM-dd") : v;
      });
      out.push(o);
    });
  });
  var stds = readTab_("Standards").rows.filter(function (r) { return String(r[0]).trim(); })
    .map(function (r) { return { code: String(r[0]).trim(), text: String(r[1] || ""), level: String(r[2] || "") }; });
  var students = readTab_("Students").rows.filter(function (r) { return lc_(r[1]) === lc_(teacher); })
    .map(function (r) { return { name: String(r[0]), period: String(r[2]) }; });
  return { teacher: teacher, teachers: who.teachers, owner: who.owner, email: who.email, canvas_method: canvasMethod_(teacher),
           entries: out, standards: stds, students: students, version: VERSION };
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "Request body is not JSON." }); }
  var teacher = teacherForCode_(body.code);
  if (!teacher) return json_({ ok: false, error: "Access code not recognized." });
  // The grader asks which score method this teacher chose for the Canvas Standards assignments.
  if (body.action === "canvas_method") return json_({ ok: true, teacher: teacher.name, canvas_method: canvasMethod_(teacher.name) });
  // The grader sends the master standards list (standards/tracker-standards.csv in the repo) when it changes.
  if (body.action === "standards") return json_(setStandards_(body.standards));
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return json_({ ok: false, error: "Tracker is busy. Try again in a minute." });
  try {
    var result = { ok: true, teacher: teacher.name, entries: null, skill_entries: null };
    if (!body.entries && !body.skill_entries) return json_({ ok: false, error: "Nothing to add: send entries and/or skill_entries." });
    // Practice goes to its own tabs, so Entries (and the teacher views) hold quizzes and other assessments only.
    // Habit standards (on-time work, notes) go to their own tab too.
    var kind = function (r) { var t = String((r && r.type) || "").trim().toLowerCase(); return t === "practice" || t === "habit" ? t : "assessment"; };
    var split = function (rows) { rows = rows || []; return ["assessment", "practice", "habit"].map(function (k) { return rows.filter(function (r) { return kind(r) === k; }); }); };
    var ent = split(body.entries), sk = split(body.skill_entries);
    if (body.entries) {
      result.entries = { added: 0, replaced: 0, duplicates_skipped: 0, students_added: 0, errors: [] };
      [["Entries", ent[0]], [PRACTICE_TAB, ent[1]], [HABIT_TAB, ent[2]]].forEach(function (p) {
        if (!p[1].length || result.entries.errors.length) return;
        var r = appendRows_(p[0], ENTRY_COLS, p[1], teacher, true);
        ["added", "replaced", "duplicates_skipped", "students_added"].forEach(function (k) { result.entries[k] += r[k] || 0; });
        result.entries.errors = result.entries.errors.concat(r.errors);
      });
    }
    if (result.entries && result.entries.errors.length) { result.ok = false; result.error = "Entries were rejected, so nothing was added. See entries.errors."; return json_(result); }
    if (body.skill_entries) {
      result.skill_entries = { added: 0, replaced: 0, duplicates_skipped: 0, errors: [] };
      [["Skill entries", sk[0]], [PRACTICE_SKILL_TAB, sk[1]]].forEach(function (p) {
        if (!p[1].length || result.skill_entries.errors.length) return;
        var r = appendRows_(p[0], SKILL_COLS, p[1], teacher, false);
        ["added", "replaced", "duplicates_skipped"].forEach(function (k) { result.skill_entries[k] += r[k] || 0; });
        result.skill_entries.errors = result.skill_entries.errors.concat(r.errors);
      });
    }
    if (result.skill_entries && result.skill_entries.errors.length) { result.ok = false; result.error = "Skill entries were rejected (standard entries were added). See skill_entries.errors."; }
    return json_(result);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------------- appending ---------------- */
function appendRows_(tabName, cols, rows, teacher, addStudents) {
  if (!Array.isArray(rows)) throw new Error(tabName + " must be a list of rows.");
  if (rows.length > MAX_ROWS_PER_REQUEST) throw new Error("Too many rows in one request (max " + MAX_ROWS_PER_REQUEST + ").");
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(tabName);
  if (!sh && (tabName === PRACTICE_TAB || tabName === PRACTICE_SKILL_TAB || tabName === HABIT_TAB)) {
    sh = ss.insertSheet(tabName);  // made the first time practice arrives
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  if (!sh) throw new Error("Tab '" + tabName + "' is missing.");
  var head = sh.getRange(1, 1, 1, cols.length).getValues()[0];
  for (var c = 0; c < cols.length; c++) if (String(head[c]).trim() !== cols[c]) throw new Error("Tab '" + tabName + "' column " + (c + 1) + " should be '" + cols[c] + "'.");
  var iId = 0, iStatus = cols.indexOf("status"), iPeriod = cols.indexOf("period");
  var last = sh.getLastRow();
  var existing = last > 1 ? sh.getRange(2, 1, last - 1, cols.length).getValues() : [];
  var byId = {}, iTeacher = cols.indexOf("teacher");
  // entry_ids are unique per teacher: two teachers can use the same quiz ID and section names
  var key_ = function (t, id) { return lc_(t) + "|" + String(id).trim(); };
  existing.forEach(function (r, i) { var k = key_(r[iTeacher], r[iId]); (byId[k] = byId[k] || []).push(i); });

  var out = [], skipped = [], replaced = 0, errors = [], toReplace = [];
  rows.forEach(function (row, n) {
    var vals = cols.map(function (k) { return row[k] === undefined || row[k] === null ? "" : row[k]; });
    vals[cols.indexOf("teacher")] = teacher.name; // always stamped by the tracker
    var id = String(vals[iId]).trim(), status = String(vals[iStatus]).trim().toLowerCase();
    vals[iStatus] = status;
    if (!id) { errors.push("row " + (n + 1) + ": missing entry_id"); return; }
    if (STATUSES.indexOf(status) < 0) { errors.push("row " + (n + 1) + ": status must be scored, skipped or correction"); return; }
    if (teacher.sections.length && teacher.sections.map(lc_).indexOf(lc_(vals[iPeriod])) < 0) { errors.push("row " + (n + 1) + ": section '" + vals[iPeriod] + "' isn't one of " + teacher.name + "'s sections"); return; }
    var prior = (byId[key_(teacher.name, id)] || []).filter(function (i) { var st = String(existing[i][iStatus]); return st === "scored" || st === "correction" || st === "skipped"; });
    if (status !== "correction" && prior.length) { skipped.push(id); return; } // already recorded (safe to resend a batch)
    if (status === "correction") prior.forEach(function (i) { toReplace.push(i); });
    out.push(vals);
  });
  if (errors.length) return { added: 0, replaced: 0, duplicates_skipped: skipped.length, errors: errors }; // all or nothing
  toReplace.forEach(function (i) { sh.getRange(i + 2, iStatus + 1).setValue("replaced"); replaced++; });
  if (out.length) sh.getRange(sh.getLastRow() + 1, 1, out.length, cols.length).setValues(out);
  var studentsAdded = addStudents ? addStudents_(out, cols) : 0;
  return { added: out.length, replaced: replaced, duplicates_skipped: skipped.length, students_added: studentsAdded, errors: [] };
}
function lc_(x) { return String(x).trim().toLowerCase(); }

function addStudents_(rows, cols) {
  var sh = SpreadsheetApp.getActive().getSheetByName("Students");
  if (!sh || !rows.length) return 0;
  var last = sh.getLastRow(), have = {};
  (last > 1 ? sh.getRange(2, 1, last - 1, 2).getValues() : []).forEach(function (r) { if (r[0]) have[lc_(r[0]) + "|" + lc_(r[1])] = true; });
  var add = [];
  rows.forEach(function (r) {
    var name = r[cols.indexOf("student_name")], t = r[cols.indexOf("teacher")], key = lc_(name) + "|" + lc_(t);
    if (!name || have[key]) return;
    have[key] = true;
    add.push([name, t, r[cols.indexOf("period")], r[cols.indexOf("course")], r[cols.indexOf("canvas_user_id")]]);
  });
  if (add.length) {
    // first empty row in column A (the template has formatted blank rows)
    var colA = sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), 1).getValues(), start = sh.getMaxRows() + 1;
    for (var i = 0; i < colA.length; i++) if (colA[i][0] === "") { start = i + 2; break; }
    sh.getRange(start, 1, add.length, STUDENT_COLS.length).setValues(add);
    add.forEach(function (a) { addToView_(a[1], a[0], a[2]); });
  }
  return add.length;
}

var VIEW_FIRST_ROW = 4;
function addToView_(teacherName, studentName, period) {
  var tab = ensureViewTab_(teacherName);
  if (!tab) return;
  var n = tab.getMaxRows() - VIEW_FIRST_ROW + 1, colA = tab.getRange(VIEW_FIRST_ROW, 1, n, 1).getValues();
  for (var i = 0; i < colA.length; i++) {
    if (colA[i][0] === "") { tab.getRange(VIEW_FIRST_ROW + i, 1, 1, 2).setValues([[studentName, period]]); return; }
  }
}
function checkSheets_() {
  var ss = SpreadsheetApp.getActive(), p = [];
  if (!ss.getSheetByName(TEMPLATE_TAB)) p.push("Missing tab: " + TEMPLATE_TAB);
  [["Entries", ENTRY_COLS], ["Skill entries", SKILL_COLS], ["Students", STUDENT_COLS]].forEach(function (t) {
    var sh = ss.getSheetByName(t[0]);
    if (!sh) { p.push("Missing tab: " + t[0]); return; }
    var head = sh.getRange(1, 1, 1, t[1].length).getValues()[0];
    t[1].forEach(function (c, i) { if (String(head[i]).trim() !== c) p.push(t[0] + " column " + (i + 1) + " should be '" + c + "'"); });
  });
  return p;
}
