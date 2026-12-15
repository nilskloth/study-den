/* =========================================================
   Learning model — the one-off rebuild of a child's history
   from store.attempts (every finished run, dated, never
   pruned), and corrections for "I was right" decisions.
   Read-only on the old data; fixed event ids, so running it
   again adds nothing. Spec: "Migration: rebuild, never rewrite".
   ========================================================= */

import { eventsFromAttempt } from "./events.js";
import { putEvents, getMeta, setMeta, eventsOf, correction } from "./store.js";
import { canonQ } from "./objectives.js";

export const REBUILD_VERSION = 1;

/* What the rebuild would make, without writing anything. */
export function planRebuild(attempts, child) {
  const events = [];
  for (const a of attempts || []) {
    if (!a || a.legacy || !Array.isArray(a.items)) continue;
    events.push(...eventsFromAttempt(a, { child, src: "rebuilt" }));
  }
  const bySubject = {};
  let uncertain = 0, unverified = 0;
  for (const e of events) {
    bySubject[e.sub || "other"] = (bySubject[e.sub || "other"] || 0) + 1;
    if (e.conf === "uncertain") uncertain++;
    if (e.ver === "unverified") unverified++;
  }
  const items = (attempts || []).filter(a => a && !a.legacy && Array.isArray(a.items)).reduce((n, a) => n + a.items.filter(it => it && it.qid != null && it.qid !== "").length, 0);
  const days = [...new Set(events.map(e => e.day))].sort();
  return { events, summary: { runs: (attempts || []).filter(a => a && !a.legacy).length, items, events: events.length, bySubject, uncertain, unverified, from: days[0] || null, to: days[days.length - 1] || null } };
}

export const rebuiltAlready = async child => (await getMeta(`rebuilt:${child}`))?.v === REBUILD_VERSION;

/* Write the rebuilt events (once per child and device). Returns the summary plus how many were new. */
export async function runRebuild(attempts, child) {
  const { events, summary } = planRebuild(attempts, child);
  if (summary.items !== summary.events) throw new Error(`Rebuild check failed: ${summary.items} answers but ${summary.events} events`);
  const added = await putEvents(events);
  await setMeta(`rebuilt:${child}`, { v: REBUILD_VERSION, at: Date.now(), events: events.length });
  return { ...summary, added };
}

/* A grown-up's decision on an "I was right" (Messages): a correction of the latest pending
   (or, for old ones, self-marked) answer to that question. approved → right and verified;
   declined → wrong and verified. key = the question key as the trainer reported it. */
export async function correctOverrule(child, key, approved, ticket) {
  const k = canonQ(key);
  const mine = await eventsOf(child);
  const fixed = new Set(mine.filter(e => e.kind === "correction").map(e => e.ref));
  const target = mine
    .filter(e => (e.kind || "answer") === "answer" && canonQ(e.q) === k && (e.ver === "pending" || e.mark === "self") && !fixed.has(e.id))
    .sort((a, b) => b.ts - a.ts)[0];
  if (!target) return null;
  const c = correction(child, target.id, { earned: approved ? target.of : 0, ver: "verified", reason: approved ? "overrule-approved" : "overrule-declined", ticket });
  await putEvents([c]);
  return c;
}
