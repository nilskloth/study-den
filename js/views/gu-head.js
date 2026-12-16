/* =========================================================
   The header of every inner Grown-ups page: "‹ Grown-ups",
   a title and an optional short intro — the same look as the
   children's notes pages. guPage(el) sets the page column.
   ========================================================= */

export function guHead(title, { back = "#/grown-ups", backText = "Grown-ups", intro = "" } = {}) {
  return `<header class="notes-head gu-head">
      <a class="notes-back" href="${back}">‹ ${backText}</a>
      <h1 class="sd-title">${title}</h1>
      ${intro ? `<p class="notes-summary gu-intro">${intro}</p>` : ""}
    </header>`;
}

/* the page column: wide for dashboards and tables, normal otherwise */
export function guPage(el, { wide = false } = {}) {
  el.classList.add("sd-page", "gu-page");
  el.classList.toggle("gu-wide", wide);
}
