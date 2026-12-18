/* =========================================================
   Year 7 revision trainer (Secondary → Science, Maths, Geography, RS, History).
   One trainer, one config per subject (SCIENCE, MATHS, GEOGRAPHY, RS, HISTORY below):
     #/secondary/<subj>                 setup: pick topics, mode, start
     #/secondary/<subj>/learn/<topic>   notes: diagram, key facts, key words
     #/secondary/science/label/<diagram> name the parts: label a whole
                                         diagram (skeleton, muscles, …) at once

   Maths: data/content/secondary/maths.json, same topic format; typed
   answers are marked by core/maths-match.js, and a question with
   "gen" gets fresh numbers each time from gen/ks3maths.js.

   Geography: data/content/secondary/geography.json, same format;
   maps in geography/ (tools/build-geog-art.mjs); grid-reference and
   direction questions draw a new map each time (gen/geog.js, q.svg)
   and are marked by core/geog-match.js.

   Science: data/content/secondary/science.json — topics with
   facts, key words, one or more diagrams (inline SVG under
   data/content/secondary/science/) and questions:
     short  typed answer (answer + accept[]), or pick from 4
            (answer + 3 choices); may point at a labelled part of
            a diagram ("part": label key, "{L}" in the stem → the
            letter shown on the quiz version of the diagram)
     mcq    pick from 4 only
     tf     true / false
     explain  a longer written answer (marks 1–6 + markScheme with
            acceptablePoints, award, modelAnswer; optional tip), marked
            by AI through the proxy (op mark, level ks3) or, without the
            shared key, by a self-mark checklist. Never in the quick-fire
            runs: #/secondary/science/explain[/<id>] (renderExplain).
   A topic with "fix": true (a test's lost marks) gets its own card
   in its big idea; "prep": true (a coming checkpoint) gets one at the
   top of the page, practising it plus the topics in its "covers".
   Practise is adaptive (core/adaptive.js, one stat per question in
   store.vocab.science.stats); Test is a fixed set with a review at
   the end. Runs are recorded as attempts (subject "science", domain
   = topic) so Grown-ups shows them.
   ========================================================= */

import { ROUND, runTopHtml, setRunProgress, hideRunTop, showRunTop, roundEndHtml, bestStreak } from "../../render/round.js";
import { loadClasses, classOf, inClass } from "../../core/classes.js";
import { saveStore, recordAttempt, getStore, getProfile, currentYear, setYear, childLock } from "../../core/store.js";
import { markAI } from "../../core/ai.js";
import { renderSelfMark } from "../../render/selfmark.js";
import { esc, pickN, shuffle, normaliseText } from "../../core/utils.js";
import { newStat, weightedPick, applyResult } from "../../core/adaptive.js";
import { vocabState } from "./langs.js";
import { seg } from "./vocab.js";
import { renderBooklet } from "./booklet.js";
import { flagHtml, wireFlags, reportOverrule } from "../../core/tickets.js";
import { checkMaths } from "../../core/maths-match.js";
import { GENERATORS } from "../../gen/ks3maths.js";
import { checkGeog } from "../../core/geog-match.js";
import { GEO_GENERATORS } from "../../gen/geog.js";
import { COMPUTING_GENERATORS } from "../../gen/computing.js";
import { checkComputing } from "../../core/computing-match.js";
import { aboutHtml, cardPool, challengeQuick, fixCards, linkList, ownQuick, wireAbout } from "./rev/cards.js";
import { renderExplain } from "./rev/explain.js";
import { mountFigure } from "./rev/figures.js";
import { judgeTyped } from "./rev/judge.js";
import { labelGroups, labelSets, renderLabel } from "./rev/label.js";
import { topicPicker } from "./rev/picker.js";
import { startRun } from "./rev/run.js";
import { loadCriteria, termsFor, forYear, criteriaCard, wireCriteria, measureRevision, lineIds } from "./criteria.js";

