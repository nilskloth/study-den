/* =========================================================
   Tests for Year 7 maths revision:
     js/core/maths-match.js  (marking typed answers)
     js/gen/ks3maths.js      (question generators)
     data/content/secondary/maths.json
   Usage: node tools/test-maths.mjs
   ========================================================= */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkMaths } from "../js/core/maths-match.js";
import { GENERATORS } from "../js/gen/ks3maths.js";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "content", "secondary", "maths.json");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; if (fail < 60) console.log("✗", msg); } };
const typedForm = s => String(s).replace(/−/g, "-").replace(/×/g, "x");

/* A question (hand-written or generated) is well-formed and marks its own answers right. */
function checkQuestion(q, where) {
  ok(q.stem && q.explain, `${where}: needs stem and explain`);
  if (q.type === "tf") { ok(typeof q.answer === "boolean", `${where}: tf answer must be true/false`); return; }
  ok(typeof q.answer === "string" && q.answer, `${where}: answer must be a string`);
  ok(Array.isArray(q.choices) && q.choices.length >= (q.type === "mcq" ? 2 : 3), `${where}: needs choices`);
  ok(new Set(q.choices).size === q.choices.length && !q.choices.includes(q.answer), `${where}: choices must be distinct and wrong: ${q.choices}`);
  if (q.type !== "short") return;
  ok(checkMaths(q, q.answer).ok, `${where}: own answer "${q.answer}" not accepted`);
  ok(checkMaths(q, typedForm(q.answer)).ok, `${where}: typed form "${typedForm(q.answer)}" not accepted`);
  (q.accept || []).forEach(a => ok(checkMaths(q, a).ok, `${where}: accept "${a}" not accepted`));
  q.choices.forEach(c => ok(!checkMaths(q, c).ok, `${where}: wrong choice "${c}" marked right (answer ${q.answer})`));
}

/* 1. The bank */
const bank = JSON.parse(readFileSync(FILE, "utf8"));
const ids = new Set();
for (const t of bank.topics) {
  for (const im of t.images || []) ok(existsSync(join(dirname(FILE), "maths", `${im.file}.svg`)), `topic ${t.id}: diagram ${im.file}.svg not found`);
  ok(t.id && t.title && t.summary && Array.isArray(t.images) && t.facts?.length && t.keywords?.length, `topic ${t.id}: fields`);
  for (const q of t.questions) {
    ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    if (q.image) ok(existsSync(join(dirname(FILE), "maths", `${q.image}.svg`)), `${q.id}: diagram ${q.image}.svg not found (node tools/build-maths-art.mjs)`);
    if (q.gen) { ok(GENERATORS[q.gen], `${q.id}: unknown generator ${q.gen}`); continue; }
    if (q.type === "explain") {
      const pts = q.markScheme?.acceptablePoints || [];
      ok(q.stem && q.marks >= 1 && q.marks <= 6, `${q.id}: explain needs a stem and 1–6 marks`);
      ok(pts.length >= q.marks && pts.every(p => p.point), `${q.id}: needs at least ${q.marks} acceptable points`);
      ok(q.markScheme?.award && q.markScheme?.modelAnswer, `${q.id}: needs award and modelAnswer`);
      continue;
    }
    checkQuestion(q, q.id);
  }
}

/* 2. Every generator, many times */
for (const [name, gen] of Object.entries(GENERATORS)) {
  for (let i = 0; i < 400; i++) {
    const q = { type: "short", ...gen() };
    checkQuestion(q, `${name} "${q.stem}"`);
    /* "this machine / model / square" needs its picture */
    if (/\bthis (function machine|area model|model|magic square)\b/.test(q.stem)) ok(/^<svg[\s\S]*<\/svg>$/.test(q.svg || ""), `${name}: "${q.stem}" has no picture`);
    if (q.match === "list") ok(q.choices.every(c => [...c.split(", ")].sort().join() === [...q.answer.split(", ")].sort().join()), `${name}: a list choice uses other numbers`);
  }
}

