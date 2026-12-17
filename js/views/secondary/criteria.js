/* "What your teachers look for": the school's report criteria for the term (data/content/secondary/criteria.json,
   our wording of the descriptors the school publishes for each report), one card on each subject page.
   Each line is measured from the child's own answers (measureLine, as the booklet's final check):
   green ≥ 80 % right, amber 50–79, red < 50, grey = not enough answers yet; a line with nothing to
   practise is "not in Study Den yet". Coming terms fold out underneath, so the child (and a grown-up
   planning what to build) can see what's next. Only for the year the criteria are for (Year 7), and
   only for children who see their class's material (seesClassSheets — the criteria are that school's). */

import { esc } from "../../core/utils.js";
import { currentYear, saveStore } from "../../core/store.js";
import { measureLine } from "./booklet.js";

let cache = null;
export function loadCriteria() {
  if (!cache) cache = fetch("data/content/secondary/criteria.json", { cache: "no-cache" })
    .then(r => (r.ok ? r.json() : null)).catch(() => null);
  return cache;
}

/* Autumn = Sept–Dec, Spring = Jan to the Easter holidays (taken as 14 April), Summer after. */
export function termNow(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m >= 9) return "autumn";
  if (m < 4 || (m === 4 && day <= 14)) return "spring";
  return m <= 7 ? "summer" : "autumn";
}
const ORDER = ["autumn", "spring", "summer"];
export const TERM_NAMES = { autumn: "Autumn term", spring: "Spring term", summer: "Summer term" };

/* the subject's terms from now on: [current, …coming] */
export function termsFor(all, subject, now = termNow()) {
  const s = all?.subjects?.[subject];
  if (!s) return [];
  const i = ORDER.indexOf(now);
  return ORDER.slice(i).filter(t => s[t]).map(t => ({ id: t, ...s[t] }));
}

export const forYear = all => !!all && (currentYear() || "Year 7") === (all.year || "Year 7");

/* Question ids for one line of a revision subject: its topics' questions plus any listed ids. */
export function lineIds(bank, item) {
  const ids = new Set(item.qs || []);
  for (const id of item.topics || []) bank.topics.find(t => t.id === id)?.questions.forEach(q => ids.add(q.id));
  return [...ids];
}

/* A language line: every word in its sections (any direction) and every verb form in its verbs. */
export function measureVocab(bank, state, item) {
  const items = (bank?.chapters || []).flatMap(c => c.sections).filter(s => (item.sections || []).includes(s.id)).flatMap(s => s.items);
  const rows = [];
  for (const it of items) {
    const st = Object.entries(state.stats || {}).filter(([k]) => k.startsWith(`${it.id}|`)).map(([, v]) => v);
    rows.push(st);
  }
  for (const v of item.verbs || []) for (let p = 0; p < 6; p++) rows.push([state.verbs?.[`${v}|${p}`]].filter(Boolean));
  let tried = 0, sum = 0;
  for (const st of rows) {
    const a = st.reduce((n, x) => n + (x.attempts || 0), 0);
    if (!a) continue;
    tried++;
    const rec = st.flatMap(x => Array.isArray(x.recent) ? x.recent : []);
    sum += rec.length ? rec.reduce((n, x) => n + x, 0) / rec.length : st.reduce((n, x) => n + (x.correct || 0), 0) / a;
  }
  const total = rows.length;
  const pct = tried ? Math.round((sum / tried) * 100) : 0;
  const cover = total ? Math.round((tried / total) * 100) : 0;
  const need = Math.min(total, Math.max(5, Math.ceil(total * 0.3)));
  let rag = !total || tried < need ? null : pct >= 80 ? "green" : pct >= 50 ? "amber" : "red";
  if (rag === "green" && cover < 60) rag = "amber";
  return { tried, total, pct, cover, rag };
}

export const measureRevision = (bank, state, item) => {
  const ids = lineIds(bank, item);
  return ids.length ? measureLine(bank, state, ids) : { total: 0, tried: 0, rag: null };
};

