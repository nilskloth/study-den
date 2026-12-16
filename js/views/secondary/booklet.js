/* =========================================================
   The revision booklet as a worksheet (history):
     #/secondary/history/booklet[/<1-6>|/check]
   Every challenge, task, instruction and box of the teacher's
   booklet, in the printed order, filled in the way the booklet
   asks: typed answers, definitions, tables, the hierarchy levels,
   the planning grid (two columns), the source questions with the
   source, the 15-question quiz with its printed options, and the
   red/amber/green final check. Data: topic.worksheet (built by
   tools/make-history-bank.mjs; each box points at a question id).

   "Mark Challenge N" marks the whole page: quick answers at once,
   written ones by AI (shared key) or the child's own ticks against
   the mark scheme. Answers are kept as a draft per box
   (store.vocab.history.booklet), so nothing typed is lost.

   Marking rules (so the results can be trusted):
   - an empty box scores 0 in the challenge total but is NOT an
     attempt: it never touches the practice stats or the final check
   - an answer is recorded once: marking again only records boxes
     whose answer changed since they were last marked
     (book.marked[id] = { a, earned, possible, marking, feedback });
     unchanged written answers keep their mark (no new AI call)
   - marking keeps going if the child leaves the page: results are
     saved first, the page is only updated while it is still showing
   ========================================================= */

import { saveStore, recordAttempt, getStore, childLock } from "../../core/store.js";
import { vocabStateIn } from "./langs.js";
import { markAI } from "../../core/ai.js";
import { renderSelfMark } from "../../render/selfmark.js";
import { esc } from "../../core/utils.js";
import { newStat, applyResult } from "../../core/adaptive.js";

const RAG = { red: "#c0392b", amber: "#d68910", green: "#1e8449" };

/* one marking at a time; a newer render or marking makes older ones "not showing" */
let markSession = 0;

