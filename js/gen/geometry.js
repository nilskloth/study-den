/* =========================================================
   Year 7 maths (spring term): algebra pictures and geometry —
   arrays and bar models, angles in parallel lines, polygons,
   constructions, parts of a circle, congruent shapes.
   Fresh numbers and drawings every ask (merged into GENERATORS
   in gen/ks3maths.js). Each returns { stem, answer, choices,
   explain, svg?, match?, accept?, type? } — type "mcq" for
   word answers, "tf" for true/false.
   Tested by tools/test-maths.mjs (400 runs each).
   ========================================================= */

import { randInt } from "../core/utils.js";
import { checkAlgebra } from "../core/algebra.js";

const INK = "#1f2933";
const BLUE = "#1c64f2";
const SOFT = "#e8eef5";
const FONT = "font-family:Andika,'Comic Sans MS',system-ui,sans-serif";
const MINUS = "−";

const pick = arr => arr[randInt(0, arr.length - 1)];
const shuffled = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const deg = n => `${n}°`;
const f = n => Math.round(n * 10) / 10;
const rad = d => (d * Math.PI) / 180;
const svgWrap = (w, h, body, label, maxW) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="max-width:${maxW}px" role="img" aria-label="${label}">` +
  `<style>text{${FONT};fill:${INK};text-anchor:middle;dominant-baseline:central}</style>${body}</svg>`;

/* three distinct strings, none equal to the answer (or marked right by `same`) */
function three(answer, list, same = (a, b) => a === b) {
  const out = [];
  for (const w of list) {
    const s = String(w);
    if (out.length === 3) break;
    if (!same(answer, s) && !out.includes(s)) out.push(s);
  }
  return out;
}
const wrongDeg = (x, slips) => three(deg(x), [...slips, x + 10, x - 10, x + 20, x - 20, x + 5]
  .filter(v => v > 0 && v < 360).map(deg));

/* ---------------------------------------------------------
   Arrays and bar models
   --------------------------------------------------------- */

const VARS = ["x", "x", "a", "n", "y"];
const sgn = n => (n < 0 ? ` ${MINUS} ${-n}` : ` + ${n}`);
const algWrongs = (answer, match, list) => three(answer, list, (a, s) => checkAlgebra({ match, answer: a }, s).ok);

/* rows of [ v ][1][1][1]: an array for a(v + b) */
function arraySvg(a, b, v) {
  const X = 84, U = 22, H = 26, gap = 6, ox = 34, oy = 10;
  let body = "";
  for (let r = 0; r < a; r++) {
    const y = oy + r * (H + gap);
    body += `<rect x="${ox}" y="${y}" width="${X}" height="${H}" rx="3" fill="${SOFT}" stroke="${INK}" stroke-width="1.8"/>`;
    body += `<text x="${ox + X / 2}" y="${y + H / 2}" font-size="16" font-style="italic">${v}</text>`;
    for (let c = 0; c < b; c++) {
      const x = ox + X + 6 + c * (U + 3);
      body += `<rect x="${x}" y="${y + 2}" width="${U}" height="${H - 4}" rx="2" fill="#fff4cc" stroke="${INK}" stroke-width="1.5"/>`;
      body += `<text x="${x + U / 2}" y="${y + H / 2}" font-size="12">1</text>`;
    }
  }
  const h = oy + a * (H + gap);
  body += `<path d="M${ox - 12} ${oy}v${h - oy - gap}" stroke="${INK}" stroke-width="1.5"/>`;
  body += `<text x="${ox - 22}" y="${(oy + h - gap) / 2}" font-size="15">${a}</text>`;
  const w = ox + X + 10 + b * (U + 3) + 8;
  return svgWrap(w, h + 4, body, "Array", Math.round(w * 1.6));
}

/* a bar of `total` split into k equal parts, each `part` (either may be "?") */
function barSvg(k, part, total) {
  const W = 320, ox = 10, H = 34;
  let body = `<rect x="${ox}" y="8" width="${W}" height="${H}" fill="${SOFT}" stroke="${INK}" stroke-width="1.8"/>`;
  body += `<text x="${ox + W / 2}" y="${8 + H / 2}" font-size="16">${total}</text>`;
  const pw = W / k;
  for (let i = 0; i < k; i++) {
    body += `<rect x="${f(ox + i * pw)}" y="${14 + H}" width="${f(pw)}" height="${H}" fill="#fff" stroke="${INK}" stroke-width="1.8"/>`;
    body += `<text x="${f(ox + i * pw + pw / 2)}" y="${14 + H + H / 2}" font-size="${k > 5 ? 13 : 15}">${part}</text>`;
  }
  return svgWrap(W + 2 * ox, 2 * H + 22, body, "Bar model", 420);
}

/* ---------------------------------------------------------
   Two parallel lines cut by a transversal
   positions at each crossing: ur, ul, ll, lr (upper/lower, right/left)
   --------------------------------------------------------- */

const POS_RANGE = { ur: [0, 1], ul: [1, 2], ll: [2, 3], lr: [3, 4] };

function parallelSvg(theta, labels) {
  const yP = 62, yQ = 152, shift = 45 / Math.tan(rad(theta));
  const P = [150 + shift, yP], Q = [150 - shift, yQ];
  const dir = [Math.cos(rad(theta)), -Math.sin(rad(theta))];
  const ext = 55;
  let body = `<g stroke="${INK}" stroke-width="2.2" stroke-linecap="round" fill="none">` +
    `<path d="M15 ${yP}H285M15 ${yQ}H285"/>` +
    `<path d="M${f(P[0] + dir[0] * ext)} ${f(P[1] + dir[1] * ext)}L${f(Q[0] - dir[0] * ext)} ${f(Q[1] - dir[1] * ext)}"/>` +
    /* the arrows that say the lines are parallel */
    `<path d="M243 ${yP - 6}l8 6-8 6M243 ${yQ - 6}l8 6-8 6"/></g>`;
  const rays = [0, theta, 180, 180 + theta, 360];
  for (const [key, text] of Object.entries(labels)) {
    const [at, pos] = [key[0] === "P" ? P : Q, key.slice(1)];
    const [i, j] = POS_RANGE[pos];
    const a1 = rays[i], a2 = rays[j], size = a2 - a1;
    const r = size < 70 ? 30 : 22;
    const pa = [at[0] + r * Math.cos(rad(a1)), at[1] - r * Math.sin(rad(a1))];
    const pb = [at[0] + r * Math.cos(rad(a2)), at[1] - r * Math.sin(rad(a2))];
    body += `<path d="M${f(pa[0])} ${f(pa[1])}A${r} ${r} 0 0 0 ${f(pb[0])} ${f(pb[1])}" stroke="${BLUE}" stroke-width="1.8" fill="none"/>`;
    const mid = (a1 + a2) / 2, lr = r + (text.length > 4 ? 30 : 17);
    const tx = at[0] + lr * Math.cos(rad(mid)), ty = at[1] - lr * Math.sin(rad(mid));
    const style = /^[a-z]$/.test(text) ? ` font-style="italic" font-size="18"` : ` font-size="14"`;
    body += `<text x="${f(tx)}" y="${f(ty)}"${style}>${text}</text>`;
  }
  return svgWrap(300, 214, body, "Two parallel lines crossed by a straight line", 360);
}

const PAIRS = {
  corresponding: [["Pur", "Qur"], ["Pul", "Qul"], ["Pll", "Qll"], ["Plr", "Qlr"]],
  alternate: [["Pll", "Qur"], ["Plr", "Qul"]],
  "co-interior": [["Pll", "Qul"], ["Plr", "Qur"]]
};
const PAIR_RULE = {
  corresponding: "Corresponding angles (an F shape) are equal",
  alternate: "Alternate angles (a Z shape) are equal",
  "co-interior": "Co-interior angles (a C or U shape) add up to 180°",
  "vertically opposite": "Vertically opposite angles are equal"
};
const angleAt = (theta, key) => (/ur|ll/.test(key.slice(1)) ? theta : 180 - theta);
const parTheta = () => pick([randInt(48, 78), randInt(102, 132)]);

/* ---------------------------------------------------------
   Polygons
   --------------------------------------------------------- */

const regular = (n, r = 62, cx = 110, cy = 82) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rad(-90 + (360 * i) / n)), cy + r * Math.sin(rad(-90 + (360 * i) / n))]);

/* lines of symmetry, order of rotational symmetry, pairs of parallel sides */
const SHAPES = [
  { name: "square", pts: [[55, 27], [165, 27], [165, 137], [55, 137]], lines: 4, rot: 4, par: 2 },
  { name: "rectangle", pts: [[25, 42], [195, 42], [195, 122], [25, 122]], lines: 2, rot: 2, par: 2 },
  { name: "rhombus", pts: [[110, 17], [172, 82], [110, 147], [48, 82]], lines: 2, rot: 2, par: 2 },
  { name: "parallelogram", pts: [[65, 42], [205, 42], [155, 122], [15, 122]], lines: 0, rot: 2, par: 2 },
  { name: "trapezium", pts: [[55, 42], [140, 42], [205, 122], [15, 122]], lines: 0, rot: 1, par: 1, note: " (not an isosceles one)" },
  { name: "kite", pts: [[110, 17], [160, 60], [110, 147], [60, 60]], lines: 1, rot: 1, par: 0 },
  { name: "equilateral triangle", pts: [[40, 140], [180, 140], [110, 18.8]], lines: 3, rot: 3, par: 0 },
  { name: "isosceles triangle", pts: [[65, 140], [155, 140], [110, 18]], lines: 1, rot: 1, par: 0 },
  { name: "scalene triangle", pts: [[25, 140], [195, 140], [70, 40]], lines: 0, rot: 1, par: 0 },
  { name: "regular pentagon", pts: regular(5), lines: 5, rot: 5, par: 0 },
  { name: "regular hexagon", pts: regular(6), lines: 6, rot: 6, par: 3 },
  { name: "regular octagon", pts: regular(8), lines: 8, rot: 8, par: 4 }
];
const POLY_NAMES = { 3: "triangle", 4: "quadrilateral", 5: "pentagon", 6: "hexagon", 7: "heptagon", 8: "octagon", 9: "nonagon", 10: "decagon", 12: "dodecagon" };

function shapeSvg(pts, label = "Shape") {
  const d = pts.map((p, i) => `${i ? "L" : "M"}${f(p[0])} ${f(p[1])}`).join("") + "Z";
  return svgWrap(220, 160, `<path d="${d}" fill="${SOFT}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`, label, 240);
}

