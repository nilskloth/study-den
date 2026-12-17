/* Grown-ups → School criteria (#/grown-ups/criteria): the school's report criteria for every term
   (data/content/secondary/criteria.json) against what Study Den has — how many questions practise
   each line, and the lines nothing practises yet. The plan for what to build before each term. */

import { guHead, guPage } from "./gu-head.js";
import { esc } from "../core/utils.js";
import { loadCriteria, termNow, TERM_NAMES, lineIds } from "./secondary/criteria.js";
import { SCIENCE, MATHS, GEOGRAPHY, RS, HISTORY, ENGLISH, CITIZENSHIP, COMPUTING, loadRevision } from "./secondary/revision.js";
import { loadBank, loadVerbs } from "./secondary/langs.js";

const SUBJECTS = [
  ["english7", "English", ENGLISH], ["citizenship", "Citizenship", CITIZENSHIP], ["computing", "Computing", COMPUTING],
  ["history", "History", HISTORY], ["geography", "Geography", GEOGRAPHY], ["rs", "RS", RS],
  ["science", "Science", SCIENCE], ["maths7", "Maths", MATHS], ["de", "German"], ["fr", "French"]
];

export async function renderCriteriaAdmin(el) {
  guPage(el, { wide: true });
  el.innerHTML = `<div class="card"><p class="muted">Loading the criteria and every subject…</p></div>`;
  const crit = await loadCriteria();
  if (!crit) { el.innerHTML = `${guHead("School criteria")}<div class="card"><p>The criteria file couldn't load.</p></div>`; return; }
  const banks = {};
  await Promise.all(SUBJECTS.map(async ([key, , S]) => {
    try {
      banks[key] = S ? await loadRevision(S) : { vocab: await loadBank(key), verbs: await loadVerbs(key).catch(() => null) };
    } catch { banks[key] = null; }
  }));
  const count = (key, it) => {
    const b = banks[key];
    if (!b) return 0;
    if (b.vocab) {
      const secs = b.vocab.chapters.flatMap(c => c.sections).filter(s => (it.sections || []).includes(s.id));
      return secs.reduce((n, s) => n + s.items.length, 0) + (it.verbs || []).filter(v => b.verbs?.verbs.some(x => x.id === v)).length * 6;
    }
    return lineIds(b, it).length;
  };
  const now = termNow();
  let sel = now;
  const draw = () => {
    const rows = SUBJECTS.map(([key, label]) => {
      const term = crit.subjects[key]?.[sel];
      if (!term) return "";
      const items = term.units.flatMap(u => u.items);
      const gaps = items.filter(it => !count(key, it) && !it.href && !it.home && !it.practical);
      return `<section class="card setup-card">
        <h3 style="margin-bottom:var(--sp-1);">${esc(label)} <span class="muted" style="font-weight:400;">· ${items.length - gaps.length - items.filter(it => it.home || it.practical).length} of ${items.length - items.filter(it => it.home || it.practical).length} lines practised</span></h3>
        ${term.units.map(u => `${u.title ? `<p class="section-group muted crit-unit">${esc(u.title)}</p>` : ""}
          <ul class="crit-list">${u.items.map(it => {
            const n = count(key, it);
            return `<li class="crit-line ${it.home || it.practical ? "crit-home" : n || it.href ? "crit-green" : "crit-gap"}"><span class="crit-dot" aria-hidden="true"></span>
              <div class="crit-main"><p>${esc(it.text)}</p>
                <small class="muted">${it.practical ? "practical work in lessons — not quizzed" : it.home ? "for home: the school asks families to talk about it" : n ? `${n} ${banks[key]?.vocab ? "words and forms" : "questions"}` : it.href ? "a page of its own" : "nothing yet — to build"}</small></div></li>`;
          }).join("")}</ul>`).join("")}
      </section>`;
    }).join("");
    el.innerHTML = `
      ${guHead("School criteria", { intro: "What the school's reports judge each term (Year 7), and how much of it Study Den practises. Children see this term's lines on each subject page, with a dot for how their answers are going; dashed lines have nothing to practise yet." })}
      <div class="sd-chips" role="tablist" style="margin-bottom:var(--sp-3);">
        ${["autumn", "spring", "summer"].map(t => `<button type="button" class="sd-chip${t === sel ? " active" : ""}" data-term="${t}">${TERM_NAMES[t]}${t === now ? " · now" : ""}</button>`).join("")}
      </div>
      ${rows}
      ${crit.source ? `<p class="muted" style="font-size:var(--fs-0);">${esc(crit.source)}</p>` : ""}`;
    el.querySelectorAll("[data-term]").forEach(b => b.addEventListener("click", () => { sel = b.dataset.term; draw(); }));
  };
  draw();
}
