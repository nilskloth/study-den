/* =========================================================
   Learning model — objectives (layer 1). Pure.
   Built from the banks at load time (no generated file to keep
   in sync): every topic / vocab section / verb / SATs content
   domain / Year 1 set is an objective; its questions are the
   denominator N. Layer 2 (finer objectives) comes from a
   question's own `objectives: [...]` when a bank sets it.

   Objective: { id, subject, unit, title, year?, sheet?, classes?,
                questions: [canonical keys], evidence: { choice, self, perQ } }
   ========================================================= */

/* Event question keys → the canonical key objectives use.
   vocab "itemId|direction" → itemId (any direction is evidence for the word);
   Year 1 "w:/ra:/l:<id>" → "w:<id>" (one word), "t:/tb:" → "t:", "hr:/hf:" → "h:";
   spelling "sp:<word>" stays; everything else is already canonical. */
export function canonQ(q) {
  const s = String(q || "");
  const m = /^(s|w|ra|l|t|tb|hr|hf|sp):(.*)$/.exec(s);
  if (m) {
    const p = { s: "s", w: "w", ra: "w", l: "w", t: "t", tb: "t", hr: "h", hf: "h", sp: "sp" }[m[1]];
    return `${p}:${m[2]}`;
  }
  const bar = s.indexOf("|");
  if (bar > 0 && !/\|\d$/.test(s)) return s.slice(0, bar);      // vocab item|dir (verbs "id|0-5" stay)
  return s;
}

const PICK_ONLY = new Set(["mcq", "tf", "truefalse", "tick2", "match", "order", "factopin", "pairs", "circle2", "roles", "tokens", "multi"]);

/* Secondary revision banks (science, maths, geography, RS, history). code = store.vocab code */
export function fromRevision(bank, code, subject) {
  const out = [];
  const ideas = Object.fromEntries((bank.ideas || []).map(i => [i.id, i]));
  for (const t of bank.topics || []) {
    if (!t.questions?.length) continue;
    const perQ = {};
    for (const q of t.questions) if (PICK_ONLY.has(q.type) || q.choiceIs === "recall") perQ[q.id] = { choice: "recall" };
    out.push({
      id: `${code}.${t.id}`, subject, code, topic: t.id,
      unit: t.idea || (t.sheet ? "class" : "topics"), unitTitle: ideas[t.idea]?.title || (t.sheet ? "From class" : ""),
      title: t.title, year: t.part ? (String(t.part) === "2" ? 8 : 7) : null,
      sheet: !!t.sheet, extra: !!t.extra, date: t.date || null,
      questions: t.questions.map(q => q.id),
      evidence: { choice: "recognition", self: "partial", perQ }
    });
  }
  return out;
}

/* Vocabulary (de.json / fr.json): one objective per section, questions = items. */
export function fromVocab(bank, code, subject) {
  const out = [];
  for (const c of bank.chapters || []) for (const s of c.sections || []) {
    if (!s.items?.length) continue;
    out.push({
      id: `${code}.${s.id}`, subject, code, unit: c.id, unitTitle: `${bank.chapterWord || "Kapitel"} ${c.number}: ${c.title || ""}`.trim(),
      title: s.title, extra: !!s.extra, questions: s.items.map(i => i.id),
      evidence: { choice: "recognition", self: "partial" }
    });
  }
  return out;
}

/* Verb tables: one objective per verb, questions = its six persons. */
export function fromVerbs(bank, code, subject) {
  return (bank.verbs || []).map(v => ({
    id: `${code}.verbs.${v.id}`, subject, code, unit: "verbs", unitTitle: "Verbs", title: v.inf, extra: !!v.extra,
    questions: [0, 1, 2, 3, 4, 5].map(i => `${v.id}|${i}`),
    evidence: { choice: "recognition", self: "partial" }
  }));
}

/* SATs banks: one objective per subject + content domain. */
export function fromSats(questions, subject) {
  const by = new Map();
  for (const q of questions || []) {
    if (!q.domain) continue;
    const id = `sats.${subject}.${q.domain}`;
    if (!by.has(id)) by.set(id, { id, subject, code: subject, unit: subject, title: q.domain, questions: [], evidence: { choice: "recall", self: "partial", perQ: {} } });
    by.get(id).questions.push(q.id);
  }
  return [...by.values()];
}

/* Year 6 spelling lists: questions "sp:<word>". */
export function fromSpelling(bank) {
  return Object.values(bank.lists || {}).map(l => ({
    id: `sats.spelling.${l.id}`, subject: "spelling", code: "spelling", unit: "spelling", title: l.label || l.id,
    questions: (l.words || []).map(w => `sp:${String(w.word || w).toLowerCase()}`),
    evidence: { choice: "recall", self: "none" }
  }));
}

/* Year 1: sounds and words per phonics set, tricky words, word cards. Self-checks count (a grown-up listens). */
export function fromYear1({ phonics, tricky, hfw }) {
  const out = [];
  const ev = { choice: "recall", self: "full" };
  for (const s of phonics?.sets || []) {
    out.push({ id: `y1.sounds.${s.id}`, subject: "phonics", code: "year1", unit: "sounds", title: s.title, questions: (s.sounds || []).map(x => `s:${x.id}`), evidence: ev });
    const words = (phonics.words || []).filter(w => w.set === s.id);
    if (words.length) out.push({ id: `y1.words.${s.id}`, subject: "phonics", code: "year1", unit: "words", title: `Words: ${s.title}`, questions: words.map(w => `w:${w.id}`), evidence: ev });
  }
  if (tricky?.words?.length) out.push({ id: "y1.tricky", subject: "tricky", code: "year1", unit: "tricky", title: "Tricky words", questions: tricky.words.map(w => `t:${w.id}`), evidence: ev });
  for (const l of hfw?.lists || []) {
    const words = (hfw.words || []).filter(w => w.list === l.id);
    if (words.length) out.push({ id: `y1.hfw.${l.id}`, subject: "tricky", code: "year1", unit: "hfw", title: l.title, questions: words.map(w => `h:${w.id}`), evidence: ev });
  }
  return out;
}

/* Layer 2: questions that name their own objectives join those (as well as their topic's). */
export function addLayer2(objectives, questionsWithObjectives, meta = {}) {
  const byId = new Map(objectives.map(o => [o.id, o]));
  for (const q of questionsWithObjectives) for (const oid of q.objectives || []) {
    if (!byId.has(oid)) byId.set(oid, { id: oid, subject: meta[oid]?.subject || "", title: meta[oid]?.title || oid, unit: "objectives", questions: [], evidence: { choice: "recognition", self: "partial" }, layer: 2 });
    const o = byId.get(oid);
    if (!o.questions.includes(q.id)) o.questions.push(q.id);
  }
  return [...byId.values()];
}

/* { id: objective } map for foldChild */
export const asMap = list => Object.fromEntries(list.map(o => [o.id, o]));