const numWrongs = (ans, list) => three(String(ans), [...list, ans + 1, ans - 1, ans + 2, ans * 2].filter(n => n >= 0).map(String));
const zeroAccept = n => (n === 0 ? ["none", "zero", "no lines"] : []);

/* ---------------------------------------------------------
   Circles
   --------------------------------------------------------- */

const CIRCLE_PARTS = {
  centre: { def: "the point in the middle, the same distance from every point on the circle", like: ["radius", "diameter", "arc"] },
  radius: { def: "a straight line from the centre to the edge of the circle", like: ["diameter", "chord", "tangent"] },
  diameter: { def: "a straight line from edge to edge through the centre", like: ["radius", "chord", "circumference"] },
  circumference: { def: "the whole distance around the outside of the circle", like: ["arc", "diameter", "perimeter of a sector"] },
  chord: { def: "a straight line joining two points on the circle (not through the centre)", like: ["diameter", "tangent", "arc"] },
  arc: { def: "part of the circumference", like: ["chord", "sector", "segment"] },
  sector: { def: "a slice between two radii and an arc, like a slice of pizza", like: ["segment", "arc", "chord"] },
  segment: { def: "the region between a chord and an arc", like: ["sector", "arc", "chord"] },
  tangent: { def: "a straight line outside the circle that touches it at exactly one point", like: ["chord", "radius", "diameter"] }
};

