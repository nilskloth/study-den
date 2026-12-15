/* Learning model rules (js/core/learning/rules.js) against the spec's worked examples.
   node tools/test-learning.mjs */
import { foldChild, foldObjective, foldQuestion, effective, classify, dayNum, dayStr, londonDay, RULES } from "../js/core/learning/rules.js";

let fail = 0, pass = 0;
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { fail++; console.log(`✗ ${name}\n    got  ${g}\n    want ${w}`); } else pass++;
};

let seq = 0;
const D0 = dayNum("2026-12-07");                  // a Monday
const day = k => dayStr(D0 + k);
const ans = (q, k, ok, extra = {}) => ({ id: `t.${(seq++).toString(36)}`, v: 1, kind: "answer", child: "finn", ts: (D0 + k) * 864e5 + seq, day: day(k), q, act: "practise", ev: "typed", earned: ok ? 1 : 0, of: 1, mark: "auto", ver: "verified", help: [], src: "live", conf: "firm", ...extra });
const qs = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const obj = (ids, evidence = {}) => ({ questions: ids, evidence });
const state = (events, ids, today, evidence) => foldChild(events, { o: obj(ids, evidence) }, day(today)).o;

/* ---- basics ---- */
eq("dayNum round trip", dayStr(dayNum("2026-12-15")), "2026-12-15");
eq("London day in winter", londonDay(Date.parse("2026-12-15T23:30:00Z")), "2026-12-15");
eq("London day in summer (BST)", londonDay(Date.parse("2026-07-01T23:30:00Z")), "2026-07-02");
eq("duplicate ids count once", effective([ans("a", 0, true), { ...ans("a", 0, true), id: "t.0" }]).length, 1);
eq("assisted", classify({ help: ["seen"], ev: "typed" }), "assisted");
eq("nearly is not help", classify({ help: ["nearly"], ev: "typed" }), "independent");
eq("choice = recognition by default", classify({ ev: "choice" }), "recognition");
eq("choice = recall where the objective says so", classify({ ev: "choice" }, { choice: "recall" }), "independent");
eq("self-marked, partial policy", classify({ ev: "written", mark: "self", ver: "unverified" }), "partial");
eq("self-check, full policy (Year 1)", classify({ ev: "selfcheck", ver: "unverified" }, { self: "full" }), "independent");
eq("rebuilt uncertain = recognition", classify({ ev: "rebuilt", conf: "uncertain" }), "recognition");

/* ---- 1. high accuracy, low coverage (N = 18) ---- */
{
  const ids = qs("c", 18), ev = [];
  ids.slice(0, 8).forEach(q => ev.push(ans(q, 0, true)));
  ids.slice(0, 8).forEach(q => ev.push(ans(q, 3, true)));
  const o = state(ev, ids, 3);
  eq("1: 8/18 all right twice → Learning", o.state, "Learning");
  eq("1: the 8 are retained", o.counts.retained, 8);
  ids.slice(8, 11).forEach(q => ev.push(ans(q, 4, true)));
  eq("1: 11 tried, 11 recalled → Understood", state(ev, ids, 4).state, "Understood");
  ids.slice(11, 13).forEach(q => ev.push(ans(q, 4, true)));
  ids.slice(8, 13).forEach(q => ev.push(ans(q, 8, true)));    // 13 retained
  eq("1: 13/18 retained (72 %) → Secure", state(ev, ids, 8).state, "Secure");
}

/* ---- 2. same-day cramming ---- */
{
  const ids = qs("m", 10), ev = [];
  for (let r = 0; r < 4; r++) ids.forEach(q => ev.push(ans(q, 0, true)));
  const o = state(ev, ids, 0);
  eq("2: four rounds in one day → Understood, not Secure", o.state, "Understood");
  eq("2: one spaced recall each", foldQuestion(effective(ev).filter(e => e.q === "m1"), {}, day(0)).spaced, 1);
  eq("2: due tomorrow", foldQuestion(effective(ev).filter(e => e.q === "m1"), {}, day(0)).dueDay, day(1));
  ids.slice(0, 8).forEach(q => ev.push(ans(q, 4, true)));
  ids.slice(8).forEach(q => ev.push(ans(q, 4, false)));
  eq("2: Friday 8 right → Secure", state(ev, ids, 4).state, "Secure");
  const two = [ans("x", 0, true), ans("x", 2, true)];
  eq("2: two days only 2 apart → not retained", foldQuestion(effective(two), {}, day(2)).state, "recalled");
}

/* ---- 3. picking from 4 ---- */
{
  const ids = qs("w", 15), ev = [];
  ids.forEach(q => ev.push(ans(q, 0, true, { ev: "choice" })));
  ids.forEach(q => ev.push(ans(q, 7, true, { ev: "choice" })));
  eq("3: recognition twice → Understood, never Secure", state(ev, ids, 7).state, "Understood");
  eq("3: map objective (choice = recall) → Secure", state(ev, ids, 7, { choice: "recall" }).state, "Secure");
  ids.forEach(q => ev.push(ans(q, 10, true)));
  ids.forEach(q => ev.push(ans(q, 14, true)));
  eq("3: typed on two days 4 apart → Secure", state(ev, ids, 14).state, "Secure");
}

