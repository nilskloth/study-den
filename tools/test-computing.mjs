/* =========================================================
   Tests for Year 7 computing revision — checks EVERY question:
     data/content/secondary/computing.json  (the bank: the same checks as
       tools/test-science.mjs, but marked with the computing judge, and
       generated questions are run instead of read)
     js/gen/computing.js        (every generator, 400 runs)
     js/core/computing-match.js (binary / denary / number marking)
   Usage: node tools/test-computing.mjs
   (test-science.mjs can't read this bank: its `gen` questions have no
   answer until they are generated, and `match` answers need checkComputing.)
   ========================================================= */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkComputing } from "../js/core/computing-match.js";
import { COMPUTING_GENERATORS, codeSvg } from "../js/gen/computing.js";
import { judgeTyped } from "../js/views/secondary/rev/judge.js";
import { normaliseText } from "../js/core/utils.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; if (fail < 60) console.log("✗", msg); } };

/* the trainer's judge for computing (COMPUTING.judge in views/secondary/revision.js) */
const judge = (q, typed) => checkComputing(q, typed) || judgeTyped(q, typed);

function checkAnswerable(q, at) {
  ok(q.stem && q.explain, `${at}: needs stem and explain`);
  if (q.type === "tf") { ok(typeof q.answer === "boolean", `${at}: tf answer must be true/false`); return; }
  ok(typeof q.answer === "string" && q.answer, `${at}: answer must be a string`);
  ok(Array.isArray(q.choices) && q.choices.length === 3 && new Set([q.answer, ...q.choices]).size === 4, `${at}: needs 3 different wrong choices (${q.choices})`);
  if (q.type === "mcq") return;
  ok(q.type === "short", `${at}: unknown type ${q.type}`);
  for (const a of [q.answer, ...(q.accept || [])]) ok(judge(q, a).ok === true, `${at}: its own answer "${a}" is marked wrong`);
  for (const c of [...(q.choices || []), ...(q.reject || [])]) ok(judge(q, c).ok === false, `${at}: wrong answer "${c}" is marked right (answer ${q.answer})`);
  if (q.match) ok(["binary", "denary", "number"].includes(q.match), `${at}: unknown match ${q.match}`);
}