function circleSvg(part) {
  const cx = 120, cy = 105, r = 72;
  const P = a => [f(cx + r * Math.cos(rad(a))), f(cy - r * Math.sin(rad(a)))];
  const a1 = randInt(0, 359), a2 = a1 + randInt(70, 130);
  const [x1, y1] = P(a1), [x2, y2] = P(a2);
  const thick = `stroke="${BLUE}" stroke-width="4.5" fill="none" stroke-linecap="round"`;
  let back = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="2"/>`;
  let top = "";
  if (part === "centre") top = `<circle cx="${cx}" cy="${cy}" r="6" fill="${BLUE}"/>`;
  else back += `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${INK}"/>`;
  if (part === "radius") top = `<path d="M${cx} ${cy}L${x1} ${y1}" ${thick}/>`;
  if (part === "diameter") { const [x3, y3] = P(a1 + 180); top = `<path d="M${x3} ${y3}L${x1} ${y1}" ${thick}/>`; }
  if (part === "chord") top = `<path d="M${x1} ${y1}L${x2} ${y2}" ${thick}/>`;
  if (part === "circumference") top = `<circle cx="${cx}" cy="${cy}" r="${r}" ${thick}/>`;
  if (part === "arc") top = `<path d="M${x1} ${y1}A${r} ${r} 0 0 0 ${x2} ${y2}" ${thick}/>`;
  if (part === "sector") top = `<path d="M${cx} ${cy}L${x1} ${y1}A${r} ${r} 0 0 0 ${x2} ${y2}Z" fill="${BLUE}" fill-opacity="0.35" stroke="${BLUE}" stroke-width="2.5"/>`;
  if (part === "segment") top = `<path d="M${x1} ${y1}A${r} ${r} 0 0 0 ${x2} ${y2}Z" fill="${BLUE}" fill-opacity="0.35" stroke="${BLUE}" stroke-width="2.5"/>`;
  if (part === "tangent") {
    const [tx, ty] = P(a1), dx = -Math.sin(rad(a1)), dy = -Math.cos(rad(a1));
    top = `<path d="M${f(tx - 75 * dx)} ${f(ty - 75 * dy)}L${f(tx + 75 * dx)} ${f(ty + 75 * dy)}" ${thick}/>`;
  }
  return svgWrap(240, 210, back + top, "Circle", 280);
}

/* ---------------------------------------------------------
   Congruent shapes on squared paper
   --------------------------------------------------------- */

