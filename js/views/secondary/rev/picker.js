/* The topic picker: class sheets and tests first, then (science) one fold per big idea.
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { esc } from "../../../core/utils.js";
import { fixCards } from "./cards.js";
import { labelSets } from "./label.js";
import { SCIENCES, classOK, mastered } from "../revision.js";

/* =========================
   Topic picker: class sheets and tests first, then (science) one
   fold per big idea → Year 7 / Year 8 → syllabus topic → our topics.
   Subjects without "ideas" (maths, geography) keep the flat list.
========================= */

export function topicPicker(bank, S, selected, masteredIn, state, order, shown = () => true) {
  const sets = bank.ideas ? labelSets(bank) : [];
  /* Name the parts, inside each big idea's fold */
  const diagrams = list => list.length ? `
    <div class="sci-idea-diagrams">
      <span class="muted">Name the parts:</span>
      ${list.map(set => {
        const known = set.qs.filter(q => mastered(state.stats[q.id])).length;
        return `<a class="chip-link" href="${S.route}/label/${esc(set.file)}">${esc(set.title)} <span class="muted">${known}/${set.qs.length}</span></a>`;
      }).join("")}
    </div>` : "";
  const row = (t, groups = "") => `
    <div class="section-row">
      <label class="section-pick">
        <input type="checkbox" data-topic="${t.id}" data-in="${groups}" ${selected.has(t.id) ? "checked" : ""}>
        <span>${t.sheet || t.idea ? esc(t.title) : `<strong>${t.number}.</strong> ${esc(t.title)}`}${t.term ? ` <span class="term-tag">${t.term === "spring" ? "Spring term" : t.term === "summer" ? "Summer term" : "Autumn term"}</span>` : ""}</span>
      </label>
      <span class="muted section-meta" data-meta="${t.id}">${masteredIn(t)}/${t.questions.length} mastered</span>
      <a class="section-look" href="${S.route}/learn/${t.id}">Read the notes</a>
    </div>`;
  const sheets = bank.topics.filter(t => t.sheet && classOK(t) && !(bank.ideas && t.idea));
  const sheetHtml = sheets.length ? `<p class="section-group muted" style="border-top:0;padding-top:0;">From your class sheets and tests</p>${sheets.map(t => row(t)).join("")}` : "";

  if (!bank.ideas) {
    const rest = bank.topics.filter(t => !t.sheet);
    return `<div class="section-grid" style="margin-left:0;">${sheetHtml}
      ${rest.length && sheets.length ? `<p class="section-group muted">Revision topics — our notes</p>` : ""}${rest.map(t => row(t)).join("")}</div>`;
  }

  const byId = Object.fromEntries(bank.ideas.map(i => [i.id, i]));
  const ideas = (order || bank.ideas.map(i => ({ idea: i.id, status: "next" })))
    .map(o => ({ idea: byId[o.idea], status: o.status, topics: bank.topics.filter(t => !t.sheet && t.idea === o.idea && shown(t)),
      classwork: bank.topics.filter(t => t.sheet && t.idea === o.idea && shown(t)) }))
    .filter(x => x.idea && (x.topics.length || x.classwork.length));
  const rank = { now: 0, next: 1, done: 2 };
  ideas.sort((a, b) => rank[a.status] - rank[b.status]);      // stable: keeps the grown-up's order within each
  const badge = { now: "Now in class", next: "", done: "Done" };
  const loose = bank.topics.filter(t => !t.sheet && !t.idea);
  const fold = ({ idea, topics, status, classwork }) => {
    const all = [...classwork, ...topics];
    const chosen = all.filter(t => selected.has(t.id)).length;
    const subs = [...new Set(topics.map(t => t.sub || ""))];
    const nSets = sets.filter(x => x.topic.idea === idea.id && shown(x.topic)).length;
    return `
    <details class="sci-idea sci-idea-${status}" ${chosen || status === "now" ? "open" : ""}>
      <summary>
        <span class="sci-idea-name">${esc(idea.title)}</span>
        ${badge[status] ? `<span class="sci-badge sci-${status}">${badge[status]}</span>` : ""}
        <span class="muted sci-idea-meta">${topics.length} topic${topics.length === 1 ? "" : "s"}${nSets ? ` · ${nSets} diagram${nSets === 1 ? "" : "s"}` : ""}</span>
        <span class="muted sci-idea-count" data-count-of="i-${idea.id}">${chosen ? `${chosen} chosen` : ""}</span>
      </summary>
      ${fixCards(bank, S, state, t => t.idea === idea.id && !t.prep && shown(t))}
      <label class="section-pick sci-idea-all"><input type="checkbox" data-group="i-${idea.id}"> <span>All of ${esc(idea.title)}</span></label>
      ${diagrams(sets.filter(x => x.topic.idea === idea.id && shown(x.topic)))}
      ${classwork.length ? `<div class="sci-year"><div class="section-grid">
        <p class="section-group muted" style="border-top:0;">From class: sheets and tests</p>
        ${classwork.map(t => row(t, `i-${idea.id}`)).join("")}</div></div>` : ""}
      ${topics.length ? `<div class="sci-year"><div class="section-grid">
        ${subs.map(sub => `
          ${sub ? `<p class="section-group muted">${esc(sub)}</p>` : ""}
          ${topics.filter(t => (t.sub || "") === sub).map(t => row(t, `i-${idea.id}`)).join("")}`).join("")}
      </div></div>` : ""}
    </details>`;
  };
  /* Biology, Chemistry, Physics; then ideas that belong to all three */
  const groups = [...SCIENCES, [null, "All sciences"]]
    .map(([k, label]) => [label, ideas.filter(x => (x.idea.science || null) === k)])
    .filter(([, list]) => list.length);
  return `
    <div class="section-grid" style="margin-left:0;">${sheetHtml}</div>
    <div class="sci-ideas">
      ${groups.map(([label, list]) => `<p class="sci-science-head">${esc(label)}</p>${list.map(fold).join("")}`).join("")}
    </div>
    ${loose.length ? `<div class="section-grid" style="margin-left:0;"><p class="section-group muted">More topics</p>${loose.map(t => row(t)).join("")}</div>` : ""}`;
}
