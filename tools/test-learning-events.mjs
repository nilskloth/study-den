/* Answer events from recorded runs (core/learning/events.js) and the device store (in-memory stand-in).
   node tools/test-learning-events.mjs */
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const { eventsFromAttempt, actOf, evOf, keyOf } = await import("../js/core/learning/events.js");
const S = await import("../js/core/learning/store.js");
const { foldChild } = await import("../js/core/learning/rules.js");
const { canonQ } = await import("../js/core/learning/objectives.js");
let fail = 0, pass = 0;
const eq = (n, g, w) => { const a = JSON.stringify(g), b = JSON.stringify(w); if (a !== b) { fail++; console.log(`✗ ${n}\n    got  ${a}\n    want ${b}`); } else pass++; };

eq("act: science test", actOf("science-test"), "test");
eq("act: vocab practise", actOf("vocab-practise"), "practise");
eq("act: booklet", actOf("history-booklet"), "booklet");
eq("ev: picked", evOf("science-practise", {}, "choose"), "choice");
eq("ev: typed", evOf("science-practise", {}, "type"), "typed");
eq("ev: explain", evOf("history-explain", {}), "written");
eq("ev: Year 1 self-check", evOf("y1-read", { marking: "self" }), "selfcheck");
eq("ev: Year 1 build", evOf("y1-tricky-build", {}), "typed");
eq("ev: item says", evOf("history-booklet", { ev: "choice" }, "type"), "choice");
eq("key: vocab gets its direction", keyOf("vocab-test", "de:to-en", { qid: "de-k1-x" }), "de-k1-x|to-en");
eq("canon: back to the item", canonQ("de-k1-x|to-en"), "de-k1-x");
eq("canon: verbs keep their person", canonQ("de-v-sein|3"), "de-v-sein|3");
eq("canon: Year 1 read/alien/listen are one word", [canonQ("w:r-cat"), canonQ("ra:r-cat"), canonQ("l:r-cat")], ["w:r-cat", "w:r-cat", "w:r-cat"]);

const att = { id: "a-1", ts: Date.parse("2026-12-15T18:00:00Z"), mode: "science-practise", style: "type", items: [
  { qid: "q1", subject: "science", marks: 1, earned: 0, marking: "auto" },
  { qid: "q2", subject: "science", marks: 1, earned: 1, marking: "auto" },
  { qid: "q1", subject: "science", marks: 1, earned: 1, marking: "auto" },
  { qid: "q3", subject: "science", marks: 1, earned: 0, marking: "auto", asked: true },
  { qid: "q4", subject: "science", marks: 4, earned: 3, marking: "self" }
] };
let n = 0;
const live = eventsFromAttempt(att, { child: "finn", src: "live", nextId: () => `dev.${++n}`, wrongToday: new Set(["q2"]) });
eq("live: ids from the device counter", live.map(e => e.id), ["dev.1", "dev.2", "dev.3", "dev.4", "dev.5"]);
eq("live: retry after a miss in the run", live[2].help, ["retry"]);
eq("live: seen (wrong earlier today)", live[1].help, ["seen"]);
eq("live: 'I was right' sent = pending", live[3].ver, "pending");
eq("live: self-marked = unverified", [live[4].ver, live[4].mark], ["unverified", "self"]);
eq("live: day in London", live[0].day, "2026-12-15");
const rb = eventsFromAttempt(att, { child: "finn", src: "rebuilt" });
eq("rebuilt: fixed ids", rb.map(e => e.id), ["rb.a-1.0", "rb.a-1.1", "rb.a-1.2", "rb.a-1.3", "rb.a-1.4"]);
eq("rebuilt: practise is uncertain", rb[0].conf, "uncertain");
eq("rebuilt: same ids every time", eventsFromAttempt(att, { child: "finn", src: "rebuilt" }).map(e => e.id), rb.map(e => e.id));
eq("rebuilt test is firm", eventsFromAttempt({ ...att, mode: "science-test" }, { child: "finn", src: "rebuilt" })[0].conf, "firm");

/* store: ids never repeat, duplicates ignored, outbox */
const a = S.nextId(), b = S.nextId();
eq("device ids differ", a !== b, true);
eq("device id survives", JSON.parse(mem.studyden_learn_dev).seq, 2);
eq("saved", await S.putEvents(rb), 5);
eq("saving again adds nothing", await S.putEvents(rb), 0);
eq("outbox has them", (await S.outbox()).length, 5);
await S.clearOutbox(rb.slice(0, 3).map(e => e.id));
eq("outbox after sending 3", await S.outboxCount(), 2);
eq("from the server: not queued", await S.putEvents([{ ...rb[0], id: "srv.1" }], { fromServer: true }), 1);
eq("outbox unchanged", await S.outboxCount(), 2);
eq("events of the child", (await S.eventsOf("finn")).length, 6);
S.learnFromAttempt({ ...att, id: "a-2" }, "finn");
await new Promise(r => setTimeout(r, 10));
eq("live attempt written", (await S.eventsOf("finn")).length, 11);
eq("default mode is shadow", S.modelMode(), "shadow");
S.setModelMode("off");
S.learnFromAttempt({ ...att, id: "a-3" }, "finn");
await new Promise(r => setTimeout(r, 10));
eq("off: nothing written", (await S.eventsOf("finn")).length, 11);
S.setModelMode("shadow");
await S.forgetChild("finn");
eq("forget a child", (await S.eventsOf("finn")).length, 0);

/* the whole path: events → states */
const st = foldChild(live, { o: { questions: ["q1", "q2", "q3", "q4"], evidence: {} } }, "2026-12-15", { canon: canonQ });
eq("fold from live events: tried", st.o.counts.tried, 4);
console.log(fail ? `${fail} failed, ${pass} passed` : `All passed (${pass}).`);
process.exit(fail ? 1 : 0);
