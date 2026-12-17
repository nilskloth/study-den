/* Practice and test runs: rounds of 10, feedback, review.
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { applyResult, newStat, weightedPick } from "../../../core/adaptive.js";
import { recordAttempt, saveStore } from "../../../core/store.js";
import { flagHtml, reportOverrule, wireFlags } from "../../../core/tickets.js";
import { esc, pickN, shuffle } from "../../../core/utils.js";
import { ROUND, bestStreak, hideRunTop, roundEndHtml, runTopHtml, setRunProgress, showRunTop } from "../../../render/round.js";
import { mountFigure } from "./figures.js";
import { EVERYDAY_ASK } from "./judge.js";
import { judgeOf, mastered, renderSetup, stateOf, topicLabel } from "../revision.js";

/* =========================
   Running
========================= */

export function startRun(ctx, cfg) {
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
      rows: missed.map(r => ({ prompt: r.q.stem.replace("{L}", r.letter || "?"), answer: answerText(r.q) })),
      harder: {
        type: cfg.style === "choose",
        longer: ctx.bank?.topics?.some(t => t.questions.some(q => q.type === "explain")) ? `${S.route}/explain` : null
      }
    });
    $("[data-round-more]").focus();
    $("[data-round-type]")?.addEventListener("click", () => { cfg.style = "type"; $("[data-round-more]").click(); });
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
                    <div>${esc(r.q.stem.replace("{L}", r.letter || "?"))}${r.q.image ? ` <span class="muted">(diagram)</span>` : r.q.svg ? ` <span class="muted">(picture)</span>` : ""}</div>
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
