/* =========================================================
   The subjects a child can open, for Today and Subjects
   (Phase 3 structure). One list per stage; each subject knows
   its page, colour theme and which recorded answers are its own
   (attempt item `subject`). "Last practised" comes from
   store.attempts; "coming up" from the class's checkpoints and
   tests in the revision banks.
   ========================================================= */

import { getStore, getProfile } from "./store.js";
import { stagesOf } from "./profiles.js";
import { LANGS, loadBank } from "../views/secondary/langs.js";
import { SCIENCE, MATHS, GEOGRAPHY, RS, HISTORY, ENGLISH, CITIZENSHIP, COMPUTING, loadRevision, seesClassSheets, pastTest } from "../views/secondary/revision.js";
import { loadClasses } from "./classes.js";

const REVISION = [ENGLISH, MATHS, SCIENCE, GEOGRAPHY, RS, HISTORY, CITIZENSHIP, COMPUTING];

/* { key, label, href, theme, stage, codes: [attempt item subjects], bank?: () => Promise } */
export function subjectList(profile = getProfile()) {
  const stages = stagesOf(profile);
  const out = [];
  if (stages.includes("secondary")) {
    for (const l of Object.values(LANGS)) out.push({ key: l.subject, label: l.label, href: `#/secondary/${l.code}`, theme: l.subject, stage: "secondary", codes: [l.subject], lang: l.code });
    for (const S of REVISION) out.push({ key: S.subject, label: S.label, href: S.route, theme: S.theme, stage: "secondary", codes: [S.subject], S });
  }
  if (stages.includes("primary")) {
    out.push({ key: "sats", label: "Year 6 SATs", href: "#/home", theme: "reading", stage: "primary", codes: ["reading", "gps", "maths", "spelling"],
      note: "Papers and practice: reading, grammar, maths, spelling" });
  }
  if (stages.includes("year1")) {
    out.push({ key: "phonics", label: "Phonics", href: "#/year1", theme: "phonics", stage: "year1", codes: ["phonics", "tricky"] });
  }
  return out;
}

/* Recent runs, newest first, as { subject, topic, ts } — one per subject + topic. */
export function recentWork(store = getStore(), limit = 6) {
  const seen = new Set(), out = [];
  for (const a of [...(store.attempts || [])].reverse()) {
    const it = (a.items || []).filter(i => i && i.subject).pop();
    if (!it) continue;
    const key = `${it.subject}|${it.domain || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ subject: it.subject, topic: it.domain || "", ts: a.ts, mode: a.mode, paperId: a.paperId });
    if (out.length >= limit) break;
  }
  return out;
}

/* When each subject was last practised (ms), for ordering. */
export function lastPractised(store = getStore()) {
  const last = {};
  for (const a of store.attempts || []) for (const it of a.items || []) {
    if (it?.subject && (!last[it.subject] || a.ts > last[it.subject])) last[it.subject] = a.ts;
  }
  return last;
}

/* Where "carry on" goes for a recent run: the topic page when we can find it, else the subject. */
export async function carryOnHref(w, list = subjectList()) {
  const s = list.find(x => x.codes.includes(w.subject));
  if (!s) return null;
  if (s.S && w.topic) {
    try {
      const bank = await loadRevision(s.S);
      const t = bank.topics.find(t => t.title === w.topic);
      if (t) return `${s.S.route}/learn/${t.id}`;
    } catch { /* subject page */ }
  }
  return s.href;
}

/* Class checkpoints and tests still to come (or a Fix my test still current), soonest first. */
export async function comingUp(list = subjectList()) {
  await loadClasses();
  const out = [];
  for (const s of list.filter(x => x.S)) {
    let bank;
    try { bank = await loadRevision(s.S); } catch { continue; }
    for (const t of bank.topics) {
      if (!(t.prep || t.fix) || !t.date || !seesClassSheets(t) || pastTest(t)) continue;
      out.push({ subject: s, topic: t, href: `${s.S.route}/learn/${t.id}`, date: t.date, prep: !!t.prep });
    }
  }
  return out.sort((a, b) => (a.prep === b.prep ? (a.prep ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) : a.prep ? -1 : 1));
}

/* "Kapitel 2 · 31 words" style lines for the Subjects list (best effort, never throws). */
export async function subjectDetail(s) {
  try {
    if (s.lang) {
      const bank = await loadBank(s.lang);
      const last = bank.chapters[bank.chapters.length - 1];
      return `${bank.chapters.length} ${bank.chapters.length === 1 ? "chapter" : "chapters"} · latest: ${last.title || `${LANGS[s.lang].chapterWord} ${last.number}`}`;
    }
    if (s.S) {
      const bank = await loadRevision(s.S);
      const shown = bank.topics.filter(t => !t.sheet || seesClassSheets(t));
      return `${shown.length} topics`;
    }
  } catch { /* no bank */ }
  return s.note || "";
}
