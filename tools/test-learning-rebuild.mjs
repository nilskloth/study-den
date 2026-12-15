/* Rebuild from history + "I was right" corrections (core/learning/rebuild.js). node tools/test-learning-rebuild.mjs */
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const R = await import("../js/core/learning/rebuild.js");
const S = await import("../js/core/learning/store.js");
const { foldChild } = await import("../js/core/learning/rules.js");
const { canonQ } = await import("../js/core/learning/objectives.js");
let fail = 0, pass = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), b = JSON.stringify(w); if (a !== b) { fail++; console.log(`✗ ${n}\n    got  ${a}\n    want ${b}`); } else pass++; };

const T = d => Date.parse(`2026-11-${String(d).padStart(2, "0")}T17:00:00Z`);
const attempts = [
  { id: "a-1", ts: T(2), mode: "science-test", items: [{ qid: "q1", subject: "science", marks: 1, earned: 1, marking: "auto" }, { qid: "q2", subject: "science", marks: 1, earned: 0, marking: "auto" }] },
  { id: "a-2", ts: T(6), mode: "science-test", items: [{ qid: "q1", subject: "science", marks: 1, earned: 1, marking: "auto" }, { qid: "q2", subject: "science", marks: 1, earned: 1, marking: "self" }] },
  { id: "a-3", ts: T(7), mode: "vocab-practise", paperId: "de:to-en", items: [{ qid: "w1", subject: "german", marks: 1, earned: 1, marking: "auto" }] },
  { id: "v1", ts: T(1), mode: "paper", legacy: true, items: [] }
];
const plan = R.planRebuild(attempts, "finn");
eq("plan: events = answers", [plan.summary.items, plan.summary.events], [5, 5]);
eq("plan: by subject", plan.summary.bySubject, { science: 4, german: 1 });
eq("plan: old 'I was right' unverified + uncertain", [plan.summary.unverified, plan.summary.uncertain], [1, 2]);
eq("plan: dates", [plan.summary.from, plan.summary.to], ["2026-11-02", "2026-11-07"]);
eq("plan writes nothing", (await S.eventsOf("finn")).length, 0);
eq("not rebuilt yet", await R.rebuiltAlready("finn"), false);
const r1 = await R.runRebuild(attempts, "finn");
eq("rebuild adds 5", r1.added, 5);
eq("marked as rebuilt", await R.rebuiltAlready("finn"), true);
const r2 = await R.runRebuild(attempts, "finn");
eq("again: adds nothing", r2.added, 0);
eq("vocab key keeps the direction", (await S.eventsOf("finn")).find(e => e.run === "a-3").q, "w1|to-en");
const before = foldChild(await S.eventsOf("finn"), { o: { questions: ["q1", "q2"] } }, "2026-11-06", { canon: canonQ }).o;
eq("q1 test twice, 4 days apart → retained", before.questions.get("q1").state, "retained");
eq("q2 old self-marked right → counts (unverified, partial)", before.questions.get("q2").state, "recalled");

/* corrections */
const c = await R.correctOverrule("finn", "q2", false, 9);
eq("declined → correction of the self-marked answer", [c.ref, c.earned, c.ver], ["rb.a-2.1", 0, "verified"]);
const after = foldChild(await S.eventsOf("finn"), { o: { questions: ["q1", "q2"] } }, "2026-11-06", { canon: canonQ }).o;
eq("q2 now wrong", after.questions.get("q2").state, "attempted");
eq("nothing left to correct", await R.correctOverrule("finn", "q2", true, 9), null);
S.learnFromAttempt({ id: "a-9", ts: Date.now(), mode: "vocab-practise", paperId: "de:to-target", items: [{ qid: "w2", subject: "german", marks: 1, earned: 0, marking: "auto", asked: true }] }, "finn");
await new Promise(r => setTimeout(r, 10));
const ok = await R.correctOverrule("finn", "w2|to-target", true, 10);
eq("approved pending vocab answer → right", [ok.earned, ok.reason], [1, "overrule-approved"]);
const w2 = foldChild(await S.eventsOf("finn"), { o: { questions: ["w2"] } }, null, { canon: canonQ }).o;
eq("w2 recalled after approval", w2.questions.get("w2").state, "recalled");
console.log(fail ? `${fail} failed, ${pass} passed` : `All passed (${pass}).`);
process.exit(fail ? 1 : 0);