export async function renderBooklet(ctx, which, h) {
  const { el, bank, S } = ctx;
  const topic = bank.topics.find(t => t.worksheet);
  if (!topic) { location.hash = S.route; return; }
  const ws = topic.worksheet;
  const state = h.stateOf(S);
  const book = state.booklet || (state.booklet = { drafts: {}, check: {}, results: {} });
  const marked = book.marked || (book.marked = {});
  const qById = id => topic.questions.find(q => q.id === id);
  const n = which === "check" ? "check" : Math.min(Math.max(Number(which) || 1, 1), ws.challenges.length);
  const url = x => `${S.route}/booklet/${x}`;

  const tabs = `<nav class="ws-tabs" aria-label="Challenges">
    ${ws.challenges.map(c => `<a class="btn${n === c.n ? " primary" : ""}" href="${url(c.n)}" title="${esc(c.title)}">${c.n}${book.results[c.n] ? ` <span class="ws-tab-score">${book.results[c.n].earned}/${book.results[c.n].possible}</span>` : ""}</a>`).join("")}
    <a class="btn${n === "check" ? " primary" : ""}" href="${url("check")}">Final check</a>
  </nav>`;

  if (n === "check") return renderCheck();

  const ch = ws.challenges.find(c => c.n === n);
  const key = (id, part) => part == null ? id : `${id}|${part}`;
  const draft = k => esc(book.drafts[k] || "");
  let saveTimer = null;
  const keep = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveStore, 400); };

  /* ---------- one box per question ---------- */
  const written = (id, label, rows) => `<div class="answer-line ws-answer"><textarea rows="${rows}" data-k="${key(id)}" aria-label="${esc(label)}" spellcheck="true">${draft(key(id))}</textarea></div>`;
  const box = (q, label) => {
    if (!q) return `<p class="muted">(missing question)</p>`;
    if (q.type === "short") return `<div class="answer-line ws-answer"><input type="text" data-k="${key(q.id)}" value="${draft(key(q.id))}" aria-label="${esc(label)}" autocomplete="off" spellcheck="false"></div>`;
    return written(q.id, label, Math.max(2, Math.min(7, (q.marks || 1) + 1)));
  };
  const marksTag = q => q ? ` <span class="muted sci-marks">(${q.marks || 1} mark${(q.marks || 1) === 1 ? "" : "s"})</span>` : "";
  const result = id => `<div class="ws-result" data-result="${id}"></div>`;

  const taskHtml = (t, ti) => {
    const head = `${t.title ? `<h3 class="ws-task-title">${esc(t.title)}${t.extra ? "" : ""}</h3>` : ""}
      ${t.text ? `<p class="ws-instr">${esc(t.text)}</p>` : ""}
      ${(t.images || []).map((f, i) => `<div class="sci-figure-host ws-figure" data-fig="${esc(f)}"></div>`).join("")}`;
    let body = "";
    if (t.kind === "list") {
      body = `<ol class="ws-list"${t.numbered ? "" : ` style="list-style:none;padding-left:0;"`}>${t.items.map(it => {
        const q = qById(it.id);
        const label = it.label ? (t.title?.startsWith("Task C") ? `“${it.label}”` : it.label) : q.stem;
        return `<li class="ws-item"><p class="ws-q">${it.label && t.title === "Key word challenge" ? `<strong>${esc(label)}</strong>` : esc(label)}${marksTag(q)}</p>${box(q, label)}${result(it.id)}</li>`;
      }).join("")}</ol>`;
    } else if (t.kind === "table") {
      body = `<p class="muted ws-head">${t.head.map(esc).join(" · ")}</p>${t.items.map(it => {
        const q = qById(it.id);
        return `<div class="ws-item ws-row"><p class="ws-q"><strong>${esc(it.label)}</strong>${marksTag(q)}<br>${esc(it.prompt)}</p>${box(q, `${it.label}: ${it.prompt}`)}${result(it.id)}</div>`;
      }).join("")}`;
    } else if (t.kind === "grid") {
      body = t.items.map(it => {
        const q = qById(it.id);
        return `<div class="ws-item ws-row"><p class="ws-q"><strong>${esc(it.label)}</strong>${marksTag(q)}</p>
          <p class="ws-sub">${esc(t.head[1])}</p><div class="answer-line ws-answer"><textarea rows="2" data-k="${key(it.id, "did")}" aria-label="${esc(it.label)}: ${esc(t.head[1])}">${draft(key(it.id, "did"))}</textarea></div>
          <p class="ws-sub">${esc(t.head[2])}</p><div class="answer-line ws-answer"><textarea rows="2" data-k="${key(it.id, "helped")}" aria-label="${esc(it.label)}: ${esc(t.head[2])}">${draft(key(it.id, "helped"))}</textarea></div>
          ${result(it.id)}</div>`;
      }).join("");
    } else if (t.kind === "levels") {
      body = `<p class="ws-q">${t.roles.map(esc).join(" – ")} <span class="muted sci-marks">(4 marks)</span></p>
        ${t.answer.map((_, i) => `<p class="ws-level"><label>Level ${i + 1} – <select data-k="${key(t.id, i)}">
          <option value="">Choose a role</option>${t.roles.map(r => `<option${book.drafts[key(t.id, i)] === r ? " selected" : ""}>${esc(r)}</option>`).join("")}</select></label></p>`).join("")}
        ${result(t.id)}`;
    } else if (t.kind === "quiz") {
      const done = t.items.filter(it => marked[it.id] && marked[it.id].a === (book.drafts[key(it.id)] || "").trim());
      const quizNow = done.length === t.items.length
        ? `${done.reduce((a, it) => a + marked[it.id].earned, 0)}/${t.items.length}` : "not marked yet";
      body = `<p class="muted">${esc(ch.title)} — <span data-quiz-score>${quizNow}</span></p>${t.items.map(it => `
        <fieldset class="ws-item ws-quiz"><legend class="ws-q">${esc(it.stem)}</legend>
          ${it.options.map(o => `<label class="ws-opt"><input type="radio" name="${it.id}" value="${esc(o)}" data-k="${key(it.id)}"${book.drafts[key(it.id)] === o ? " checked" : ""}> <span>${esc(o)}</span></label>`).join("")}
          ${result(it.id)}</fieldset>`).join("")}`;
    } else if (t.kind === "links") {
      body = `<ul>${t.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a></li>`).join("")}</ul>`;
    } else if (t.kind === "info") {
      body = `<table class="word-list"><thead><tr>${t.head.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead>
        <tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
    if (t.after) body += `<p class="ws-instr">${esc(t.after)}</p>`;
    return `<section class="ws-task${t.extra ? " ws-extra" : ""}" data-task="${ti}">${head}${body}</section>`;
  };

  const markable = ch.tasks.some(t => ["list", "table", "grid", "levels", "quiz"].includes(t.kind));
  const prev = book.results[n];
  el.innerHTML = `
    <div class="run-bar"><h2>The revision booklet</h2><a class="btn quiet" href="${S.route}">Back</a></div>
    ${tabs}
    <div class="paper-sheet sci-card ws-sheet" data-subject="${S.theme}">
      ${n === 1 ? `<p class="muted" style="margin-top:0;">${esc(ws.intro)}</p>` : ""}
      <h2 style="margin-top:0;">Challenge ${n}: ${esc(ch.title)}</h2>
      ${prev ? `<p class="muted">Last marked: <strong>${prev.earned} / ${prev.possible}</strong>. Change any answer and mark again.</p>` : ""}
      ${ch.tasks.map(taskHtml).join("")}
      ${markable ? `<div class="vocab-actions ws-actions">
        <button class="primary" data-mark>Mark Challenge ${n}</button>
        <button class="quiet" data-clear>Clear my answers</button>
      </div>` : ""}
      <div data-total aria-live="polite"></div>
    </div>
    <p class="sci-fix-actions">${n > 1 ? `<a class="btn" href="${url(n - 1)}">← Challenge ${n - 1}</a>` : ""}
      ${n < ws.challenges.length ? `<a class="btn" href="${url(n + 1)}">Challenge ${n + 1} →</a>` : `<a class="btn" href="${url("check")}">Final check →</a>`}</p>`;

  el.querySelectorAll("[data-fig]").forEach(f => h.mountFigure(f, f.dataset.fig, { base: S.base }));
  el.querySelectorAll("[data-k]").forEach(inp => {
    const ev = inp.tagName === "SELECT" || inp.type === "radio" ? "change" : "input";
    inp.addEventListener(ev, () => { if (inp.type !== "radio" || inp.checked) { book.drafts[inp.dataset.k] = inp.value; keep(); } });
  });
  el.querySelector("[data-clear]")?.addEventListener("click", () => {
    if (el.querySelector("[data-mark]")?.disabled) return;          // not while marking
    el.querySelectorAll("[data-k]").forEach(inp => { delete book.drafts[inp.dataset.k]; });
    delete book.results[n];
    saveStore();
    renderBooklet(ctx, n, h);
  });
  el.querySelector("[data-mark]")?.addEventListener("click", () => markChallenge());

  /* ---------- marking ---------- */
  async function markChallenge() {
    const btn = el.querySelector("[data-mark]");
    const session = ++markSession;
    const lock = childLock();   // results go to the child who wrote them, even if another child takes over meanwhile
    /* this challenge's ids: what marking changes (stats, written marks, marked answers, the challenge score) */
    const ids = ch.tasks.flatMap(t => (t.kind === "levels" ? [t.id] : (t.items || []).map(it => it.id)));
    const keep = () => {
      if (lock.same()) { saveStore(); return; }
      /* the child's copy was re-read (or another child is on): copy just these entries into their latest copy */
      lock.apply(st => {
        const vs = vocabStateIn(st, S.code);
        const b = vs.booklet || (vs.booklet = { drafts: {}, check: {}, results: {} });
        const m = b.marked || (b.marked = {});
        const ex = vs.explain || (vs.explain = {});
        for (const id of ids) {
          if (state.stats[id]) vs.stats[id] = state.stats[id];
          if (state.explain?.[id]) ex[id] = state.explain[id];
          if (marked[id]) m[id] = marked[id]; else delete m[id];
        }
        if (book.results[n]) b.results[n] = book.results[n];
      });
    };
    /* still on this page, and no newer marking started? (then the page may be updated) */
    const live = () => session === markSession && btn.isConnected;
    btn.disabled = true;
    el.querySelector("[data-clear]").disabled = true;
    el.querySelectorAll("[data-k]").forEach(i => { i.disabled = true; });
    const items = [];          // changed answers only → recordAttempt
    const scores = [];         // { earned, possible } for the challenge total (empty boxes = 0)
    const pending = [];        // written answers still to mark
    const aiOK = !!getStore().settings.proxyToken;
    const stats = state.stats;
    const stat = id => stats[id] || (stats[id] = newStat(id));
    const best = state.explain || (state.explain = {});
    const show = (id, html) => { if (live()) { const o = el.querySelector(`[data-result="${CSS.escape(id)}"]`); if (o) o.innerHTML = html; } };
    const host = id => (live() ? el.querySelector(`[data-result="${CSS.escape(id)}"]`) : null);
    let quizRight = 0, quizAll = 0, answered = 0;

    for (const t of ch.tasks) {
      if (t.kind === "levels") {
        const picks = t.answer.map((_, i) => book.drafts[key(t.id, i)] || "");
        const got = t.answer.filter((a, i) => picks[i] === a).length;
        scores.push({ earned: got, possible: 4 });
        const a = picks.join("|");
        const how = settle(marked, t.id, picks.some(Boolean) ? a : "", got, 4);
        if (how !== "empty") answered++;
        if (how === "new") {
          /* partial marks, kept like a written answer so the final check can use them */
          best[t.id] = { best: Math.max(best[t.id]?.best || 0, got), last: got, of: 4, ts: Date.now() };
          items.push({ qid: t.id, domain: topic.title, subject: S.subject, marks: 4, earned: got, marking: "auto", ev: "choice" });
        }
        show(t.id, `<div class="mark-note ${got === 4 ? "correct" : got ? "partial" : "wrong"}"><strong>${got} / 4</strong>${picks.some(Boolean) ? "" : " — no answer"} — ${t.answer.map((x, i) => `Level ${i + 1}: ${esc(x)}`).join(" · ")}<p style="margin:var(--sp-1) 0 0;">${esc(t.explain)}</p></div>`);
        continue;
      }
      for (const it of t.items || []) {
        const q = qById(it.id);
        if (!q) continue;
        if (t.kind === "grid") {
          const did = (book.drafts[key(q.id, "did")] || "").trim(), helped = (book.drafts[key(q.id, "helped")] || "").trim();
          pending.push({ q, answer: did || helped ? `What William did: ${did}\nHow this helped him control England: ${helped}` : "" });
          continue;
        }
        const ans = (book.drafts[key(q.id)] || "").trim();
        if (q.type === "explain") { pending.push({ q, answer: ans }); continue; }
        if (t.kind === "quiz") quizAll++;
        const ok = q.type === "short" ? !!ans && h.judge(q, ans).ok : ans === q.answer;
        if (t.kind === "quiz" && ok) quizRight++;
        scores.push({ earned: ok ? 1 : 0, possible: 1 });
        const how = settle(marked, q.id, ans, ok ? 1 : 0, 1);  // empty: 0 here, but not an attempt
        if (how !== "empty") answered++;
        if (how === "new") {                                  // new or changed: one attempt
          applyResult(stat(q.id), ok);
          items.push({ qid: q.id, domain: topic.title, subject: S.subject, marks: 1, earned: ok ? 1 : 0, marking: "auto", ev: q.type === "short" ? "typed" : "choice" });
        }
        show(q.id, `<div class="mark-note ${ok ? "correct" : "wrong"}">${ok ? "✓ Right" : ans ? "✗ Not quite" : "✗ No answer"}${ok && ans.toLowerCase() === String(q.answer).toLowerCase() ? "" : ` — <strong>${esc(q.answer)}</strong>`}${q.explain ? `<p style="margin:var(--sp-1) 0 0;">${esc(q.explain.replace(/\*\*/g, ""))}</p>` : ""}</div>`);
      }
    }
    if (live()) {
      const quizScore = el.querySelector("[data-quiz-score]");
      if (quizScore) quizScore.textContent = `${quizRight}/${quizAll}`;
    }

    let abandoned = false;     // a self-marked answer couldn't be marked because the page was left
    const finish = () => {
      keep();
      if (items.length) recordAttempt({ mode: `${S.mode}-booklet`, paperId: S.paperId, seconds: 0, items }, lock);
      if (abandoned) return;
      const earned = scores.reduce((a, x) => a + x.earned, 0), possible = scores.reduce((a, x) => a + x.possible, 0);
      book.results[n] = { earned, possible, answered, ts: Date.now() };
      keep();
      if (!live()) return;
      const total = el.querySelector("[data-total]");
      total.innerHTML = `<div class="mark-note ${earned === possible ? "correct" : earned ? "partial" : "wrong"}" style="margin-top:var(--sp-3);">
        <strong>Challenge ${n}: ${earned} / ${possible} marks</strong>
        <p style="margin:var(--sp-1) 0 0;">Read the feedback under each answer, then fix your answers and mark again${items.length ? "" : " (nothing had changed since you last marked it)"}.</p></div>
        <div class="vocab-actions"><button class="primary" data-again>Change my answers and try again</button></div>`;
      total.querySelector("[data-again]").addEventListener("click", () => renderBooklet(ctx, n, h));
    };
    const showWritten = ({ q, answer }, earned, feedback) => show(q.id, `<div class="mark-note ${earned === q.marks ? "correct" : earned ? "partial" : "wrong"}"><strong>${earned} / ${q.marks}</strong>${answer ? "" : " — no answer yet"}
        ${feedback ? `<p style="margin:var(--sp-1) 0 0;">${esc(feedback)}</p>` : ""}</div>
        <details class="sci-model"><summary>Show a model answer</summary><p>${esc(q.markScheme.modelAnswer)}</p></details>`);
    const wrote = (p, earned, marking, feedback) => {
      const { q, answer } = p;
      best[q.id] = { best: Math.max(best[q.id]?.best || 0, earned), last: earned, ts: Date.now() };
      applyResult(stat(q.id), earned >= Math.ceil(q.marks * 0.75));
      scores.push({ earned, possible: q.marks });
      items.push({ qid: q.id, domain: topic.title, subject: S.subject, marks: q.marks, earned, marking, ev: "written" });
      marked[q.id] = { a: answer, earned, possible: q.marks, marking, feedback: feedback || "" };
      keep();
      showWritten(p, earned, feedback);
    };

    if (!pending.length) return finish();
    if (live()) el.querySelector("[data-total]").innerHTML = `<p class="muted">${aiOK ? "Marking your written answers…" : "Now mark your written answers yourself: tick the points you made under each one."}</p>`;
    let left = pending.length;
    const oneDone = () => { if (--left === 0) finish(); };
    for (const p of pending) {
      if (!p.answer) {                                        // empty: 0 marks, not an attempt
        delete marked[p.q.id];
        scores.push({ earned: 0, possible: p.q.marks });
        showWritten(p, 0, "");
        oneDone(); continue;
      }
      answered++;
      const was = marked[p.q.id];
      if (was && was.a === p.answer) {                        // unchanged: keep its mark, no new attempt
        scores.push({ earned: was.earned, possible: p.q.marks });
        showWritten(p, was.earned, was.feedback);
        oneDone(); continue;
      }
      if (aiOK) {
        show(p.q.id, `<p class="muted">Marking…</p>`);
        try {
          const r = await markAI(p.q, p.answer, null, { level: S.aiLevel || "ks3" });
          wrote(p, r.earned, "ai", r.feedback);
          oneDone();
          continue;
        } catch { /* self-mark this one */ }
      }
      const where = host(p.q.id);
      if (!where) { abandoned = true; oneDone(); continue; }  // left the page: can't self-mark here
      where.innerHTML = `<div class="paper-q-result"></div>`;
      renderSelfMark(p.q, where, ({ earned }) => { wrote(p, earned, "self", ""); oneDone(); });
    }
  }

  /* ---------- the final check: red / amber / green ----------
     Two columns per topic: the child's own rating (as the booklet asks) and
     "your results", measured from answers given anywhere on the site, the same
     way for every kind of question — how it's going NOW:
       quick questions: the last 3 answers to each (older progress: lifetime %)
       written answers and the hierarchy: the last mark out of the marks
     Accuracy and coverage are separate: a colour needs at least 30 % of the
     line's questions answered (5 at least), and green also needs 60 % covered —
     5 right out of 35 is "going well so far", not "ready". Empty boxes are never
     counted as answered. */
  const measure = ids => measureLine(bank, state, ids);

  function renderCheck() {
    const fc = ws.finalCheck;
    const name = c => c[0].toUpperCase() + c.slice(1);
    const dot = c => `<span class="ws-dot" style="background:${RAG[c]};"></span>`;
    el.innerHTML = `
      <div class="run-bar"><h2>The revision booklet</h2><a class="btn quiet" href="${S.route}">Back</a></div>
      ${tabs}
      <div class="paper-sheet sci-card ws-sheet" data-subject="${S.theme}">
        <h2 style="margin-top:0;">${esc(fc.title)}</h2>
        <p class="ws-instr">${esc(fc.text)}</p>
        <p class="muted">${fc.scale.map(([c, l]) => `<span style="color:${RAG[c]};font-weight:700;">${name(c)}</span> = ${esc(l)}`).join(" · ")}</p>
        <p class="muted">Next to your own rating, <strong>your results</strong> show how you're doing now on that topic's questions on this site
          (your latest answers: green 80 % or more, amber 50–79 %, red under 50 %). A colour needs about a third of the questions answered,
          and green needs most of them — empty boxes don't count.</p>
        ${fc.topics.map((tp, i) => {
          const m = measure(fc.measure?.[tp] || []);
          return `<fieldset class="ws-item ws-rag" data-line="${i}"><legend class="ws-q">${esc(tp)}</legend>
          <span class="ws-sub" style="width:100%;margin:0;">Your rating:</span>
          ${fc.scale.map(([c]) => `<label class="ws-opt ws-rag-${c}"><input type="radio" name="rag${i}" value="${c}"${book.check[tp] === c ? " checked" : ""} data-rag="${esc(tp)}"> <span>${name(c)}</span></label>`).join("")}
          <p class="ws-measured">Your results: ${m.rag
            ? `${dot(m.rag)} <strong style="color:${RAG[m.rag]};">${name(m.rag)}</strong> — ${m.pct} % right on your latest answers · ${m.tried} of ${m.total} questions answered (${m.cover} %)${m.capped ? ` <span class="muted">— going well; answer more of this topic to reach green</span>` : ""}`
            : `<span class="muted">not enough answers yet (${m.tried} of ${m.total} answered — ${m.need} needed)</span>`}
            <span data-gap></span></p>
        </fieldset>`;
        }).join("")}
        <div data-summary></div>
      </div>`;
    const order = { red: 0, amber: 1, green: 2 };
    const results = Object.fromEntries(fc.topics.map(tp => [tp, measure(fc.measure?.[tp] || [])]));
    const refresh = () => {
      fc.topics.forEach((tp, i) => {
        const own = book.check[tp], m = results[tp];
        el.querySelector(`[data-line="${i}"] [data-gap]`).innerHTML = own && m.rag && own !== m.rag
          ? `<br><em>${order[own] > order[m.rag] ? `You said ${own}, but your results say ${m.rag} — worth another look.` : `You said ${own}, but your results say ${m.rag} — you know more than you think!`}</em>`
          : "";
      });
      const worst = tp => Math.min(order[book.check[tp]] ?? 3, results[tp].rag ? order[results[tp].rag] : 3);
      const next = fc.topics.filter(tp => worst(tp) <= 1).sort((a, b) => worst(a) - worst(b));
      const untried = fc.topics.filter(tp => !results[tp].rag);
      el.querySelector("[data-summary]").innerHTML = `
        ${next.length ? `<h3>Revise next</h3><p>${next.map(tp => `${dot(worst(tp) === 0 ? "red" : "amber")} ${esc(tp)}`).join("<br>")}</p>` : ""}
        ${untried.length ? `<p class="muted">Not enough answers yet to measure: ${untried.map(esc).join(", ")}. Do the challenges and the practice to fill these in.</p>` : ""}`;
    };
    el.querySelectorAll("[data-rag]").forEach(r => r.addEventListener("change", () => { book.check[r.dataset.rag] = r.value; saveStore(); refresh(); }));
    refresh();
  }
}

