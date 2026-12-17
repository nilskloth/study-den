/* =========================================================
   Practice runs, shared chrome (revision trainer + vocab):
   a slim top bar (✕ · progress track · count), a streak line,
   and practise in rounds of ROUND questions with a round-end
   screen (score, newly known, what to look at again,
   Another round / Done). Tests keep their fixed length.
   ========================================================= */

import { esc } from "../core/utils.js";

export const ROUND = 10;

export function runTopHtml(test) {
  return `
    <div class="run-top">
      <button type="button" class="run-x" data-finish aria-label="${test ? "Stop the test" : "Finish practising"}" title="${test ? "Stop the test" : "Finish"}">✕</button>
      <div class="run-track" aria-hidden="true"><div class="run-fill" data-fill></div></div>
      <span class="run-count" data-progress></span>
    </div>
    <p class="run-streak" data-streak aria-live="polite"></p>`;
}

/* right answers in a row at the end of the list */
export function streakOf(results) {
  let n = 0;
  for (let i = results.length - 1; i >= 0 && results[i].ok; i--) n++;
  return n;
}

/* test: question k of n; practise: answered in this round of ROUND */
export function setRunProgress(root, { test, results, roundStart = 0 }) {
  const n = results.length;
  const done = test ? n : n - roundStart;
  const total = test || ROUND;
  const fill = root.querySelector("[data-fill]");
  if (fill) fill.style.width = `${Math.min(100, (done / total) * 100)}%`;
  const count = root.querySelector("[data-progress]");
  if (count) count.textContent = test ? `${Math.min(n + 1, test)} / ${test}` : `${done} / ${ROUND}`;
  const streak = root.querySelector("[data-streak]");
  if (streak) {
    const s = test ? 0 : streakOf(results.slice(roundStart));
    streak.textContent = s >= 3 ? `🔥 ${s} in a row` : "";
  }
}

export function hideRunTop(root) {
  root.querySelector(".run-top")?.classList.add("hidden");
  root.querySelector("[data-streak]")?.classList.add("hidden");
}

export function showRunTop(root) {
  root.querySelector(".run-top")?.classList.remove("hidden");
  root.querySelector("[data-streak]")?.classList.remove("hidden");
}

function cheer(right, total) {
  const p = total ? right / total : 0;
  if (p === 1) return "Every one right!";
  if (p >= 0.8) return "Really strong round.";
  if (p >= 0.5) return "Good going — the tricky ones will come back.";
  return "Tough round — the ones you missed come back more often, so they'll stick.";
}

/* rows: [{ prompt, answer, lang? }] for the ones missed this round */
/* harder: { type?: true (offer typing instead of picking), longer?: href (Longer answers) } — shown after a round with 9+ right,
   for children who find it easy (feedback Dec 2026: "too easy, we need questions that give more marks") */
export function roundEndHtml({ round, right, total, gained, best, rows, noun = "questions", harder = null }) {
  const easy = harder && (harder.type || harder.longer) && total >= 8 && right >= total - 1;
  return `
    <div class="card round-end">
      <p class="sd-eyebrow">Round ${round} done</p>
      <div class="result-score">${right} / ${total}</div>
      <p class="round-cheer">${cheer(right, total)}</p>
      <div class="round-gains">
        ${gained ? `<span class="round-chip">⭐ ${gained} more ${gained === 1 ? noun.replace(/s$/, "") : noun} known</span>` : ""}
        ${best >= 3 ? `<span class="round-chip">🔥 best streak ${best}</span>` : ""}
      </div>
      ${rows.length ? `
        <p class="round-sub">Look at these again:</p>
        <ul class="round-missed">
          ${rows.map(r => `<li><span${r.lang ? ` lang="${r.lang}"` : ""}>${esc(r.prompt)}</span><strong>${esc(r.answer)}</strong></li>`).join("")}
        </ul>` : ""}
      ${easy ? `
        <div class="round-harder">
          <p class="round-sub"><strong>Too easy?</strong> Make it harder:</p>
          <div class="round-actions">
            ${harder.type ? `<button type="button" data-round-type>Type the answers instead</button>` : ""}
            ${harder.longer ? `<a class="btn" href="${harder.longer}">Longer answers — up to 6 marks each</a>` : ""}
          </div>
        </div>` : ""}
      <div class="round-actions">
        <button class="primary" data-round-more>Another round</button>
        <button type="button" data-round-done>Done</button>
      </div>
    </div>`;
}

/* best streak within results */
export function bestStreak(results) {
  let best = 0, cur = 0;
  results.forEach(r => { cur = r.ok ? cur + 1 : 0; best = Math.max(best, cur); });
  return best;
}
