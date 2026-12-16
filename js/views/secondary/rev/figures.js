/* Diagrams: inline SVG figures, letters for quizzes, cropping (fitView).
   Split out of views/secondary/revision.js (the trainer for science, maths, geography, RS and history). */

import { shuffle } from "../../../core/utils.js";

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
export async function mountFigure(host, file, { base, quiz = false, ask = null, reveal = false } = {}) {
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
export function fitView(svgEl) {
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
