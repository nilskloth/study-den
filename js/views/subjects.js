/* =========================================================
   Subjects (#/subjects) — every subject in one list, the most
   recently practised first (Phase 3 structure).
   ========================================================= */

import { getStore, getProfile } from "../core/store.js";
import { esc } from "../core/utils.js";
import { subjectList, lastPractised, subjectDetail } from "../core/subjects.js";

export function renderSubjects(el) {
  const list = subjectList(getProfile());
  const last = lastPractised(getStore());
  const at = s => Math.max(0, ...s.codes.map(c => last[c] || 0));
  const sorted = [...list].sort((a, b) => (a.stage === "primary") - (b.stage === "primary") || at(b) - at(a));
  el.innerHTML = `
    <section class="sd-page">
      <h1 class="sd-title">Subjects</h1>
      <ul class="sd-list sd-list-big">${sorted.map((s, i) => `
        <li><a class="sd-row" href="${esc(s.href)}" data-theme="${esc(s.theme)}">
          <span class="sd-bar"></span>
          <span class="sd-row-main"><strong>${esc(s.label)}</strong><small data-detail="${i}">${esc(s.note || "")}</small></span>
          <span class="sd-chev" aria-hidden="true">›</span></a></li>`).join("")}
      </ul>
    </section>`;
  sorted.forEach(async (s, i) => {
    const d = await subjectDetail(s);
    const when = at(s) ? ` · last practised ${new Date(at(s)).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "";
    const small = el.querySelector(`[data-detail="${i}"]`);
    if (small) small.textContent = `${d}${when}`;
  });
}