const RAG = { green: "going well", amber: "getting there", red: "practise this" };
const has = item => (item.topics || []).length || (item.qs || []).length || (item.sections || []).length || (item.verbs || []).length || item.href;

/* The card. measure(item) → { total, tried, pct, rag }; practise lines get data-crit="<id>". */
export function criteriaCard(terms, { measure, prefs, canPractise = () => true }) {
  if (!terms.length) return "";
  const [cur, ...next] = terms;
  const items = cur.units.flatMap(u => u.items);
  const res = new Map(items.map(it => [it.id, has(it) ? measure(it) : null]));
  const good = items.filter(it => !it.home && !it.practical && res.get(it.id)?.rag === "green").length;
  const counted = items.filter(it => !it.home && !it.practical).length;
  const line = it => {
    const r = res.get(it.id);
    const state = it.home || it.practical ? "home" : !r || !r.total && !it.href ? "gap" : r.rag || "none";
    const what = state === "home" ? (it.practical ? "practical work in lessons — not quizzed here" : "one to talk about at home — not quizzed here")
      : state === "gap" ? "not in Study Den yet"
      : state === "none" ? (r.tried ? `${r.tried} of ${r.total} tried — answer a few more to see` : "not tried yet")
      : `${RAG[state]} · ${r.pct}% right · ${r.tried} of ${r.total} tried`;
    return `<li class="crit-line crit-${state}">
      <span class="crit-dot" aria-hidden="true"></span>
      <div class="crit-main"><p>${esc(it.text)}</p><small class="muted">${esc(what)}</small></div>
      ${it.href ? `<a class="btn" href="${esc(it.href)}">Open</a>`
        : state !== "gap" && state !== "home" && canPractise(it) ? `<button type="button" data-crit="${esc(it.id)}">Practise</button>` : ""}
    </li>`;
  };
  const units = (term, fn) => term.units.map(u => `
      ${term.units.length > 1 || u.title ? `<p class="section-group muted crit-unit">${esc(u.title || "")}</p>` : ""}
      <ul class="crit-list">${u.items.map(fn).join("")}</ul>`).join("");
  const links = (cur.links || []).filter(l => /^https:\/\//.test(l.url));
  return `
    <details class="card setup-card crit-card" data-crit-card${prefs.critOpen ? " open" : ""}>
      <summary><span><strong>What your teachers look for</strong> <span class="muted">· ${esc(TERM_NAMES[cur.id])}</span></span>
        <small class="muted">${good} of ${counted} going well</small></summary>
      <p class="muted crit-intro">Your school report says how often you show these: rarely, sometimes, most of the time, or almost always.
        The dots show how your answers here are going.</p>
      ${units(cur, line)}
      ${links.length ? `<div class="sci-links"><p class="sci-links-head">Watch and read <span class="muted">(from your school's report page)</span></p>
        <ul>${links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a></li>`).join("")}</ul></div>` : ""}
      ${next.map(t => `<details class="crit-next">
        <summary>Coming up: ${esc(TERM_NAMES[t.id])}</summary>
        ${units(t, it => `<li class="crit-line crit-${it.home || it.practical ? "home" : has(it) ? "none" : "gap"}"><span class="crit-dot" aria-hidden="true"></span>
          <div class="crit-main"><p>${esc(it.text)}</p>${it.home || it.practical ? `<small class="muted">${it.practical ? "practical work in lessons" : "one to talk about at home"}</small>` : has(it) ? "" : `<small class="muted">not in Study Den yet</small>`}</div></li>`)}
      </details>`).join("")}
    </details>`;
}

export function wireCriteria(el, terms, prefs, onPractise) {
  el.querySelector("[data-crit-card]")?.addEventListener("toggle", e => { prefs.critOpen = e.target.open; saveStore(); });
  const items = new Map((terms[0]?.units || []).flatMap(u => u.items).map(it => [it.id, it]));
  el.querySelectorAll("[data-crit]").forEach(b => b.addEventListener("click", () => onPractise(items.get(b.dataset.crit))));
}