/* 3. Marking rules */
const Q = (answer, extra = {}) => ({ type: "short", answer, ...extra });
const cases = [
  [Q("−7"), "-7", true], [Q("−7"), "−7", true], [Q("−7"), "7", false], [Q("−7"), "– 7", true],
  [Q("3,040,006"), "3040006", true], [Q("3,040,006"), "3 040 006", true], [Q("3,040,006"), "304006", false],
  [Q("0.036"), ".036", true], [Q("0.5"), "0.50", true],
  [Q("8.0", { exact: true }), "8", false], [Q("8.0", { exact: true }), "8.0", true], [Q("8.0", { exact: true }), "80", false],
  [Q("5 °C"), "5", true], [Q("5 °C"), "5°C", true], [Q("5 °C"), "5 degrees", true], [Q("5 °C"), "-5", false],
  [Q("23 degrees"), "23", true], [Q("−£15"), "-15", true], [Q("−£15"), "£-15", true], [Q("−£15"), "15", false],
  [Q("−75 m"), "-75m", true], [Q("−75 m"), "-75 metres", true],
  [Q("1, 2, 3, 6, 9, 18", { match: "set" }), "18, 9, 6, 3, 2, 1", true],
  [Q("1, 2, 3, 6, 9, 18", { match: "set" }), "1 2 3 6 9 18", true],
  [Q("1, 2, 3, 6, 9, 18", { match: "set" }), "1, 2, 3, 6 and 18", false],
  [Q("−5, −1, 0, 2, 3", { match: "list" }), "-5,-1,0,2,3", true],
  [Q("−5, −1, 0, 2, 3", { match: "list" }), "-1, -5, 0, 2, 3", false],
  [Q("2² × 3²", { match: "product" }), "2 x 2 x 3 x 3", true],
  [Q("2² × 3²", { match: "product" }), "3^2 * 2^2", true],
  [Q("2² × 3²", { match: "product" }), "2²x3²", true],
  [Q("2² × 3²", { match: "product" }), "4 × 9", false],
  [Q("2² × 3²", { match: "product" }), "2 × 3", false],
  [Q("(3 + 4) × 2 = 14", { match: "expr" }), "(3+4)x2", true],
  [Q("(3 + 4) × 2 = 14", { match: "expr" }), "(3 + 4) * 2 = 14", true],
  [Q("(3 + 4) × 2 = 14", { match: "expr" }), "3 + (4 × 2)", false],
  [Q("20 − (8 − 2) = 14", { match: "expr" }), "20-(8-2)", true],
  [Q("3"), "±3", false], [Q("10"), "+-10", false], [Q("10"), "+/- 10", false],
  [Q("10:00 am", { accept: ["10am", "10:00"] }), "10.00", true], [Q("10:00 am", { accept: ["10am"] }), "10 AM", true],
  [Q("0.06", { accept: ["6 hundredths"] }), "6 Hundredths", true],
  /* fractions (match "frac"): any equal value in its simplest form */
  [Q("3/4", { match: "frac" }), "3/4", true], [Q("3/4", { match: "frac" }), "3 / 4", true], [Q("3/4", { match: "frac" }), "¾", true],
  [Q("3/4", { match: "frac" }), "6/8", false], [Q("3/4", { match: "frac" }), "0.75", false], [Q("3/4", { match: "frac" }), "4/3", false],
  [Q("1 1/4", { match: "frac" }), "5/4", true], [Q("1 1/4", { match: "frac" }), "1 1/4", true], [Q("1 1/4", { match: "frac" }), "1¼", true],
  [Q("1 1/4", { match: "frac" }), "11/4", false], [Q("1 1/4", { match: "frac" }), "1 2/8", false], [Q("1 1/4", { match: "frac" }), "10/8", false],
  [Q("2", { match: "frac" }), "2", true], [Q("2", { match: "frac" }), "4/2", false], [Q("2", { match: "frac" }), "2/1", false],
  [Q("−1/2", { match: "frac" }), "-1/2", true], [Q("−1/2", { match: "frac" }), "1/2", false], [Q("3/4", { match: "frac" }), "three quarters", false],
  /* coordinates, percentages and areas are compared as text, with their accept forms */
  [Q("(3, −2)", { accept: ["3, −2"] }), "(3,-2)", true], [Q("(3, −2)", { accept: ["3, −2"] }), "3, -2", true], [Q("(3, −2)", { accept: ["3, −2"] }), "(-2, 3)", false],
  [Q("x = −3"), "x=-3", true], [Q("x = −3"), "X = -3", true], [Q("x = −3"), "y = -3", false],
  [Q("35%", { accept: ["35"] }), "35 %", true], [Q("35%", { accept: ["35"] }), "35", true], [Q("35%", { accept: ["35"] }), "0.35", false],
  [Q("24 cm²", { accept: ["24", "24 cm2", "24 cm^2"] }), "24cm²", true], [Q("24 cm²", { accept: ["24", "24 cm2", "24 cm^2"] }), "24 cm^2", true],
  [Q("24 cm²", { accept: ["24", "24 cm2", "24 cm^2"] }), "24 cm", false]
];
cases.forEach(([q, typed, want]) => ok(checkMaths(q, typed).ok === want, `checkMaths("${q.answer}", "${typed}") should be ${want}`));
ok(/sign/.test(checkMaths(Q("−7"), "7").tip || ""), "sign tip");
ok(/prime/.test(checkMaths(Q("2² × 3²", { match: "product" }), "4 × 9").tip || ""), "not-prime tip");
ok(/zero/.test(checkMaths(Q("8.0", { exact: true }), "8").tip || ""), "decimal place tip");
ok(checkMaths(Q("3/4", { match: "frac" }), "6/8").again && /simplify/.test(checkMaths(Q("3/4", { match: "frac" }), "6/8").tip), "simplify tip + another go");
ok(checkMaths(Q("3/4", { match: "frac" }), "0.75").again && /fraction/.test(checkMaths(Q("3/4", { match: "frac" }), "0.75").tip), "write-as-a-fraction tip");
ok(!checkMaths(Q("3/4", { match: "frac" }), "4/5").again, "a wrong value gets no second go");

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