const GRID_SHAPES = [
  [[0, 0], [2, 0], [2, 1], [1, 1], [1, 3], [0, 3]],
  [[0, 0], [3, 0], [0, 2]],
  [[0, 0], [3, 0], [2, 2], [0, 2]],
  [[0, 0], [2, 0], [2, 1], [3, 1], [3, 2], [1, 2], [1, 1], [0, 1]],
  [[0, 0], [3, 0], [3, 1], [2, 1], [2, 2], [1, 2], [1, 1], [0, 1]],
  [[0, 0], [3, 1], [1, 3]],
  [[0, 0], [3, 0], [3, 1], [1, 3], [0, 3]]
];
const norm = pts => { const mx = Math.min(...pts.map(p => p[0])), my = Math.min(...pts.map(p => p[1])); return pts.map(([x, y]) => [x - mx, y - my]); };
const rot90 = pts => norm(pts.map(([x, y]) => [-y, x]));
const flip = pts => norm(pts.map(([x, y]) => [-x, y]));
const anyPose = pts => { let p = norm(pts); for (let k = randInt(0, 3); k > 0; k--) p = rot90(p); return Math.random() < 0.5 ? flip(p) : p; };
const key = pts => norm(pts).map(p => p.join(",")).sort().join(" ");
function canon(pts) {
  let best = null, p = norm(pts);
  for (let r = 0; r < 4; r++) {
    for (const q of [p, flip(p)]) { const k = key(q); if (best === null || k < best) best = k; }
    p = rot90(p);
  }
  return best;
}
const size = pts => [Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];