/* ---- 4. "I was right" ---- */
{
  const a = ans("s", 1, false, { ver: "pending" });
  eq("4: pending counts as marked (wrong)", foldQuestion(effective([a]), {}, day(1)).state, "attempted");
  const fix = { id: "fix1", kind: "correction", ref: a.id, earned: 1, ver: "verified", by: "parent", ts: (D0 + 2) * 864e5, day: day(2) };
  const f = foldQuestion(effective([a, fix]), {}, day(2));
  eq("4: approved → right on its own day", f.state, "recalled");
  eq("4: …ladder from Tuesday", f.dueDay, day(2));
  const no = { ...fix, id: "fix2", earned: 0 };
  eq("4: declined → stays wrong", foldQuestion(effective([a, no]), {}, day(2)).state, "attempted");
  const v = { id: "void1", kind: "void", ref: a.id, ts: 0, day: day(2) };
  eq("void removes the answer", effective([a, v]).length, 0);
}

/* ---- 5. self-marked, unverified ---- */
{
  const w = (k, earned) => ans("e", k, earned >= 3, { ev: "written", of: 4, earned, mark: "self", ver: "unverified" });
  eq("5: 3/4 self-marked is not wrong", foldQuestion(effective([w(0, 3)]), {}, day(0)).state, "recalled");
  eq("5: two self-marked only → not retained", foldQuestion(effective([w(0, 3), w(4, 3)]), {}, day(4)).state, "recalled");
  const ai = ans("e", 4, true, { ev: "written", of: 4, earned: 4, mark: "ai" });
  eq("5: self + AI-marked 4 days later → retained", foldQuestion(effective([w(0, 3), ai]), {}, day(4)).state, "retained");
  eq("5: policy none → completion only", foldQuestion(effective([w(0, 3)]), { self: "none" }, day(0)).state, "attempted");
  eq("5: 2/4 is below the pass mark", foldQuestion(effective([ans("e", 0, false, { ev: "written", of: 4, earned: 2, mark: "ai" })]), {}, day(0)).state, "attempted");
}

/* ---- 6. overdue vs lost ---- */
{
  const ids = qs("k", 10), ev = [];
  ids.forEach(q => { ev.push(ans(q, 0, true)); ev.push(ans(q, 4, true)); });
  eq("6: Secure", state(ev, ids, 4).state, "Secure");
  const late = state(ev, ids, 46);
  eq("6: six weeks later still Secure", late.state, "Secure");
  eq("6: …with Check due", late.checkDue, true);
  const lost = [...ev];
  ids.slice(0, 4).forEach(q => lost.push(ans(q, 46, false)));
  ids.slice(4).forEach(q => lost.push(ans(q, 46, true)));
  eq("6: 4 of 10 wrong → Needs revisiting", state(lost, ids, 46).state, "Needs revisiting");
  const fine = [...ev];
  ids.slice(0, 1).forEach(q => fine.push(ans(q, 46, false)));
  ids.slice(1).forEach(q => fine.push(ans(q, 46, true)));
  const f = state(fine, ids, 46);
  eq("6: 9 of 10 right → still Secure", f.state, "Secure");
  eq("6: …and the check is done", f.checkDue, false);
}

/* ---- 7. two devices: order of arrival doesn't matter ---- */
{
  const ids = qs("d", 6);
  const laptop = ids.map(q => ans(q, 0, true, { id: `lap.${q}` }));
  const tablet = ids.map(q => ans(q, 3, true, { id: `tab.${q}` }));
  const a = state([...laptop, ...tablet], ids, 3), b = state([...tablet, ...laptop, ...laptop], ids, 3);
  eq("7: same events, any order or repeats → same state", [a.state, a.counts], [b.state, b.counts]);
  eq("7: Secure", a.state, "Secure");
}

/* ---- ladder ---- */
{
  const at = ks => foldQuestion(effective(ks.map(k => ans("L", k, true))), {}, day(ks[ks.length - 1]));
  eq("ladder: 1 right → step 1", at([0]).step, 1);
  eq("ladder: same day again → still step 1", at([0, 0]).step, 1);
  eq("ladder: next day → step 2 (3 days)", at([0, 1]).step, 2);
  eq("ladder: 1 day into a 3-day gap → no step", at([0, 1, 2]).step, 2);
  eq("ladder: 2 days into a 3-day gap → step 3", at([0, 1, 3]).step, 3);
  eq("ladder: due date", at([0, 1, 3]).dueDay, day(10));
  const wrong = foldQuestion(effective([ans("L", 0, true), ans("L", 1, true), ans("L", 5, false)]), {}, day(5));
  eq("ladder: wrong → back to 0", wrong.step, 0);
  const assisted = foldQuestion(effective([ans("L", 0, true), ans("L", 1, true, { help: ["seen"] })]), {}, day(1));
  eq("ladder: assisted right doesn't move it", assisted.step, 1);
}

/* ---- coverage safeguard: a big objective can't be Secure from a few questions ---- */
{
  const ids = qs("b", 30), ev = [];
  ids.slice(0, 5).forEach(q => { ev.push(ans(q, 0, true)); ev.push(ans(q, 5, true)); });
  eq("5 of 30 retained → Learning", state(ev, ids, 5).state, "Learning");
}
/* ---- small objective: needs all of them ---- */
{
  const ids = qs("s", 3), ev = [];
  ids.slice(0, 2).forEach(q => { ev.push(ans(q, 0, true)); ev.push(ans(q, 5, true)); });
  ev.push(ans("s3", 0, true));
  eq("N = 3, 2 retained → not Secure (needs min(N,5) = 3)", state(ev, ids, 5).state, "Understood");
}

console.log(fail ? `${fail} failed, ${pass} passed` : `All passed (${pass}).`);
process.exit(fail ? 1 : 0);
