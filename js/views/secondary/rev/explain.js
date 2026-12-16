/* Longer answers: one explain question at a time, marked out of its marks.
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { applyResult, newStat } from "../../../core/adaptive.js";
import { markAI } from "../../../core/ai.js";
import { childLock, getStore, recordAttempt, saveStore } from "../../../core/store.js";
import { esc } from "../../../core/utils.js";
import { renderSelfMark } from "../../../render/selfmark.js";
import { mountFigure } from "./figures.js";
import { vocabStateIn } from "../langs.js";
import { canon } from "./judge.js";
import { classOK, explainQs, stateOf, topicById, topicLabel } from "../revision.js";

/* =========================
   Longer answers: one "explain" question at a time, marked out of its marks
========================= */

export async function renderExplain(ctx, qid, onlyTopic = null, onlyChallenge = null) {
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
    let prev;
    lock.apply(st => {                            // the answering child's latest copy
      const vs = vocabStateIn(st, S.code);
      const b = vs.explain || (vs.explain = {});
      prev = b[q.id];
      b[q.id] = { best: Math.max(prev?.best || 0, earned), last: earned, ts: Date.now() };
      applyResult(vs.stats[q.id] || (vs.stats[q.id] = newStat(q.id)), earned >= Math.ceil(q.marks * 0.75));
    });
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
