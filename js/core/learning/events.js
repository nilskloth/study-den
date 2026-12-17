/* =========================================================
   Learning model — answer events from recorded runs. Pure.
   One builder for both live runs (recordAttempt) and the
   one-off rebuild from history (store.attempts), so both
   produce the same shape (spec: "The answer event, schema v1").
   ========================================================= */

import { londonDay } from "./rules.js";

export const SCHEMA = 1;

/* What kind of activity a run's mode is. */
export function actOf(mode = "") {
  const m = String(mode);
  if (m === "paper") return "paper";
  if (m.endsWith("-test") || m === "vocab-test") return "test";
  if (m.endsWith("-booklet")) return "booklet";
  if (m.endsWith("-label")) return "label";
  if (m === "today") return "today";
  if (m === "remember") return "remember";
  return "practise";
}

/* The evidence type of one item. style: "type" | "choose" (the run's answer setting). */
export function evOf(mode = "", it = {}, style) {
  if (it.ev) return it.ev;
  const m = String(mode);
  if (m.endsWith("-explain") || ((m === "paper" || m === "practice") && (it.marking === "ai" || it.marking === "self"))) return "written";
  if (m.startsWith("y1-")) {
    if (it.marking === "self") return "selfcheck";
    return m.endsWith("-build") ? "typed" : "choice";
  }
  if (m.endsWith("-label")) return style === "choose" ? "choice" : "label";
  if (style === "choose") return "choice";
  return "typed";
}

/* The question key an event records (vocab adds the direction, as the trainer's stats do). */
export function keyOf(mode, paperId, it) {
  const m = String(mode);
  if (m.startsWith("vocab-") && paperId && String(paperId).includes(":")) return `${it.qid}|${String(paperId).split(":")[1]}`;
  return String(it.qid);
}

/* attempt = { id, ts, mode, paperId, style?, items: [{ qid, subject, marks, earned, marking, asked?, ev? }] }
   opts = { child, src: "live" | "rebuilt", device, nextId(), wrongToday: Set of keys answered wrong today (live) }
   → answer events. Within one run, a question asked again after a miss is "retry"; a question
   answered wrong earlier today (answer shown) is "seen". */
export function eventsFromAttempt(attempt, opts) {
  const { child, src = "live" } = opts;
  const ts = attempt.ts || Date.now();
  const day = londonDay(ts);
  const act = actOf(attempt.mode);
  const missed = new Set();
  const out = [];
  (attempt.items || []).forEach((it, i) => {
    if (!it || it.qid == null || it.qid === "") return;
    const q = keyOf(attempt.mode, attempt.paperId, it);
    const help = [];
    if (missed.has(q)) help.push("retry");
    else if (opts.wrongToday?.has(q)) help.push("seen");
    const right = (it.earned || 0) >= (it.marks || 1) * (it.marks > 1 ? 2 / 3 : 1);
    if (!right) missed.add(q);
    const self = it.marking === "self";
    const ev = {
      id: src === "rebuilt" ? `rb.${attempt.id}.${i}` : opts.nextId(),
      v: SCHEMA, kind: "answer", child, ts, day, q,
      sub: it.subject || "", act, run: String(attempt.id || ""),
      ev: src === "rebuilt" ? "rebuilt" : evOf(attempt.mode, it, attempt.style),
      earned: Math.max(0, Number(it.earned) || 0), of: Math.max(1, Number(it.marks) || 1),
      mark: it.marking === "ai" ? "ai" : self ? "self" : "auto",
      ver: it.asked ? "pending" : self ? "unverified" : "verified",
      help, src,
      conf: src === "rebuilt" ? rebuiltConf(attempt, it) : "firm"
    };
    out.push(ev);
  });
  return out;
}

/* Rebuilt history: tests, booklets, papers and labels are firm; practise runs are uncertain
   (typed or picked isn't known); old "I was right" (self in vocab/science runs) is uncertain. */
function rebuiltConf(attempt, it) {
  const act = actOf(attempt.mode);
  if (it.marking === "self" && /^(vocab|science|maths|geography|rs|history|english|citizenship|computing)-(practise|test)$/.test(String(attempt.mode))) return "uncertain";
  if (act === "practise" && !String(attempt.mode).startsWith("y1-") && !String(attempt.mode).endsWith("-explain")) return "uncertain";
  return "firm";
}

/* One answer outside a run (the Year 6 spelling trainer). */
export function spellingEvent(word, ok, opts) {
  const ts = Date.now();
  return {
    id: opts.nextId(), v: SCHEMA, kind: "answer", child: opts.child, ts, day: londonDay(ts),
    q: `sp:${String(word).toLowerCase()}`, sub: "spelling", act: "practise", run: opts.run || "",
    ev: "typed", earned: ok ? 1 : 0, of: 1, mark: "auto", ver: "verified",
    help: opts.wrongToday?.has(`sp:${String(word).toLowerCase()}`) ? ["seen"] : [], src: "live", conf: "firm"
  };
}