function congruenceSvg(panels) {
  /* P on the left, A B / C D in a square to its right */
  const cell = 14, n = 7, pw = n * cell, gap = 22, top = 20;
  const at = i => (i === 0 ? [8, top + (pw + gap) / 2] : [8 + ((i - 1) % 2 + 1) * (pw + gap), top + Math.floor((i - 1) / 2) * (pw + gap)]);
  let body = "";
  panels.forEach(({ label, pts }, i) => {
    const [ox, oy] = at(i);
    body += `<g stroke="#c9d3de" stroke-width="0.8">`;
    for (let k = 0; k <= n; k++) body += `<path d="M${ox + k * cell} ${oy}v${pw}M${ox} ${oy + k * cell}h${pw}"/>`;
    body += `</g>`;
    const [w, h] = size(pts);
    const dx = Math.floor((n - w) / 2), dy = Math.floor((n - h) / 2);
    const d = pts.map(([x, y], j) => `${j ? "L" : "M"}${ox + (x + dx) * cell} ${oy + (n - y - dy) * cell}`).join("") + "Z";
    body += `<path d="${d}" fill="${i === 0 ? "#fde2c4" : SOFT}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
    body += `<text x="${ox + pw / 2}" y="${oy - 10}" font-size="15" font-weight="700">${label}</text>`;
  });
  const w = 16 + 3 * pw + 2 * gap, h = top + 2 * pw + gap + 6;
  return svgWrap(w, h, body, "Shapes on squared paper", 420);
}

/* ---------------------------------------------------------
   The generators
   --------------------------------------------------------- */

export const GEOMETRY_GENERATORS = {
  /* --- arrays and bar models --- */

  /* rows of x + b → expand */
  "bm-array"() {
    const v = pick(VARS), a = randInt(2, 5), b = randInt(1, 5);
    const answer = `${a}${v} + ${a * b}`;
    return {
      stem: `Each row of the array is ${v} + ${b}. Write the total without brackets, as simply as you can.`,
      svg: arraySvg(a, b, v), match: "expand", answer,
      choices: algWrongs(answer, "expand", [`${a}${v} + ${b}`, `${v} + ${a * b}`, `${a}${v} + ${a + b}`, `${a + b}${v}`, `${b}${v} + ${a * b}`]),
      explain: `There are ${a} rows, so ${a} lots of ${v} and ${a} lots of ${b}: ${a}(${v} + ${b}) = ${a}${v} + ${a * b}.`
    };
  },

  /* rows of x + b → with brackets */
  "bm-array-br"() {
    const v = pick(VARS), a = randInt(2, 5), b = randInt(1, 5);
    const answer = `${a}(${v} + ${b})`;
    return {
      stem: `Write the total of this array as an expression with brackets.`,
      svg: arraySvg(a, b, v), match: "factor", answer,
      choices: algWrongs(answer, "factor", [`${b}(${v} + ${a})`, `${a}(${v} + ${a * b})`, `${a}${v} + ${b}`, `${a + b}(${v} + 1)`, `${v}(${a} + ${b})`]),
      explain: `Every row is the same, ${v} + ${b}, and there are ${a} rows: ${a} × (${v} + ${b}) = ${a}(${v} + ${b}). Check: it expands to ${a}${v} + ${a * b}.`
    };
  },

  /* bar of k parts, each v + b → total */
  "bm-bar"() {
    const v = pick(VARS), k = randInt(2, 6), b = randInt(1, 9);
    const answer = `${k}${v} + ${k * b}`;
    return {
      stem: `The bar is split into ${k} equal parts, each ${v} + ${b}. Write the whole bar without brackets.`,
      svg: barSvg(k, `${v} + ${b}`, "?"), match: "expand", answer,
      choices: algWrongs(answer, "expand", [`${k}${v} + ${b}`, `${v} + ${k * b}`, `${k}${v} + ${k + b}`, `${k + b}${v}`]),
      explain: `${k} parts of ${v} + ${b} make ${k}(${v} + ${b}) = ${k}${v} + ${k * b}: ${k} lots of ${v} and ${k} lots of ${b}.`
    };
  },

  /* bar total kv + kb split into k → one part */
  "bm-part"() {
    const v = pick(VARS), k = randInt(2, 6), b = randInt(1, 9);
    const answer = `${v} + ${b}`;
    return {
      stem: `The whole bar is ${k}${v} + ${k * b}. It is split into ${k} equal parts. What is one part?`,
      svg: barSvg(k, "?", `${k}${v} + ${k * b}`), match: "alg", answer,
      choices: algWrongs(answer, "alg", [`${v} + ${k * b}`, `${k}${v} + ${b}`, `${v} + ${b * 2}`, `${v} + ${k}`, `${k}${v}`]),
      explain: `Share both terms between the ${k} parts: ${k}${v} ÷ ${k} = ${v} and ${k * b} ÷ ${k} = ${b}. So each part is ${v} + ${b}, and ${k}${v} + ${k * b} = ${k}(${v} + ${b}).`
    };
  },

  /* which expression is the same? */
  "bm-same"() {
    const v = pick(VARS), k = randInt(2, 6), b = randInt(2, 9);
    const from = `${k}${v} + ${k * b}`, answer = `${k}(${v} + ${b})`;
    return {
      type: "mcq",
      stem: `Which expression is equivalent to ${from}?`,
      answer,
      choices: algWrongs(answer, "alg", [`${k}(${v} + ${k * b})`, `${k * b}(${v} + ${k})`, `${b}(${v} + ${k})`, `${v}(${k} + ${k * b})`]),
      explain: `Take out the common factor ${k}: ${k}${v} = ${k} × ${v} and ${k * b} = ${k} × ${b}, so ${from} = ${answer}. Check by expanding.`
    };
  },

  /* true or false: a(x + b) = ax + b? */
  "bm-tf"() {
    const v = pick(VARS), a = randInt(2, 7), b = randInt(1, 9) * pick([1, 1, -1]);
    const right = Math.random() < 0.5;
    const rhs = right ? `${a}${v}${sgn(a * b)}` : pick([`${a}${v}${sgn(b)}`, `${v}${sgn(a * b)}`, ...(a + b !== a * b ? [`${a}${v}${sgn(a + b)}`] : [])]);
    return {
      type: "tf",
      stem: `${a}(${v}${sgn(b)}) is equivalent to ${rhs}.`,
      answer: right,
      explain: `${a} multiplies both terms in the bracket: ${a}(${v}${sgn(b)}) = ${a}${v}${sgn(a * b)}${right ? "." : ` — not ${rhs}.`}`
    };
  },

  /* --- angles in parallel lines --- */

  /* find the missing angle */
  "par-find"() {
    const theta = parTheta(), kind = pick(["corresponding", "alternate", "co-interior"]);
    let [k1, k2] = pick(PAIRS[kind]);
    if (Math.random() < 0.5) [k1, k2] = [k2, k1];
    const a = angleAt(theta, k1), x = angleAt(theta, k2);
    return {
      stem: "The arrows show the two lines are parallel. Find the angle x.",
      svg: parallelSvg(theta, { [k1]: deg(a), [k2]: "x" }),
      answer: deg(x),
      choices: wrongDeg(x, [180 - x, 360 - a, 90 - (x % 90) || 45]),
      explain: `${PAIR_RULE[kind]}${kind === "co-interior" ? `, so x = 180 − ${a} = ${x}°.` : `, so x = ${a}°.`}`
    };
  },

  /* name the angle pair */
  "par-name"() {
    const theta = parTheta();
    const kind = pick(["corresponding", "corresponding", "alternate", "alternate", "co-interior", "co-interior", "vertically opposite"]);
    let pair;
    if (kind === "vertically opposite") { const at = pick(["P", "Q"]); pair = pick([[`${at}ur`, `${at}ll`], [`${at}ul`, `${at}lr`]]); }
    else pair = pick(PAIRS[kind]);
    const [k1, k2] = shuffled(pair);
    return {
      type: "mcq",
      stem: "The arrows show the two lines are parallel. What type of angle pair are a and b?",
      svg: parallelSvg(theta, { [k1]: "a", [k2]: "b" }),
      answer: `${kind} angles`,
      choices: ["corresponding", "alternate", "co-interior", "vertically opposite"].filter(k => k !== kind).map(k => `${k} angles`),
      explain: `${PAIR_RULE[kind]}. ${{ corresponding: "They sit in the same position at each crossing.", alternate: "They are between the parallel lines, on opposite sides of the line that crosses them.", "co-interior": "They are between the parallel lines, on the same side of the line that crosses them.", "vertically opposite": "They are opposite each other where two lines cross." }[kind]}`
    };
  },

  /* an equation from an angle pair */
  "par-eq"() {
    for (;;) {
      const theta = parTheta(), kind = pick(["corresponding", "alternate", "co-interior"]);
      let [k1, k2] = pick(PAIRS[kind]);
      if (Math.random() < 0.5) [k1, k2] = [k2, k1];
      const a = angleAt(theta, k1), target = angleAt(theta, k2);
      const m = pick([2, 3, 4]), x = randInt(8, Math.floor(target / m)), c = target - m * x;
      if (c < 0 || c > 60 || c === 0) continue;
      const expr = `${m}x + ${c}`;
      return {
        stem: `The arrows show the two lines are parallel. Find x.`,
        svg: parallelSvg(theta, { [k1]: deg(a), [k2]: expr }),
        answer: String(x),
        accept: [deg(x)],
        choices: three(String(x), [Math.round((a + c) / m), Math.round((180 - a - c) / m), Math.round((a - c) / m) === x ? x + 3 : Math.round((a - c) / m), a - c, x + 5, x - 5, x + 1, x + 2, x + 3].filter(n => n > 0).map(String)),
        explain: `${PAIR_RULE[kind]}, so ${expr} = ${target}${kind === "co-interior" ? ` (180 − ${a})` : ""}. Then ${m}x = ${target} − ${c} = ${target - c}, and x = ${target - c} ÷ ${m} = ${x}.`
      };
    }
  },

  /* --- polygons --- */

  "pg-lines"() {
    const s = pick(SHAPES);
    return {
      stem: `How many lines of symmetry does this ${s.name}${s.note || ""} have?`,
      svg: shapeSvg(s.pts, s.name), answer: String(s.lines), accept: zeroAccept(s.lines),
      choices: numWrongs(s.lines, [s.rot === s.lines ? s.lines + 2 : s.rot, s.pts.length, s.lines ? 0 : 2]),
      explain: s.lines
        ? `A ${s.name} has ${s.lines} line${s.lines > 1 ? "s" : ""} of symmetry: fold along ${s.lines > 1 ? "any of them" : "it"} and the two halves match exactly.`
        : `A ${s.name}${s.note || ""} has no lines of symmetry: there is nowhere to fold it so the halves match.`
    };
  },

  "pg-rot"() {
    const s = pick(SHAPES);
    return {
      stem: `What is the order of rotational symmetry of this ${s.name}${s.note || ""}?`,
      svg: shapeSvg(s.pts, s.name), answer: String(s.rot), accept: [`order ${s.rot}`],
      choices: numWrongs(s.rot, [s.rot === 1 ? 0 : s.lines === s.rot ? s.rot * 2 : s.lines, s.pts.length === s.rot ? s.rot + 1 : s.pts.length, s.rot === 1 ? 2 : 1]),
      explain: s.rot === 1
        ? `It only looks the same once in a full turn (back where it started), so its order is 1 — that means no rotational symmetry. (Order 0 doesn't exist.)`
        : `Turn it a full circle: it looks exactly the same ${s.rot} times, so the order of rotational symmetry is ${s.rot}.`
    };
  },

  "pg-par"() {
    const s = pick(SHAPES.filter(x => x.pts.length < 7));
    return {
      stem: `How many pairs of parallel sides does this ${s.name}${s.note || ""} have?`,
      svg: shapeSvg(s.pts, s.name), answer: String(s.par), accept: zeroAccept(s.par),
      choices: numWrongs(s.par, [s.par === 2 ? 1 : 2, s.pts.length, s.par === 0 ? 1 : 0]),
      explain: s.par
        ? `Parallel sides never meet, however far they go. A ${s.name} has ${s.par} pair${s.par > 1 ? "s" : ""} of them.`
        : `None of the sides of a ${s.name} are parallel — extend any two and they meet.`
    };
  },

  /* number of diagonals of an n-sided polygon */
  "pg-diag"() {
    const n = pick([4, 5, 6, 7, 8, 9, 10]), d = (n * (n - 3)) / 2;
    return {
      stem: `How many diagonals does ${n === 8 ? "an" : "a"} ${POLY_NAMES[n]} (${n} sides) have?`,
      svg: shapeSvg(regular(n), POLY_NAMES[n]), answer: String(d),
      choices: numWrongs(d, [n * (n - 3), n, n - 3, (n * (n - 1)) / 2]),
      explain: `From each of the ${n} corners you can draw a diagonal to ${n - 3} others (not to itself or its two neighbours). That counts every diagonal twice: ${n} × ${n - 3} ÷ 2 = ${d}.`
    };
  },

  /* angle sum of a polygon */
  "pg-sum"() {
    const n = pick([3, 4, 5, 6, 7, 8, 9, 10, 12]), s = (n - 2) * 180;
    return {
      stem: `What do the interior angles of ${n === 8 ? "an" : "a"} ${POLY_NAMES[n]} (${n} sides) add up to?`,
      answer: deg(s),
      choices: three(deg(s), [n * 180, (n - 1) * 180, 360, s + 180, s - 180].map(deg)),
      explain: `Split it into triangles from one corner: a ${n}-sided shape makes ${n - 2} triangles, each 180°. ${n - 2} × 180 = ${s}°.`
    };
  },

  /* which quadrilateral fits the description? */
  "pg-which"() {
    const RIDDLES = [
      ["4 equal sides but no right angles", "rhombus"],
      ["exactly one pair of parallel sides", "trapezium"],
      ["two pairs of equal sides next to each other, and no parallel sides", "kite"],
      ["two pairs of parallel sides, but no lines of symmetry", "parallelogram"],
      ["4 right angles, and only 2 lines of symmetry", "rectangle"],
      ["4 lines of symmetry", "square"],
      ["diagonals that cross at right angles, and only 1 line of symmetry", "kite"],
      ["equal diagonals, 4 equal sides", "square"],
      ["rotational symmetry of order 2 and no right angles, with sides that are not all equal", "parallelogram"]
    ];
    const [text, name] = pick(RIDDLES);
    const others = ["square", "rectangle", "rhombus", "parallelogram", "trapezium", "kite"].filter(n => n !== name);
    return {
      type: "mcq",
      stem: `Which quadrilateral has ${text}?`,
      answer: name,
      choices: shuffled(others).slice(0, 3),
      explain: {
        square: "A square has 4 equal sides, 4 right angles, 4 lines of symmetry and equal diagonals that cross at right angles.",
        rectangle: "A rectangle has 4 right angles and 2 lines of symmetry (through the middles of opposite sides).",
        rhombus: "A rhombus has 4 equal sides and two pairs of parallel sides, but its angles aren't right angles.",
        parallelogram: "A parallelogram has two pairs of parallel sides and rotational symmetry of order 2, but no lines of symmetry.",
        trapezium: "A trapezium has exactly one pair of parallel sides.",
        kite: "A kite has two pairs of equal sides next to each other, 1 line of symmetry, and diagonals that cross at right angles."
      }[name]
    };
  },

  /* --- constructions --- */

  "con-which"() {
    const a = randInt(4, 9), b = randInt(4, 9), c = randInt(4, 9), A = randInt(35, 75), B = randInt(35, 75);
    const kind = pick(["SSS", "SAS", "ASA"]);
    const text = {
      SSS: `sides ${a} cm, ${b} cm and ${Math.min(a + b - 1, Math.max(Math.abs(a - b) + 1, c))} cm`,
      SAS: `sides ${a} cm and ${b} cm with an angle of ${A}° between them`,
      ASA: `a ${a} cm side with angles of ${A}° and ${B}° at its two ends`
    }[kind];
    const names = { SSS: "SSS — three sides", SAS: "SAS — two sides and the angle between them", ASA: "ASA — two angles and the side between them" };
    return {
      type: "mcq",
      stem: `You are asked to construct a triangle with ${text}. Which kind of construction is it?`,
      answer: names[kind],
      choices: Object.keys(names).filter(k => k !== kind).map(k => names[k]).concat("RHS — right angle, hypotenuse, side"),
      explain: {
        SSS: "Three sides are given: SSS. Draw one side with a ruler, then use compasses set to the other two lengths for arcs from each end.",
        SAS: "Two sides and the angle between them: SAS. Draw one side, measure the angle at one end with a protractor, then measure the second side along it.",
        ASA: "Two angles and the side between them: ASA. Draw the side, then measure an angle at each end with a protractor; where the lines cross is the third corner."
      }[kind]
    };
  },

  /* can these three lengths make a triangle? */
  "con-ineq"() {
    const a = randInt(2, 9), b = randInt(2, 9);
    const mode = pick(["yes", "yes", "flat", "no"]);
    const c = mode === "yes" ? randInt(Math.abs(a - b) + 1, a + b - 1) : mode === "flat" ? a + b : a + b + randInt(1, 4);
    const sides = shuffled([a, b, c]), longest = Math.max(a, b, c), others = [a, b, c].sort((x, y) => x - y).slice(0, 2);
    const ok = mode === "yes";
    return {
      type: "tf",
      stem: `A triangle can be constructed with sides ${sides[0]} cm, ${sides[1]} cm and ${sides[2]} cm.`,
      answer: ok,
      explain: `The two shorter sides must add up to MORE than the longest side. ${others[0]} + ${others[1]} = ${others[0] + others[1]}, ${ok ? `which is more than ${longest}, so it works.` : `which is ${others[0] + others[1] === longest ? "only equal to" : "less than"} ${longest} — the arcs ${others[0] + others[1] === longest ? "only meet on the line, so it would be flat" : "never meet"}.`}`
    };
  },

  /* ASA: the third angle */
  "con-third"() {
    const A = randInt(30, 80), B = randInt(30, 80), C = 180 - A - B;
    return {
      stem: `A triangle is constructed with angles of ${A}° and ${B}° at the ends of one side. What will the third angle measure?`,
      answer: deg(C),
      choices: wrongDeg(C, [360 - A - B, A + B, 90 - (C % 90) || 45]),
      explain: `The angles in a triangle add up to 180°: 180 − ${A} − ${B} = ${C}°. Measuring it on your drawing is a good check.`
    };
  },

  /* --- circles --- */

  "ci-part"() {
    const part = pick(Object.keys(CIRCLE_PARTS));
    return {
      type: "mcq",
      stem: `What is the part shown in blue called?`,
      svg: circleSvg(part),
      answer: part,
      choices: CIRCLE_PARTS[part].like,
      explain: `This is the ${part}: ${CIRCLE_PARTS[part].def}.`
    };
  },

  "ci-def"() {
    const part = pick(Object.keys(CIRCLE_PARTS));
    return {
      type: "mcq",
      stem: `What is the name for ${CIRCLE_PARTS[part].def}?`,
      answer: part,
      choices: CIRCLE_PARTS[part].like.filter(p => p !== "perimeter of a sector").concat(part === "circumference" ? ["radius"] : []),
      explain: `That's the ${part}.`
    };
  },

  /* radius ↔ diameter */
  "ci-rd"() {
    const unit = pick(["cm", "cm", "m"]);
    if (Math.random() < 0.5) {
      const r = randInt(2, 25);
      return {
        stem: `A circle has a radius of ${r} ${unit}. What is its diameter?`,
        answer: `${2 * r} ${unit}`,
        choices: three(`${2 * r} ${unit}`, [r / 2, r, r * r, 3 * r, r + 2].map(n => `${n} ${unit}`)),
        explain: `The diameter goes right across through the centre — two radii: 2 × ${r} = ${2 * r} ${unit}.`
      };
    }
    const d = randInt(4, 40), r = d / 2;
    return {
      stem: `A circle has a diameter of ${d} ${unit}. What is its radius?`,
      answer: `${r} ${unit}`,
      choices: three(`${r} ${unit}`, [2 * d, d, d / 4, r + 1].map(n => `${n} ${unit}`)),
      explain: `The radius is half the diameter: ${d} ÷ 2 = ${r} ${unit}.`
    };
  },

  /* --- congruence --- */

  "cg-grid"() {
    for (;;) {
      const base = pick(GRID_SHAPES);
      const c0 = canon(base);
      const [w, h] = size(base);
      const twin = anyPose(base);
      const pool = [];
      if (Math.max(w, h) <= 3) pool.push({ pts: anyPose(base.map(([x, y]) => [2 * x, 2 * y])), why: "an enlargement — same shape but bigger (similar, not congruent)" });
      pool.push({ pts: anyPose(base.map(([x, y]) => [x === w ? x + 1 : x, y])), why: "stretched one way" });
      pool.push({ pts: anyPose(base.map(([x, y]) => [x, y === h ? y + 1 : y])), why: "stretched the other way" });
      pool.push({ pts: anyPose(pick(GRID_SHAPES.filter(s => s !== base))), why: "a different shape" });
      const odd = shuffled(pool).slice(0, 3);
      if (odd.some(o => canon(o.pts) === c0 || Math.max(...size(o.pts)) > 6)) continue;
      if (new Set(odd.map(o => canon(o.pts))).size < 3) continue;
      const order = shuffled([{ pts: twin, right: true }, ...odd]);
      const letters = ["A", "B", "C", "D"];
      const answer = letters[order.findIndex(o => o.right)];
      return {
        type: "mcq",
        stem: "Which shape is congruent to shape P?",
        svg: congruenceSvg([{ label: "P", pts: norm(base) }, ...order.map((o, i) => ({ label: letters[i], pts: o.pts }))]),
        answer,
        choices: letters.filter(l => l !== answer),
        explain: `Shape ${answer} is exactly the same shape and size as P — it has just been turned or flipped over. Congruent shapes match exactly, side for side.`
      };
    }
  },

  /* triangles from their three sides */
  "cg-sides"() {
    for (;;) {
      const a = randInt(3, 9), b = randInt(3, 9), c = randInt(Math.abs(a - b) + 1, a + b - 1);
      if (new Set([a, b, c]).size < 3) continue;
      const fmt = s => s.map(n => `${n} cm`).join(", ");
      const answer = fmt(shuffled([a, b, c]));
      const choices = [fmt([2 * a, 2 * b, 2 * c]), fmt([a, b, c + 1]), fmt([a + 1, b + 1, c + 1])];
      return {
        type: "mcq",
        stem: `A triangle has sides ${a} cm, ${b} cm and ${c} cm. Which triangle is congruent to it?`,
        answer,
        choices,
        explain: `Congruent triangles have exactly the same three sides (in any order) — the same shape and the same size. Doubling every side makes a similar triangle, not a congruent one.`
      };
    }
  }
};