/* code: store.vocab key · subject: recorded attempts · theme: colour */
export const SCIENCE = {
  code: "science", label: "Science", subject: "science", theme: "science",
  route: "#/secondary/science", base: "data/content/secondary/science",
  title: "Science revision", noun: "science", mode: "science", paperId: "science",
  typeHint: "Type your answers — spelling slips are forgiven, but you'll see the proper spelling."
};
export const MATHS = {
  code: "maths7", label: "Maths", subject: "maths7", theme: "maths",
  route: "#/secondary/maths", base: "data/content/secondary/maths",
  title: "Maths revision", noun: "maths", mode: "maths", paperId: "maths7", aiLevel: "ks3-maths",
  typeHint: "Type your answers. For a negative number type a minus sign, e.g. -5; for × you can type x.",
  judge: checkMaths,
  /* a generated question gets new numbers every time it's asked */
  expand: q => (q.gen && GENERATORS[q.gen] ? { ...q, ...GENERATORS[q.gen]() } : q),
  setupText: "Each topic has key facts, methods and key words; many questions get new numbers every time."
};
export const GEOGRAPHY = {
  code: "geography", label: "Geography", subject: "geography", theme: "geography",
  route: "#/secondary/geography", base: "data/content/secondary/geography",
  title: "Geography revision", noun: "geography", mode: "geography", paperId: "geography", aiLevel: "ks3-geography",
  typeHint: "Type your answers — spelling slips are forgiven. Grid references are just the numbers (e.g. 2443); directions can be short (e.g. NE).",
  /* grid references and compass directions first, then words as in science */
  judge: (q, typed) => checkGeog(q, typed) || judgeTyped(q, typed),
  /* a map question draws a new map every time it's asked */
  expand: q => (q.gen && GEO_GENERATORS[q.gen] ? { ...q, ...GEO_GENERATORS[q.gen]() } : q),
  setupText: "Each topic has maps, key facts and key words. Grid and direction questions get a new map every time."
};
export const RS = {
  code: "rs", label: "RS", subject: "rs", theme: "rs",
  route: "#/secondary/rs", base: "data/content/secondary/rs",
  title: "RS revision", noun: "RS", mode: "rs", paperId: "rs", aiLevel: "ks3-rs",
  labelTitle: "Name the symbols", labelText: "Fill in every symbol on one god's picture, then check them all.",
  typeHint: "Type your answers — spelling slips are forgiven, but you'll see the proper spelling.",
  setupText: "Hinduism and Judaism, then Buddhism, Christianity, Islam and Sikhism for spring and summer: each topic has key facts and key words; the Hindu gods' pictures show their symbols. Longer answers are marked like the test."
};
export const HISTORY = {
  code: "history", label: "History", subject: "history", theme: "history",
  route: "#/secondary/history", base: "data/content/secondary/history",
  title: "History revision", noun: "history", mode: "history", paperId: "history", aiLevel: "ks3-history",
  typeHint: "Type your answers — spelling slips are forgiven, but you'll see the proper spelling. Dates like 14 October 1066 or 1066.",
  setupText: "Norman England and the Medieval Church: each topic has key facts, key words and pictures. Longer answers are marked like the test."
};
export const ENGLISH = {
  code: "english7", label: "English", subject: "english7", theme: "english",
  route: "#/secondary/english", base: "data/content/secondary/english",
  title: "English revision", noun: "English", mode: "english", paperId: "english7", aiLevel: "ks3-english",
  typeHint: "Type your answers — spelling slips are forgiven, but you'll see the proper spelling (except where the question is about spelling).",
  setupText: "Reading, writing, grammar and the texts you study: each topic has key facts and key words. Longer answers are marked like a teacher would."
};
export const CITIZENSHIP = {
  code: "citizenship", label: "Citizenship", subject: "citizenship", theme: "citizenship",
  route: "#/secondary/citizenship", base: "data/content/secondary/citizenship",
  title: "Citizenship revision", noun: "citizenship", mode: "citizenship", paperId: "citizenship", aiLevel: "ks3-citizenship",
  typeHint: "Type your answers — spelling slips are forgiven, but you'll see the proper spelling.",
  setupText: "Each topic has key facts and key words. Longer answers ask you to explain and give your view, with reasons."
};
export const COMPUTING = {
  code: "computing", label: "Computing", subject: "computing", theme: "computing",
  route: "#/secondary/computing", base: "data/content/secondary/computing",
  title: "Computing revision", noun: "computing", mode: "computing", paperId: "computing", aiLevel: "ks3-computing",
  typeHint: "Type your answers — spelling slips are forgiven. Binary is just the 0s and 1s (e.g. 1010).",
  judge: (q, typed) => checkComputing(q, typed) || judgeTyped(q, typed),
  expand: q => (q.gen && COMPUTING_GENERATORS[q.gen] ? { ...q, ...COMPUTING_GENERATORS[q.gen]() } : q),
  setupText: "Each topic has key facts and key words. Longer answers are marked like a teacher would."
};
const TEST_LENGTHS = [10, 20, 30];

