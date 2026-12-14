/* "I was right" waits for a grown-up (core/tickets.js applyCredits): node tools/test-overrule.mjs */
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.location = { hash: "", replace() {} };
globalThis.addEventListener = () => {};
const store = await import("../js/core/store.js");
const { applyCredits } = await import("../js/core/tickets.js");
const { newStat, applyResult } = await import("../js/core/adaptive.js");
let fail = 0;
const eq = (name, got, want) => { if (got !== want) { fail++; console.log(`✗ ${name}: got ${got}, want ${want}`); } else console.log(`✓ ${name}`); };

mem.studyden_family2 = JSON.stringify(["finn", "oskar"]);
store.initStore?.();
store.setProfile("finn");
const st = store.getStore();
st.vocab.science = { stats: {}, prefs: {} };
const s = newStat("q1"); applyResult(s, false); st.vocab.science.stats.q1 = s;   // answered wrong, then "I was right"
const t = (id, status, child = "finn", key = "q1") => ({ id, key: "k", child, kind: "overrule", status, credit: { child, store: "science", key } });

mem.studyden_tickets = JSON.stringify([t(1, "new"), t(2, "seen")]);
eq("not checked yet: nothing counts", applyCredits(), 0);
eq("stat still wrong", st.vocab.science.stats.q1.lastResult, false);

mem.studyden_tickets = JSON.stringify([t(3, "declined")]);
eq("declined: nothing counts", applyCredits(), 0);
eq("declined: still wrong", st.vocab.science.stats.q1.lastResult, false);

mem.studyden_tickets = JSON.stringify([t(4, "approved", "oskar")]);
eq("another child's approval waits", applyCredits(), 0);

mem.studyden_tickets = JSON.stringify([t(5, "approved", "finn", "not-saved-yet")]);
eq("stat not saved yet: waits", applyCredits(), 0);
eq("…and is not marked done", JSON.parse(mem.studyden_tickets)[0].credited, undefined);

mem.studyden_tickets = JSON.stringify([t(6, "approved")]);
eq("approved: counts", applyCredits(), 1);
const q1 = st.vocab.science.stats.q1;
eq("now right", q1.lastResult, true);
eq("the wrong try is undone", q1.wrong, 0);
eq("one attempt in all", q1.attempts, 1);
eq("only once", applyCredits(), 0);
console.log(fail ? `${fail} failed` : "All passed.");
process.exit(fail ? 1 : 0);
