/* =========================================================
   Year 7 maths (summer term): coordinates, lines, perimeter and
   area, transformations — fresh numbers and drawings every ask
   (merged into GENERATORS in gen/ks3maths.js).
   Coordinates are answered as "(3, −2)" — with or without the
   brackets (accept), spaces and the kind of minus don't matter.
   Areas are answered with the unit "24 cm²" (also cm2, cm^2,
   sq cm) or just the number — the stem says which unit.
   Tested by tools/test-maths.mjs (400 runs each).
   ========================================================= */

import { randInt } from "../core/utils.js";

const INK = "#1f2933";
const BLUE = "#1c64f2";
const RED = "#c2410c";
const SOFT = "#e8eef5";
const FONT = "font-family:Andika,'Comic Sans MS',system-ui,sans-serif";
const MINUS = "−";

const pick = arr => arr[randInt(0, arr.length - 1)];
const shuffled = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const f = n => Math.round(n * 10) / 10;
const num = n => (n < 0 ? MINUS : "") + String(Math.abs(Math.round(n * 100) / 100));
const pt = (x, y) => `(${num(x)}, ${num(y)})`;
const ptAccept = (x, y) => [`${num(x)}, ${num(y)}`];
const nz = (a, b) => { let v; do { v = randInt(a, b); } while (v === 0); return v; };
const svgWrap = (w, h, body, label, maxW) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="max-width:${maxW}px" role="img" aria-label="${label}">` +
  `<style>text{${FONT};fill:${INK};text-anchor:middle;dominant-baseline:central}</style>${body}</svg>`;

/* three distinct wrong strings */
function three(answer, list) {
  const out = [];
  for (const w of list) {
    const s = String(w);
    if (out.length === 3) break;
    if (s !== answer && !out.includes(s)) out.push(s);
  }
  return out;
}
/* wrong points, as strings, filled up with near points */
function wrongPts(x, y, cands) {
  const list = cands.map(([a, b]) => pt(a, b));
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]]) list.push(pt(x + dx, y + dy));
  return three(pt(x, y), list);
}

/* ---------------------------------------------------------
   A coordinate grid. opts: { x: [min, max], y: [min, max],
   points: [{ x, y, label }], lines: [{ x } | { y }, label],
   polys: [{ pts, label, fill }] }
   --------------------------------------------------------- */
export function gridSvg({ x: [x0, x1] = [-6, 6], y: [y0, y1] = [-6, 6], points = [], lines = [], polys = [], every = 1 }) {
  const c = Math.min(22, 264 / Math.max(x1 - x0, y1 - y0));
  const m = 22;
  const X = x => m + (x - x0) * c, Y = y => m + (y1 - y) * c;
  const W = 2 * m + (x1 - x0) * c, H = 2 * m + (y1 - y0) * c;
  let b = `<g stroke="#d5dde6" stroke-width="0.8">`;
  for (let i = x0; i <= x1; i++) b += `<path d="M${f(X(i))} ${f(Y(y0))}V${f(Y(y1))}"/>`;
  for (let j = y0; j <= y1; j++) b += `<path d="M${f(X(x0))} ${f(Y(j))}H${f(X(x1))}"/>`;
  b += `</g><g stroke="${INK}" stroke-width="1.6">`;
  if (x0 <= 0 && x1 >= 0) b += `<path d="M${f(X(0))} ${f(Y(y0))}V${f(Y(y1))}"/>`;
  if (y0 <= 0 && y1 >= 0) b += `<path d="M${f(X(x0))} ${f(Y(0))}H${f(X(x1))}"/>`;
  b += `</g>`;
  const ax = y0 <= 0 && y1 >= 0 ? 0 : y0, ay = x0 <= 0 && x1 >= 0 ? 0 : x0;
  for (let i = x0; i <= x1; i++) if (i !== 0 && i % every === 0) b += `<text x="${f(X(i))}" y="${f(Y(ax) + 9)}" font-size="9">${num(i)}</text>`;
  for (let j = y0; j <= y1; j++) if (j !== 0 && j % every === 0) b += `<text x="${f(X(ay) - 9)}" y="${f(Y(j))}" font-size="9">${num(j)}</text>`;
  if (x0 <= 0 && y0 <= 0) b += `<text x="${f(X(0) - 7)}" y="${f(Y(0) + 8)}" font-size="9">0</text>`;
  b += `<text x="${f(X(x1) + 10)}" y="${f(Y(ax))}" font-size="13" font-style="italic">x</text>`;
  b += `<text x="${f(X(ay))}" y="${f(Y(y1) - 11)}" font-size="13" font-style="italic">y</text>`;
  for (const p of polys) {
    const d = p.pts.map(([a, q], i) => `${i ? "L" : "M"}${f(X(a))} ${f(Y(q))}`).join("") + "Z";
    b += `<path d="${d}" fill="${p.fill || SOFT}" fill-opacity="0.85" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
    if (p.label) {
      const cx = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length, cy = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length;
      b += `<text x="${f(X(cx))}" y="${f(Y(cy))}" font-size="13" font-weight="700">${p.label}</text>`;
    }
  }
  for (const l of lines) {
    if ("x" in l) b += `<path d="M${f(X(l.x))} ${f(Y(y0) + 4)}V${f(Y(y1) - 4)}" stroke="${BLUE}" stroke-width="2.6"${l.dash ? ` stroke-dasharray="7 5"` : ""}/>`;
    else b += `<path d="M${f(X(x0) - 4)} ${f(Y(l.y))}H${f(X(x1) + 4)}" stroke="${BLUE}" stroke-width="2.6"${l.dash ? ` stroke-dasharray="7 5"` : ""}/>`;
    if (l.label) {
      const [tx, ty] = "x" in l ? [X(l.x) + 4, Y(y1) - 11] : [X(x1) - 18, Y(l.y) - 9];
      b += `<text x="${f(tx)}" y="${f(ty)}" font-size="12" style="fill:${BLUE}" font-weight="700">${l.label}</text>`;
    }
  }
  for (const p of points) {
    b += `<circle cx="${f(X(p.x))}" cy="${f(Y(p.y))}" r="${p.small ? 3 : 4.5}" fill="${p.color || RED}"/>`;
    if (p.label) b += `<text x="${f(X(p.x) + 10)}" y="${f(Y(p.y) - 10)}" font-size="13" font-weight="700">${p.label}</text>`;
  }
  return svgWrap(f(W), f(H), b, "Coordinate grid", 380);
}