const banks = {};
export function loadRevision(S) {
  if (!banks[S.code]) {
    banks[S.code] = fetch(`${S.base}.json`, { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(`${S.base.split("/").pop()}.json: HTTP ${r.status}`); return r.json(); })
      .catch(err => { delete banks[S.code]; throw err; });
  }
  return banks[S.code];
}
export const loadScience = () => loadRevision(SCIENCE);

/* Science: the big ideas in the order they're taught (Grown-ups → Science order,
   saved on the server in data/uploads/science-order.json). Without it: Organisms
   now, the rest in syllabus order. → [{ idea, status: "now"|"next"|"done" }] */
export async function loadIdeaOrder(bank) {
  const ids = (bank.ideas || []).map(i => i.id);
  let saved = null;
  try {
    const r = await fetch("data/uploads/science-order.json", { cache: "no-cache" });
    if (r.ok) { const f = await r.json(); saved = f.order; if (saved) saved.updated = f.updated; }
  } catch { /* none yet, or offline */ }
  const list = (Array.isArray(saved) ? saved : []).filter(o => ids.includes(o.idea));
  for (const id of ids) if (!list.some(o => o.idea === id)) list.push({ idea: id, status: !saved && id === "organisms" ? "now" : "next" });
  if (!saved) list.sort((a, b) => (a.status === "now" ? -1 : 0) - (b.status === "now" ? -1 : 0));
  list.updated = saved ? String(saved.updated || "") : "";
  return list;
}
export const loadMaths = () => loadRevision(MATHS);
export const loadGeography = () => loadRevision(GEOGRAPHY);
export const loadRS = () => loadRevision(RS);
export const loadHistory = () => loadRevision(HISTORY);
export const loadEnglish = () => loadRevision(ENGLISH);
export const loadCitizenship = () => loadRevision(CITIZENSHIP);
export const loadComputing = () => loadRevision(COMPUTING);

export const NARROW = 520;

/* **bold** in facts → <strong> (everything else escaped). */
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/* Class-sheet topics have no number; the rest are "N. Title". */
export const topicLabel = t => (t.sheet || t.idea ? t.title : `${t.number}. ${t.title}`);
const YEAR = { 1: "Year 7", 2: "Year 8" };
/* science.json ideas[].science; an idea without one (Working scientifically) shows under every filter */
export const SCIENCES = [["biology", "Biology"], ["chemistry", "Chemistry"], ["physics", "Physics"]];

export const mastered = stat => (stat?.mastery || 0) >= 0.8;

/* =========================
   Entry
========================= */

export const renderScience = (el, params) => renderRevision(el, params, SCIENCE);
export const renderMaths = (el, params) => renderRevision(el, params, MATHS);
export const renderGeography = (el, params) => renderRevision(el, params, GEOGRAPHY);
export const renderRS = (el, params) => renderRevision(el, params, RS);
export const renderHistory = (el, params) => renderRevision(el, params, HISTORY);
export const renderEnglish = (el, params) => renderRevision(el, params, ENGLISH);
export const renderCitizenship = (el, params) => renderRevision(el, params, CITIZENSHIP);
export const renderComputing = (el, params) => renderRevision(el, params, COMPUTING);

/* Class material (sheet/test/checkpoint topics: `sheet: true`) belongs to a class (`topic.class`,
   default the first one — Finn's). Its members (Grown-ups → Classes, core/classes.js) see it;
   a child can also tick "I'm in that class" at the bottom of each subject page (settings.classSheets,
   which wins either way). Everyone else gets the syllabus topics. */
export const seesClassSheets = (t = null) => {
  const own = getStore().settings.classSheets;
  if (typeof own === "boolean") return own;
  return inClass(getProfile()?.id, classOf(t));
};
export const classOK = t => !t.sheet || seesClassSheets(t);

/* A checkpoint is past the day after its date; a "Fix my test" card six weeks after the test.
   Past ones fold into "Past tests" (still there to look back at). date: "YYYY-MM-DD" or "YYYY-MM". */
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export function pastTest(t, today = localToday()) {
  if (!t.date) return false;
  const d = t.date.length === 7 ? `${t.date}-28` : t.date;
  if (t.prep) return today > d;
  return (Date.parse(today) - Date.parse(d)) / 864e5 > 42;
}