/* 1. The bank */
const bank = JSON.parse(readFileSync(join(ROOT, "data/content/secondary/computing.json"), "utf8"));
ok(bank.subject === "computing" && bank.label && bank.source, "bank header");
const ids = new Set();
const numbers = new Set();
let questions = 0, generated = 0;
for (const t of bank.topics) {
  const where = `topic ${t.id}`;
  ok(t.id && !ids.has(`topic:${t.id}`), `${where}: missing or duplicate id`);
  ids.add(`topic:${t.id}`);
  ok(t.number && !numbers.has(t.number), `${where}: number missing or repeated`);
  numbers.add(t.number);
  for (const k of ["title", "summary", "source", "added"]) ok(t[k], `${where}: no ${k}`);
  ok(Array.isArray(t.images) && t.facts?.length && t.keywords?.length, `${where}: images / facts / keywords`);
  ok(t.keywords.every(k => Array.isArray(k) && k.length === 2), `${where}: keywords must be [term, meaning] pairs`);
  ok(t.facts.every(f => !/`/.test(f)), `${where}: facts are plain text (no backticks)`);
  if (t.table) ok(t.table.rows.every(r => r.length === t.table.head.length), `${where}: table rows and head differ`);
  ok(t.questions.length >= 10, `${where}: only ${t.questions.length} questions`);
  for (const q of t.questions) {
    const at = `${q.id} (${where})`;
    questions++;
    ok(/^co-[a-z]+-\d\d$/.test(q.id) && !ids.has(q.id), `${at}: bad or duplicate id`);
    ids.add(q.id);
    if (q.gen) {
      generated++;
      ok(COMPUTING_GENERATORS[q.gen] && q.type === "short", `${at}: unknown generator ${q.gen}`);
      /* what the trainer does: expand, then mark */
      if (COMPUTING_GENERATORS[q.gen]) checkAnswerable({ ...q, ...COMPUTING_GENERATORS[q.gen]() }, at);
      continue;
    }
    if (q.type === "explain") {
      const pts = q.markScheme?.acceptablePoints || [];
      ok(q.marks >= 1 && q.marks <= 6, `${at}: marks must be 1–6`);
      ok(pts.length >= q.marks && pts.every(p => p.point), `${at}: needs at least ${q.marks} acceptable points`);
      ok(q.markScheme?.award && q.markScheme?.modelAnswer, `${at}: needs award and modelAnswer`);
      ok(q.explain, `${at}: no explain`);
      continue;
    }
    checkAnswerable(q, at);
  }
}
for (const g of Object.keys(COMPUTING_GENERATORS)) ok(bank.topics.some(t => t.questions.some(q => q.gen === g)), `generator ${g} is used by no question`);

/* 1b. A wrong answer from elsewhere in the bank never counts as a spelling slip */
const shorts = bank.topics.flatMap(t => t.questions).filter(q => q.type === "short" && !q.gen);
const pool = [...new Set(shorts.flatMap(q => [q.answer, ...(q.choices || [])]))];
for (const q of shorts) {
  const own = new Set([q.answer, ...(q.accept || [])].map(normaliseText));
  for (const w of pool) {
    if (own.has(normaliseText(w))) continue;
    ok(!judge(q, w).ok, `${q.id}: "${w}" is marked right for "${q.answer}" — add it to reject`);
  }
}

/* 2. Every generator, many times */
for (const [name, gen] of Object.entries(COMPUTING_GENERATORS)) {
  for (let i = 0; i < 400; i++) {
    const q = { type: "short", ...gen() };
    const at = `${name} "${q.stem}"`;
    checkAnswerable(q, at);
    if (q.svg != null) {
      ok(/^<svg[\s\S]*<\/svg>$/.test(q.svg), `${at}: svg`);
      ok((q.svg.match(/<text/g) || []).length === (q.svg.match(/<text[^>]*>[^<>]*<\/text>/g) || []).length, `${at}: code text not escaped`);
    }
    if (/^py-/.test(name)) ok(q.svg, `${at}: program questions show the code`);
    if (q.match === "binary") {
      const bits = q.bits;
      ok(new RegExp(`^[01]{${bits}}$`).test(q.answer) && parseInt(q.answer, 2) === q.value, `${at}: binary answer ${q.answer}`);
      ok(q.choices.every(c => new RegExp(`^[01]{${bits}}$`).test(c)), `${at}: binary choices`);
      const spaced = q.answer.length === 8 ? `${q.answer.slice(0, 4)} ${q.answer.slice(4)}` : q.answer;
      ok(judge(q, spaced).ok && judge(q, q.value.toString(2)).ok, `${at}: spaced / no leading zeros`);
      ok(!judge(q, String(q.value)).ok || q.value < 2, `${at}: the denary value must not count`);
    }
    if (q.match === "denary" && !/^[01]+$/.test(q.answer)) ok(judge(q, q.value.toString(2)).ok === false, `${at}: binary must not count`);
    if (q.alt) q.alt.forEach(a => ok(judge(q, String(a)).ok && judge(q, a.toLocaleString("en-GB")).ok, `${at}: alt ${a}`));
    if (q.unit) ok(judge(q, `${q.answer} ${q.unit}`).ok, `${at}: answer with its unit`);
  }
}

/* 3. Marking rules */
const B = (answer, bits) => ({ type: "short", match: "binary", answer, bits });
const D = (answer, extra = {}) => ({ type: "short", match: "denary", answer, ...extra });
const N = answer => ({ type: "short", match: "number", answer });
const cases = [
  [B("00001010", 8), "00001010", true], [B("00001010", 8), "0000 1010", true], [B("00001010", 8), "1010", true], [B("00001010", 8), " 1010 ", true],
  [B("00001010", 8), "10", false], [B("00001010", 8), "01010000", false], [B("00001010", 8), "1011", false], [B("00001010", 8), "ten", false],
  [B("1111", 4), "1111", true], [B("1111", 4), "15", false], [B("1101", 4), "1011", false],
  [D("13"), "13", true], [D("13"), " 13 ", true], [D("13"), "1101", false], [D("13"), "14", false], [D("13"), "thirteen", false],
  [D("1"), "1", true], [D("1"), "01", true], [D("10"), "10", true], [D("10"), "1010", false],
  [D("3,000", { unit: "bytes", alt: [3072] }), "3000", true], [D("3,000", { unit: "bytes", alt: [3072] }), "3,000", true],
  [D("3,000", { unit: "bytes", alt: [3072] }), "3 000 bytes", true], [D("3,000", { unit: "bytes", alt: [3072] }), "3072", true],
  [D("3,000", { unit: "bytes", alt: [3072] }), "3000 KB", false], [D("3,000", { unit: "bytes", alt: [3072] }), "300", false],
  [D("8", { accept: ["eight"] }), "Eight", true], [D("8", { accept: ["eight"] }), "8 bits", true],
  [N("-1"), "-1", true], [N("-1"), "−1", true], [N("12"), "12", true], [N("12"), "21", false], [N("12"), "12 apples", false]
];
cases.forEach(([q, typed, want]) => ok(checkComputing(q, typed).ok === want, `checkComputing(${q.match} "${q.answer}", "${typed}") should be ${want}`));
ok(/denary/.test(checkComputing(B("1111", 4), "15").tip || ""), "binary: typed denary gets a tip");
ok(/back to front/.test(checkComputing(B("1101", 4), "1011").tip || ""), "binary: reversed bits get a tip");
ok(/binary/.test(checkComputing(D("13"), "1101").tip || ""), "denary: typed binary gets a tip");
ok(/1,024/.test(checkComputing(D("3,000", { alt: [3072], altTip: "we use 1,000; 1,024 also counts" }), "3072").tip || ""), "alt tip");
ok(/8 bits/.test(checkComputing(B("00001010", 8), "1010").tip || ""), "short binary: shows the full byte");
ok(checkComputing({ type: "short", answer: "CPU" }, "CPU") === null, "word answers fall through");
ok(/&lt;/.test(codeSvg(['if x < 3:', '    print("a & b")'])) && /&amp;/.test(codeSvg(['print("a & b")'])), "codeSvg escapes code");

console.log(`${pass} passed, ${fail} failed (${bank.topics.length} topics, ${questions} questions, ${generated} generated)`);
process.exit(fail ? 1 : 0);
