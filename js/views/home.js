/* Year 6 SATs page (#/home): today's practice, one area at a time, full papers.
   Built like the secondary subject pages: one big Start, then rows. */

import { getData } from "../core/loader.js";
import { getStore } from "../core/store.js";
import { esc } from "../core/utils.js";

const AREAS = [
  ["spelling", "Spelling", "Practise spellings, prefixes", "#/practice/at/spelling"],
  ["gps", "Grammar & punctuation", "By topic, or a mix by area", "#/practice/at/gps"],
  ["maths", "Maths", "Arithmetic drill, short division, by strand", "#/practice/at/maths"],
  ["reading", "Reading", "Warm-ups by question type", "#/practice/at/reading"]
];

export function renderHome(el) {
  const { papers } = getData();
  const attempts = getStore().attempts.filter(a => !a.legacy && !String(a.mode).startsWith("vocab"));
  const recent = attempts.filter(a => Date.now() - a.ts < 7 * 24 * 3600 * 1000).length;
  el.classList.add("sd-page");

  el.innerHTML = `
    <header class="notes-head">
      <a class="notes-back" href="#/subjects">‹ Subjects</a>
      <p class="sd-eyebrow">Year 6 · SATs practice</p>
      <h1 class="sd-title">Year 6 SATs</h1>
    </header>

    <div class="card go-card" data-subject="reading">
      <a class="btn primary go-btn" href="#/practice/today">Start today's practice</a>
      <p class="go-what">About 10–15 minutes</p>
      <p class="go-topics muted">${recent > 0
        ? `You've practised ${recent} time${recent === 1 ? "" : "s"} this week.`
        : "A short mix of reading, grammar, spelling and maths."}</p>
    </div>

    <section class="sd-block">
      <h2 class="sd-h2">Practise one area</h2>
      <ul class="sd-list">
        ${AREAS.map(([subj, label, sub, href]) => `
          <li><a class="sd-row" href="${href}" style="--subj: var(--c-${subj});">
            <span class="sd-bar"></span>
            <span class="sd-row-main"><strong>${esc(label)}</strong><small>${esc(sub)}</small></span>
            <span class="sd-chev" aria-hidden="true">›</span></a></li>`).join("")}
      </ul>
    </section>

    <section class="sd-block">
      <h2 class="sd-h2">Full practice papers</h2>
      <p class="muted sd-note" style="margin-top:0;">Timed, like the real thing.</p>
      <ul class="sd-list">
        ${papers.map(p => `
          <li><a class="sd-row" href="#/papers/${p.id}" style="--subj: var(--c-${p.subject});">
            <span class="sd-bar"></span>
            <span class="sd-row-main"><strong>${esc(p.label)}</strong><small>${p.minutes} minutes · ${p.totalMarks} marks</small></span>
            <span class="sd-chev" aria-hidden="true">›</span></a></li>`).join("")}
      </ul>
    </section>`;
}
