/* Name the parts: label a whole diagram at once.
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { applyResult, newStat } from "../../../core/adaptive.js";
import { recordAttempt, saveStore } from "../../../core/store.js";
import { esc } from "../../../core/utils.js";
import { fitView, mountFigure } from "./figures.js";
import { NARROW, judgeOf, stateOf } from "../revision.js";
import { startRun } from "./run.js";

/* =========================
   Name the parts: label a whole diagram at once
========================= */

/* A diagram becomes a "name the parts" set when at least 4 of its
   labelled parts have a question (the "which part is {L}?" ones).
   Class-sheet drawings have fixed letters and no `part`, so they don't. */
const LABEL_NAMES = {
  skeleton: ["The skeleton", "bones"],
  muscles: ["Muscles", "muscles"],
  microscope: ["The microscope", "parts"],
  cells: ["Plant and animal cells", "parts"],
  "forces-dt-graph": ["Reading a distance–time graph", "sections"], "forces-arrows": ["Force arrows", "forces"],
  "em-symbols": ["Circuit symbols", "symbols"],
  "en-stores": ["Energy stores", "stores"], "en-power-station": ["Power station", "parts"], "en-torch": ["Hand-crank torch", "parts"],
  "wv-wave": ["Parts of a wave", "parts"], "wv-ear": ["The ear", "parts"], "wv-reflection": ["Reflection in a mirror", "parts"],
  "wv-refraction": ["Refraction in a glass block", "parts"], "wv-eye": ["The eye", "parts"],
  "mt-changes": ["Changes of state", "changes"], "mt-heating-curve": ["Heating curve", "parts"], "mt-filtration": ["Filtration", "parts"],
  "mt-evaporation": ["Evaporating", "parts"], "mt-distillation": ["Distillation", "parts"], "mt-chromatography": ["Chromatography", "parts"],
  "rx-ph-scale": ["The pH scale", "parts"], "rx-h2-test": ["Testing for hydrogen", "parts"], "rx-neutral": ["Neutralising an acid", "parts"],
  "ec-flower": ["Parts of a flower", "parts"],
  "gn-female": ["Female reproductive system", "parts"], "gn-male": ["Male reproductive system", "parts"],
  "gn-gametes": ["Sperm and egg cells", "parts"], "gn-cycle": ["The menstrual cycle", "stages"], "gn-pregnancy": ["Foetus in the uterus", "parts"],
  /* Year 8 */
  "forces-equilibrium": ["Forces in balance", "forces"], "forces-spring-setup": ["Stretching a spring", "parts"],
  "forces-hydraulic": ["Hydraulic jack", "parts"],
  "em-electromagnet": ["An electromagnet", "parts"], "em-bell": ["An electric bell", "parts"], "em-bar-field": ["Field round a bar magnet", "parts"],
  "en-lever": ["A lever", "parts"], "en-motor-lift": ["Motor lifting a weight", "parts"], "en-flask": ["Vacuum flask", "parts"],
  "en-house": ["Insulating a house", "parts"],
  "wv-spectrum": ["The electromagnetic spectrum", "types"], "wv-speaker": ["A loudspeaker", "parts"],
  "wv-types": ["Transverse and longitudinal waves", "parts"], "wv-meet": ["A wave meeting a material", "parts"],
  "mt-periodic-table": ["The periodic table", "parts"],
  "rx-combustion-test": ["Testing combustion products", "parts"], "rx-decomp": ["Heating copper carbonate", "parts"],
  "ea-carbon-cycle": ["The carbon cycle", "processes"], "ea-greenhouse": ["The greenhouse effect", "parts"],
  "or-lungs": ["The lungs", "parts"], "or-gut": ["The digestive system", "parts"], "or-belljar": ["Bell jar model", "parts"],
  "ec-yeast": ["Yeast experiment", "parts"], "ec-leaf": ["Inside a leaf", "parts"],
  "gn-dna": ["From cell to gene", "parts"],
  world: ["Continents and oceans", "places"],
  places: ["The 7 natural wonders", "wonders"],
  antarctica: ["Antarctica", "places"],
  "easter-island": ["Easter Island", "places"],
  compass: ["The compass", "directions"],
  brahma: ["Brahma's symbols", "symbols"], vishnu: ["Vishnu's symbols", "symbols"], shiva: ["Shiva's symbols", "symbols"],
  ganesha: ["Ganesha's symbols", "symbols"], lakshmi: ["Lakshmi's symbols", "symbols"],
  castle: ["A motte-and-bailey castle", "parts"], feudal: ["The feudal system", "groups"],
  church: ["The Church hierarchy", "levels"], map1066: ["The map of 1066", "places"],
  doom: ["A Doom painting (Bedford Hours)", "parts"], "coventry-doom": ["The Coventry Doom", "parts"]
};

