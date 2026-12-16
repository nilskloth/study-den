/* Fix my test, checkpoints and Longer answers cards on the setup page; the "where these notes come from" fold.
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { classOf, inClass } from "../../../core/classes.js";
import { getProfile, getStore, saveStore } from "../../../core/store.js";
import { esc } from "../../../core/utils.js";
import { seg } from "../vocab.js";
import { classOK, explainQs, mastered, pastTest, quick, seesClassSheets, topicById } from "../revision.js";

/* =========================
   Fix my test + Longer answers (cards on the setup page)
========================= */

/* Links the teacher gave for this test or checkpoint (BBC Bitesize …),
   kept with it so each milestone has its own list. Only https links. */
export function linkList(t) {
  const links = (t.links || []).filter(l => /^https:\/\//.test(l.url));
  return links.length ? `
    <div class="sci-links"><p class="sci-links-head">Watch and read <span class="muted">(from your teacher, opens BBC)</span></p>
      <ul>${links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a>${l.note ? ` <span class="muted">· ${esc(l.note)}</span>` : ""}</li>`).join("")}</ul>
    </div>` : "";
}

/* A test's mix-ups (fix), or a coming checkpoint (prep) with the
   topics it "covers" mixed in: quick questions, each with its topic. */
export function cardPool(bank, t) {
  return [t, ...(t.covers || []).map(id => topicById(bank, id)).filter(Boolean)]
    .flatMap(x => x.questions.filter(quick).map(q => ({ ...q, topic: x })));
}

/* A checkpoint's own questions as a test. With "challenges" (the history booklet),
   one row per challenge: a quick test of its questions (plus the quick questions of
   any "also" topics) and its written answers. The final quiz runs in printed order. */
export const ownQuick = t => t.questions.filter(quick).map(q => ({ ...q, topic: t }));
export function challengeQuick(bank, t, c) {
  return [...ownQuick(t).filter(q => q.challenge === c.n),
    ...(c.also || []).flatMap(id => { const x = topicById(bank, id); return x ? ownQuick(x) : []; })];
}
/* One Practise | Test switch for the whole card (prefs.prepMode): every set of quick
   questions below is practised (right/wrong straight away) or tested (marks at the end).
   Written answers (and the booklet worksheet) are always marked straight away. */
function prepTests(bank, S, t, prefs) {
  const mode = prefs.prepMode === "test" ? "test" : "practise";
  const all = ownQuick(t).length, every = cardPool(bank, t).length;
  const go = (kind, label) => `<button data-prep-test="${t.id}" data-kind="${kind}">${label}</button>`;
  return `
    ${t.worksheet ? `<div class="ws-cta" style="margin:var(--sp-4) 0 0;">
      <h4 style="margin:0 0 var(--sp-1);">Do the booklet, exactly as the teacher set it</h4>
      <p class="muted" style="margin:0 0 var(--sp-2);">Every challenge and task in order, filled in the way the booklet asks (tables, definitions, rewrite the mistakes, the planning grid, the sources, the quiz), then marked.</p>
      <p class="sci-fix-actions" style="margin:0;">${t.worksheet.challenges.map(c => `<a class="btn${c.n === 1 ? " primary" : ""}" href="${S.route}/booklet/${c.n}">Challenge ${c.n}</a>`).join("")}
        <a class="btn" href="${S.route}/booklet/check">Final check</a></p>
    </div>` : ""}
    <h4 style="margin:var(--sp-4) 0 var(--sp-2);">${t.challenges ? "Extra practice: each challenge, or all of it" : "All of it"}</h4>
    <div class="seg" role="radiogroup" aria-label="Quick questions: practise or test" style="margin-bottom:var(--sp-1);">
      ${seg("prepmode", "practise", "Practise", mode)}${seg("prepmode", "test", "Test", mode)}
    </div>
    <p class="muted" data-prepmode-hint style="margin:0 0 var(--sp-3);">${mode === "test"
      ? "Test: no right or wrong until the end — then your score and every answer. (Quick questions only: written answers are always marked straight away.)"
      : "Practise: see right (green) or wrong (red) after each answer, with why. (Quick questions only: written answers are always marked straight away.)"}</p>
    ${t.challenges ? `<ol class="prep-challenges" style="padding-left:1.4em;margin:0;">
      ${t.challenges.map(c => {
        const k = challengeQuick(bank, t, c).length;
        const m = t.questions.filter(q => !quick(q) && q.challenge === c.n).length;
        return `<li value="${c.n}" style="margin-bottom:var(--sp-3);"><strong>${esc(c.title)}</strong>
          <span class="muted"> — ${esc(c.text)}</span>
          <span class="sci-fix-actions" style="margin-top:var(--sp-1);">
            ${k ? go(`c${c.n}`, `Quick questions (${k})`) : ""}
            ${m ? `<a class="btn" href="${S.route}/explain/t-${t.id}/c${c.n}">Written answers (${m})</a>` : ""}
          </span></li>`;
      }).join("")}
    </ol>` : ""}
    <p class="sci-fix-actions" style="margin:0;">
      ${t.challenges ? go("all", `The whole booklet (${all})`) : ""}
      ${go("every", `${t.challenges ? "Booklet + every topic" : "Everything"} (${every})`)}
    </p>`;
}

export function fixCards(bank, S, state, which = () => true) {
  const fixes = bank.topics.filter(t => (t.fix || t.prep) && classOK(t) && which(t));
  const longer = explainQs(bank);
  const best = state.explain || {};
  const past = fixes.filter(t => pastTest(t));
  return `
    ${fixes.filter(t => !pastTest(t)).map(card).join("")}
    ${past.length ? `<details class="card setup-card past-tests">
      <summary><strong>Past tests</strong> <span class="muted">— ${past.map(t => esc(t.title)).join(" · ")}</span></summary>
      ${past.map(card).join("")}
    </details>` : ""}
    ${longer.length && !bank.topics.some(t => t.fix) ? `
      <div class="card setup-card">
        <h3>Longer answers</h3>
        <p class="muted" style="margin:0;"><a href="${S.route}/explain">Describe and explain questions, marked like a test →</a>
          ${Object.keys(best).length} of ${longer.length} tried.</p>
      </div>` : ""}`;

  function card(t) {
      const qs = cardPool(bank, t);
      const known = qs.filter(q => mastered(state.stats[q.id])).length;
      const ex = t.questions.filter(q => !quick(q)).length
        + (t.prep ? (t.covers || []).reduce((n, id) => n + (topicById(bank, id)?.questions.filter(q => !quick(q)).length || 0), 0) : 0);
      return `
      <div class="card setup-card sci-fix">
        <h3>${esc(t.title)}</h3>
        <p class="muted" style="margin-top:calc(-1 * var(--sp-2));">${esc(t.summary)}</p>
        <p style="margin-bottom:0;" class="sci-fix-actions">
          <button class="primary" data-fix="${t.id}">${t.prep ? "Practise all of it" : "Practise the mix-ups"}</button>
          <a class="btn" href="${S.route}/learn/${t.id}">What to remember</a>
          ${ex ? `<a class="btn" href="${S.route}/explain${t.prep ? `/t-${t.id}` : ""}">Longer answers (${ex})</a>` : ""}
          <span class="muted">${known}/${qs.length} mastered</span>
        </p>
        ${t.prep ? prepTests(bank, S, t, state.prefs || {}) : ""}
        ${linkList(t)}
      </div>`;
  }
}

/* Bottom of a subject page: where the notes come from, and the class-sheets choice. */
export function aboutHtml(bank) {
  const hasClass = bank.topics.some(t => t.sheet);
  const p = getProfile();
  if (!bank.source && !hasClass) return "";
  return `
    <details class="card setup-card setup-about">
      <summary>Where these notes come from${hasClass ? " · class sheets and tests" : ""}</summary>
      ${bank.source ? `<p class="sci-source">${esc(bank.source)}</p>` : ""}
      ${hasClass && !inClass(p?.id, classOf(bank.topics.find(t => t.sheet))) ? `<label class="setup-class"><input type="checkbox" data-class-sheets${seesClassSheets(bank.topics.find(t => t.sheet)) ? " checked" : ""}>
        Show the class sheets, homework and tests from ${esc(classOf(bank.topics.find(t => t.sheet)).name)} — tick this if you're in that class</label>` : ""}
    </details>`;
}
export function wireAbout(el, redraw) {
  el.querySelector("[data-class-sheets]")?.addEventListener("change", e => {
    getStore().settings.classSheets = e.target.checked;
    saveStore();
    redraw();
  });
}
