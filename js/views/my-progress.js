/* =========================================================
   Progress (#/progress) — the child's own view (Phase 3 version).
   Effort and results kept apart: days practised and answers this
   week; per subject, the topics practised and how the latest go at
   each went. Topic states (Understood, Secure, Needs revisiting)
   replace the percentages once the learning model is switched on.
   ========================================================= */

import { getStore, getProfile } from "../core/store.js";
import { esc } from "../core/utils.js";
import { subjectList } from "../core/subjects.js";

const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };

export function renderMyProgress(el) {
  const store = getStore();
  const list = subjectList(getProfile());
  const since = weekStart();
  const week = (store.attempts || []).filter(a => a.ts >= since);
  const days = new Set(week.map(a => new Date(a.ts).toDateString())).size;
  const answers = week.reduce((n, a) => n + (a.items || []).length, 0);
  const minutes = Math.round(week.reduce((n, a) => n + (a.seconds || 0), 0) / 60);

  /* per subject: topics with their latest run's score */
  const bySub = new Map();
  for (const a of store.attempts || []) {
    const per = new Map();
    for (const it of a.items || []) {
      if (!it?.subject) continue;
      const k = `${it.subject}|${it.domain || ""}`;
      const r = per.get(k) || { subject: it.subject, topic: it.domain || "", earned: 0, marks: 0 };
      r.earned += Number(it.earned) || 0; r.marks += Number(it.marks) || 1;
      per.set(k, r);
    }
    for (const r of per.values()) {
      const s = list.find(x => x.codes.includes(r.subject));
      if (!s) continue;
      if (!bySub.has(s.key)) bySub.set(s.key, { s, topics: new Map(), last: 0 });
      const e = bySub.get(s.key);
      e.topics.set(r.topic, { ...r, ts: a.ts, tries: (e.topics.get(r.topic)?.tries || 0) + 1 });
      e.last = Math.max(e.last, a.ts);
    }
  }
  const subjects = [...bySub.values()].sort((a, b) => b.last - a.last);
  const pct = t => Math.round((100 * t.earned) / Math.max(1, t.marks));

  el.innerHTML = `
    <section class="sd-page">
      <h1 class="sd-title">Progress</h1>
      <div class="sd-kpis">
        <div><strong>${days}</strong><small>day${days === 1 ? "" : "s"} this week</small></div>
        <div><strong>${answers}</strong><small>answers this week</small></div>
        <div><strong>${minutes}</strong><small>minutes this week</small></div>
      </div>
      ${subjects.length ? subjects.map(({ s, topics }) => `
        <details class="sd-fold" data-theme="${esc(s.theme)}">
          <summary><span class="sd-bar"></span><span class="sd-row-main"><strong>${esc(s.label)}</strong>
            <small>${topics.size} topic${topics.size === 1 ? "" : "s"} practised</small></span></summary>
          <ul class="sd-list">${[...topics.values()].sort((a, b) => b.ts - a.ts).map(t => `
            <li class="sd-row sd-row-plain"><span class="sd-row-main"><strong>${esc(t.topic || s.label)}</strong>
              <small>last time ${pct(t)}% right · ${t.tries} go${t.tries === 1 ? "" : "es"} · ${esc(new Date(t.ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" }))}</small></span>
              <span class="sd-meter" style="--p:${pct(t)}%" aria-label="${pct(t)}% right"></span></li>`).join("")}
          </ul>
        </details>`).join("") : `<p class="muted">Nothing practised yet — your progress shows here once you start.</p>`}
      <p class="muted sd-note">Coming soon: for every topic, whether you've understood it and whether you still remember it a few days later.</p>
    </section>`;
}

