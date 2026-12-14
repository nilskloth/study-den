/* Checks the history booklet's readiness measure (final check) and the
   "latest answers" record in the adaptive engine:
     node tools/test-booklet.mjs
   - nothing answered / empty boxes → not measured
   - a colour needs ~30 % of the line answered; green needs 60 % covered
   - quick questions use the last 3 answers, written ones the last mark
   - the hierarchy task's 4 marks count (stored under its own id)
   - old progress without "recent" still measures (lifetime %) */

import { readFileSync } from "node:fs";

/* the browser bits booklet.js's imports touch */
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.document = { addEventListener() {}, querySelector: () => null, visibilityState: "hidden" };
globalThis.location = { hash: "" };

const { measureLine, settle } = await import("../js/views/secondary/booklet.js");
const { newStat, applyResult } = await import("../js/core/adaptive.js");

let fails = 0;
const ok = (cond, what) => { console.log(`${cond ? "  ✓" : "  ✗"} ${what}`); if (!cond) fails++; };

const bank = JSON.parse(readFileSync(new URL("../data/content/secondary/history.json", import.meta.url)));
const fc = bank.topics.find(t => t.worksheet).worksheet.finalCheck;
const line = "Norman castles";
const ids = fc.measure[line];
const qs = new Map(bank.topics.flatMap(t => t.questions.map(q => [q.id, q])));
const quickIds = ids.filter(id => qs.get(id)?.type !== "explain");
const writtenIds = ids.filter(id => qs.get(id)?.type === "explain");
const fresh = () => ({ stats: {}, explain: {} });
const answer = (state, id, results) => {
  const st = state.stats[id] || (state.stats[id] = newStat(id));
  results.forEach(r => applyResult(st, r));
};

console.log(`Final check line “${line}”: ${ids.length} questions (${quickIds.length} quick, ${writtenIds.length} written)`);

let s = fresh();
let m = measureLine(bank, s, ids);
ok(m.rag === null && m.tried === 0, "nothing answered → not measured");

s = fresh();
answer(s, quickIds[0], [true]); answer(s, quickIds[1], [false]);
m = measureLine(bank, s, ids);
ok(m.rag === null && m.tried === 2 && m.cover === Math.round(200 / ids.length), `2 answered → not measured, coverage ${m.cover} %`);

s = fresh();
const need = Math.min(ids.length, Math.max(5, Math.ceil(ids.length * 0.3)));
quickIds.slice(0, need).forEach(id => answer(s, id, [true]));
m = measureLine(bank, s, ids);
ok(m.tried === need && m.pct === 100 && m.rag === "amber" && m.capped, `${need} answered, all right, ${m.cover} % covered → amber “going well”, not green`);

s = fresh();
const most = Math.ceil(ids.length * 0.6);
quickIds.slice(0, most).forEach(id => answer(s, id, [true]));
writtenIds.slice(0, Math.max(0, most - quickIds.length)).forEach(id => { s.explain[id] = { best: qs.get(id).marks, last: qs.get(id).marks }; });
m = measureLine(bank, s, ids);
ok(m.rag === "green" && !m.capped, `${m.tried} of ${ids.length} answered and right → green`);

s = fresh();
quickIds.slice(0, need).forEach(id => answer(s, id, [false, false, false, true, true, true]));
m = measureLine(bank, s, ids);
ok(m.pct === 100, `wrong 3×, then right 3× → ${m.pct} % (latest answers, not lifetime 50 %)`);

s = fresh();
quickIds.slice(0, need).forEach(id => answer(s, id, [true, true, false]));
m = measureLine(bank, s, ids);
ok(m.pct === 67, `right, right, wrong → ${m.pct} %`);

s = fresh();
quickIds.slice(0, need).forEach(id => { s.stats[id] = { ...newStat(id), attempts: 4, correct: 1, wrong: 3 }; });
m = measureLine(bank, s, ids);
ok(m.pct === 25 && m.tried === need, "old progress without recent answers → lifetime % (25 %)");

if (writtenIds.length) {
  s = fresh();
  const w = writtenIds[0];
  s.explain[w] = { best: qs.get(w).marks, last: 0 };
  m = measureLine(bank, s, [w]);
  ok(m.pct === 0, "written answer: the last mark counts, not the best");
}

const church = fc.measure["The power of the Church"];
ok(church.includes("hi-bk-hierarchy"), "the hierarchy task is part of “The power of the Church”");
s = fresh();
s.explain["hi-bk-hierarchy"] = { best: 3, last: 3, of: 4 };
m = measureLine(bank, s, ["hi-bk-hierarchy"]);
ok(m.tried === 1 && m.pct === 75, "hierarchy 3 / 4 → 75 %");

const st = newStat("x");
[true, false, true, true].forEach(r => applyResult(st, r));
ok(JSON.stringify(st.recent) === "[0,1,1]", "applyResult keeps the last 3 results");

console.log("Marking a box (settle)");
const marked = {};
ok(settle(marked, "q1", "", 0, 1) === "empty" && !("q1" in marked), "an empty box is not an attempt");
ok(settle(marked, "q1", "Motte", 1, 1) === "new", "a first answer is recorded");
ok(settle(marked, "q1", "Motte", 1, 1) === "same", "marking it again unchanged records nothing");
ok(settle(marked, "q1", "Bailey", 0, 1) === "new" && marked.q1.a === "Bailey", "a changed answer is recorded once");
ok(settle(marked, "q1", "", 0, 1) === "empty" && !("q1" in marked), "clearing it again: not an attempt, forgotten");

console.log(fails ? `\n${fails} FAILED` : "\nAll passed.");
process.exit(fails ? 1 : 0);
