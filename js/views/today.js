/* =========================================================
   Today (#/today) — the first tab. Phase 3 version: carry on
   where you left off, what's coming up in class, and every
   subject one tap away. The recommended session (Phase 4) comes
   once the learning model has passed the grown-up's check.
   ========================================================= */

import { getStore, getProfile, currentYear } from "../core/store.js";
import { esc } from "../core/utils.js";
import { subjectList, recentWork, carryOnHref, comingUp } from "../core/subjects.js";
import { avatarHtml } from "../core/avatar.js";

const dayName = ts => {
  const d = new Date(ts), now = new Date();
  const days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return d.toLocaleDateString("en-GB", { weekday: "long" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
const when = date => {
  const d = new Date(date.length === 7 ? `${date}-01` : date);
  const days = Math.ceil((d - new Date(new Date().toDateString())) / 864e5);
  const pretty = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return days === 0 ? "today" : days === 1 ? "tomorrow" : days > 1 && days < 7 ? `${pretty} · ${days} days to go` : pretty;
};
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Hi" : "Good evening"; };

export async function renderToday(el) {
  const p = getProfile();
  const list = subjectList(p);
  const recent = recentWork(getStore(), 40).filter(w => list.some(s => s.codes.includes(w.subject))).slice(0, 4);
  el.innerHTML = `
    <section class="sd-page">
      <header class="sd-hello">
        ${avatarHtml(p, 48)}
        <div><p class="sd-eyebrow">${esc(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))} · ${esc(currentYear() || p.year)}</p>
          <h1 class="sd-title">${greeting()}, ${esc(p.name.split(" ")[0])}</h1></div>
      </header>
      <div data-coming></div>
      <section class="sd-block">
        <h2 class="sd-h2">Carry on</h2>
        ${recent.length ? `<ul class="sd-list" data-recent>${recent.map((w, i) => {
          const s = list.find(x => x.codes.includes(w.subject));
          return `<li><a class="sd-row" data-i="${i}" href="${esc(s.href)}" data-theme="${esc(s.theme)}">
            <span class="sd-dot"></span><span class="sd-row-main"><strong>${esc(w.topic || s.label)}</strong>
            <small>${esc(s.label)} · ${esc(dayName(w.ts))}</small></span><span class="sd-chev" aria-hidden="true">›</span></a></li>`;
        }).join("")}</ul>` : `<p class="muted">Nothing yet — pick a subject below to start.</p>`}
      </section>
      <section class="sd-block">
        <h2 class="sd-h2">Your subjects</h2>
        <div class="sd-chips">${list.map(s => `<a class="sd-chip" data-theme="${esc(s.theme)}" href="${esc(s.href)}"><span class="sd-dot"></span>${esc(s.label)}</a>`).join("")}</div>
        <p><a href="#/subjects">All subjects ›</a></p>
      </section>
      <p class="muted sd-note">Coming soon: a short daily session picked for you — words due again, your mistakes, and what's on in class.</p>
    </section>`;

  /* topic links (bank lookups) */
  el.querySelectorAll("[data-recent] a").forEach(async a => {
    const href = await carryOnHref(recent[Number(a.dataset.i)], list);
    if (href) a.href = href;
  });
  const up = await comingUp(list);
  const box = el.querySelector("[data-coming]");
  if (box && up.length) {
    box.innerHTML = `
      <section class="sd-block">
        <h2 class="sd-h2">Coming up</h2>
        <ul class="sd-list">${up.slice(0, 3).map(u => `<li><a class="sd-row sd-row-strong" href="${esc(u.href)}" data-theme="${esc(u.subject.theme)}">
          <span class="sd-dot"></span><span class="sd-row-main"><strong>${esc(u.topic.title)}</strong>
          <small>${esc(u.subject.label)} · ${u.prep ? esc(when(u.date)) : "fix the marks you lost"}</small></span><span class="sd-chev" aria-hidden="true">›</span></a></li>`).join("")}</ul>
      </section>`;
  }
}
