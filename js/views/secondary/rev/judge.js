/* Marking a typed answer (science words, spelling slips, everyday names).
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { normaliseText } from "../../../core/utils.js";

/* =========================
   Marking a typed answer
========================= */

/* "the femur" → "femur"; "×400" → "400" */
export function canon(s) {
  return normaliseText(s).replace(/^(the|a|an|it is|its|it's) /, "").replace(/\s+/g, " ").trim();
}

const everydayTip = q => `That's the everyday name — in the assessment you need the scientific name: “${q.answer}”.`;
export const EVERYDAY_ASK = "That's the everyday name. In the assessment you need the <strong>scientific name</strong> — have another go.";

function levenshtein(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

/* ok: right; near: right apart from spelling (counts as right, shown with the spelling);
   everyday: an everyday name ("shin bone") where the assessment wants the scientific one
   ("tibia") — the child is asked again, and it never counts as right */
export function judgeTyped(q, answer) {
  /* "Skull (cranium)", as the notes print it — or "shin bone (tibia)": either part counts */
  const m = String(answer).match(/^(.*?)\s*\(([^)]*)\)?\s*$/);
  if (m && m[1].trim()) {
    for (const part of [m[1], m[2] || ""]) {
      const r = part.trim() ? judgeTyped(q, part) : { ok: false };
      if (r.ok) return r;
    }
  }
  const given = canon(answer);
  if (!given) return { ok: false };
  if ((q.everyday || []).map(canon).includes(given)) return { ok: false, everyday: true, tip: everydayTip(q) };
  const targets = [q.answer, ...(q.accept || [])].map(canon);
  if (targets.includes(given)) return { ok: true };
  /* numbers must be exact; words may have a slip or two — but never when
     the answer typed is a known wrong one ("South America" for "North America") */
  if (/^\d/.test(canon(q.answer))) return { ok: false };
  if ([...(q.choices || []), ...(q.reject || [])].map(canon).includes(given)) return { ok: false };
  for (const t of targets) {
    const allowed = t.length >= 10 ? 2 : t.length >= 5 ? 1 : 0;
    if (allowed && levenshtein(given, t) <= allowed) return { ok: true, near: true, tip: `Nearly the right spelling — it's “${q.answer}”.` };
  }
  return { ok: false };
}