/* a column vector, drawn with brackets */
function vectorSvg(p, q) {
  const b = `<path d="M22 6Q10 40 22 74M70 6Q82 40 70 74" stroke="${INK}" stroke-width="2" fill="none"/>` +
    `<text x="46" y="24" font-size="20">${num(p)}</text><text x="46" y="56" font-size="20">${num(q)}</text>`;
  return svgWrap(92, 80, b, `Column vector ${num(p)} over ${num(q)}`, 110);
}

/* ---------------------------------------------------------
   Shapes with lengths for perimeter and area
   --------------------------------------------------------- */
const UNIT_WORD = { cm: "centimetres", m: "metres", mm: "millimetres" };
function areaAns(n, u) {
  const v = num(n);
  return { answer: `${v} ${u}²`, accept: [v, `${v} ${u}2`, `${v} ${u}^2`, `${v} sq ${u}`, `${v} square ${UNIT_WORD[u]}`] };
}

function shapeFig(pts, labels, extra = "") {
  /* pts in units, y up; scaled into a 240 × 170 box */
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const s = Math.min(200 / w, 120 / h);
  const ox = 60 + (200 - w * s) / 2, oy = 26 + h * s;
  const P = ([x, y]) => [f(ox + (x - Math.min(...xs)) * s), f(oy - (y - Math.min(...ys)) * s)];
  let b = `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${P(p).join(" ")}`).join("")}Z" fill="${SOFT}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
  b += extra ? extra(P) : "";
  for (const [p1, p2, text, side = 1] of labels) {
    const [x1, y1] = P(p1), [x2, y2] = P(p2);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = (y2 - y1) / len, ny = -(x2 - x1) / len;
    const off = 15 + Math.abs(nx) * 16;   /* side labels sit further out: the text is wide */
    b += `<text x="${f((x1 + x2) / 2 + nx * off * side)}" y="${f((y1 + y2) / 2 + ny * off * side)}" font-size="13">${text}</text>`;
  }
  return svgWrap(320, oy + 30, b, "Shape with lengths", 360);
}
/* the perpendicular height: dashed, a right-angle mark at the foot, its length beside it */
const dashed = (a, b2, text) => P => {
  const [x1, y1] = P(a), [x2, y2] = P(b2);
  return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="5 4"/>` +
    `<path d="M${x2} ${y2 - 10}h10v10" fill="none" stroke="${INK}" stroke-width="1.2"/>` +
    `<text x="${f(x1 + 8)}" y="${f((y1 + y2) / 2)}" font-size="13" style="text-anchor:start;fill:${BLUE}">${text}</text>`;
};

/* ---------------------------------------------------------
   Transformations
   --------------------------------------------------------- */
const inGrid = (pts, lim = 6) => pts.every(([x, y]) => Math.abs(x) <= lim && Math.abs(y) <= lim);
const ROT = {
  "90° clockwise": ([x, y]) => [y, -x],
  "90° anticlockwise": ([x, y]) => [-y, x],
  "180°": ([x, y]) => [-x, -y]
};
const INFO = {
  translation: "the column vector",
  reflection: "the equation of the mirror line",
  rotation: "the centre, the angle and the direction",
  enlargement: "the scale factor and the centre of enlargement"
};

export const COORD_GENERATORS = {
  /* --- midpoints --- */

  "mid-find"() {
    const x1 = randInt(-9, 12), y1 = randInt(-9, 12);
    let x2, y2;
    do { x2 = randInt(-9, 12); y2 = randInt(-9, 12); } while ((Math.random() < 0.8 && ((x1 + x2) % 2 || (y1 + y2) % 2)) || (x1 === x2 && y1 === y2));
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return {
      stem: `Find the midpoint of the line from A${pt(x1, y1)} to B${pt(x2, y2)}.`,
      answer: pt(mx, my), accept: ptAccept(mx, my),
      choices: wrongPts(mx, my, [[x1 + x2, y1 + y2], [(x2 - x1) / 2, (y2 - y1) / 2], [my, mx]]),
      explain: `Add and halve each coordinate: x = (${num(x1)} + ${num(x2)}) ÷ 2 = ${num(mx)}, y = (${num(y1)} + ${num(y2)}) ÷ 2 = ${num(my)}. The midpoint is ${pt(mx, my)}.`
    };
  },

  "mid-grid"() {
    let x1, y1, x2, y2;
    do { x1 = randInt(-6, 6); y1 = randInt(-6, 6); x2 = randInt(-6, 6); y2 = randInt(-6, 6); }
    while ((x1 + x2) % 2 || (y1 + y2) % 2 || Math.abs(x1 - x2) + Math.abs(y1 - y2) < 4);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return {
      stem: "Find the midpoint of the line segment AB.",
      svg: gridSvg({ points: [{ x: x1, y: y1, label: "A" }, { x: x2, y: y2, label: "B" }] }),
      answer: pt(mx, my), accept: ptAccept(mx, my),
      choices: wrongPts(mx, my, [[x1 + x2, y1 + y2], [my, mx], [(x2 - x1) / 2, (y2 - y1) / 2]]),
      explain: `A is ${pt(x1, y1)} and B is ${pt(x2, y2)}. Halfway across: (${num(x1)} + ${num(x2)}) ÷ 2 = ${num(mx)}; halfway up: (${num(y1)} + ${num(y2)}) ÷ 2 = ${num(my)}. Midpoint ${pt(mx, my)}.`
    };
  },

  /* the other end, from one end and the midpoint */
  "mid-end"() {
    const ax = randInt(-8, 8), ay = randInt(-8, 8);
    let mx, my;
    do { mx = randInt(-6, 9); my = randInt(-6, 9); } while (mx === ax && my === ay);
    const bx = 2 * mx - ax, by = 2 * my - ay;
    return {
      stem: `M${pt(mx, my)} is the midpoint of AB. A is ${pt(ax, ay)}. Find B.`,
      answer: pt(bx, by), accept: ptAccept(bx, by),
      choices: wrongPts(bx, by, [[(ax + mx) / 2, (ay + my) / 2], [mx - ax, my - ay], [ax + mx, ay + my]]),
      explain: `From A to M you go ${num(mx - ax)} across and ${num(my - ay)} up. Go the same again from M: ${num(mx)} + ${num(mx - ax)} = ${num(bx)} and ${num(my)} + ${num(my - ay)} = ${num(by)}. B is ${pt(bx, by)}.`
    };
  },

  /* --- horizontal and vertical lines --- */

  "ln-name"() {
    const vertical = Math.random() < 0.5, k = nz(-5, 5);
    const answer = `${vertical ? "x" : "y"} = ${num(k)}`, other = vertical ? "y" : "x";
    return {
      stem: "What is the equation of the blue line?",
      svg: gridSvg({ lines: [vertical ? { x: k } : { y: k }] }),
      answer, accept: [answer.replace(/ /g, "")],
      choices: three(answer, [`${other} = ${num(k)}`, `${vertical ? "x" : "y"} = ${num(-k)}`, `${other} = ${num(-k)}`]),
      explain: vertical
        ? `Every point on a vertical line has the same x-coordinate, ${num(k)} — e.g. (${num(k)}, 0), (${num(k)}, 3). So its equation is x = ${num(k)}.`
        : `Every point on a horizontal line has the same y-coordinate, ${num(k)} — e.g. (0, ${num(k)}), (3, ${num(k)}). So its equation is y = ${num(k)}.`
    };
  },

  "ln-through"() {
    const vertical = Math.random() < 0.5, k = nz(-8, 8);
    let a, b;
    do { a = randInt(-8, 8); b = randInt(-8, 8); } while (b === a || Math.abs(b) === Math.abs(k) || Math.abs(a) === Math.abs(k));
    const [p, q] = vertical ? [[k, a], [k, b]] : [[a, k], [b, k]];
    const answer = `${vertical ? "x" : "y"} = ${num(k)}`, other = vertical ? "y" : "x";
    return {
      stem: `Which line goes through ${pt(...p)} and ${pt(...q)}?`,
      answer, accept: [answer.replace(/ /g, "")],
      choices: three(answer, [`${other} = ${num(k)}`, `${other} = ${num(a)}`, `${vertical ? "x" : "y"} = ${num(a)}`, `${other} = ${num(b)}`]),
      explain: `Both points have the same ${vertical ? "x" : "y"}-coordinate, ${num(k)}, so they lie on the ${vertical ? "vertical" : "horizontal"} line ${answer}.`
    };
  },

  "ln-point"() {
    const vertical = Math.random() < 0.5, k = nz(-6, 6);
    let o;
    do { o = nz(-7, 7); } while (Math.abs(o) === Math.abs(k));
    const P = vertical ? [k, o] : [o, k];
    const line = `${vertical ? "x" : "y"} = ${num(k)}`;
    return {
      type: "mcq",
      stem: `Which point lies on the line ${line}?`,
      answer: pt(...P),
      choices: three(pt(...P), [pt(P[1], P[0]), vertical ? pt(-k, o) : pt(o, -k), vertical ? pt(o, k) : pt(k, o), pt(o, o)]),
      explain: `On ${line} every point has ${vertical ? "x" : "y"} = ${num(k)}. Only ${pt(...P)} has ${num(k)} as its ${vertical ? "first (x)" : "second (y)"} coordinate.`
    };
  },

  "ln-cross"() {
    const a = nz(-8, 8);
    let b;
    do { b = nz(-8, 8); } while (b === a);
    return {
      stem: `Where do the lines x = ${num(a)} and y = ${num(b)} cross?`,
      answer: pt(a, b), accept: ptAccept(a, b),
      choices: wrongPts(a, b, [[b, a], [a, a], [b, b], [-a, b]]),
      explain: `The point on both lines has x = ${num(a)} and y = ${num(b)}: ${pt(a, b)}. x always comes first.`
    };
  },

  "ln-tf"() {
    const k = nz(-6, 6);
    const v = Math.random() < 0.5 ? "x" : "y";
    const claims = [
      [`The line ${v} = ${num(k)} is vertical.`, v === "x"],
      [`The line ${v} = ${num(k)} is horizontal.`, v === "y"],
      [`The line ${v} = ${num(k)} is parallel to the x-axis.`, v === "y"],
      [`The line ${v} = ${num(k)} is parallel to the y-axis.`, v === "x"],
      [`The point ${pt(k, k + 2)} lies on the line ${v} = ${num(k)}.`, v === "x"]
    ];
    const [stem, answer] = pick(claims);
    return {
      type: "tf", stem, answer,
      explain: v === "x"
        ? `x = ${num(k)} is a vertical line (parallel to the y-axis): every point on it has x-coordinate ${num(k)}.`
        : `y = ${num(k)} is a horizontal line (parallel to the x-axis): every point on it has y-coordinate ${num(k)}.`
    };
  },

  /* --- perimeter and area --- */

  "pa-rect"() {
    const u = pick(["cm", "cm", "m"]), w = randInt(3, 15), h = randInt(2, 12);
    if (w === h) return COORD_GENERATORS["pa-rect"]();
    const area = Math.random() < 0.5;
    const fig = shapeFig([[0, 0], [w, 0], [w, h], [0, h]], [[[0, 0], [w, 0], `${w} ${u}`, -1], [[0, 0], [0, h], `${h} ${u}`, 1]]);
    if (area) {
      const A = areaAns(w * h, u);
      return {
        stem: `Find the area of this rectangle (in ${u}²).`, svg: fig, ...A,
        choices: three(A.answer, [`${2 * (w + h)} ${u}²`, `${w * h} ${u}`, `${w + h} ${u}²`, `${w * h + w} ${u}²`]),
        explain: `Area of a rectangle = length × width = ${w} × ${h} = ${w * h} ${u}². Area is in square units (${u}²).`
      };
    }
    const P = 2 * (w + h);
    return {
      stem: `Find the perimeter of this rectangle.`, svg: fig, answer: `${P} ${u}`,
      choices: three(`${P} ${u}`, [`${w + h} ${u}`, `${w * h} ${u}`, `${P + 2} ${u}`, `${2 * w + h} ${u}`]),
      explain: `Perimeter = the distance all the way round: ${w} + ${h} + ${w} + ${h} = ${P} ${u}. A length, so the unit is just ${u}.`
    };
  },

  "pa-tri"() {
    const u = pick(["cm", "cm", "m"]), b = randInt(3, 16), h = randInt(2, 12), o = randInt(1, b - 1);
    const slant = f(Math.hypot(o, h));
    const A = areaAns((b * h) / 2, u);
    return {
      stem: `Find the area of this triangle (in ${u}²).`,
      svg: shapeFig([[0, 0], [b, 0], [o, h]], [[[0, 0], [b, 0], `${b} ${u}`, -1], [[0, 0], [o, h], `${slant} ${u}`, 1]], dashed([o, h], [o, 0], `${h} ${u}`)),
      ...A,
      choices: three(A.answer, [`${num(b * h)} ${u}²`, `${num((b * slant) / 2)} ${u}²`, `${num(b + h)} ${u}²`, `${num((b * h) / 2)} ${u}`]),
      explain: `Area of a triangle = ½ × base × perpendicular height = ½ × ${b} × ${h} = ${num((b * h) / 2)} ${u}². Use the dashed height (it meets the base at a right angle), not the sloping side.`
    };
  },

  "pa-para"() {
    const u = pick(["cm", "cm", "m"]), b = randInt(4, 14), h = randInt(2, 10), o = randInt(1, 5);
    const slant = f(Math.hypot(o, h));
    const A = areaAns(b * h, u);
    return {
      stem: `Find the area of this parallelogram (in ${u}²).`,
      svg: shapeFig([[0, 0], [b, 0], [b + o, h], [o, h]], [[[0, 0], [b, 0], `${b} ${u}`, -1], [[0, 0], [o, h], `${slant} ${u}`, 1]], dashed([o, h], [o, 0], `${h} ${u}`)),
      ...A,
      choices: three(A.answer, [`${num(b * slant)} ${u}²`, `${num((b * h) / 2)} ${u}²`, `${num(2 * (b + slant))} ${u}²`, `${num(b * h)} ${u}`]),
      explain: `Area of a parallelogram = base × perpendicular height = ${b} × ${h} = ${b * h} ${u}². The sloping side (${slant} ${u}) isn't the height.`
    };
  },

  /* an L-shape: area or perimeter */
  "pa-compound"() {
    const u = pick(["cm", "cm", "m"]), W = randInt(6, 14), H = randInt(6, 14), a = randInt(2, W - 3), b = randInt(2, H - 3);
    const pts = [[0, 0], [W, 0], [W, b], [a, b], [a, H], [0, H]];
    const fig = shapeFig(pts, [[[0, 0], [W, 0], `${W} ${u}`, -1], [[0, 0], [0, H], `${H} ${u}`, 1], [[0, H], [a, H], `${a} ${u}`, 1], [[W, 0], [W, b], `${b} ${u}`, -1]]);
    if (Math.random() < 0.5) {
      const area = a * H + (W - a) * b;
      const A = areaAns(area, u);
      return {
        stem: `Find the area of this shape (in ${u}²). All the corners are right angles.`, svg: fig, ...A,
        choices: three(A.answer, [`${W * H} ${u}²`, `${a * H + W * b} ${u}²`, `${2 * (W + H)} ${u}²`, `${area} ${u}`, `${area + a * b} ${u}²`]),
        explain: `Split it into two rectangles: ${a} × ${H} = ${a * H} and ${W - a} × ${b} = ${(W - a) * b} (the bottom-right part is ${W} − ${a} = ${W - a} wide). Total ${a * H} + ${(W - a) * b} = ${area} ${u}².`
      };
    }
    const P = 2 * (W + H);
    return {
      stem: `Find the perimeter of this shape. All the corners are right angles.`, svg: fig, answer: `${P} ${u}`,
      choices: three(`${P} ${u}`, [`${W + H + a + b} ${u}`, `${P - (W - a)} ${u}`, `${a * H + (W - a) * b} ${u}`, `${P + 2} ${u}`]),
      explain: `Find the missing sides first: ${W} − ${a} = ${W - a} and ${H} − ${b} = ${H - b}. Then add all six: ${W} + ${b} + ${W - a} + ${H - b} + ${a} + ${H} = ${P} ${u}.`
    };
  },

  /* the right answer has the right unit */
  "pa-unit"() {
    const u = pick(["cm", "m", "mm"]), w = randInt(3, 12), h = randInt(2, 9);
    if (w * h === 2 * (w + h) || w === h) return COORD_GENERATORS["pa-unit"]();
    const area = Math.random() < 0.5;
    const answer = area ? `${w * h} ${u}²` : `${2 * (w + h)} ${u}`;
    return {
      type: "mcq",
      stem: `A rectangle is ${w} ${u} long and ${h} ${u} wide. What is its ${area ? "area" : "perimeter"}?`,
      answer,
      choices: area ? [`${w * h} ${u}`, `${2 * (w + h)} ${u}²`, `${2 * (w + h)} ${u}`] : [`${2 * (w + h)} ${u}²`, `${w * h} ${u}²`, `${w * h} ${u}`],
      explain: area
        ? `Area = ${w} × ${h} = ${w * h}, and area is measured in square units: ${u}².`
        : `Perimeter = ${w} + ${h} + ${w} + ${h} = ${2 * (w + h)}, a length — so plain ${u}, not ${u}².`
    };
  },

  /* a missing side from the area */
  "pa-missing"() {
    const u = pick(["cm", "m"]), w = randInt(2, 12), l = randInt(3, 15);
    if (w === l) return COORD_GENERATORS["pa-missing"]();
    return {
      stem: `A rectangle has an area of ${w * l} ${u}². One side is ${w} ${u}. How long is the other side?`,
      answer: `${l} ${u}`,
      choices: three(`${l} ${u}`, [`${w * l - w} ${u}`, `${(w * l) / 2 - w} ${u}`, `${w * l * w} ${u}`, `${l + 1} ${u}`, `${l - 1} ${u}`].filter(c => !c.startsWith("0 ") && !c.startsWith("-"))),
      explain: `Area = length × width, so the other side = ${w * l} ÷ ${w} = ${l} ${u}.`
    };
  },

  /* --- transformations --- */

  "tr-reflect"() {
    for (;;) {
      const x = randInt(-5, 5), y = randInt(-5, 5);
      const kind = pick(["x-axis", "y-axis", "x", "y"]), k = nz(-3, 3);
      let img, line, name;
      if (kind === "x-axis") { img = [x, -y]; line = { y: 0 }; name = "the x-axis"; }
      if (kind === "y-axis") { img = [-x, y]; line = { x: 0 }; name = "the y-axis"; }
      if (kind === "x") { img = [2 * k - x, y]; line = { x: k, label: `x = ${num(k)}` }; name = `the line x = ${num(k)}`; }
      if (kind === "y") { img = [x, 2 * k - y]; line = { y: k, label: `y = ${num(k)}` }; name = `the line y = ${num(k)}`; }
      if (img[0] === x && img[1] === y) continue;
      if (!inGrid([img])) continue;
      const dist = kind === "x" || kind === "y-axis" ? Math.abs(x - (kind === "x" ? k : 0)) : Math.abs(y - (kind === "y" ? k : 0));
      return {
        stem: `Reflect the point P in ${name}. What are the coordinates of its image?`,
        svg: gridSvg({ points: [{ x, y, label: "P" }], lines: [{ ...line, dash: true }] }),
        answer: pt(...img), accept: ptAccept(...img),
        choices: wrongPts(img[0], img[1], [[-x, y], [x, -y], [-x, -y], [y, x]]),
        explain: `P is ${pt(x, y)}, ${dist} square${dist === 1 ? "" : "s"} from the mirror line. The image is the same distance on the other side: ${pt(...img)}. Lines ${kind === "x" || kind === "y-axis" ? "x = …" : "y = …"} only change the ${kind === "x" || kind === "y-axis" ? "x" : "y"}-coordinate.`
      };
    }
  },

  "tr-rotate"() {
    for (;;) {
      const x = randInt(-5, 5), y = randInt(-5, 5);
      if (!x && !y) continue;
      const turn = pick(Object.keys(ROT));
      const c = Math.random() < 0.7 ? [0, 0] : [randInt(-2, 2), randInt(-2, 2)];
      const r = ROT[turn]([x - c[0], y - c[1]]), img = [r[0] + c[0], r[1] + c[1]];
      if (!inGrid([img]) || (img[0] === x && img[1] === y)) continue;
      const others = Object.keys(ROT).filter(t => t !== turn).map(t => { const q = ROT[t]([x - c[0], y - c[1]]); return [q[0] + c[0], q[1] + c[1]]; });
      const centre = c[0] || c[1] ? `the point C${pt(...c)}` : "the origin (0, 0)";
      return {
        stem: `Rotate the point P ${turn} about ${centre}. What are the coordinates of its image?`,
        svg: gridSvg({ points: [{ x, y, label: "P" }, ...(c[0] || c[1] ? [{ x: c[0], y: c[1], label: "C", color: BLUE, small: true }] : [])] }),
        answer: pt(...img), accept: ptAccept(...img),
        choices: wrongPts(img[0], img[1], [...others, [y, x], [-x, y]]),
        explain: `${turn === "180°" ? "A half turn takes P to the opposite side of the centre, the same distance away" : `A quarter turn ${turn.replace("90° ", "")}: trace the line from the centre to P and turn it 90° ${turn.replace("90° ", "")}`} — the image is ${pt(...img)}. Tracing paper helps.`
      };
    }
  },

  "tr-translate"() {
    for (;;) {
      const x = randInt(-6, 6), y = randInt(-6, 6), p = nz(-6, 6), q = nz(-6, 6);
      const img = [x + p, y + q];
      if (!inGrid([img], 9)) continue;
      return {
        stem: `Translate the point ${pt(x, y)} by this column vector. Where does it end up?`,
        svg: vectorSvg(p, q),
        answer: pt(...img), accept: ptAccept(...img),
        choices: wrongPts(img[0], img[1], [[x - p, y - q], [x + q, y + p], [x + p, y - q], [x - p, y + q]]),
        explain: `The top number moves it across (${p > 0 ? `${p} right` : `${-p} left`}), the bottom number up or down (${q > 0 ? `${q} up` : `${-q} down`}): ${num(x)} + ${num(p)} = ${num(img[0])}, ${num(y)} + ${num(q)} = ${num(img[1])}.`
      };
    }
  },

  "tr-vector"() {
    const x = randInt(-6, 6), y = randInt(-6, 6), p = nz(-6, 6), q = nz(-6, 6);
    const say = (a, b) => `${Math.abs(a)} ${a > 0 ? "right" : "left"} and ${Math.abs(b)} ${b > 0 ? "up" : "down"}`;
    const answer = say(p, q);
    return {
      type: "mcq",
      stem: `A translation moves ${pt(x, y)} to ${pt(x + p, y + q)}. Describe it.`,
      answer,
      choices: three(answer, [say(-p, -q), say(q, p), say(p, -q), say(-p, q)]),
      explain: `Across: ${num(x)} → ${num(x + p)} is ${p > 0 ? "+" : MINUS}${Math.abs(p)}. Up/down: ${num(y)} → ${num(y + q)} is ${q > 0 ? "+" : MINUS}${Math.abs(q)}. As a column vector: ${num(p)} on top, ${num(q)} underneath.`
    };
  },

  "tr-enlarge"() {
    for (;;) {
      const k = pick([2, 2, 3]), c = Math.random() < 0.5 ? [0, 0] : [randInt(-3, 3), randInt(-3, 3)];
      const x = randInt(-4, 5), y = randInt(-4, 5);
      if (x === c[0] && y === c[1]) continue;
      const img = [c[0] + k * (x - c[0]), c[1] + k * (y - c[1])];
      const centre = c[0] || c[1] ? `centre ${pt(...c)}` : "centre (0, 0)";
      return {
        stem: `Enlarge the point P${pt(x, y)} by scale factor ${k}, ${centre}. Where is its image?`,
        answer: pt(...img), accept: ptAccept(...img),
        choices: wrongPts(img[0], img[1], [[k * x, k * y], [x + k, y + k], [c[0] + (k + 1) * (x - c[0]), c[1] + (k + 1) * (y - c[1])], [x * k + 1, y * k]]),
        explain: `From the centre to P is ${num(x - c[0])} across and ${num(y - c[1])} up. Multiply both by ${k}: ${num(k * (x - c[0]))} and ${num(k * (y - c[1]))}, measured from the centre again. The image is ${pt(...img)}.`
      };
    }
  },

  /* the scale factor from a drawing */
  "tr-sf"() {
    const k = pick([2, 3]), w = randInt(1, 2), h = randInt(1, 2);
    const tri = Math.random() < 0.5;
    const shape = (x0, y0, s) => (tri ? [[x0, y0], [x0 + w * s, y0], [x0, y0 + h * s]] : [[x0, y0], [x0 + w * s, y0], [x0 + w * s, y0 + h * s], [x0, y0 + h * s]]);
    return {
      stem: "Shape B is an enlargement of shape A. What is the scale factor?",
      svg: gridSvg({ x: [0, 12], y: [0, 8], every: 2, polys: [{ pts: shape(1, 1, 1), label: "A", fill: "#fde2c4" }, { pts: shape(5, 1, k), label: "B" }] }),
      answer: String(k),
      choices: three(String(k), [k + 1, k - 1, w * k, 2 * k, 4].map(String)),
      explain: `Compare matching sides: A's bottom side is ${w} square${w > 1 ? "s" : ""}, B's is ${w * k}. ${w * k} ÷ ${w} = ${k}, and every other side is also ${k} times as long.`
    };
  },

  /* which transformation is it? */
  "tr-which"() {
    for (;;) {
      const kind = pick(Object.keys(INFO));
      const big = kind === "enlargement";
      const w = big ? randInt(1, 2) : 3, h = big ? 1 : 2;
      const x0 = big ? randInt(1, 2) : randInt(-5, 2), y0 = big ? randInt(1, 2) : randInt(-5, 3);
      const A = [[x0, y0], [x0 + w, y0], [x0, y0 + h]];
      let B;
      if (kind === "translation") { const p = nz(-6, 6), q = randInt(-6, 6); B = A.map(([x, y]) => [x + p, y + q]); }
      if (kind === "reflection") B = Math.random() < 0.5 ? A.map(([x, y]) => [-x, y]) : A.map(([x, y]) => [x, -y]);
      if (kind === "rotation") { const r = ROT[pick(Object.keys(ROT))]; B = A.map(r); }
      if (kind === "enlargement") B = A.map(([x, y]) => [2 * x, 2 * y]);
      if (!inGrid(A) || !inGrid(B)) continue;
      /* A and B must not share a corner, and a reflection must not cross the mirror */
      if (B.some(([x, y]) => A.some(([a, b]) => a === x && b === y))) continue;
      const oneSide = v => v.every(n => n > 0) || v.every(n => n < 0);
      if (kind === "reflection" && !(oneSide(A.map(p => p[0])) && oneSide(A.map(p => p[1])))) continue;
      return {
        type: "mcq",
        stem: "Which single transformation maps shape A onto shape B?",
        svg: gridSvg({ polys: [{ pts: A, label: "A", fill: "#fde2c4" }, { pts: B, label: "B" }] }),
        answer: kind,
        choices: Object.keys(INFO).filter(t => t !== kind),
        explain: {
          translation: "B is the same size and faces the same way — it has just slid: a translation.",
          reflection: "B is a mirror image of A (flipped over a line) — a reflection.",
          rotation: "B is the same size but turned round — not flipped — so it's a rotation.",
          enlargement: "B is the same shape but bigger (every side twice as long) — an enlargement."
        }[kind]
      };
    }
  },

  /* what describes it fully? */
  "tr-info"() {
    const kind = pick(Object.keys(INFO));
    return {
      type: "mcq",
      stem: `To describe a ${kind} fully, what must you give?`,
      answer: INFO[kind],
      choices: Object.keys(INFO).filter(t => t !== kind).map(t => INFO[t]),
      explain: {
        translation: "A translation is described by its column vector: how far across (top) and how far up or down (bottom).",
        reflection: "A reflection is described by its mirror line, e.g. 'reflection in the line x = 2'.",
        rotation: "A rotation needs three things: the centre, the angle (e.g. 90°) and the direction (clockwise or anticlockwise).",
        enlargement: "An enlargement needs the scale factor and the centre of enlargement."
      }[kind]
    };
  }
};