async function renderRevision(el, params = [], S) {
  el.dataset.subject = S.theme;
  el.innerHTML = `<div class="card"><p class="muted">Loading the ${S.noun} notes…</p></div>`;
  let bank, crit;
  try {
    [bank, , crit] = await Promise.all([loadRevision(S), loadClasses(), loadCriteria()]);
  } catch (err) {
    el.innerHTML = `<div class="card"><p>The ${S.noun} questions couldn't load. Check your connection and refresh.</p>
      <p class="muted">${esc(err.message)}</p></div>`;
    return;
  }
  const ctx = { el, bank, S, crit, order: bank.ideas ? await loadIdeaOrder(bank) : null };
  if (params[0] === "learn" && params[1]) return renderLearn(ctx, params[1]);
  if (params[0] === "label" && params[1]) return renderLabel(ctx, params[1]);
  if (params[0] === "booklet") return renderBooklet(ctx, params[1], { stateOf, mountFigure, judge: judgeOf(S) });
  if (params[0] === "explain") {
    if (!params[1]?.startsWith("t-")) return renderExplain(ctx, params[1]);
    const ch = /^c\d+$/.test(params[2] || "") ? Number(params[2].slice(1)) : null;
    return renderExplain(ctx, ch ? params[3] : params[2], params[1].slice(2), ch);
  }
  renderSetup(ctx);
}

export const topicById = (bank, id) => bank.topics.find(t => t.id === id);
export const quick = q => q.type !== "explain";
export const explainQs = bank => bank.topics.flatMap(t => t.questions.filter(q => q.type === "explain").map(q => ({ ...q, topic: t })));
export const stateOf = S => vocabState(S.code);
export const judgeOf = S => S.judge || judgeTyped;

/* =========================
   Notes page for one topic
========================= */

