/* =========================================================
   Year 7 maths: angle diagrams and angle questions.

   drawAngles({ start, parts }) draws lines meeting at a point:
     parts go anticlockwise from the direction `start` (degrees,
     0 = right) and add up to 360; a line is drawn at the start of
     every part. A part is { v, label?, right? }: `label` ("x",
     "131°", "2x") gets an arc, `right` a right-angle square.
     A straight line = its labelled parts + one unlabelled part
     that makes 180 on the other side.
   Used at runtime by ANGLE_GENERATORS (fresh numbers each time)
   and by tools/build-maths-art.mjs (the homework's diagrams).
   ========================================================= */

const INK = "#17181a";
const R = 105;

const rad = d => (d * Math.PI) / 180;
const pt = (deg, r) => [r * Math.cos(rad(deg)), -r * Math.sin(rad(deg))];
const f = n => Math.round(n * 10) / 10;

export function drawAngles({ start = 0, parts }) {
  const total = parts.reduce((s, p) => s + p.v, 0);
  if (Math.abs(total - 360) > 0.01) throw new Error(`angle parts add up to ${total}, not 360`);
  let at = start;
  let lines = "", marks = "", labels = "";
  for (const p of parts) {
    const [lx, ly] = pt(at, R);
    lines += `<line x1="0" y1="0" x2="${f(lx)}" y2="${f(ly)}"/>`;
    const from = at, to = at + p.v, mid = at + p.v / 2;
    if (p.right) {
      const s = 13;
      const [ax, ay] = pt(from, s), [bx, by] = pt(to, s);
      marks += `<path d="M${f(ax)} ${f(ay)} L${f(ax + bx)} ${f(ay + by)} L${f(bx)} ${f(by)}"/>`;
    } else if (p.label) {
      const r = p.v < 35 ? 44 : 30;
      const [ax, ay] = pt(from, r), [bx, by] = pt(to, r);
      marks += `<path d="M${f(ax)} ${f(ay)} A${r} ${r} 0 ${p.v > 180 ? 1 : 0} 0 ${f(bx)} ${f(by)}"/>`;
      const [tx, ty] = pt(mid, r + (p.v < 35 ? 16 : 17));
      const letter = /[a-z]/.test(p.label);
      labels += `<text x="${f(tx)}" y="${f(ty)}"${letter ? ` class="v"` : ""}>${p.label.replace(/([a-z])/g, "<tspan font-style=\"italic\">$1</tspan>")}</text>`;
    }
    at = to;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-130 -130 260 260" class="ang-fig" role="img" aria-label="Angle diagram">` +
    `<style>line,path{stroke:${INK};stroke-width:2.2;fill:none;stroke-linecap:round}path{stroke-width:1.6}` +
    `text{font-family:Andika,'Comic Sans MS',system-ui,sans-serif;font-size:15px;fill:${INK};text-anchor:middle;dominant-baseline:central}text.v{font-family:Georgia,'Times New Roman',serif;font-size:18px}</style>` +
    `${lines}${marks}${labels}<circle r="2.6" fill="${INK}"/></svg>`;
}

/* ---------- generators ---------- */

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[ri(0, arr.length - 1)];
const deg = n => `${String(n).replace("-", "−")}°`;
const shuffled = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = ri(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* n numbers, each at least `min`, adding up to `sum` (none exactly 90 unless allowed) */
function split(sum, n, min = 20, no90 = true) {
  for (;;) {
    const cuts = Array.from({ length: n - 1 }, () => ri(min, sum - min)).sort((a, b) => a - b);
    const v = [...cuts, sum].map((c, i, a) => c - (i ? a[i - 1] : 0));
    if (v.every(x => x >= min) && !(no90 && v.includes(90))) return v;
  }
}

/* three wrong answers: the likely slips first, then near misses */
function wrongs(answer, slips) {
  const out = [];
  for (const w of [...slips, answer + 10, answer - 10, answer + 20, answer - 20, answer * 2, answer + 5]) {
    if (out.length === 3) break;
    if (w > 0 && w < 360 && w !== answer && !out.includes(w)) out.push(w);
  }
  return out.map(deg);
}

/* a straight line (or a whole turn) with the parts shown in random order */
function figure(values, total, labelOf, extra = {}) {
  const parts = values.map((v, i) => ({ v, ...labelOf(v, i) }));
  if (total === 180) parts.push({ v: 180 });
  return drawAngles({ start: ri(0, 359), parts, ...extra });
}

export const ANGLE_GENERATORS = {
  /* angles on a straight line */
  "ang-line"() {
    const v = split(180, pick([2, 2, 3]));
    const xi = ri(0, v.length - 1), x = v[xi];
    const known = v.filter((_, i) => i !== xi);
    const sum = known.reduce((a, b) => a + b, 0);
    return {
      stem: "The lines meet on a straight line. Find the missing angle x.",
      svg: figure(v, 180, (n, i) => ({ label: i === xi ? "x" : deg(n) })),
      answer: deg(x),
      choices: wrongs(x, [360 - sum, sum]),
      explain: `Angles on a straight line add up to 180°. 180 − ${known.join(" − ")} = ${x}°.`
    };
  },

  /* angles around a point */
  "ang-point"() {
    const v = split(360, pick([2, 3, 3, 4]), 25);
    const xi = ri(0, v.length - 1), x = v[xi];
    const known = v.filter((_, i) => i !== xi);
    const sum = known.reduce((a, b) => a + b, 0);
    return {
      stem: "The lines meet at a point. Find the missing angle x.",
      svg: figure(v, 360, (n, i) => ({ label: i === xi ? "x" : deg(n) })),
      answer: deg(x),
      choices: wrongs(x, [180 - sum, sum]),
      explain: `Angles around a point add up to 360°. 360 − ${known.join(" − ")} = ${x}°.`
    };
  },

  /* a right angle on a straight line or around a point */
  "ang-right"() {
    const total = pick([180, 360]);
    const v = shuffled([90, ...split(total - 90, total === 180 ? pick([2, 2, 3]) : pick([2, 3]), 18)]);
    const ri90 = v.indexOf(90);
    const xi = pick(v.map((_, i) => i).filter(i => i !== ri90)), x = v[xi];
    const known = v.filter((_, i) => i !== xi);
    const sum = known.reduce((a, b) => a + b, 0);
    return {
      stem: `${total === 180 ? "The lines meet on a straight line" : "The lines meet at a point"}. The square marks a right angle. Find the missing angle x.`,
      svg: figure(v, total, (n, i) => (i === ri90 ? { right: true } : { label: i === xi ? "x" : deg(n) })),
      answer: deg(x),
      choices: wrongs(x, [(total === 180 ? 360 : 180) - sum, total - sum + 90, sum]),
      explain: `The square is a right angle: 90°. Angles ${total === 180 ? "on a straight line add up to 180°" : "around a point add up to 360°"}, so ${total} − ${known.join(" − ")} = ${x}°.`
    };
  },

  /* two straight lines crossing */
  "ang-vert"() {
    const a = pick([ri(25, 80), ri(100, 155)]);
    const opposite = Math.random() < 0.5;
    const x = opposite ? a : 180 - a;
    const parts = [{ v: a, label: deg(a) }, { v: 180 - a, label: opposite ? null : "x" }, { v: a, label: opposite ? "x" : null }, { v: 180 - a }];
    return {
      stem: "Two straight lines cross. Find the angle x.",
      svg: drawAngles({ start: ri(0, 359), parts }),
      answer: deg(x),
      choices: wrongs(x, [opposite ? 180 - a : a, 360 - a, 90 - (a % 90)]),
      explain: opposite
        ? `x is vertically opposite ${a}°, and vertically opposite angles are equal: x = ${a}°.`
        : `x and ${a}° sit next to each other on a straight line, so x = 180 − ${a} = ${x}°.`
    };
  },

  /* x, 2x, 3x … with a known angle: make an equation */
  "ang-alg"() {
    for (;;) {
      const total = pick([180, 180, 360]);
      const ks = pick(total === 180 ? [[1, 1], [1, 2], [2, 3], [1, 3], [1, 4]] : [[1, 1], [2, 3], [1, 2], [3, 4]]);
      const k = ks[0] + ks[1];
      const x = ri(12, Math.floor((total - 30) / k));
      const c = total - k * x;
      if (c < 25 || c === 90 || ks.some(m => m * x < 18) || (total === 360 && c > 300)) continue;
      const lab = m => (m === 1 ? "x" : `${m}x`);
      const parts = shuffled([{ v: ks[0] * x, label: lab(ks[0]) }, { v: ks[1] * x, label: lab(ks[1]) }, { v: c, label: deg(c) }]);
      if (total === 180) parts.push({ v: 180 });
      const terms = ks.map(lab).join(" + ");
      return {
        stem: `${total === 180 ? "The lines meet on a straight line" : "The lines meet at a point"}. Find x.`,
        svg: drawAngles({ start: ri(0, 359), parts }),
        answer: deg(x),
        choices: wrongs(x, [total - c, (total === 180 ? 360 : 180) - c > 0 ? Math.round(((total === 180 ? 360 : 180) - c) / k) : 0, Math.round((total - c) / ks[1])]),
        explain: `${terms} + ${c} = ${total}, so ${k === 1 ? "" : k}x = ${total - c}${k === 1 ? "" : ` and x = ${total - c} ÷ ${k}`} = ${x}°.`
      };
    }
  },

  /* acute, right, obtuse, reflex */
  "ang-type"() {
    const kind = pick(["acute", "right angle", "obtuse", "reflex"]);
    const v = kind === "acute" ? ri(20, 80) : kind === "obtuse" ? ri(100, 165) : kind === "reflex" ? ri(200, 330) : 90;
    const parts = kind === "right angle" ? [{ v: 90, right: true }, { v: 270 }] : [{ v, label: deg(v) }, { v: 360 - v }];
    return {
      type: "mcq",
      stem: "What type of angle is marked?",
      svg: drawAngles({ start: ri(0, 359), parts }),
      answer: kind,
      choices: ["acute", "right angle", "obtuse", "reflex"].filter(k => k !== kind),
      explain: { acute: "Acute: less than 90°.", "right angle": "A right angle is exactly 90° (the square mark).", obtuse: "Obtuse: between 90° and 180°.", reflex: "Reflex: more than 180° (bigger than a straight line)." }[kind]
    };
  }
};
