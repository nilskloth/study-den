/* =========================================================
   Learning model — rules (v1). Pure and DOM-free.
   Spec: "Study Den learning model spec" (Phase 2a, Dec 2026).

   Answer events in → question states → objective states out.
   Nothing here is stored: states are always recomputed from
   the events, so changing a rule re-reads all history.

     effective(events)                 corrections + voids applied, sorted
     classify(ev, policy)              how an answer counts as evidence
     foldQuestion(evs, policy, today)  question state, ladder, due
     evalObjective(qs, n)              objective state from question folds
     foldObjective(evsByQ, ids, policy, today)  with "was ever Secure"
     foldChild(events, objectives, today)        everything for one child
   ========================================================= */

export const RULES = {
  version: 1,
  spacedGapDays: 3,                       // a second recall counts if ≥ 3 days after the previous one
  ladder: [1, 3, 7, 21, 60, 120],         // days until due, per step
  understood: { tried: 0.6, recalled: 0.5, accuracy: 0.8 },
  secure: { retained: 0.7, minRetained: 5, lapsedMax: 0.1 },
  revisit: { lapsed: 0.15 },
  checkDue: 0.3,
  writtenPass: 2 / 3
};

export const STATES = ["Not started", "Learning", "Understood", "Secure", "Needs revisiting"];

/* "2026-12-15" → whole days since 1970-01-01 (UTC arithmetic on a calendar date) */
export const dayNum = day => Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5);
export const dayStr = n => new Date(n * 864e5).toISOString().slice(0, 10);

/* Europe/London calendar date of a timestamp */
export function londonDay(ts) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ts));
}