export function measureLine(bank, state, ids) {
  const qs = new Map(bank.topics.flatMap(t => t.questions.map(q => [q.id, q])));
  const best = state.explain || {};
  let tried = 0, sum = 0;
  for (const id of ids) {
    const q = qs.get(id);
    const b = best[id];
    if (!q || q.type === "explain") {
      const of = q?.marks || b?.of;
      if (b && of) { tried++; sum += Math.min(1, (b.last ?? b.best) / of); }
    } else {
      const st = state.stats[id];
      if (!st?.attempts) continue;
      tried++;
      sum += Array.isArray(st.recent) && st.recent.length ? st.recent.reduce((a, x) => a + x, 0) / st.recent.length : st.correct / st.attempts;
    }
  }
  const total = ids.length;
  const pct = tried ? Math.round((sum / tried) * 100) : 0;
  const cover = total ? Math.round((tried / total) * 100) : 0;
  const need = Math.min(total, Math.max(5, Math.ceil(total * 0.3)));
  let rag = tried < need ? null : pct >= 80 ? "green" : pct >= 50 ? "amber" : "red";
  const capped = rag === "green" && cover < 60;
  if (capped) rag = "amber";
  return { tried, total, pct, cover, need, rag, capped };
}

/* One box at marking time: "empty" (forgotten — no attempt), "same" (marked
   before with this answer — not recorded again) or "new" (record it). */
export function settle(marked, id, answer, earned, possible, marking = "auto", feedback = "") {
  if (!answer) { delete marked[id]; return "empty"; }
  if (marked[id]?.a === answer) return "same";
  marked[id] = { a: answer, earned, possible, marking, ...(feedback ? { feedback } : {}) };
  return "new";
}