async function renderLearn({ el, bank, S }, topicId) {
  const topic = topicById(bank, topicId);
  if (!topic) { location.hash = S.route; return; }
  const stats = stateOf(S).stats;
  const known = topic.questions.filter(q => mastered(stats[q.id])).length;

  el.innerHTML = `
    <header class="notes-head">
      <a class="notes-back" href="${S.route}">‹ ${esc(S.title.replace(/ revision$/, ""))}</a>
      <h1 class="sd-title">${esc(topicLabel(topic))}</h1>
      <p class="notes-summary">${esc(topic.summary)}</p>
      <p class="notes-meta muted">${topic.questions.length} questions · ${known} mastered${topic.questions.some(q => !quick(q)) ? ` · <a href="${S.route}/explain">Longer answers →</a>` : ""}</p>
    </header>
    <div class="paper-sheet sci-notes" data-subject="${S.theme}">
      ${linkList(topic)}
      ${topic.images.map((im, i) => `
        <figure class="sci-figure" data-fig="${i}">
          <div class="sci-figure-host" data-host="${i}"></div>
          <figcaption class="muted">${esc(im.caption)}
            <button type="button" class="quiet sci-selftest hidden" data-selftest="${i}">Hide the names</button>
          </figcaption>
        </figure>`).join("")}
      ${topic.table ? `
        <h3>${esc(topic.table.title)}</h3>
        <table class="word-list sci-table">
          <thead><tr>${topic.table.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
          <tbody>${topic.table.rows.map(r => `<tr>${r.map((c, j) => j ? `<td>${esc(c)}</td>` : `<td><strong>${esc(c)}</strong></td>`).join("")}</tr>`).join("")}</tbody>
        </table>` : ""}
      <h3>${S === MATHS ? "Key facts and methods" : "Key facts"}</h3>
      <ul class="fact-list">${topic.facts.map(f => `<li>${rich(f)}</li>`).join("")}</ul>
      <h3>Key words</h3>
      <table class="word-list keyword-list">
        <tbody>${topic.keywords.map(([term, meaning]) => `<tr><td lang="en">${esc(term)}</td><td>${esc(meaning)}</td></tr>`).join("")}</tbody>
      </table>
      ${topic.source ? `<p class="sci-source notes-source">${esc(topic.source)}</p>` : ""}
    </div>
    <div class="notes-go">
      <button class="primary" data-practise>Practise this topic</button>
    </div>
    <div class="flag-line">${flagHtml("", "⚑ Something wrong on this page?")}</div>`;

  wireFlags(el.querySelector(".flag-line"), () => ({
    bank: S.code, qid: `notes:${topic.id}`, area: S.theme, prompt: `Notes: ${topicLabel(topic)}`,
    reasons: ["fact", "drawing", "spelling", "other"],
    snapshot: { where: S.title, topic: topic.title, mode: "notes page", prompt: `The notes page for “${topic.title}”`,
      image: topic.images[0] ? `${S.base}/${topic.images[0].file}` : "" }
  }));

  topic.images.forEach(async (im, i) => {
    const host = el.querySelector(`[data-host="${i}"]`);
    const narrow = host.clientWidth < NARROW;
    await mountFigure(host, im.file, { base: S.base, quiz: narrow, reveal: !narrow });
    const svgEl = host.querySelector("svg");
    if (!svgEl?.querySelector(".lbl")) return;
    const btn = el.querySelector(`[data-selftest="${i}"]`);
    btn.classList.remove("hidden");
    if (narrow) return mountKey(host, svgEl, btn);
    btn.addEventListener("click", () => {
      const quiz = svgEl.classList.toggle("quiz");
      svgEl.querySelectorAll(".lbl.reveal").forEach(g => g.classList.remove("reveal"));
      btn.textContent = quiz ? "Show the names" : "Hide the names";
      host.nextElementSibling.querySelector("[data-hint]")?.remove();
      if (quiz) btn.insertAdjacentHTML("beforebegin", `<span data-hint> Tap a letter to check it. </span>`);
      /* no refit: the frame keeps room for names revealed by a tap */
    });
  });

  /* Key under a letters-only diagram (phones). "Hide the names" hides the
     key's names; tapping a row or a letter shows that one name again. */
  function mountKey(host, svgEl, btn) {
    const labels = [...svgEl.querySelectorAll(".lbl")]
      .map(g => ({ g, letter: g.querySelector(".letter text")?.textContent || "", name: g.querySelector(".name")?.textContent || "" }))
      .sort((a, b) => a.letter.localeCompare(b.letter));
    const key = document.createElement("ol");
    key.className = "sci-key";
    key.innerHTML = labels.map(l => `<li data-part="${esc(l.g.dataset.part)}"><span class="sci-key-letter">${esc(l.letter)}</span><span class="sci-key-name">${esc(l.name)}</span></li>`).join("");
    host.after(key);
    const rowOf = part => key.querySelector(`[data-part="${CSS.escape(part)}"]`);
    const toggle = part => {
      const row = rowOf(part);
      const on = row.classList.toggle("reveal");
      labels.forEach(l => l.g.classList.toggle("ask", on && l.g.dataset.part === part && key.classList.contains("hide-names")));
    };
    key.querySelectorAll("li").forEach(li => li.addEventListener("click", () => toggle(li.dataset.part)));
    labels.forEach(l => l.g.addEventListener("click", () => toggle(l.g.dataset.part)));
    btn.addEventListener("click", () => {
      const hide = key.classList.toggle("hide-names");
      key.querySelectorAll(".reveal").forEach(li => li.classList.remove("reveal"));
      labels.forEach(l => l.g.classList.remove("ask"));
      btn.textContent = hide ? "Show the names" : "Hide the names";
      btn.parentElement.querySelector("[data-hint]")?.remove();
      if (hide) btn.insertAdjacentHTML("beforebegin", `<span data-hint> Tap a letter to check it. </span>`);
    });
  }

  el.querySelector("[data-practise]").addEventListener("click", () => {
    const prefs = stateOf(S).prefs;
    startRun({ el, bank, S }, {
      pool: topic.questions.filter(quick).map(q => ({ ...q, topic })),
      style: prefs.style || "type",
      test: 0
    });
  });
}

/* =========================
   Setup
========================= */

export function renderSetup(ctx) {
  const { el, bank, S } = ctx;
  const state = stateOf(S);
  const prefs = state.prefs;
  const valid = new Set(bank.topics.map(t => t.id));
  /* science: which year and which science are showing. Only what's showing
     gets practised; ticks elsewhere stay saved for when it's shown again. */
  const ownYear = /8/.test(currentYear()) ? "2" : "1";      // the year picked at the start
  const view = bank.ideas ? {
    year: ownYear,
    sci: SCIENCES.some(([k]) => k === prefs.sci) ? prefs.sci : "all"
  } : null;
  const sciOf = Object.fromEntries((bank.ideas || []).map(i => [i.id, i.science || null]));
  const shown = t => classOK(t) && (!view || ((!t.part || String(t.part) === view.year)
    && (view.sci === "all" || !t.idea || !sciOf[t.idea] || sciOf[t.idea] === view.sci)));
  /* a new order from Grown-ups: start again from what's taught now */
  if (ctx.order?.updated && prefs.orderSeen !== ctx.order.updated) { prefs.topics = []; prefs.orderSeen = ctx.order.updated; }
  let selected = new Set((prefs.topics || []).filter(id => valid.has(id)));
  /* nothing ticked in the year showing (e.g. just switched to Year 8): what's taught now there */
  if (view && !bank.topics.some(t => selected.has(t.id) && shown(t))) {
    const now = new Set((ctx.order || []).filter(o => o.status === "now").map(o => o.idea));
    bank.topics.filter(t => t.idea && now.has(t.idea) && shown(t)).forEach(t => selected.add(t.id));
  }
  /* a topic added since the child last chose ("added": "YYYY-MM-DD", e.g. new homework) is ticked once, so
     Continue includes it; unticking it afterwards sticks. Science follows the teaching order instead. */
  if (!bank.ideas && selected.size) {
    /* by topic id, not by date: a topic that only shows later (a class change, a back-dated homework) is ticked too */
    const seen = new Set(prefs.addedIds || []);
    const fresh = bank.topics.filter(t => t.added && !seen.has(t.id) && t.added > (prefs.addedIds ? "" : prefs.addedSeen || "") && !t.extra && shown(t));
    fresh.forEach(t => { selected.add(t.id); seen.add(t.id); });
    if (fresh.length || !prefs.addedIds) {
      /* older devices: topics up to addedSeen count as seen once */
      if (!prefs.addedIds) bank.topics.filter(t => t.added && t.added <= (prefs.addedSeen || "")).forEach(t => seen.add(t.id));
      prefs.addedIds = [...seen];
      prefs.topics = [...selected];
      saveStore();
    }
  }
  if (!selected.size) {
    /* what's taught now, in the child's own school year (Year 8 = syllabus part 2) */
    const now = new Set((ctx.order || []).filter(o => o.status === "now").map(o => o.idea));
    /* "extra": true topics (beyond what the coming test covers) start unticked */
    bank.topics.filter(t => !t.extra && (!bank.ideas || !t.idea || (now.has(t.idea) && (!t.part || String(t.part) === ownYear))))
      .forEach(t => selected.add(t.id));
  }

  const masteredIn = t => t.questions.filter(q => mastered(state.stats[q.id])).length;

  const started = Object.keys(state.stats || {}).length > 0;
  /* the school's report criteria for this term (Year 7, children who see the class's material) */
  const critTerms = ctx.crit && forYear(ctx.crit) && seesClassSheets() && (!view || view.year === "1") ? termsFor(ctx.crit, S.code) : [];
  const critPool = it => {
    const ids = new Set(lineIds(bank, it));
    return bank.topics.filter(classOK).flatMap(t => t.questions.filter(q => quick(q) && ids.has(q.id)).map(q => ({ ...q, topic: t })));
  };
  el.innerHTML = `<div data-setup>
    <div class="run-bar"><h2>${esc(S.title)}</h2><span class="muted">${esc(bank.unit)}</span></div>

    <div class="card go-card">
      <button class="primary go-btn" data-start>${started ? "Continue" : "Start"}</button>
      <p class="go-what" data-count></p>
      <p class="go-topics muted" data-go-topics></p>
    </div>

    ${critTerms.length ? criteriaCard(critTerms, { prefs, measure: it => measureRevision(bank, state, it),
      canPractise: it => critPool(it).length > 0 }) : ""}

    ${fixCards(bank, S, state, t => (!t.idea || t.prep) && shown(t))}

    <details class="setup-more" data-more${prefs.moreOpen ? " open" : ""}>
      <summary><span>Choose topics and how to practise</span><small class="muted" data-more-sum></small></summary>

    ${!bank.ideas && labelSets(bank).length ? `
    <div class="card setup-card">
      <h3>${S.labelTitle || "Name the parts"}</h3>
      <p class="muted" style="margin-top:calc(-1 * var(--sp-2));">${S.labelText || "Fill in every label on one diagram, then check them all."}</p>
      ${(() => {
        const card = ([title, sets]) => `
          ${title ? `<p class="section-group muted sci-label-idea">${esc(title)}</p>` : ""}
          <div class="sci-label-pick">
            ${sets.map(set => {
              const known = set.qs.filter(q => mastered(state.stats[q.id])).length;
              return `<a class="btn" href="${S.route}/label/${esc(set.file)}"><strong>${esc(set.title)}</strong>
                <span class="muted">${set.qs.length} ${set.noun} · ${known} known</span></a>`;
            }).join("")}
          </div>`;
        /* the big ideas being practised first; the rest folded away */
        const groups = labelGroups(bank);
        const chosen = new Set(bank.topics.filter(t => selected.has(t.id)).map(t => t.idea));
        const shown = bank.ideas ? groups.filter(g => g[2] == null || chosen.has(g[2])) : groups;
        const rest = groups.filter(g => !shown.includes(g));
        return shown.map(card).join("") + (rest.length ? `
          <details class="sci-label-more"${shown.length ? "" : " open"}>
            <summary>${shown.length ? "Other diagrams" : "All diagrams"} (${rest.reduce((n, g) => n + g[1].length, 0)})</summary>
            ${rest.map(card).join("")}
          </details>` : "");
      })()}
    </div>` : ""}

    <div class="card setup-card">
      <h3>1. Choose your topics</h3>
      <p class="muted" style="margin-top:calc(-1 * var(--sp-2));">Read the notes first, then practise. ${S.setupText || "Each topic has a diagram, key facts and key words."}</p>
      ${view ? `
      <div class="sci-filter">
        <div class="seg" role="radiogroup" aria-label="School year">${seg("year", "1", "Year 7", view.year)}${seg("year", "2", "Year 8", view.year)}</div>
        <div class="seg" role="radiogroup" aria-label="Science">${seg("sci", "all", "All", view.sci)}${SCIENCES.map(([k, l]) => seg("sci", k, l, view.sci)).join("")}</div>
      </div>` : ""}
      ${topicPicker(bank, S, selected, masteredIn, state, ctx.order, shown)}
      <p style="margin-bottom:0;">
        <button type="button" class="quiet" data-all>Select everything</button>
        ${bank.topics.some(t => t.sheet && shown(t)) ? `<button type="button" class="quiet" data-sheet>Just the class sheets</button>` : ""}
        <button type="button" class="quiet" data-none>Clear</button>
      </p>
    </div>

    <div class="card setup-card">
      <h3>2. How do you want to practise?</h3>
      <div class="seg-group">
        <span class="seg-label">Answer</span>
        <div class="seg" role="radiogroup">
          ${seg("style", "type", "Type it", prefs.style)}
          ${seg("style", "choose", "Pick from 4", prefs.style)}
        </div>
      </div>
      <div class="seg-group">
        <span class="seg-label">Mode</span>
        <div class="seg" role="radiogroup">
          ${seg("mode", "practise", "Practise", prefs.mode)}
          ${TEST_LENGTHS.map(n => seg("mode", `test-${n}`, `Test · ${n}`, prefs.mode)).join("")}
        </div>
      </div>
      <p class="muted" data-explain style="margin:var(--sp-3) 0 0;"></p>
    </div>

    </details>

    ${aboutHtml(bank)}
  </div>`;
  wireAbout(el, () => renderSetup(ctx));
  wireCriteria(el, critTerms, prefs, it => startRun(ctx, { pool: critPool(it), style: prefs.style || "type", test: 0 }));
  el.querySelector("[data-more]").addEventListener("toggle", e => { prefs.moreOpen = e.target.open; saveStore(); });

  ["style:type", "mode:practise"].forEach(d => {
    const [name, value] = d.split(":");
    if (!el.querySelector(`input[name="${name}"]:checked`)) el.querySelector(`input[name="${name}"][value="${value}"]`).checked = true;
  });
  const val = name => el.querySelector(`input[name="${name}"]:checked`)?.value;

  const pool = () => bank.topics.filter(t => selected.has(t.id) && shown(t)).flatMap(t => t.questions.filter(quick).map(q => ({ ...q, topic: t })));

  function refresh() {
    const qs = pool();
    const mode = val("mode");
    const n = mode.startsWith("test") ? Math.min(Number(mode.split("-")[1]), qs.length) : null;
    const chosen = bank.topics.filter(t => selected.has(t.id) && shown(t));
    el.querySelector("[data-count]").textContent = qs.length
      ? `${n ? `Test of ${n}` : "Practise"} · ${chosen.length} topic${chosen.length === 1 ? "" : "s"} · ${val("style") === "type" ? "type the answers" : "pick from 4"}`
      : "Choose at least one topic below to start.";
    const names = chosen.map(t => t.title);
    el.querySelector("[data-go-topics]").textContent = names.length
      ? names.slice(0, 3).join(" · ") + (names.length > 3 ? ` and ${names.length - 3} more` : "") : "";
    el.querySelector("[data-more-sum]").textContent = `${chosen.length} chosen · ${qs.length} questions`;
    el.querySelector("[data-start]").disabled = !qs.length;
    if (!qs.length) el.querySelector("[data-more]").open = true;
    const styleText = val("style") === "type" ? S.typeHint : "Pick the right answer from four.";
    const modeText = mode === "practise"
      ? "Practise: you see the answer after each question, and the ones you find hard come back more often."
      : "Test: no help until the end — then you see your score and every answer.";
    el.querySelector("[data-explain]").textContent = `${styleText} ${modeText}`;
    Object.assign(prefs, { topics: [...selected], style: val("style"), mode });
    saveStore();
  }

  el.querySelector("[data-setup]").addEventListener("change", e => {
    const t = e.target;
    if (view && t.name === "sci") {
      prefs.sci = t.value;
      saveStore();
      return renderSetup(ctx);
    }
    /* the same school year as the start screen's (and the nav shows it) */
    if (view && t.name === "year") {
      setYear(YEAR[t.value]);
      return window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
    if (t.dataset.topic) t.checked ? selected.add(t.dataset.topic) : selected.delete(t.dataset.topic);
    if (t.dataset.group) {
      el.querySelectorAll(`[data-topic][data-in~="${t.dataset.group}"]`).forEach(b => {
        b.checked = t.checked;
        t.checked ? selected.add(b.dataset.topic) : selected.delete(b.dataset.topic);
      });
    }
    syncGroups();
    refresh();
  });
  /* a group's box: ticked when all its topics are, half-ticked when some are */
  function syncGroups() {
    el.querySelectorAll("[data-group]").forEach(g => {
      const boxes = [...el.querySelectorAll(`[data-topic][data-in~="${g.dataset.group}"]`)];
      const on = boxes.filter(b => b.checked).length;
      g.checked = on === boxes.length && on > 0;
      g.indeterminate = on > 0 && on < boxes.length;
      const count = el.querySelector(`[data-count-of="${g.dataset.group}"]`);
      if (count) count.textContent = on ? `${on} chosen` : "";
    });
  }
  el.querySelector("[data-all]").addEventListener("click", () => {
    bank.topics.filter(shown).forEach(t => selected.add(t.id));
    el.querySelectorAll("[data-topic]").forEach(b => { b.checked = true; });
    syncGroups();
    refresh();
  });
  el.querySelector("[data-sheet]")?.addEventListener("click", () => {
    selected = new Set(bank.topics.filter(t => t.sheet && shown(t)).map(t => t.id));
    el.querySelectorAll("[data-topic]").forEach(b => { b.checked = selected.has(b.dataset.topic); });
    syncGroups();
    refresh();
  });
  el.querySelector("[data-none]").addEventListener("click", () => {
    bank.topics.filter(shown).forEach(t => selected.delete(t.id));
    el.querySelectorAll("[data-topic]").forEach(b => { b.checked = false; });
    syncGroups();
    refresh();
  });
  syncGroups();
  el.querySelectorAll("[data-fix]").forEach(b => b.addEventListener("click", () => {
    const t = topicById(bank, b.dataset.fix);
    startRun(ctx, { pool: cardPool(bank, t), style: prefs.style || "type", test: 0 });
  }));
  el.querySelectorAll("[data-prep-test]").forEach(b => b.addEventListener("click", () => {
    const t = topicById(bank, b.dataset.prepTest);
    const kind = b.dataset.kind;
    const c = (t.challenges || []).find(x => `c${x.n}` === kind);
    const qs = c ? challengeQuick(bank, t, c) : kind === "every" ? cardPool(bank, t) : ownQuick(t);
    const quiz = c && c.n === 6;   /* the printed quiz: in order, pick from the printed choices */
    const test = prefs.prepMode === "test";
    startRun(ctx, { pool: qs, style: quiz ? "choose" : prefs.style || "type", test: test ? qs.length : 0, ordered: quiz && test });
  }));
  el.querySelectorAll('input[name="prepmode"]').forEach(r => r.addEventListener("change", () => {
    prefs.prepMode = r.value;
    saveStore();
    el.querySelectorAll("[data-prepmode-hint]").forEach(h => { h.textContent = r.value === "test"
      ? "Test: no right or wrong until the end — then your score and every answer. (Quick questions only: written answers are always marked straight away.)"
      : "Practise: see right (green) or wrong (red) after each answer, with why. (Quick questions only: written answers are always marked straight away.)"; });
  }));
  el.querySelector("[data-start]").addEventListener("click", () => {
    const qs = pool();
    if (!qs.length) return;
    const mode = val("mode");
    startRun(ctx, { pool: qs, style: val("style"), test: mode.startsWith("test") ? Math.min(Number(mode.split("-")[1]), qs.length) : 0 });
  });
  refresh();
}