const order = (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : (a.ts - b.ts) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/* Apply corrections and voids; drop duplicates by id; answers only, in (day, ts, id) order. */
export function effective(events) {
  const byId = new Map();
  const fixes = [];
  for (const e of events) {
    if (!e || !e.id || byId.has(e.id)) continue;
    byId.set(e.id, e);
    if (e.kind === "correction" || e.kind === "void") fixes.push(e);
  }
  fixes.sort(order);
  const out = new Map();
  for (const e of byId.values()) if ((e.kind || "answer") === "answer") out.set(e.id, { ...e });
  for (const f of fixes) {
    const t = out.get(f.ref);
    if (!t) continue;
    if (f.kind === "void") { out.delete(f.ref); continue; }
    if (typeof f.earned === "number") t.earned = f.earned;
    if (f.ver) t.ver = f.ver;
    t.corrected = f.id;
  }
  return [...out.values()].sort(order);
}

const ASSIST = new Set(["seen", "retry", "hint"]);

/* How one answer counts.
   independent · partial (self-marked, counts once towards Secure) · recognition
   (Understood only) · completion · assisted. "pending" answers count as marked. */
export function classify(ev, policy = {}) {
  if ((ev.help || []).some(h => ASSIST.has(h))) return "assisted";
  const self = policy.self || "partial";
  if (ev.ver === "unverified" || ev.ev === "selfcheck" || ev.mark === "self") {
    if (ev.ver === "verified") return "independent";        // a grown-up confirmed it
    return self === "full" ? "independent" : self === "partial" ? "partial" : "completion";
  }
  if (ev.ev === "choice") return policy.choice === "recall" ? "independent" : "recognition";
  if (ev.ev === "rebuilt" && ev.conf === "uncertain") return "recognition";
  return "independent";
}

export const isRight = (ev, pass = RULES.writtenPass) => {
  const of = ev.of || 1;
  return of <= 1 ? (ev.earned || 0) >= 1 : (ev.earned || 0) / of >= pass - 1e-9;
};

/* One question's events (already effective + ordered) → its state. policy: the objective's
   evidence policy, with any per-question override already merged. */
export function foldQuestion(evs, policy = {}, today = null, R = RULES) {
  const q = {
    tried: false, latestU: null, latestI: null,
    spaced: [],               // [{ day, partial }]
    everRetained: false, lapsed: false,
    step: 0, stepDay: null, answers: 0
  };
  for (const ev of evs) stepQuestion(q, ev, policy, R);
  return finishQuestion(q, today, R);
}

export function stepQuestion(q, ev, policy, R = RULES) {
  q.tried = true;
  q.answers++;
  const c = classify(ev, policy);
  if (c === "assisted" || c === "completion") return q;
  const ok = isRight(ev, policy.pass ?? R.writtenPass);
  const d = dayNum(ev.day);
  q.latestU = ok;
  if (c === "recognition") return q;
  /* independent or partial */
  q.latestI = ok;
  if (ok) {
    const last = q.spaced[q.spaced.length - 1];
    if (!last || d - last.day >= R.spacedGapDays) q.spaced.push({ day: d, partial: c === "partial" });
    else if (last && last.partial && c !== "partial" && d === last.day) last.partial = false;   // same day, now verified
    if (retainedNow(q)) { q.everRetained = true; q.lapsed = false; }
    /* ladder */
    if (q.step === 0) { q.step = 1; q.stepDay = d; }
    else if (d > q.stepDay && d - q.stepDay >= R.ladder[q.step - 1] / 2) {
      q.step = Math.min(q.step + 1, R.ladder.length);
      q.stepDay = d;
    }
  } else {
    if (q.everRetained) q.lapsed = true;
    q.spaced = [];
    q.step = 0;
    q.stepDay = d;
  }
  return q;
}

const retainedNow = q => q.spaced.length >= 2 && q.spaced.some(s => !s.partial) && q.latestI === true;

export function finishQuestion(q, today, R = RULES) {
  let state = "unseen";
  if (q.tried) state = "attempted";
  if (q.latestU === true) state = "recalled";
  if (retainedNow(q)) state = "retained";
  else if (q.lapsed && q.latestI === false) state = "lapsed";
  const dueDay = q.step > 0 ? q.stepDay + R.ladder[q.step - 1] : null;
  const due = dueDay != null && today != null && dayNum(today) >= dueDay && (state === "recalled" || state === "retained");
  return { state, due, dueDay: dueDay != null ? dayStr(dueDay) : null, step: q.step, answers: q.answers, spaced: q.spaced.length, indTried: q.latestU !== null, right: q.latestU === true };
}

/* Objective state from its questions' folds; n = all its questions. */
export function evalObjective(folds, n, everSecure = false, R = RULES) {
  const c = { n, tried: 0, indTried: 0, right: 0, recalled: 0, retained: 0, lapsed: 0, due: 0 };
  for (const f of folds) {
    if (f.state !== "unseen") c.tried++;
    if (f.indTried) { c.indTried++; if (f.right) c.right++; }
    if (f.state === "recalled" || f.state === "retained") c.recalled++;
    if (f.state === "retained") c.retained++;
    if (f.state === "lapsed") c.lapsed++;
    if (f.due) c.due++;
  }
  const U = R.understood, S = R.secure;
  const understood = n > 0 && c.indTried / n >= U.tried && c.recalled / n >= U.recalled && c.right / Math.max(1, c.indTried) >= U.accuracy;
  const secure = understood && c.retained / n >= S.retained && c.retained >= Math.min(n, S.minRetained) && c.lapsed / n <= S.lapsedMax;
  let state = c.tried ? "Learning" : "Not started";
  if (understood) state = "Understood";
  if (secure) state = "Secure";
  else if (everSecure && (c.lapsed / n >= R.revisit.lapsed || !understood)) state = "Needs revisiting";
  const checkDue = (state === "Understood" || state === "Secure") && c.recalled > 0 && c.due / c.recalled >= R.checkDue;
  return { state, checkDue, counts: c, secure };
}

/* policy.perQ: { qid: { choice: "recall" } } overrides for single questions (pick-only types, choiceIs) */
const policyFor = (policy, qid) => (policy.perQ && policy.perQ[qid] ? { ...policy, ...policy.perQ[qid] } : policy);

/* An objective over time: re-evaluated after each day with answers, to know whether it was ever Secure. */
export function foldObjective(evsByQ, qids, policy = {}, today = null, R = RULES) {
  const n = qids.length;
  const qs = new Map(qids.map(id => [id, { tried: false, latestU: null, latestI: null, spaced: [], everRetained: false, lapsed: false, step: 0, stepDay: null, answers: 0 }]));
  const all = [];
  for (const id of qids) for (const e of evsByQ.get(id) || []) all.push(e);
  all.sort(order);
  let everSecure = false;
  let i = 0;
  while (i < all.length) {
    const day = all[i].day;
    while (i < all.length && all[i].day === day) { stepQuestion(qs.get(all[i].q), all[i], policyFor(policy, all[i].q), R); i++; }
    if (evalObjective([...qs.values()].map(q => finishQuestion(q, null, R)), n, everSecure, R).secure) everSecure = true;
  }
  const folds = new Map([...qs].map(([id, q]) => [id, finishQuestion(q, today, R)]));
  return { ...evalObjective([...folds.values()], n, everSecure, R), everSecure, questions: folds };
}

/* Everything for one child. objectives: { id: { questions: [qid…], evidence: {…} } };
   canon maps an event's question key to the objective's (core/learning/objectives.js canonQ). */
export function foldChild(events, objectives, today, { rules: R = RULES, canon = q => q } = {}) {
  const evs = effective(events);
  const byQ = new Map();
  for (const e of evs) {
    const k = canon(e.q);
    if (!byQ.has(k)) byQ.set(k, []);
    byQ.get(k).push(k === e.q ? e : { ...e, q: k });
  }
  const out = {};
  for (const [id, o] of Object.entries(objectives)) out[id] = foldObjective(byQ, o.questions, o.evidence || {}, today, R);
  return out;
}