/* Diagram sets under their big idea (science); one untitled group otherwise. */
export function labelGroups(bank) {
  const sets = labelSets(bank);
  if (!bank.ideas) return [["", sets]];
  const groups = bank.ideas.map(i => [i.title, sets.filter(x => x.topic.idea === i.id), i.id]);
  const rest = sets.filter(x => !bank.ideas.some(i => i.id === x.topic.idea));
  return [...(rest.length ? [["", rest]] : []), ...groups].filter(([, list]) => list.length);
}

export function labelSets(bank) {
  const sets = new Map();
  for (const t of bank.topics) {
    for (const q of t.questions) {
      if (!q.image || !q.part || q.type !== "short") continue;
      if (!sets.has(q.image)) sets.set(q.image, { file: q.image, topic: t, qs: [] });
      sets.get(q.image).qs.push({ ...q, topic: t });
    }
  }
  return [...sets.values()].filter(s => s.qs.length >= 4).map(s => ({
    ...s,
    title: LABEL_NAMES[s.file]?.[0] || s.topic.images?.find(im => im.file === s.file)?.title || s.topic.title,
    noun: LABEL_NAMES[s.file]?.[1] || "parts"
  }));
}

export async function renderLabel(ctx, file) {
  const { el, bank, S } = ctx;
  const set = labelSets(bank).find(s => s.file === file);
  if (!set) { location.hash = S.route; return; }
  const pick = stateOf(S).prefs.style === "choose";
  const names = [...new Set(set.qs.map(q => q.answer))].sort((a, b) => a.localeCompare(b));
  const byPart = new Map(set.qs.map(q => [q.part, q]));

  el.innerHTML = `
    <div class="run-bar">
      <h2>Name the ${esc(set.noun)} <span class="muted" style="font-weight:400;">· ${esc(set.title)}</span></h2>
      <span class="timer-pill" data-progress></span>
      <a class="btn quiet" href="${S.route}">Back</a>
    </div>
    <div class="paper-sheet sci-card" data-subject="${S.theme}">
      <p class="muted" style="margin-top:0;">${pick ? "Choose" : "Write"} the name for each letter, then press <strong>Check</strong>. Spelling slips are forgiven.</p>
      <div class="sci-figure-host sci-quiz-figure" data-figure></div>
      <ol class="sci-label-list" data-list></ol>
      <div class="vocab-feedback" data-feedback aria-live="polite"></div>
      <div class="vocab-actions" data-actions></div>
    </div>
    <p class="sci-label-more">
      <button type="button" class="quiet" data-one>One at a time instead</button>
      <a class="btn quiet" href="${S.route}/learn/${esc(set.topic.id)}">Read the notes</a>
    </p>`;
  const $ = s => el.querySelector(s);

  $("[data-one]").addEventListener("click", () => {
    startRun(ctx, { pool: set.qs, style: pick ? "choose" : "type", test: 0 });
  });

  let round = 0;
  async function start() {
    const my = ++round;
    const fig = $("[data-figure]");
    await mountFigure(fig, set.file, { base: S.base, quiz: true });
    if (my !== round || !fig.isConnected) return;
    const svgEl = fig.querySelector("svg");
    const groups = new Map([...fig.querySelectorAll(".lbl")].map(g => [g.dataset.part, g]));
    /* one row per part that has a question, in letter order */
    const rows = [...groups.entries()]
      .filter(([part]) => byPart.has(part))
      .map(([part, g]) => ({ part, g, q: byPart.get(part), letter: g.querySelector(".letter text")?.textContent || "?", done: false }))
      .sort((a, b) => a.letter.localeCompare(b.letter));
    let checked = false;

    const field = r => pick
      ? `<select aria-label="Part ${esc(r.letter)}"><option value="">Choose…</option>${names.map(n => `<option>${esc(n)}</option>`).join("")}</select>`
      : `<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Part ${esc(r.letter)}">`;
    $("[data-list]").innerHTML = rows.map((r, i) => `
      <li data-row="${i}">
        <span class="sci-key-letter">${esc(r.letter)}</span>
        <span class="answer-line">${field(r)}</span>
        <span class="sci-label-fix" data-fix></span>
      </li>`).join("");
    const rowEl = i => $(`[data-row="${i}"]`);
    const inputs = rows.map((_, i) => rowEl(i).querySelector("input, select"));

    /* the part being answered is highlighted on the diagram */
    inputs.forEach((inp, i) => {
      inp.addEventListener("focus", () => rows.forEach((r, j) => r.g.classList.toggle("ask", j === i)));
      inp.addEventListener("blur", () => rows[i].g.classList.remove("ask"));
      if (!pick) inp.addEventListener("keydown", e => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const next = inputs.find((x, j) => j > i && !x.disabled);
        if (next) next.focus(); else check();
      });
    });
    /* tapping a letter on the diagram jumps to its row */
    rows.forEach((r, i) => r.g.addEventListener("click", () => { if (!inputs[i].disabled) inputs[i].focus(); }));

    function progress() {
      const right = rows.filter(r => r.done).length;
      $("[data-progress]").textContent = checked ? `${right} / ${rows.length} right` : `${rows.length} ${set.noun}`;
    }

    function actions(html) {
      $("[data-actions]").innerHTML = html;
      $("[data-check]")?.addEventListener("click", check);
      $("[data-retry]")?.addEventListener("click", retry);
      $("[data-show]")?.addEventListener("click", showAnswers);
      $("[data-new]")?.addEventListener("click", start);
    }

    function check() {
      const first = !checked;
      checked = true;
      let everydayCount = 0;
      rows.forEach((r, i) => {
        if (r.done) return;
        const value = inputs[i].value;
        const res = pick ? { ok: value === r.q.answer } : judgeOf(S)(r.q, value);
        if (first) r.firstOk = res.ok;
        const li = rowEl(i);
        li.classList.toggle("is-correct", res.ok);
        li.classList.toggle("is-wrong", !res.ok);
        if (res.ok) {
          r.done = true;
          inputs[i].disabled = true;
          li.querySelector("[data-fix]").innerHTML = res.near ? `✓ <span class="muted">“${esc(r.q.answer)}”</span>` : "✓";
        } else {
          li.querySelector("[data-fix]").textContent = res.everyday ? "✗ everyday name" : "✗";
          if (res.everyday) everydayCount++;
        }
      });
      if (first) record();
      progress();
      const wrong = rows.filter(r => !r.done).length;
      $("[data-feedback]").innerHTML = wrong
        ? `<div class="mark-note wrong"><strong>${rows.length - wrong} of ${rows.length} right.</strong>
             <p style="margin:var(--sp-1) 0 0;">${everydayCount ? `${everydayCount === 1 ? "One answer is an everyday name" : `${everydayCount} answers are everyday names`} — the assessment needs the scientific names. ` : ""}Have another go at the red ones, or show the answers.</p></div>`
        : `<div class="mark-note correct"><strong>All ${rows.length} right — brilliant!</strong>
             <p style="margin:var(--sp-1) 0 0;">Try again with new letters to be sure.</p></div>`;
      actions(wrong
        ? `<button class="primary" data-retry>Try the red ones again</button>
           <button type="button" class="quiet" data-show>Show the answers</button>`
        : `<button class="primary" data-new>New letters</button>`);
    }

    function retry() {
      rows.forEach((r, i) => {
        if (r.done) return;
        const li = rowEl(i);
        li.classList.remove("is-wrong");
        li.querySelector("[data-fix]").textContent = "";
        inputs[i].value = "";
      });
      $("[data-feedback]").innerHTML = "";
      actions(`<button class="primary" data-check>Check</button>`);
      inputs.find(x => !x.disabled)?.focus();
    }

    function showAnswers() {
      rows.forEach((r, i) => {
        if (r.done) return;
        inputs[i].disabled = true;
        rowEl(i).querySelector("[data-fix]").innerHTML = `<span class="vocab-answer">${esc(r.q.answer)}</span>`;
      });
      /* names back on the drawing, refitted so they aren't cut off */
      svgEl.classList.remove("quiz");
      rows.forEach(r => r.g.classList.remove("ask"));
      fitView(svgEl);
      $("[data-feedback]").innerHTML = "";
      actions(`<button class="primary" data-new>Try again with new letters</button>`);
    }

    /* Only the first check counts towards mastery and Grown-ups. */
    function record() {
      const stats = stateOf(S).stats;
      rows.forEach(r => {
        if (!stats[r.q.id]) stats[r.q.id] = newStat(r.q.id);
        applyResult(stats[r.q.id], r.firstOk);
      });
      saveStore();
      recordAttempt({
        mode: `${S.mode}-label`,
        paperId: S.paperId, style: pick ? "choose" : "type",
        seconds: Math.round((Date.now() - startedAt) / 1000),
        items: rows.map(r => ({
          qid: r.q.id, domain: r.q.topic.title, subject: S.subject,
          marks: 1, earned: r.firstOk ? 1 : 0, marking: "auto"
        }))
      });
    }

    const startedAt = Date.now();
    $("[data-feedback]").innerHTML = "";
    actions(`<button class="primary" data-check>Check</button>`);
    progress();
    if (!pick && window.innerWidth >= NARROW) inputs[0]?.focus();
  }
  start();
}
