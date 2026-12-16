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
  title: "Geography revision", noun: "geography", mode: "geography", paperId: "geography",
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
  setupText: "Hinduism: each topic has key facts and key words; the gods' pictures show their symbols. Longer answers are marked like the test."
};
export const HISTORY = {
  code: "history", label: "History", subject: "history", theme: "history",
  route: "#/secondary/history", base: "data/content/secondary/history",
  title: "History revision", noun: "history", mode: "history", paperId: "history", aiLevel: "ks3-history",
  typeHint: "Type your answers — spelling slips are forgiven, but you'll see the proper spelling. Dates like 14 October 1066 or 1066.",
  setupText: "Norman England and the Medieval Church: each topic has key facts, key words and pictures. Longer answers are marked like the test."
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

/* Diagrams are inlined so they use the page font and can be switched
   between names and letters. Cached as text; each subject keeps its
   drawings in a folder next to its question file (S.base). */
const figures = {};
function loadFigure(file, base) {
  const url = `${base}/${file}.svg`;
  if (!figures[url]) {
    figures[url] = fetch(url, { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(`${file}.svg: HTTP ${r.status}`); return r.text(); })
      .catch(err => { delete figures[url]; throw err; });
  }
  return figures[url];
}

/* Put a diagram into `host`. quiz: letters instead of names, shuffled so
   the letters can't be learnt; ask: the label key to highlight.
   Returns the letter of the asked part (or null). */
async function mountFigure(host, file, { base, quiz = false, ask = null, reveal = false } = {}) {
  let text;
  try { text = await loadFigure(file, base); } catch { host.innerHTML = `<p class="muted">The diagram couldn't load.</p>`; return null; }
  host.innerHTML = text;
  const svgEl = host.querySelector("svg");
  if (!svgEl) return null;
  svgEl.removeAttribute("width"); svgEl.removeAttribute("height");
  const labels = [...svgEl.querySelectorAll(".lbl")];
  const letters = quiz ? shuffle(labels.map((_, i) => String.fromCharCode(65 + i))) : labels.map((_, i) => String.fromCharCode(65 + i));
  let asked = null;
  labels.forEach((g, i) => {
    const t = g.querySelector(".letter text");
    if (t) t.textContent = letters[i];
    if (ask && g.dataset.part === ask) { g.classList.add("ask"); asked = letters[i]; }
  });
  if (quiz) svgEl.classList.add("quiz");
  if (reveal) {
    /* self-test on the notes page: tap a letter to see its name */
    labels.forEach(g => g.addEventListener("click", () => g.classList.toggle("reveal")));
  }
  fitView(svgEl);
  return asked;
}

/* Crop the viewBox to what is drawn (hidden names don't count), so a
   letters-only diagram fills a phone screen instead of shrinking. */
function fitView(svgEl) {
  if (!svgEl.dataset.box) svgEl.dataset.box = svgEl.getAttribute("viewBox");
  svgEl.setAttribute("viewBox", svgEl.dataset.box);
  let b;
  try { b = svgEl.getBBox(); } catch { return; }
  if (!b || !b.width || !b.height) return;
  const pad = 6;
  svgEl.setAttribute("viewBox", `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`);
}

/* Phones: names on the drawing would be too small to read, so the
   diagram shows letters and a key underneath gives the names. */
const NARROW = 520;

/* **bold** in facts → <strong> (everything else escaped). */
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/* Class-sheet topics have no number; the rest are "N. Title". */
const topicLabel = t => (t.sheet || t.idea ? t.title : `${t.number}. ${t.title}`);
const YEAR = { 1: "Year 7", 2: "Year 8" };
/* science.json ideas[].science; an idea without one (Working scientifically) shows under every filter */
const SCIENCES = [["biology", "Biology"], ["chemistry", "Chemistry"], ["physics", "Physics"]];

const mastered = stat => (stat?.mastery || 0) >= 0.8;

/* =========================
   Entry
========================= */

export const renderScience = (el, params) => renderRevision(el, params, SCIENCE);
export const renderMaths = (el, params) => renderRevision(el, params, MATHS);
export const renderGeography = (el, params) => renderRevision(el, params, GEOGRAPHY);
export const renderRS = (el, params) => renderRevision(el, params, RS);
export const renderHistory = (el, params) => renderRevision(el, params, HISTORY);

/* Class material (sheet/test/checkpoint topics: `sheet: true`) belongs to a class (`topic.class`,
   default the first one — Finn's). Its members (Grown-ups → Classes, core/classes.js) see it;
   a child can also tick "I'm in that class" at the bottom of each subject page (settings.classSheets,
   which wins either way). Everyone else gets the syllabus topics. */
export const seesClassSheets = (t = null) => {
  const own = getStore().settings.classSheets;
  if (typeof own === "boolean") return own;
  return inClass(getProfile()?.id, classOf(t));
};
const classOK = t => !t.sheet || seesClassSheets(t);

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
  let bank;
  try {
    [bank] = await Promise.all([loadRevision(S), loadClasses()]);
  } catch (err) {
    el.innerHTML = `<div class="card"><p>The ${S.noun} questions couldn't load. Check your connection and refresh.</p>
      <p class="muted">${esc(err.message)}</p></div>`;
    return;
  }
  const ctx = { el, bank, S, order: bank.ideas ? await loadIdeaOrder(bank) : null };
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

const topicById = (bank, id) => bank.topics.find(t => t.id === id);
const quick = q => q.type !== "explain";
const explainQs = bank => bank.topics.flatMap(t => t.questions.filter(q => q.type === "explain").map(q => ({ ...q, topic: t })));
const stateOf = S => vocabState(S.code);
const judgeOf = S => S.judge || judgeTyped;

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

function renderSetup(ctx) {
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
    const fresh = bank.topics.filter(t => t.added && t.added > (prefs.addedSeen || "") && !t.extra && shown(t));
    fresh.forEach(t => selected.add(t.id));
    if (fresh.length) { prefs.addedSeen = fresh.map(t => t.added).sort().pop(); prefs.topics = [...selected]; saveStore(); }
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
  el.innerHTML = `<div data-setup>
    <div class="run-bar"><h2>${esc(S.title)}</h2><span class="muted">${esc(bank.unit)}</span></div>

    <div class="card go-card">
      <button class="primary go-btn" data-start>${started ? "Continue" : "Start"}</button>
      <p class="go-what" data-count></p>
      <p class="go-topics muted" data-go-topics></p>
    </div>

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
function labelGroups(bank) {
  const sets = labelSets(bank);
  if (!bank.ideas) return [["", sets]];
  const groups = bank.ideas.map(i => [i.title, sets.filter(x => x.topic.idea === i.id), i.id]);
  const rest = sets.filter(x => !bank.ideas.some(i => i.id === x.topic.idea));
  return [...(rest.length ? [["", rest]] : []), ...groups].filter(([, list]) => list.length);
}

function labelSets(bank) {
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

async function renderLabel(ctx, file) {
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

/* =========================
   Marking a typed answer
========================= */

/* "the femur" → "femur"; "×400" → "400" */
function canon(s) {
  return normaliseText(s).replace(/^(the|a|an|it is|its|it's) /, "").replace(/\s+/g, " ").trim();
}

const everydayTip = q => `That's the everyday name — in the assessment you need the scientific name: “${q.answer}”.`;
const EVERYDAY_ASK = "That's the everyday name. In the assessment you need the <strong>scientific name</strong> — have another go.";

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
function judgeTyped(q, answer) {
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

/* =========================
   Running
========================= */

function startRun(ctx, cfg) {
  const { el, S } = ctx;
  const stats = stateOf(S).stats;
  const fresh = new Map();
  const statFor = q => {
    if (stats[q.id]) return stats[q.id];
    if (!fresh.has(q.id)) fresh.set(q.id, newStat(q.id));
    return fresh.get(q.id);
  };
  const keep = q => { const s = statFor(q); stats[q.id] = s; return s; };

  /* what a grown-up needs to check a question the child flagged or overruled */
  const report = r => {
    const { q } = r;
    const given = r.answer === "" || r.answer == null ? "" : String(r.answer);
    const prompt = q.stem.replace("{L}", r.letter || "?");
    return {
      right: !!r.ok,
      bank: S.code, qid: q.id, area: S.theme, prompt: prompt.slice(0, 100), answer: given,
      snapshot: {
        where: S.title, topic: q.topic.title, mode: `${cfg.test ? "test" : "practise"}, ${q.type === "short" && cfg.style === "type" ? "typed" : "picked"}`,
        prompt, type: q.type, correct: answerText(q), accept: q.accept || [], choices: q.choices || [],
        explain: q.explain || "", image: q.image ? `${S.base}/${q.image}` : "", part: q.part || "", letter: r.letter || "",
        svg: typeof q.svg === "string" && q.svg.length < 60000 ? q.svg : "", given, gen: q.gen || ""
      }
    };
  };

  const run = {
    results: [],            // { q, answer, ok, near, tip, letter, marking }
    queue: cfg.test ? (cfg.ordered ? cfg.pool.slice(0, cfg.test) : pickN(cfg.pool, cfg.test)) : null,
    current: null, lastId: null, committed: false, startedAt: Date.now(),
    roundStart: 0, round: 1, knownBefore: null
  };
  const knownNow = () => new Set(cfg.pool.filter(q => mastered(stats[q.id])).map(q => q.id));
  run.knownBefore = knownNow();

  el.innerHTML = `
    ${runTopHtml(cfg.test)}
    <div class="paper-sheet vocab-card sci-card" data-subject="${S.theme}">
      <p class="vocab-context muted" data-context></p>
      <div class="sci-figure-host sci-quiz-figure hidden" data-figure></div>
      <div class="sci-prompt" data-prompt></div>
      <div data-answer></div>
      <div class="vocab-feedback" data-feedback aria-live="polite"></div>
    </div>
    <div data-summary></div>`;
  const $ = s => el.querySelector(s);

  const onLeave = () => commit();
  window.addEventListener("hashchange", onLeave, { once: true });
  window.addEventListener("pagehide", onLeave, { once: true });

  function progress() {
    setRunProgress(el, { test: cfg.test, results: run.results, roundStart: run.roundStart });
  }

  /* practise comes in rounds of ROUND: after the last one, the round-end screen instead of the next question */
  function nextOrRoundEnd() {
    if (!cfg.test && run.results.length - run.roundStart >= ROUND) return showRoundEnd();
    ask();
  }

  function showRoundEnd() {
    run.current = null;
    const mine = run.results.slice(run.roundStart);
    const now = knownNow();
    const gained = [...now].filter(id => !run.knownBefore.has(id)).length;
    const missed = [...new Map(mine.filter(r => !r.ok).map(r => [r.q.id, r])).values()];
    $(".sci-card").classList.add("hidden");
    hideRunTop(el);
    $("[data-summary]").innerHTML = roundEndHtml({
      round: run.round, right: mine.filter(r => r.ok).length, total: mine.length, gained, best: bestStreak(mine),
      rows: missed.map(r => ({ prompt: r.q.stem.replace("{L}", r.letter || "?"), answer: answerText(r.q) }))
    });
    $("[data-round-more]").focus();
    $("[data-round-more]").addEventListener("click", () => {
      run.round++;
      run.roundStart = run.results.length;
      run.knownBefore = now;
      $("[data-summary]").innerHTML = "";
      $(".sci-card").classList.remove("hidden");
      showRunTop(el);
      ask();
    });
    $("[data-round-done]").addEventListener("click", goHome);
  }

  function nextQuestion() {
    if (cfg.test) return run.queue[run.results.length] || null;
    let candidates = cfg.pool;
    if (candidates.length > 1) candidates = candidates.filter(q => q.id !== run.lastId);
    const picked = weightedPick(candidates.map(statFor));
    return candidates.find(q => statFor(q) === picked);
  }

  async function ask() {
    const next = nextQuestion();
    if (!next) return showTestReview();
    const q = S.expand ? S.expand(next) : next;
    run.current = q;
    run.lastId = q.id;
    progress();
    $("[data-context]").textContent = topicLabel(q.topic);
    $("[data-feedback]").innerHTML = "";
    $("[data-answer]").innerHTML = "";
    const fig = $("[data-figure]");
    let letter = null;
    if (q.image) {
      fig.classList.remove("hidden");
      letter = await mountFigure(fig, q.image, { base: S.base, quiz: true, ask: q.part });
      if (run.current !== q) return;
    } else if (q.svg) {
      /* a generated map (gen/geog.js) */
      fig.classList.remove("hidden");
      fig.innerHTML = q.svg;
    } else {
      fig.classList.add("hidden");
      fig.innerHTML = "";
    }
    q._letter = letter;
    $("[data-prompt]").innerHTML = esc(q.stem.replace("{L}", letter || "?"));
    if (q.type === "tf") renderTrueFalse(q);
    else if (q.type === "mcq" || cfg.style === "choose") renderChoices(q);
    else renderTyping(q);
  }

  function renderTyping(q) {
    $("[data-answer]").innerHTML = `
      <div class="answer-line vocab-input">
        <input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer">
      </div>
      <div class="vocab-actions">
        <button class="primary" data-check>Check</button>
        ${cfg.test ? "" : `<button type="button" class="quiet" data-dontknow>I don't know</button>`}
      </div>`;
    const input = $("[data-answer] input");
    input.focus();
    let asked = false;
    const submit = answer => {
      if (run.current !== q) return;
      const res = judgeOf(S)(q, answer);
      if ((res.everyday || res.again) && !asked) {
        asked = true;
        $("[data-feedback]").innerHTML = `<div class="mark-note partial"><strong>Nearly — “${esc(answer.trim())}”</strong>
          <p style="margin:var(--sp-1) 0 0;">${res.everyday ? EVERYDAY_ASK : `${esc(res.tip)} Have another go.`}</p></div>`;
        if (res.everyday) input.value = "";       // a form slip (algebra) keeps what they typed to change
        input.focus();
        return;
      }
      $("[data-feedback]").innerHTML = "";
      input.disabled = true;
      $("[data-answer]").querySelectorAll("button").forEach(b => { b.disabled = true; });
      answered(q, answer, res);
    };
    $("[data-check]").addEventListener("click", () => input.value.trim() && submit(input.value));
    $("[data-dontknow]")?.addEventListener("click", () => submit(""));
    input.addEventListener("keydown", e => { if (e.key === "Enter" && input.value.trim()) { e.preventDefault(); submit(input.value); } });
  }

  function renderChoices(q) {
    const options = shuffle([q.answer, ...q.choices]);
    $("[data-answer]").innerHTML = `
      <div class="choice-grid">
        ${options.map((o, i) => `<button type="button" class="choice-btn" data-opt="${i}">${esc(o)}</button>`).join("")}
      </div>`;
    $("[data-answer]").querySelectorAll("[data-opt]").forEach(b => b.addEventListener("click", () => {
      if (run.current !== q) return;
      const picked = options[Number(b.dataset.opt)];
      const ok = picked === q.answer;
      $("[data-answer]").querySelectorAll("[data-opt]").forEach(x => {
        x.disabled = true;
        if (!cfg.test) {
          if (options[Number(x.dataset.opt)] === q.answer) x.classList.add("is-correct");
          else if (x === b) x.classList.add("is-wrong");
        } else if (x === b) x.classList.add("picked");
      });
      answered(q, picked, { ok });
    }));
  }

  function renderTrueFalse(q) {
    $("[data-answer]").innerHTML = `
      <div class="choice-grid tf-grid">
        <button type="button" class="choice-btn" data-tf="true">True</button>
        <button type="button" class="choice-btn" data-tf="false">False</button>
      </div>`;
    $("[data-answer]").querySelectorAll("[data-tf]").forEach(b => b.addEventListener("click", () => {
      if (run.current !== q) return;
      const picked = b.dataset.tf === "true";
      const ok = picked === q.answer;
      $("[data-answer]").querySelectorAll("[data-tf]").forEach(x => {
        x.disabled = true;
        if (!cfg.test) {
          if ((x.dataset.tf === "true") === q.answer) x.classList.add("is-correct");
          else if (x === b) x.classList.add("is-wrong");
        } else if (x === b) x.classList.add("picked");
      });
      answered(q, picked ? "True" : "False", { ok });
    }));
  }

  function answered(q, answer, r) {
    const result = { q, answer, ok: r.ok, near: r.near, tip: r.tip, everyday: r.everyday, letter: q._letter, marking: "auto" };
    run.results.push(result);
    progress();
    if (cfg.test) { setTimeout(ask, q.type === "short" && cfg.style === "type" ? 0 : 350); return; }
    applyResult(keep(q), r.ok);
    saveStore();
    showFeedback(result);
  }

  const answerText = q => (q.type === "tf" ? (q.answer ? "True" : "False") : q.answer);

  function showFeedback(result) {
    const { q } = result;
    const cls = result.ok ? "correct" : "wrong";
    const head = result.ok ? (result.near ? "Right — nearly spelt right!" : "Correct!") : result.everyday ? "Use the scientific name." : result.answer ? "Not quite." : "Here's the answer.";
    $("[data-feedback]").innerHTML = `
      <div class="mark-note ${cls}">
        <strong>${head}</strong>
        ${result.ok && !result.near ? "" : `<p style="margin:var(--sp-1) 0 0;"><span class="vocab-answer">${esc(answerText(q))}</span></p>`}
        ${result.everyday ? `<p style="margin:var(--sp-1) 0 0;">“${esc(String(result.answer).trim())}” is the everyday name — it won't get the mark in the assessment.</p>` : ""}
        ${!result.ok && !result.everyday && result.tip ? `<p style="margin:var(--sp-1) 0 0;"><strong>${esc(result.tip)}</strong></p>` : ""}
        ${q.explain ? `<p style="margin:var(--sp-1) 0 0;">${esc(q.explain)}</p>` : ""}
      </div>
      <div class="vocab-actions">
        <button class="primary" data-next>Next</button>
        ${!result.ok && !result.asked && !result.everyday && result.answer && q.type === "short" && cfg.style === "type" ? `<button type="button" class="quiet" data-overrule>I was right</button>` : ""}
        <a class="btn quiet" href="${S.route}/learn/${q.topic.id}">Read the notes</a>
      </div>
      ${result.asked ? `<p class="muted flag-note">Sent to a grown-up to check. If you were right, it counts as right after they've checked it (Tell us → My messages).</p>` : ""}
      <div class="flag-line">${flagHtml()}</div>`;
    const next = $("[data-next]");
    next.focus();
    next.addEventListener("click", nextOrRoundEnd);
    $("[data-overrule]")?.addEventListener("click", () => { overrule(result); showFeedback(result); });
    wireFlags($("[data-feedback]"), () => report(result));
  }

  /* "I was right": goes to a grown-up (Grown-ups → Messages). The answer stays wrong —
     score, stats, leaderboard — until they approve it; then core/tickets.js applyCredits()
     counts it right in the stats on this device. */
  function overrule(result) {
    if (result.asked) return;
    result.asked = true;
    reportOverrule(report(result), { store: S.code, key: result.q.id });
  }

  function showTestReview() {
    run.current = null;
    $(".sci-card").classList.add("hidden");
    hideRunTop(el);
    const draw = () => {
      const right = run.results.filter(r => r.ok).length;
      $("[data-summary]").innerHTML = `
        <div class="card">
          <p class="muted" style="margin:0;">Your score</p>
          <div class="result-score">${right} / ${run.results.length}</div>
          <p class="muted">${verdict(right, run.results.length)}</p>
          <table class="word-list review sci-review">
            <tbody>
              ${run.results.map((r, i) => `
                <tr class="${r.ok ? "is-correct" : "is-wrong"}">
                  <td class="mark">${r.ok ? "✓" : "✗"}</td>
                  <td>
                    <div>${esc(r.q.stem.replace("{L}", r.letter || "?"))}${r.q.image ? ` <span class="muted">(diagram)</span>` : r.q.svg ? ` <span class="muted">(map)</span>` : ""}</div>
                    <div class="sci-review-answers">
                      ${r.ok ? `<span>${r.answer !== "" && r.answer != null ? esc(String(r.answer)) : ""}</span>`
                        : `<span class="muted">You:</span> ${r.answer !== "" && r.answer != null ? `<s>${esc(String(r.answer))}</s>` : `<span class="muted">—</span>`}
                           · <span class="muted">Answer:</span> <strong>${esc(answerText(r.q))}</strong>
                           ${r.everyday ? `<div class="muted">That's the everyday name — use the scientific name.</div>` : ""}`}
                    </div>
                    ${!r.ok && !r.everyday && r.answer && r.q.type === "short" && cfg.style === "type" ? (r.asked ? `<span class="muted">Sent to a grown-up to check</span>` : `<button type="button" class="quiet" data-overrule="${i}">I was right</button>`) : ""}
                    ${flagHtml(i, "⚑")}
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
          <p style="margin-bottom:0;">
            <button class="primary" data-again>Practise the ones I missed</button>
            <button type="button" data-home>Done</button>
          </p>
        </div>`;
      $("[data-summary]").querySelectorAll("[data-overrule]").forEach(b => b.addEventListener("click", () => {
        overrule(run.results[Number(b.dataset.overrule)]); draw();
      }));
      wireFlags($("[data-summary]"), i => report(run.results[Number(i)]));
      $("[data-home]").addEventListener("click", goHome);
      const missed = run.results.filter(r => !r.ok).map(r => r.q);
      const again = $("[data-again]");
      if (!missed.length) again.classList.add("hidden");
      again.addEventListener("click", () => { commit(); startRun(ctx, { ...cfg, pool: missed, test: 0 }); });
    };
    draw();
  }

  function verdict(right, total) {
    const p = total ? right / total : 0;
    if (p === 1) return "Every one right — brilliant!";
    if (p >= 0.8) return "Really strong. Read the notes for the ones you missed, then try again.";
    if (p >= 0.5) return "Good effort. Practise the missed questions and test yourself again.";
    return "These need more work — read the notes, use Practise mode, then test again.";
  }

  function commit() {
    if (run.committed || !run.results.length) return;
    run.committed = true;
    window.removeEventListener("hashchange", onLeave);
    window.removeEventListener("pagehide", onLeave);
    if (cfg.test) run.results.forEach(r => applyResult(keep(r.q), r.ok));
    recordAttempt({
      mode: cfg.test ? `${S.mode}-test` : `${S.mode}-practise`,
      paperId: S.paperId, style: cfg.style,
      seconds: Math.round((Date.now() - run.startedAt) / 1000),
      items: run.results.map(r => ({
        qid: r.q.id, domain: r.q.topic.title, subject: S.subject,
        marks: 1, earned: r.ok ? 1 : 0, marking: r.marking,
        ...(r.asked ? { asked: true } : {})                        // "I was right" sent: still wrong until a grown-up approves
      }))
    });
  }

  function goHome() {
    commit();
    const home = S.route;
    if (location.hash === home) renderSetup(ctx);
    else location.hash = home;
  }

  $("[data-finish]").addEventListener("click", () => {
    if (cfg.test) {
      run.queue = run.queue.slice(0, run.results.length);
      if (!run.results.length) { goHome(); return; }
      showTestReview();
      return;
    }
    commit();
    showPractiseSummary();
  });

  function showPractiseSummary() {
    run.current = null;
    $(".sci-card").classList.add("hidden");
    hideRunTop(el);
    const right = run.results.filter(r => r.ok).length;
    const missed = [...new Map(run.results.filter(r => !r.ok).map(r => [r.q.id, r])).values()];
    $("[data-summary]").innerHTML = `
      <div class="card">
        <p class="muted" style="margin:0;">This session</p>
        <div class="result-score">${right} / ${run.results.length}</div>
        ${missed.length ? `
          <p>Questions to keep working on:</p>
          <table class="word-list"><tbody>
            ${missed.map(r => `<tr><td>${esc(r.q.stem.replace("{L}", r.letter || "?"))}</td><td lang="en">${esc(answerText(r.q))}</td></tr>`).join("")}
          </tbody></table>` : `<p>No mistakes this time — well done!</p>`}
        <p style="margin-bottom:0;"><button class="primary" data-home>Back to the topics</button></p>
      </div>`;
    $("[data-home]").addEventListener("click", goHome);
  }

  ask();
}

/* =========================
   Fix my test + Longer answers (cards on the setup page)
========================= */

/* Links the teacher gave for this test or checkpoint (BBC Bitesize …),
   kept with it so each milestone has its own list. Only https links. */
function linkList(t) {
  const links = (t.links || []).filter(l => /^https:\/\//.test(l.url));
  return links.length ? `
    <div class="sci-links"><p class="sci-links-head">Watch and read <span class="muted">(from your teacher, opens BBC)</span></p>
      <ul>${links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a>${l.note ? ` <span class="muted">· ${esc(l.note)}</span>` : ""}</li>`).join("")}</ul>
    </div>` : "";
}

/* A test's mix-ups (fix), or a coming checkpoint (prep) with the
   topics it "covers" mixed in: quick questions, each with its topic. */
function cardPool(bank, t) {
  return [t, ...(t.covers || []).map(id => topicById(bank, id)).filter(Boolean)]
    .flatMap(x => x.questions.filter(quick).map(q => ({ ...q, topic: x })));
}

/* A checkpoint's own questions as a test. With "challenges" (the history booklet),
   one row per challenge: a quick test of its questions (plus the quick questions of
   any "also" topics) and its written answers. The final quiz runs in printed order. */
const ownQuick = t => t.questions.filter(quick).map(q => ({ ...q, topic: t }));
function challengeQuick(bank, t, c) {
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

function fixCards(bank, S, state, which = () => true) {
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
function aboutHtml(bank) {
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
function wireAbout(el, redraw) {
  el.querySelector("[data-class-sheets]")?.addEventListener("change", e => {
    getStore().settings.classSheets = e.target.checked;
    saveStore();
    redraw();
  });
}

/* =========================
   Longer answers: one "explain" question at a time, marked out of its marks
========================= */

async function renderExplain(ctx, qid, onlyTopic = null, onlyChallenge = null) {
  const { el, bank, S } = ctx;
  /* "t-<topicId>": just that topic's questions (the booklet card's "Longer answers") */
  const only = onlyTopic ? topicById(bank, onlyTopic) : null;
  /* a checkpoint's list = its own questions (by booklet section), then the big
     "explain" questions of every topic it covers */
  const chal = only && onlyChallenge ? (only.challenges || []).find(c => c.n === onlyChallenge) : null;
  const all = chal
    ? explainQs(bank).filter(x => x.topic.id === only.id && x.challenge === chal.n)
    : only
    ? [...explainQs(bank).filter(x => x.topic.id === only.id),
      ...(only.covers || []).flatMap(id => explainQs(bank).filter(x => x.topic.id === id))
        .map(x => ({ ...x, group: `More practice: ${topicLabel(x.topic)}` }))]
    : explainQs(bank).filter(x => classOK(x.topic));
  const listUrl = `${S.route}/explain${only ? `/t-${only.id}` : ""}${chal ? `/c${chal.n}` : ""}`;
  const state = stateOf(S);
  const best = state.explain || (state.explain = {});
  const q = all.find(x => x.id === qid);
  if (!q) {
    const total = all.reduce((n, x) => n + x.marks, 0);
    const got = all.reduce((n, x) => n + (best[x.id]?.best || 0), 0);
    el.innerHTML = `
      <header class="notes-head"><a class="notes-back" href="${S.route}">‹ ${esc(S.title.replace(/ revision$/, ""))}</a>
        <h1 class="sd-title">${chal ? `Challenge ${chal.n}: ${esc(chal.title)}` : "Longer answers"}${only && !chal ? ` <span class="muted" style="font-weight:400;">· ${esc(only.title)}</span>` : ""}</h1></header>
      <div class="card">
        <p style="margin-top:0;">Describe and explain questions, marked like a test: one mark for each point the mark scheme wants.
          <strong>Count the marks</strong> — 2 marks means two points.</p>
        <p class="muted">${getStore().settings.proxyToken ? "Your answer is marked by AI, with tips on what to add." : "You'll mark your answer yourself with the mark scheme (AI marking needs the shared key in Grown-ups)."}
          Best marks so far: <strong>${got} / ${total}</strong>.</p>
        <table class="word-list sci-explain-list"><tbody>
          ${all.map((x, i) => `
            ${only && x.group && x.group !== all[i - 1]?.group ? `<tr><th colspan="2" style="text-align:left;padding-top:var(--sp-3);">${esc(x.group)}</th></tr>` : ""}
            <tr><td><a href="${listUrl}/${x.id}">${esc(x.stem)}</a>${only && x.topic.id === only.id ? "" : `<br><span class="muted">${esc(topicLabel(x.topic))}</span>`}</td>
              <td class="sci-explain-marks">${best[x.id] ? `<strong>${best[x.id].best}</strong> / ${x.marks}` : `<span class="muted">${x.marks} mark${x.marks === 1 ? "" : "s"}</span>`}</td></tr>`).join("")}
        </tbody></table>
      </div>`;
    return;
  }

  const i = all.indexOf(q);
  const next = all[(i + 1) % all.length];
  const startedAt = Date.now();
  el.innerHTML = `
    <div class="run-bar">
      <h2>Longer answer <span class="muted" style="font-weight:400;">· ${i + 1} of ${all.length}</span></h2>
      <a class="btn quiet" href="${listUrl}">All questions</a>
    </div>
    <div class="paper-sheet sci-card" data-subject="${S.theme}">
      <p class="vocab-context muted">${esc(q.group || topicLabel(q.topic))}</p>
      <div class="sci-prompt">${esc(q.stem)} <span class="muted sci-marks">(${q.marks} mark${q.marks === 1 ? "" : "s"})</span></div>
      ${q.tip ? `<p class="muted" style="margin-top:0;">${esc(q.tip)}</p>` : ""}
      ${q.image ? `<div class="sci-figure-host" data-figure></div>` : ""}
      <div class="answer-line"><textarea rows="${Math.max(3, q.marks + 1)}" data-answer aria-label="Your answer" spellcheck="true"></textarea></div>
      <div class="vocab-actions"><button class="primary" data-mark>Mark my answer</button></div>
      <div data-result aria-live="polite"></div>
    </div>`;
  const box = el.querySelector("[data-result]");
  const input = el.querySelector("[data-answer]");
  /* a source question shows its source (the original picture) */
  if (q.image) mountFigure(el.querySelector("[data-figure]"), q.image, { base: S.base });
  input.focus();

  const lock = childLock();     // AI marking takes a while: the mark goes to the child who wrote the answer
  const done = (earned, marking, feedback, matched) => {
    const prev = best[q.id];
    best[q.id] = { best: Math.max(prev?.best || 0, earned), last: earned, ts: Date.now() };
    const stats = state.stats;
    const stat = stats[q.id] || (stats[q.id] = newStat(q.id));
    applyResult(stat, earned >= Math.ceil(q.marks * 0.75));
    if (lock.ok()) saveStore(); else lock.save();
    recordAttempt({
      mode: `${S.mode}-explain`, paperId: S.paperId, seconds: Math.round((Date.now() - startedAt) / 1000),
      items: [{ qid: q.id, domain: q.topic.title, subject: S.subject, marks: q.marks, earned, marking }]
    }, lock);
    if (!lock.ok() || !box.isConnected) return;   // left the page (or another child took over): saved, nothing to show
    const points = q.markScheme.acceptablePoints.map(p => p.point);
    const hit = pt => matched && matched.some(m => { const a = canon(m), b = canon(pt); return a && b && (a.includes(b.slice(0, 24)) || b.includes(a.slice(0, 24))); });
    const cls = earned === q.marks ? "correct" : earned ? "partial" : "wrong";
    box.innerHTML = `
      <div class="mark-note ${cls}">
        <strong>${earned} / ${q.marks} mark${q.marks === 1 ? "" : "s"}</strong>${prev && earned > prev.best ? " — your best yet!" : ""}
        ${feedback ? `<p style="margin:var(--sp-1) 0 0;">${esc(feedback)}</p>` : ""}
      </div>
      <h4 style="margin-bottom:var(--sp-1);">The mark scheme</h4>
      <ul class="sci-scheme">${points.map(pt => `<li class="${matched ? (hit(pt) ? "hit" : "miss") : ""}">${esc(pt)}</li>`).join("")}</ul>
      <p class="muted" style="margin:0;">${esc(Object.entries(q.markScheme.award).map(([m, r]) => `${m} mark${m === "1" ? "" : "s"}: ${r}`).join(" · "))}</p>
      <details class="sci-model"><summary>Show a model answer</summary><p>${esc(q.markScheme.modelAnswer)}</p></details>
      <div class="vocab-actions">
        <button class="primary" data-again>Try again</button>
        <a class="btn" href="${listUrl}/${next.id}">Next question</a>
        <a class="btn quiet" href="${S.route}/learn/${q.topic.id}">Read the notes</a>
      </div>`;
    box.querySelector("[data-again]").addEventListener("click", () => renderExplain(ctx, q.id, onlyTopic));
  };

  el.querySelector("[data-mark]").addEventListener("click", async () => {
    const answer = input.value.trim();
    if (!answer) { input.focus(); return; }
    const btn = el.querySelector("[data-mark]");
    btn.disabled = true;
    input.readOnly = true;
    if (getStore().settings.proxyToken) {
      btn.textContent = "Marking…";
      try {
        const r = await markAI(q, answer, null, { level: S.aiLevel || "ks3" });
        btn.remove();
        return done(r.earned, "ai", r.feedback, r.matchedPoints);
      } catch { /* fall through to self-marking */ }
    }
    btn.remove();
    box.innerHTML = `<div class="paper-q-result"></div>`;
    renderSelfMark(q, box, ({ earned }) => done(earned, "self", "", null));
  });
}

/* =========================
   Topic picker: class sheets and tests first, then (science) one
   fold per big idea → Year 7 / Year 8 → syllabus topic → our topics.
   Subjects without "ideas" (maths, geography) keep the flat list.
========================= */

function topicPicker(bank, S, selected, masteredIn, state, order, shown = () => true) {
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
        <span>${t.sheet || t.idea ? esc(t.title) : `<strong>${t.number}.</strong> ${esc(t.title)}`}</span>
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
