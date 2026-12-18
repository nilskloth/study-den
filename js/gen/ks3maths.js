/* =========================================================
   Year 7 maths revision: question generators.
   A question in data/content/secondary/maths.json with
   "gen": "<name>" gets fresh numbers every time it is asked:
   GENERATORS[name]() → { stem, answer, choices[3], explain,
   accept?, match?, exact? } or, for true/false, { type: "tf",
   stem, answer: true|false, explain }.
   Tested by tools/test-maths.mjs (every generator, many runs).
   ========================================================= */

import { randInt, shuffle } from "../core/utils.js";
import { isPrime } from "../core/maths-match.js";
import { ANGLE_GENERATORS } from "./angles.js";
import { ALGEBRA_GENERATORS } from "./algebra.js";
import { GEOMETRY_GENERATORS } from "./geometry.js";
import { COORD_GENERATORS } from "./coords.js";
import { FRACTION_GENERATORS } from "./fractions.js";

const MINUS = "−";
const pick = arr => arr[randInt(0, arr.length - 1)];

/* 48652 → "48,652"; −7 → "−7" */
function int(n) {
  const s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (n < 0 ? MINUS : "") + s;
}

/* The number n × 10^−dp, written out exactly: dec(347, 2) = "3.47",
   dec(36, 3) = "0.036", dec(5, −2) = "500". Trailing zeros dropped. */
function dec(n, dp) {
  if (dp <= 0) return int(n * 10 ** -dp);
  const neg = n < 0;
  let s = String(Math.abs(n)).padStart(dp + 1, "0");
  let whole = s.slice(0, -dp);
  let frac = s.slice(-dp).replace(/0+$/, "");
  whole = int(Number(whole));
  return (neg ? MINUS : "") + whole + (frac ? "." + frac : "");
}

/* n × 10^−dp with exactly dp decimal places: fixed(80, 1) = "8.0" */
function fixed(n, dp) {
  if (dp <= 0) return int(n);
  const s = String(Math.abs(n)).padStart(dp + 1, "0");
  return (n < 0 ? MINUS : "") + int(Number(s.slice(0, -dp))) + "." + s.slice(-dp);
}

/* Three distinct wrong answers: the candidates first, then near numbers. */
function wrongs(answer, candidates, near = []) {
  const out = [];
  for (const c of [...candidates, ...near]) {
    const s = String(c);
    if (s !== answer && !out.includes(s)) out.push(s);
    if (out.length === 3) return out;
  }
  let k = 1;
  while (out.length < 3) {
    const v = toVal(answer);
    for (const s of [int(v + k), int(v - k)]) if (s !== answer && !out.includes(s) && out.length < 3) out.push(s);
    k++;
  }
  return out;
}
const toVal = s => Number(String(s).replace(/,/g, "").replace(MINUS, "-")) || 0;

/* a negative number in a calculation gets brackets after an operator */
const br = n => (n < 0 ? `(${int(n)})` : int(n));

const factorsOf = n => { const f = []; for (let d = 1; d <= n; d++) if (n % d === 0) f.push(d); return f; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

const PLACES = { 3: "thousands", 2: "hundreds", 1: "tens", 0: "ones", [-1]: "tenths", [-2]: "hundredths" };
const ONE_PLACE = { 3: "thousand", 2: "hundred", 1: "ten", 0: "one", [-1]: "tenth", [-2]: "hundredth" };
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const POWER_WORD = { 10: "10", 100: "100", 1000: "1,000" };

export const GENERATORS = {
  /* ---------- Place value ---------- */

  "pv-times"() {
    let n;
    do { n = randInt(12, 9999); } while (n % 10 === 0);
    const dp = randInt(0, 2);
    const k = randInt(1, 3);
    const p = 10 ** k;
    const times = Math.random() < 0.5;
    const answer = times ? dec(n, dp - k) : dec(n, dp + k);
    const dir = times ? "left" : "right";
    return {
      stem: `Work out ${dec(n, dp)} ${times ? "×" : "÷"} ${POWER_WORD[p]}`,
      answer,
      /* one place too few, one too many, the wrong way */
      choices: wrongs(answer, shuffle([dec(n, dp + (times ? -k : k) + 1), dec(n, dp + (times ? -k : k) - 1), dec(n, dp + (times ? k : -k))])),
      explain: `${times ? "×" : "÷"} ${POWER_WORD[p]} moves every digit ${k} place${k > 1 ? "s" : ""} to the ${dir}: ${dec(n, dp)} → ${answer}. The decimal point stays where it is.`
    };
  },

  "pv-round-int"() {
    const n = randInt(1001, 99999);
    const to = pick([10, 100, 1000]);
    const answer = int(Math.round(n / to) * to);
    const place = { 10: "ten", 100: "hundred", 1000: "thousand" }[to];
    const nextDigit = Math.floor(n / (to / 10)) % 10;
    return {
      stem: `Round ${int(n)} to the nearest ${place}.`,
      answer,
      choices: wrongs(answer, shuffle([int(Math.floor(n / to) * to), int(Math.ceil(n / to) * to), int(Math.round(n / (to * 10)) * to * 10), int(Math.round(n / (to / 10)) * to / 10)])),
      explain: `Look at the digit after the ${place}s: it's ${nextDigit}, so round ${nextDigit >= 5 ? "up" : "down"}. ${int(n)} → ${answer}.`
    };
  },

  "pv-round-dp"() {
    const dp = randInt(3, 4);
    const n = randInt(10 ** dp + 1, 10 ** (dp + 1) * 3);
    if (n % 10 === 0) return GENERATORS["pv-round-dp"]();
    const d = randInt(0, 2);
    const r = Math.round(n / 10 ** (dp - d));
    const answer = fixed(r, d);
    const label = d === 0 ? "the nearest whole number" : `${d} decimal place${d > 1 ? "s" : ""}`;
    const nextDigit = Math.floor(n / 10 ** (dp - d - 1)) % 10;
    const cands = [fixed(Math.floor(n / 10 ** (dp - d)), d), fixed(Math.round(n / 10 ** (dp - d - 1)), d + 1)];
    if (d > 0 && /\.\d*0$/.test(answer)) cands.unshift(dec(r, d));     // "8" for "8.0"
    if (d < 2) cands.push(fixed(Math.round(n / 10 ** (dp - d - 2)), d + 2));
    return {
      stem: `Round ${dec(n, dp)} to ${label}.`,
      answer,
      exact: d > 0,
      choices: wrongs(answer, d > 0 ? cands : cands.filter(c => toVal(c) !== r)),
      explain: `Look at the next digit along: it's ${nextDigit}, so round ${nextDigit >= 5 ? "up" : "down"}. ${dec(n, dp)} → ${answer}.${d > 0 && answer.endsWith("0") ? " Keep the final 0 — it shows the decimal place." : ""}`
    };
  },

  "pv-digit"() {
    /* six different non-zero digits: thousands … hundredths */
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6);
    const shown = `${digits[0]},${digits.slice(1, 4).join("")}.${digits.slice(4).join("")}`;
    const i = randInt(0, 5);
    const power = 3 - i;
    const dgt = digits[i];
    const answer = dec(dgt, -power);
    const place = dgt === 1 ? ONE_PLACE[power] : PLACES[power];
    return {
      stem: `What is the value of the ${dgt} in ${shown}?`,
      answer,
      accept: [`${dgt} ${place}`, `${WORDS[dgt]} ${place}`, `${dgt} ${PLACES[power]}`],
      choices: wrongs(answer, shuffle([dec(dgt, -power - 1), dec(dgt, -power + 1), dec(dgt, -power + 2), String(dgt)])),
      explain: `The ${dgt} is in the ${PLACES[power]} column, so it is worth ${answer}.`
    };
  },

  /* ---------- Factors and multiples ---------- */

  "fm-hcf"() {
    const g = randInt(2, 12);
    let p, q;
    do { p = randInt(2, 9); q = randInt(2, 9); } while (p === q || gcd(p, q) !== 1);
    const a = g * Math.min(p, q), b = g * Math.max(p, q);
    const answer = String(g);
    const smaller = factorsOf(g).filter(f => f > 1 && f < g);
    return {
      stem: `Find the highest common factor (HCF) of ${a} and ${b}.`,
      answer,
      choices: wrongs(answer, shuffle([String(g * p * q), smaller.length ? String(smaller[smaller.length - 1]) : String(b - a), String(a)])),
      explain: `Factors of ${a}: ${factorsOf(a).join(", ")}. Factors of ${b}: ${factorsOf(b).join(", ")}. The biggest one in both lists is ${g}.`
    };
  },

  "fm-lcm"() {
    let a, b, l;
    do {
      a = randInt(2, 15); b = randInt(2, 15);
      l = a * b / gcd(a, b);
    } while (a === b || l > 120 || l === Math.max(a, b));
    const answer = String(l);
    const upTo = n => { const m = []; for (let x = n; x <= l; x += n) m.push(x); return m; };
    return {
      stem: `Find the lowest common multiple (LCM) of ${a} and ${b}.`,
      answer,
      choices: wrongs(answer, shuffle([String(a * b === l ? l * 2 : a * b), String(gcd(a, b)), String(l * 2), String(a + b)])),
      explain: `Multiples of ${a}: ${upTo(a).join(", ")}. Multiples of ${b}: ${upTo(b).join(", ")}. The first one in both lists is ${l}.`
    };
  },

  "fm-factors"() {
    const n = pick([12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 44, 45, 48, 50, 54, 56, 60, 63, 64, 72]);
    const f = factorsOf(n);
    const answer = f.join(", ");
    const pairs = f.filter(x => x * x <= n).map(x => `${x} × ${n / x}`).join(", ");
    const nonFactor = [5, 7, 8, 9, 6].find(x => n % x !== 0);
    return {
      stem: `List all the factors of ${n}.`,
      answer,
      match: "set",
      choices: [
        f.filter((_, i) => i !== Math.floor(f.length / 2)).join(", "),
        [...f, nonFactor].sort((x, y) => x - y).join(", "),
        [1, 2, 3, 4].map(k => n * k).join(", ")
      ],
      explain: `Find them in pairs that multiply to ${n}: ${pairs}. That gives ${f.length} factors.`
    };
  },

  "fm-pf"() {
    let fs, n;
    do {
      const k = randInt(3, 4);
      fs = Array.from({ length: k }, () => pick([2, 2, 2, 3, 3, 5, 5, 7, 11])).sort((x, y) => x - y);
      n = fs.reduce((x, y) => x * y, 1);
    } while (n < 12 || n > 300 || new Set(fs).size === 1 && fs.length > 3);
    const index = arr => {
      const counts = {};
      arr.forEach(x => { counts[x] = (counts[x] || 0) + 1; });
      return Object.keys(counts).map(Number).sort((x, y) => x - y)
        .map(p => counts[p] === 1 ? `${p}` : `${p}${"⁰¹²³⁴⁵⁶⁷⁸⁹"[counts[p]]}`).join(" × ");
    };
    const answer = index(fs);
    /* wrong: two primes left joined (not prime), one missing, one extra */
    const joined = [fs[0] * fs[1], ...fs.slice(2)].sort((x, y) => x - y).map(String).join(" × ");
    return {
      stem: `Write ${n} as a product of its prime factors. Use index form.`,
      answer,
      match: "product",
      choices: wrongs(answer, [joined, index(fs.slice(1)), index([...fs, 2].sort((x, y) => x - y))], [index([...fs.slice(0, -1), 3].sort((x, y) => x - y)), index([...fs.slice(0, -1), 5].sort((x, y) => x - y))]),
      explain: `Use a factor tree: ${n} = ${fs.join(" × ")}. In index form: ${answer}.`
    };
  },

  "fm-prime"() {
    const n = pick([23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97,
      21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93, 1, 2]);
    const prime = isPrime(n);
    const d = factorsOf(n).find(x => x > 1 && x < n);
    return {
      type: "tf",
      stem: `${n} is a prime number.`,
      answer: prime,
      explain: n === 1 ? "False — 1 has only one factor, and a prime needs exactly two."
        : n === 2 ? "True — 2 is the only even prime: its factors are 1 and 2."
        : prime ? `True — only 1 and ${n} divide into ${n}.` : `False — ${n} = ${d} × ${n / d}.`
    };
  },

  "fm-powers"() {
    const kind = pick(["sq", "sq", "cube", "root", "root", "croot"]);
    let stem, a, v;
    if (kind === "sq") { a = randInt(2, 15); v = a * a; stem = `What is ${a}²?`; }
    if (kind === "cube") { a = randInt(2, 6); v = a ** 3; stem = `What is ${a}³?`; }
    if (kind === "root") { a = randInt(2, 15); v = a; stem = `What is √${a * a}?`; }
    if (kind === "croot") { a = randInt(2, 6); v = a; stem = `What is ∛${a ** 3}?`; }
    const answer = String(v);
    const explain = {
      sq: `${a}² means ${a} × ${a} = ${v}.`,
      cube: `${a}³ means ${a} × ${a} × ${a} = ${v}.`,
      root: `√${a * a} = ${a} because ${a} × ${a} = ${a * a}.`,
      croot: `∛${a ** 3} = ${a} because ${a} × ${a} × ${a} = ${a ** 3}.`
    }[kind];
    const cands = kind === "sq" ? [a * 2, a * a * a, a + 2] : kind === "cube" ? [a * 3, a * a, a + 3] : kind === "root" ? [a * a / 2, a + 1, a * a] : [a ** 3 / 3, a + 1, a * a];
    return { stem, answer, choices: wrongs(answer, cands.filter(Number.isInteger).map(String)), explain };
  },

  /* ---------- Order of operations ---------- */

  "oo-eval"() {
    const t = pick(OO_TEMPLATES)();
    const answer = int(t.ans);
    return {
      stem: `Work out ${t.expr}`,
      answer,
      choices: wrongs(answer, t.wrong.map(int)),
      explain: t.steps
    };
  },

  /* ---------- Positive and negative numbers ---------- */

  "pn-add"() {
    let a, b;
    do { a = randInt(-12, 12); b = randInt(-12, 12); } while (!a || !b || (a > 0 && b > 0));
    const form = pick(["plus", "minus"]);
    const ans = form === "plus" ? a + b : a - b;
    const answer = int(ans);
    const rule = form === "plus"
      ? (b < 0 ? `Adding a negative is the same as subtracting: ${int(a)} − ${int(-b)} = ${answer}.` : `Start at ${int(a)} and move ${b} to the right: ${answer}.`)
      : (b < 0 ? `Subtracting a negative is the same as adding: ${int(a)} + ${int(-b)} = ${answer}.` : `Start at ${int(a)} and move ${b} to the left: ${answer}.`);
    return {
      stem: `Work out ${int(a)} ${form === "plus" ? "+" : "−"} ${br(b)}`,
      answer,
      choices: wrongs(answer, shuffle([int(-ans), int(form === "plus" ? a - b : a + b), int(-(form === "plus" ? a - b : a + b))])),
      explain: rule
    };
  },

  "pn-mult"() {
    let a, b;
    do { a = randInt(-12, 12); b = randInt(-12, 12); } while (Math.abs(a) < 2 || Math.abs(b) < 2 || (a > 0 && b > 0));
    const divide = Math.random() < 0.4;
    const [x, y, ans] = divide ? [a * b, b, a] : [a, b, a * b];
    const answer = int(ans);
    const same = (x < 0) === (y < 0);
    return {
      stem: `Work out ${int(x)} ${divide ? "÷" : "×"} ${br(y)}`,
      answer,
      choices: wrongs(answer, shuffle([int(-ans), int(divide ? x - y : x + y), int(divide ? -(x - y) : -(x + y))])),
      explain: `${same ? "Same signs → the answer is positive" : "Different signs → the answer is negative"}: ${int(Math.abs(x))} ${divide ? "÷" : "×"} ${int(Math.abs(y))} = ${int(Math.abs(ans))}, so ${answer}.`
    };
  },

  "pn-temp"() {
    if (Math.random() < 0.5) {
      const start = randInt(-15, 8);
      const change = randInt(3, 15);
      const rises = start < 0 ? Math.random() < 0.7 : false;
      const end = rises ? start + change : start - change;
      const answer = `${int(end)} °C`;
      return {
        stem: `The temperature is ${int(start)} °C. It ${rises ? "rises" : "falls"} by ${change} degrees. What is the new temperature?`,
        answer,
        choices: wrongs(answer, shuffle([`${int(-end)} °C`, `${int(rises ? start - change : start + change)} °C`, `${int(end + (rises ? -1 : 1))} °C`])),
        explain: `Start at ${int(start)} and count ${change} ${rises ? "up" : "down"} the number line: ${int(start)} ${rises ? "+" : "−"} ${change} = ${int(end)} °C.`
      };
    }
    const cities = shuffle(["London", "Moscow", "Oslo", "Paris", "Berlin", "Toronto", "Rome", "Madrid"]).slice(0, 2);
    let t1, t2;
    do { t1 = randInt(-15, -1); t2 = randInt(-6, 18); } while (t2 - t1 < 4 || t2 === 0);
    const diff = t2 - t1;
    const answer = `${diff} degrees`;
    return {
      stem: `At midday it is ${int(t1)} °C in ${cities[0]} and ${int(t2)} °C in ${cities[1]}. What is the difference between the two temperatures?`,
      answer,
      choices: wrongs(answer, shuffle([`${Math.abs(t2 + t1)} degrees`, `${int(-diff)} degrees`, `${diff + 1} degrees`])),
      explain: t2 >= 0
        ? `From ${int(t1)} up to 0 is ${-t1} degrees, then up to ${t2} is ${t2} more: ${-t1} + ${t2} = ${diff} degrees.`
        : `Count up the number line from ${int(t1)} to ${int(t2)}: ${diff} degrees.`
    };
  }
};

/* Order-of-operations calculations: expr, ans, common wrong answers, steps. */
const OO_TEMPLATES = [
  () => { const a = randInt(2, 20), b = randInt(2, 9), c = randInt(2, 9);
    return { expr: `${a} + ${b} × ${c}`, ans: a + b * c, wrong: [(a + b) * c, a + b + c, a * b + c],
      steps: `Multiply first: ${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${a + b * c}.` }; },
  () => { const b = randInt(2, 9), c = randInt(2, 9), a = b * c + randInt(1, 20);
    return { expr: `${a} − ${b} × ${c}`, ans: a - b * c, wrong: [(a - b) * c, a - b - c, b * c - a],
      steps: `Multiply first: ${b} × ${c} = ${b * c}, then ${a} − ${b * c} = ${a - b * c}.` }; },
  () => { const c = randInt(2, 9), k = randInt(2, 9), a = randInt(2, 30), b = c * k;
    return { expr: `${a} + ${b} ÷ ${c}`, ans: a + k, wrong: [Number.isInteger((a + b) / c) ? (a + b) / c : a + b - c, a + b + c, b - c],
      steps: `Divide first: ${b} ÷ ${c} = ${k}, then ${a} + ${k} = ${a + k}.` }; },
  () => { const a = randInt(2, 12), b = randInt(2, 12), c = randInt(2, 6);
    return { expr: `(${a} + ${b}) × ${c}`, ans: (a + b) * c, wrong: [a + b * c, a * c + b, a + b + c],
      steps: `Brackets first: ${a} + ${b} = ${a + b}, then ${a + b} × ${c} = ${(a + b) * c}.` }; },
  () => { const a = randInt(2, 5), b = randInt(2, 6);
    return { expr: `${a} × ${b}²`, ans: a * b * b, wrong: [(a * b) ** 2, a * b * 2, a + b * b],
      steps: `Index first: ${b}² = ${b * b}, then ${a} × ${b * b} = ${a * b * b}.` }; },
  () => { const b = randInt(2, 6), c = randInt(2, 5), k = randInt(2, 6), a = b * k;
    return { expr: `${a} ÷ ${b} × ${c}`, ans: k * c, wrong: [Number.isInteger(a / (b * c)) ? a / (b * c) : a - b * c, a * c, k + c],
      steps: `× and ÷ are equal, so go left to right: ${a} ÷ ${b} = ${k}, then ${k} × ${c} = ${k * c}.` }; },
  () => { const a = randInt(12, 30), b = randInt(2, 10), c = randInt(2, 10);
    return { expr: `${a} − ${b} + ${c}`, ans: a - b + c, wrong: [a - (b + c), a + b + c, a - b - c],
      steps: `+ and − are equal, so go left to right: ${a} − ${b} = ${a - b}, then ${a - b} + ${c} = ${a - b + c}.` }; },
  () => { const a = randInt(3, 9), b = randInt(2, 6), c = randInt(2, 6);
    return { expr: `${a}² − ${b} × ${c}`, ans: a * a - b * c, wrong: [(a * a - b) * c, a * 2 - b * c, a * a - b - c],
      steps: `Index first: ${a}² = ${a * a}. Then multiply: ${b} × ${c} = ${b * c}. Last, ${a * a} − ${b * c} = ${a * a - b * c}.` }; },
  () => { const b = randInt(1, 5), a = b + randInt(2, 6), c = randInt(2, 15);
    return { expr: `(${a} − ${b})² + ${c}`, ans: (a - b) ** 2 + c, wrong: [(a - b) * 2 + c, a * a - b * b + c, (a - b + c) ** 2],
      steps: `Brackets first: ${a} − ${b} = ${a - b}. Index: ${a - b}² = ${(a - b) ** 2}. Last, ${(a - b) ** 2} + ${c} = ${(a - b) ** 2 + c}.` }; },
  () => { const c = randInt(2, 5), k = randInt(2, 8), s = c * k, a = randInt(1, s - 1), b = s - a, d = randInt(2, 9);
    return { expr: `(${a} + ${b}) ÷ ${c} + ${d}`, ans: k + d, wrong: [Number.isInteger(s / (c + d)) ? s / (c + d) : k * d, a + b / c + d, k + d + c],
      steps: `Brackets first: ${a} + ${b} = ${s}. Then divide: ${s} ÷ ${c} = ${k}. Last, ${k} + ${d} = ${k + d}.` }; },
  () => { const a = randInt(-9, -2), b = randInt(2, 6), c = randInt(2, 6);
    return { expr: `${int(a)} + ${b} × ${c}`, ans: a + b * c, wrong: [(a + b) * c, -(a + b * c), a - b * c],
      steps: `Multiply first: ${b} × ${c} = ${b * c}, then ${int(a)} + ${b * c} = ${int(a + b * c)}.` }; }
];

/* =========================================================
   Fix my test (Test 1, November 2026): one generator per
   mix-up the test showed. Questions are ours, not the test's.
   ========================================================= */

const INK = "#1f2933";
const FONT = "font-family:Andika,'Comic Sans MS',system-ui,sans-serif";
const svgWrap = (w, h, body, label, maxW) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" style="max-width:${maxW}px" role="img" aria-label="${label}"><style>text{${FONT};fill:${INK}}</style>${body}</svg>`;
const plural = (k, word) => `${k} ${word}${k === 1 ? "" : "s"}`;

/* start → [op] → [op] → [op] → out, arrow-shaped boxes as on a worksheet */
function machineSvg(start, ops, out) {
  const bw = 78, gap = 46, x0 = 52;
  const w = x0 + ops.length * (bw + gap) + gap + 56, h = 70, y = 18, bh = 36;
  let b = `<text x="${x0 - 12}" y="${y + bh / 2 + 7}" text-anchor="end" font-size="20">${start}</text>`;
  const arrow = x => `<path d="M${x} ${y + bh / 2}h${gap - 14}" stroke="${INK}" stroke-width="2"/><path d="M${x + gap - 14} ${y + bh / 2 - 5}l9 5-9 5z" fill="${INK}"/>`;
  let x = x0 - 4;
  for (const op of ops) {
    b += arrow(x);
    x += gap;
    b += `<path d="M${x} ${y}h${bw - 14}l14 ${bh / 2}-14 ${bh / 2}h-${bw - 14}z" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
    b += `<text x="${x + (bw - 14) / 2 + 2}" y="${y + bh / 2 + 7}" text-anchor="middle" font-size="19">${op}</text>`;
    x += bw;
  }
  b += arrow(x + 2);
  b += `<text x="${x + gap + 6}" y="${y + bh / 2 + 7}" font-size="20">${out}</text>`;
  return svgWrap(w, h, b, "Function machine", 560);
}

/* an area model: a rectangle, side lengths written outside, split into parts */
function areaSvg(across, down) {
  const unit = 150 / Math.max(across.reduce((s, x) => s + x, 0), down.reduce((s, x) => s + x, 0));
  const W = across.reduce((s, x) => s + x, 0) * unit, H = down.reduce((s, x) => s + x, 0) * unit;
  const ox = 40, oy = 34;
  let b = `<rect x="${ox}" y="${oy}" width="${W}" height="${H}" fill="#e8eef5" stroke="${INK}" stroke-width="2"/>`;
  let x = ox;
  across.forEach((v, i) => {
    b += `<text x="${x + v * unit / 2}" y="${oy - 10}" text-anchor="middle" font-size="17">${v}</text>`;
    x += v * unit;
    if (i < across.length - 1) b += `<path d="M${x} ${oy}v${H}" stroke="${INK}" stroke-width="2"/>`;
  });
  let y = oy;
  down.forEach((v, i) => {
    b += `<text x="${ox - 10}" y="${y + v * unit / 2 + 6}" text-anchor="end" font-size="17">${v}</text>`;
    y += v * unit;
    if (i < down.length - 1) b += `<path d="M${ox} ${y}h${W}" stroke="${INK}" stroke-width="2"/>`;
  });
  /* drawn at about 1.5 px per unit, so a tall model is not blown up to the full width */
  return svgWrap(ox + W + 20, oy + H + 16, b, "Area model", Math.round((ox + W + 20) * 1.5));
}

/* a 3 × 3 square; cells are numbers, "?" or null (blank) */
function squareSvg(cells) {
  const s = 64, o = 4;
  let b = "";
  cells.forEach((row, r) => row.forEach((v, c) => {
    b += `<rect x="${o + c * s}" y="${o + r * s}" width="${s}" height="${s}" fill="${v === "?" ? "#fff4cc" : "#fff"}" stroke="${INK}" stroke-width="2"/>`;
    if (v != null) b += `<text x="${o + c * s + s / 2}" y="${o + r * s + s / 2 + 7}" text-anchor="middle" font-size="20"${v === "?" ? ' font-weight="700"' : ""}>${typeof v === "number" ? int(v) : v}</text>`;
  }));
  return svgWrap(3 * s + 2 * o, 3 * s + 2 * o, b, "Magic square", 230);
}

const sortAsc = a => [...a].sort((x, y) => x - y);
const listOf = a => a.map(int).join(", ");

const TEST1 = {
  /* Q1: a place value grid with more than 9 in a column */
  "fx-exchange"() {
    let parts, n;
    do {
      n = randInt(1200, 9899);
      let rest = n;
      const th = Math.floor(n / 1000) - (n >= 2000 && Math.random() < 0.6 ? 1 : 0);
      rest -= th * 1000;
      const h = Math.floor(rest / 100) - randInt(0, Math.min(1, Math.floor(rest / 100)));
      rest -= h * 100;
      const t = Math.floor(rest / 10) - randInt(0, Math.min(2, Math.floor(rest / 10)));
      parts = [th, h, t, rest - t * 10];
    } while (parts.every(p => p < 10));
    const [th, h, t, o] = parts;
    const answer = int(n);
    const naive = th * 1000 + (h % 10) * 100 + (t % 10) * 10 + (o % 10);
    return {
      stem: `Which number is made of ${plural(th, "thousand")}, ${plural(h, "hundred")}, ${plural(t, "ten")} and ${plural(o, "one")}?`,
      answer,
      choices: wrongs(answer, shuffle([int(naive), int(n + 100), int(n - 1000), int(n + 10)])),
      explain: `Add up what each column is worth: ${int(th * 1000)} + ${int(h * 100)} + ${t * 10} + ${o} = ${answer}. A column can hold more than 9 — every 10 of them make 1 in the next column.`
    };
  },

  /* Q2: factor or multiple? */
  "fx-factor-of"() {
    const n = pick([24, 30, 36, 40, 48, 56, 60, 72, 80, 84, 90, 96]);
    const fs = factorsOf(n).filter(f => f > 1 && f < n);
    const nonFactor = () => { let x; do { x = randInt(3, n - 1); } while (n % x === 0); return x; };
    if (Math.random() < 0.6) {
      const f = pick(fs);
      let a = nonFactor(), b;
      do { b = nonFactor(); } while (b === a);
      return {
        type: "mcq",
        stem: `Which of these is a factor of ${n}?`,
        answer: String(f),
        choices: shuffle([String(n * pick([2, 3])), String(a), Math.random() < 0.5 ? "0" : String(b)]),
        explain: `${n} ÷ ${f} = ${n / f} exactly, so ${f} is a factor. Factors go into ${n} (they're ${n} or smaller); multiples like ${n * 2} come out of the ${n} times table (${n} or bigger). 0 is never a factor.`
      };
    }
    const k = randInt(2, 6);
    let odd; do { odd = n * k + randInt(1, n - 1); } while (odd % n === 0);
    return {
      type: "mcq",
      stem: `Which of these is a multiple of ${n}?`,
      answer: String(n * k),
      choices: shuffle([String(pick(fs)), String(odd), String(n + pick(fs))]),
      explain: `${n} × ${k} = ${n * k}, so ${n * k} is in the ${n} times table — a multiple. ${pick(fs)} is a factor of ${n}, not a multiple: it goes into ${n}.`
    };
  },

  /* Q15a: is every multiple of A a multiple of B? */
  "fx-mult-rule"() {
    const A = pick([12, 14, 15, 18, 20, 21, 24, 28, 30, 35, 36, 40, 45]);
    const yes = factorsOf(A).filter(f => f > 1 && f < A && f <= 10);
    const no = [2, 3, 4, 5, 6, 7, 8, 9, 10].filter(f => A % f);
    const holds = Math.random() < 0.55;
    const B = pick(holds ? yes : no);
    return {
      type: "tf",
      stem: `True or false? Any multiple of ${A} is also a multiple of ${B}.`,
      answer: holds,
      explain: holds
        ? `True: ${A} = ${B} × ${A / B}, so ${A}, ${A * 2}, ${A * 3}… are all whole numbers of ${B}s. Say that in your reason — “because ${A} = ${B} × ${A / B}”.`
        : `False: ${A} is a multiple of ${A}, but ${A} ÷ ${B} isn't a whole number. One example that doesn't work is enough to show it's false.`
    };
  },

  /* Q15b: how many factors — square numbers have an odd number */
  "fx-factor-count"() {
    const n = pick([12, 16, 18, 20, 24, 25, 28, 30, 36, 40, 45, 49, 64, 81, 100]);
    const fs = factorsOf(n);
    const pairs = fs.filter(f => f * f <= n).map(f => `${f} × ${n / f}`).join(", ");
    const square = Number.isInteger(Math.sqrt(n));
    const why = `Pairs: ${pairs}. Factors: ${fs.join(", ")} — that's ${fs.length}.${square ? ` ${n} is a square number: one pair is the same number twice, so the count is odd.` : ""}`;
    if (Math.random() < 0.5) {
      return { type: "tf", stem: `True or false? ${n} has an even number of factors.`, answer: fs.length % 2 === 0, explain: why };
    }
    const answer = String(fs.length);
    return {
      stem: `How many factors does ${n} have?`,
      answer,
      choices: wrongs(answer, shuffle([String(fs.length - 1), String(fs.length + 1), String(square ? fs.length + 1 : fs.length - 2)])),
      explain: why
    };
  },

  /* Q7: indices come before adding */
  "fx-power"() {
    const a = randInt(2, 12), b = randInt(2, 9);
    const form = randInt(0, 2);
    if (form === 2) {
      const ans = (a + b) ** 2;
      return {
        stem: `Work out (${a} + ${b})²`, answer: int(ans),
        choices: wrongs(int(ans), shuffle([int(a + b * b), int(a * a + b * b), int((a + b) * 2)])),
        explain: `Brackets first: ${a} + ${b} = ${a + b}. Then square it: ${a + b} × ${a + b} = ${ans}.`
      };
    }
    const ans = a + b * b;
    return {
      stem: form ? `Work out ${b}² + ${a}` : `Work out ${a} + ${b}²`, answer: int(ans),
      choices: wrongs(int(ans), shuffle([int((a + b) ** 2), int(a + b * 2), int((a + b) * 2)])),
      explain: `Indices before adding: ${b}² = ${b} × ${b} = ${b * b}, then ${b * b} + ${a} = ${ans}. Only with brackets, (${a} + ${b})², would you add first.`
    };
  },

  /* Q8: steps in words → one calculation with brackets */
  "fx-words-calc"() {
    const a = randInt(2, 5), b = randInt(2, 9), c = randInt(2, 5);
    if (Math.random() < 0.5) {
      const [w1, s1] = pick([["divide it by", "÷"], ["multiply it by", "×"]]);
      const [w2, s2] = pick([["add", "+"], ["subtract", "−"]]);
      return {
        type: "mcq",
        stem: `“I think of a number, n. I ${w1} ${a}, then I ${w2} ${b}, then I multiply by ${c}.” Which calculation matches?`,
        answer: `(n ${s1} ${a} ${s2} ${b}) × ${c}`,
        choices: shuffle([`n ${s1} ${a} ${s2} ${b} × ${c}`, `(n ${s2} ${b}) × ${c} ${s1} ${a}`, `n ${s1} (${a} ${s2} ${b}) × ${c}`]),
        explain: `The last step multiplies everything done so far, so the first two steps go in brackets: (n ${s1} ${a} ${s2} ${b}) × ${c}. Without brackets, × ${c} would only multiply the ${b}.`
      };
    }
    const [w1, s1] = pick([["add", "+"], ["subtract", "−"]]);
    const [w2, s2] = pick([["multiply by", "×"], ["divide by", "÷"]]);
    return {
      type: "mcq",
      stem: `“I think of a number, n. I ${w1} ${a}, then I ${w2} ${b}, then I add ${c}.” Which calculation matches?`,
      answer: `(n ${s1} ${a}) ${s2} ${b} + ${c}`,
      choices: shuffle([`n ${s1} ${a} ${s2} ${b} + ${c}`, `(n ${s1} ${a}) ${s2} (${b} + ${c})`, `n ${s1} ${a} ${s2} (${b} + ${c})`]),
      explain: `The ${s2} ${b} must act on n ${s1} ${a}, so that goes in brackets: (n ${s1} ${a}) ${s2} ${b} + ${c}. Adding ${c} comes last, so it needs no brackets.`
    };
  },

  /* Q16: function machines and calculations */
  "fx-machine"() {
    const mode = randInt(0, 2);
    if (mode === 2) {
      /* calculation → machine: a + b × c starts with b × c */
      let a, b, c;
      do { a = randInt(5, 30); b = randInt(2, 9); c = randInt(2, 9); }
      while (new Set([a, b, c]).size < 3 || new Set([a + b * c, (a + b) * c, a * b + c]).size < 3);
      return {
        type: "mcq",
        stem: `Which function machine matches ${a} + ${b} × ${c}?`,
        answer: `${b} → × ${c} → + ${a}`,
        choices: shuffle([`${a} → + ${b} → × ${c}`, `${a} → × ${b} → + ${c}`, `${b} → + ${a} → × ${c}`]),
        explain: `BIDMAS: ${b} × ${c} is worked out first, so the machine starts with ${b}, multiplies by ${c}, then adds ${a}: ${b * c} + ${a} = ${a + b * c}. (${c} → × ${b} → + ${a} works too.)`
      };
    }
    let start, ops, out, answer, wrong, steps;
    if (Math.random() < 0.5) {
      /* s → + a → ÷ b → + c */
      const b = randInt(2, 6), q = randInt(3, 9), a = randInt(1, 9), c = randInt(2, 9);
      start = b * q - a; out = q + c;
      if (start < 2) return TEST1["fx-machine"]();
      ops = [`+ ${a}`, `÷ ${b}`, `+ ${c}`];
      answer = `(${start} + ${a}) ÷ ${b} + ${c}`;
      wrong = [`${start} + ${a} ÷ ${b} + ${c}`, `(${start} + ${a}) ÷ (${b} + ${c})`, `${start} + ${a} ÷ (${b} + ${c})`];
      steps = `${start} + ${a} = ${b * q}, ÷ ${b} = ${q}, + ${c} = ${out}`;
    } else {
      /* s → − a → × b → + c */
      const a = randInt(2, 9), s = a + randInt(2, 9), b = randInt(2, 5), c = randInt(2, 9);
      start = s; out = (s - a) * b + c;
      ops = [`− ${a}`, `× ${b}`, `+ ${c}`];
      answer = `(${s} − ${a}) × ${b} + ${c}`;
      wrong = [`${s} − ${a} × ${b} + ${c}`, `(${s} − ${a}) × (${b} + ${c})`, `${s} − ${a} × (${b} + ${c})`];
      steps = `${s} − ${a} = ${s - a}, × ${b} = ${(s - a) * b}, + ${c} = ${out}`;
    }
    if (mode === 0) {
      return {
        type: "mcq",
        stem: "Which calculation matches this function machine?",
        svg: machineSvg(start, ops, out),
        answer,
        choices: shuffle(wrong),
        explain: `A machine does each step to the whole answer so far: ${steps}. In one line the first step needs brackets: ${answer} = ${out}.`
      };
    }
    /* what comes out — the trap is doing the second step first */
    const noBrackets = Function(`return ${wrong[0].replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/")}`)();
    return {
      stem: `${start} goes into this function machine. What comes out?`,
      svg: machineSvg(start, ops, "?"),
      answer: int(out),
      choices: wrongs(int(out), Number.isInteger(noBrackets) ? [int(noBrackets)] : [], [int(out + 1), int(out - 2), int(out + 3)]),
      explain: `Follow the arrows, one step at a time: ${steps}.`
    };
  },

  /* Q9: ascending / descending with negatives */
  "fx-ascending"() {
    let nums;
    do {
      nums = new Set();
      while (nums.size < 6) nums.add(randInt(-12, 12));
      nums = [...nums];
    } while (nums.filter(n => n < 0).length < 2 || nums.filter(n => n > 0).length < 2);
    const up = Math.random() < 0.65;
    const sorted = up ? sortAsc(nums) : sortAsc(nums).reverse();
    const answer = listOf(sorted);
    /* the usual slip: negatives in the wrong order (−1, −2, −5 …) */
    const neg = nums.filter(n => n < 0).sort((x, y) => y - x), rest = sortAsc(nums.filter(n => n >= 0));
    const slip = up ? [...neg, ...rest] : [...rest].reverse().concat([...neg].reverse());
    const byAbs = [...nums].sort((x, y) => Math.abs(x) - Math.abs(y) || x - y);
    const cands = [listOf(slip), listOf(byAbs), listOf(up ? sortAsc(nums).reverse() : sortAsc(nums)), listOf(shuffle(nums))]
      .filter((c, i, all) => c !== answer && all.indexOf(c) === i);
    while (cands.length < 3) { const c = listOf(shuffle(nums)); if (c !== answer && !cands.includes(c)) cands.push(c); }   // rare: two slips matched
    return {
      stem: `Write these numbers in ${up ? "ascending" : "descending"} order: ${listOf(shuffle(nums))}`,
      answer,
      match: "list",
      choices: cands.slice(0, 3),
      explain: `${up ? "Ascending means going up: smallest first" : "Descending means going down: biggest first"}. Below zero, the bigger the number after the minus, the smaller it is: ${listOf(sortAsc(nums.filter(n => n < 0)))}. So: ${answer}.`
    };
  },

  /* Q10: equivalent calculations with negatives */
  "fx-neg-equiv"() {
    const b = randInt(11, 60), k = randInt(4, 15), a = b * k;
    const form = randInt(0, 2);
    const N = n => `(${int(-n)})`;
    if (form === 0) return {
      type: "mcq", stem: `Which calculation has the same answer as ${a} ÷ ${N(b)}?`,
      answer: `${N(a)} ÷ ${b}`, choices: shuffle([`${N(b)} ÷ ${a}`, `${a} ÷ ${b}`, `${N(a)} ÷ ${N(b)}`]),
      explain: `${a} ÷ ${N(b)} = ${int(-k)}: different signs make a negative. ${N(a)} ÷ ${b} also has different signs, so it is ${int(-k)} too. Swapping the numbers round in a division changes the answer.`
    };
    if (form === 1) return {
      type: "mcq", stem: `Which calculation has the same answer as ${N(a)} ÷ ${N(b)}?`,
      answer: `${a} ÷ ${b}`, choices: shuffle([`${N(a)} ÷ ${b}`, `${b} ÷ ${a}`, `${N(b)} ÷ ${N(a)}`]),
      explain: `Two negatives make a positive: ${N(a)} ÷ ${N(b)} = ${k}, the same as ${a} ÷ ${b}.`
    };
    const x = randInt(3, 15), y = randInt(3, 15);
    return {
      type: "mcq", stem: `Which calculation has the same answer as ${N(x)} × ${y}?`,
      answer: `${x} × ${N(y)}`, choices: shuffle([`${N(x)} × ${N(y)}`, `${x} × ${y}`, `${y} ÷ ${N(x)}`]),
      explain: `One negative → the answer is negative: ${N(x)} × ${y} = ${int(-x * y)}, and ${x} × ${N(y)} = ${int(-x * y)} too. Two negatives would make it positive.`
    };
  },

  /* Q12: splitting a multiplication */
  "fx-split"() {
    const a = randInt(3, 9), t = randInt(1, 4), u = randInt(2, 9), b = 10 * t + u;
    const mode = randInt(0, 3);
    const lines = [`${a} × ${b}`, `${a} × (${10 * t} + ${mode === 0 ? "□" : u})`, `${a} × ${10 * t} + ${a} × ${mode === 1 ? "□" : u}`, `${a * 10 * t} + ${mode === 2 ? "□" : a * u}`, mode === 3 ? "□" : a * b];
    const ans = [u, u, a * u, a * b][mode];
    const cands = [[dec(u, 1), b, 10 + u], [dec(u, 1), b, a * u], [dec(a * u, 1), u, a + u], [a * 10 * t + u, a * 10 * t, a * b + 10]][mode];
    return {
      stem: `Fill the gap: ${lines.join(" = ")}`,
      answer: int(ans),
      choices: wrongs(int(ans), cands.map(String)),
      explain: `Split ${b} into ${10 * t} + ${u}, multiply each part by ${a}, then add: ${a} × ${10 * t} = ${a * 10 * t}, ${a} × ${u} = ${a * u}, ${a * 10 * t} + ${a * u} = ${a * b}. Every part stays a whole number — no decimals appear.`
    };
  },

  /* Q13: area models */
  "fx-area"() {
    if (Math.random() < 0.5) {
      /* h × (p + q) */
      const h = randInt(3, 9), p = randInt(3, 9), q = randInt(2, 6);
      const total = h * (p + q);
      if (Math.random() < 0.5) return {
        type: "mcq", stem: "Which calculation does this area model show?", svg: areaSvg([p, q], [h]),
        answer: `${h} × (${p} + ${q}) = ${total}`,
        choices: shuffle([`${h} × ${p} + ${q} = ${h * p + q}`, `${h} + ${p} + ${q} = ${h + p + q}`, `${h} × ${p} × ${q} = ${h * p * q}`]),
        explain: `The whole rectangle is ${h} tall and ${p} + ${q} = ${p + q} wide: ${h} × (${p} + ${q}) = ${h} × ${p} + ${h} × ${q} = ${h * p} + ${h * q} = ${total}.`
      };
      return {
        stem: "What is the total area of this model?", svg: areaSvg([p, q], [h]), answer: int(total),
        choices: wrongs(int(total), shuffle([int(h * p + q), int(h * p), int(h + p + q)])),
        explain: `Area of each part: ${h} × ${p} = ${h * p} and ${h} × ${q} = ${h * q}. Together: ${total} — the same as ${h} × (${p} + ${q}).`
      };
    }
    /* k equal rows of r, w wide */
    const w = pick([5, 10, 10, 20]), r = randInt(3, 9), k = randInt(2, 4);
    const total = k * r * w;
    return {
      stem: `What is the total area of this model? Write a calculation for it in your head first.`,
      svg: areaSvg([w], Array(k).fill(r)), answer: int(total),
      choices: wrongs(int(total), shuffle([int(r * w), int(k * r + w), int(r * k)])),
      explain: `It is ${k} rows of ${r} × ${w}: (${Array(k).fill(r).join(" + ")}) × ${w} = ${k * r} × ${w} = ${total}.`
    };
  },

  /* Q20: a × b + a × c with b + c = 10 or 100 */
  "fx-common"() {
    if (Math.random() < 0.55) {
      const A = randInt(11, 99), B = randInt(11, 89);
      if (A % 10 === 0 || B % 10 === 0) return TEST1["fx-common"]();
      const answer = dec(A * 10, 1);
      return {
        stem: `Work out ${dec(A, 1)} × ${dec(B, 1)} + ${dec(A, 1)} × ${dec(100 - B, 1)} — no calculator, look for the shortcut.`,
        answer,
        choices: wrongs(answer, [dec(A, 1), dec(A * 100, 1), dec(A * 10 + 10, 1)]),
        explain: `Both parts are “${dec(A, 1)} lots of”, so add the other numbers first: ${dec(A, 1)} × (${dec(B, 1)} + ${dec(100 - B, 1)}) = ${dec(A, 1)} × 10 = ${answer}.`
      };
    }
    const a = randInt(12, 49), b = randInt(11, 89);
    const answer = int(a * 100);
    return {
      stem: `Work out ${a} × ${b} + ${a} × ${100 - b} — no calculator, look for the shortcut.`,
      answer,
      choices: wrongs(answer, [int(a * 10), int(a * b + 100), int(a + 100)]),
      explain: `Both parts are “${a} lots of”: ${a} × (${b} + ${100 - b}) = ${a} × 100 = ${answer}.`
    };
  },

  /* Q21: magic squares with negatives */
  "fx-magic"() {
    let c, a, b, g;
    do {
      c = randInt(-12, 4); a = randInt(-12, 12); b = randInt(-12, 12);
      g = [[c - b, c + a + b, c - a], [c - a + b, c, c + a - b], [c + a, c - a - b, c + b]];
    } while (new Set(g.flat()).size < 9 || g.flat().filter(v => v < 0).length < 3);
    const T = 3 * c;
    const show = g.map(row => row.map(() => null));
    show[2] = [...g[2]]; show[0][2] = g[0][2];
    const askCentre = Math.random() < 0.5;
    let answer, explain;
    const total = `Every line adds up to the same as the bottom row: ${listOf(g[2]).replace(/, /g, " + ")} = ${int(T)}.`;
    if (askCentre) {
      show[1][1] = "?";
      answer = int(c);
      explain = `${total} The diagonal through the ? has ${int(g[0][2])} and ${int(g[2][0])}: ${int(T)} − ${br(g[0][2])} − ${br(g[2][0])} = ${answer}.`;
    } else {
      show[1][1] = c;
      const topLeft = Math.random() < 0.5;
      const [r, col] = topLeft ? [0, 0] : [0, 1];
      show[r][col] = "?";
      answer = int(g[r][col]);
      const others = topLeft ? [c, g[2][2]] : [c, g[2][1]];
      explain = `${total} The ${topLeft ? "diagonal" : "middle column"} through the ? has ${int(others[0])} and ${int(others[1])}: ${int(T)} − ${br(others[0])} − ${br(others[1])} = ${answer}.`;
    }
    const v = Number(answer.replace(MINUS, "-"));
    return {
      stem: "In this magic square every row, column and diagonal adds up to the same total. What number goes in the ? square?",
      svg: squareSvg(show),
      answer,
      choices: wrongs(answer, shuffle([int(-v), int(T), int(v + (v > 0 ? -2 : 2))])),
      explain
    };
  }
};
/* =========================================================
   Written methods and related facts (autumn-term list, Dec 2026):
   column addition / subtraction, missing digits, related facts,
   the laws of arithmetic; plus left-to-right (operations) and
   fact families with negatives (negatives).
   ========================================================= */

const COL = { 4: "ten thousands", 3: "thousands", 2: "hundreds", 1: "tens", 0: "ones", [-1]: "tenths", [-2]: "hundredths" };
const COL_ONE = { 4: "ten thousand", 3: "thousand", 2: "hundred", 1: "ten", 0: "one", [-1]: "tenth", [-2]: "hundredth" };
/* digit of n in column i (i = 0 is the rightmost) */
const digitAt = (n, i) => Math.floor(n / 10 ** i) % 10;
const nDigits = n => String(Math.abs(n)).length;
/* "× 10", "÷ 100" … for a power of ten */
const scaleWord = k => (k > 0 ? `× ${int(10 ** k)}` : `÷ ${int(10 ** -k)}`);
/* a decimal with no 0 in its last place, so it shows all dp digits */
const decNum = (lo, hi, dp) => { let n; do { n = randInt(lo, hi); } while (dp > 0 && n % 10 === 0); return n; };

/* column addition of A + B (both scaled to dp places): steps, and the slip of never carrying */
function addColumns(A, B, dp) {
  const steps = [];
  let carry = 0, noCarry = 0, carries = 0;
  const len = Math.max(nDigits(A), nDigits(B));
  for (let i = 0; i < len; i++) {
    const a = digitAt(A, i), b = digitAt(B, i), s = a + b + carry;
    noCarry += ((a + b) % 10) * 10 ** i;
    const name = COL[i - dp];
    steps.push(`${name}: ${a} + ${b}${carry ? " + 1" : ""} = ${s}${s >= 10 ? ` → write ${s % 10}, carry 1` : ""}`);
    if (s >= 10) carries++;
    carry = s >= 10 ? 1 : 0;
  }
  if (carry) steps.push(`the carried 1 goes in the ${COL[len - dp]} column`);
  return { steps, noCarry, carries };
}

/* column subtraction of A − B (A > B, both scaled to dp places) */
function subColumns(A, B, dp) {
  const steps = [];
  let borrow = 0, exchanges = 0, smallFromBig = 0, noReduce = 0;
  for (let i = 0; i < nDigits(A); i++) {
    const a = digitAt(A, i), b = digitAt(B, i), name = COL[i - dp];
    smallFromBig += Math.abs(a - b) * 10 ** i;
    noReduce += (a < b ? a + 10 - b : a - b) * 10 ** i;
    if (!borrow && !b && 10 ** i > B) continue;          // nothing left to take away here
    let top = a - borrow, text;
    if (borrow && a === 0) text = `${name}: 0 has nothing to give, so it exchanges 1 from the next column first and becomes 10 − 1 = 9`;
    else if (borrow) text = `${name}: ${a} gave 1 away, so it is ${top}`;
    else text = `${name}: ${a}`;
    const sep = borrow ? "; " : " ";
    if (top < b) {
      text += borrow && a === 0 ? `; 9 − ${b} = ${9 - b}` : `${borrow ? `; ${top}` : ""} is less than ${b}, so exchange 1 ${COL_ONE[i + 1 - dp]} → ${top + 10} − ${b} = ${top + 10 - b}`;
      top += 10; borrow = 1; exchanges++;
    } else {
      text += `${sep}${borrow ? `${top} ` : ""}− ${b} = ${top - b}`;
      borrow = 0;
    }
    steps.push(text);
  }
  return { steps, exchanges, smallFromBig, noReduce };
}

/* a column sum drawn as on paper: rows of digits (or "?"), the sign, a line */
function columnSvg(top, bottom, result, sign) {
  const cw = 30, cols = Math.max(top.length, bottom.length + 1, result.length) + 1;
  const W = cols * cw + 16, H = 150;
  const cell = (ch, c, y) => ch === "?"
    ? `<rect x="${8 + c * cw + 2}" y="${y - 24}" width="${cw - 4}" height="32" rx="3" fill="#fff4cc" stroke="${INK}" stroke-width="2"/><text x="${8 + c * cw + cw / 2}" y="${y}" text-anchor="middle" font-size="22" font-weight="700">?</text>`
    : `<text x="${8 + c * cw + cw / 2}" y="${y}" text-anchor="middle" font-size="22">${ch}</text>`;
  const row = (digits, y) => [...digits].map((ch, k) => cell(ch, cols - digits.length + k, y)).join("");
  let b = row(top, 34) + row(bottom, 74) + cell(sign, cols - bottom.length - 1, 74);
  b += `<path d="M8 90h${cols * cw}" stroke="${INK}" stroke-width="2"/>`;
  b += row(result, 124);
  return svgWrap(W, H, b, "Column calculation", 240);
}

/* three different wrong digits, the given ones first */
function wrongDigits(ans, cands) {
  const out = [];
  for (const d of [...cands, ...shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])]) {
    const s = String(((d % 10) + 10) % 10);
    if (s !== String(ans) && !out.includes(s)) out.push(s);
    if (out.length === 3) break;
  }
  return out;
}

const WRITTEN = {
  /* column addition with carrying, whole numbers or decimals */
  "mw-col-add"() {
    let a, b, da, db, dp, A, B, col;
    do {
      if (Math.random() < 0.5) { da = db = 0; a = randInt(150, 9899); b = randInt(150, 9899); }
      else { da = randInt(1, 2); db = randInt(1, 2); a = decNum(100, 9999, da); b = decNum(100, 9999, db); }
      dp = Math.max(da, db);
      A = a * 10 ** (dp - da); B = b * 10 ** (dp - db);
      col = addColumns(A, B, dp);
    } while (col.carries < (dp ? 1 : 2) || A + B > 99999);
    const sum = A + B, answer = dec(sum, dp);
    const cands = [dec(col.noCarry, dp)];
    if (da !== db) cands.push(dec(a + b, dp));                 // decimal points not lined up
    cands.push(dec(sum + 10 ** randInt(1, 2), dp), dec(sum - 10, dp), dec(sum + 1, dp));
    const pad = da !== db ? ` Line up the decimal points and fill the gap with a zero: ${fixed(A, dp)} + ${fixed(B, dp)}.` : dp ? " Line up the decimal points." : "";
    return {
      stem: `Work out ${dec(a, da)} + ${dec(b, db)} using a column method.`,
      answer,
      choices: wrongs(answer, cands),
      explain: `Ones under ones.${pad} Then from the right: ${col.steps.join("; ")}. Answer: ${answer}.`
    };
  },

  /* column subtraction with exchanging, also across zeros and with decimals */
  "mw-col-sub"() {
    let a, b, da, db, dp, A, B, col;
    do {
      const kind = randInt(0, 2);
      if (kind === 0) { da = db = 0; a = randInt(2, 9) * 1000 + randInt(0, 9) * (Math.random() < 0.5 ? 1 : 10); b = randInt(111, a - 100); }
      else if (kind === 1) { da = db = 0; a = randInt(1200, 9999); b = randInt(150, a - 100); }
      else { da = randInt(0, 2); db = randInt(1, 2); a = decNum(20 * 10 ** da, 999 * 10 ** da, da); b = decNum(100, 9999, db); }
      dp = Math.max(da, db);
      A = a * 10 ** (dp - da); B = b * 10 ** (dp - db);
      col = A > B ? subColumns(A, B, dp) : null;
    } while (!col || col.exchanges < 1 || A - B < 10 ** dp);
    const diff = A - B, answer = dec(diff, dp);
    const cands = [dec(col.smallFromBig, dp), dec(col.noReduce, dp)];
    if (da !== db && a > b) cands.push(dec(a - b, dp));
    cands.push(dec(diff + 10, dp), dec(diff - 10, dp), dec(diff + 100, dp));
    const pad = da !== db ? ` Line up the decimal points and fill the gap with zeros: ${fixed(A, dp)} − ${fixed(B, dp)}.` : dp ? " Line up the decimal points." : "";
    return {
      stem: `Work out ${dec(a, da)} − ${dec(b, db)} using a column method.`,
      answer,
      choices: wrongs(answer, cands),
      explain: `Bigger number on top, ones under ones.${pad} Then from the right: ${col.steps.join("; ")}. Answer: ${answer}. Check: ${answer} + ${dec(b, db)} = ${dec(a, da)}.`
    };
  },

  /* a missing digit in a column addition or subtraction */
  "mw-col-missing"() {
    let a, b, c;
    do { a = randInt(102, 899); b = randInt(102, 899); c = a + b; }
    while (c > 999 || addColumns(a, b, 0).carries < 1);
    const subtract = Math.random() < 0.45;
    const rowName = pick(["a", "b", "c"]), i = randInt(0, 2);
    const nums = { a, b, c };
    const ans = digitAt(nums[rowName], i);
    const show = n => { const s = String(nums[n]); return n === rowName ? s.slice(0, 2 - i) + "?" + s.slice(3 - i) : s; };
    /* the column the ? is in, as an addition a + b = c */
    const carryIn = i > 0 && digitAt(a, i - 1) + digitAt(b, i - 1) + (i > 1 && digitAt(a, 0) + digitAt(b, 0) >= 10 ? 1 : 0) >= 10 ? 1 : 0;
    const ai = digitAt(a, i), bi = digitAt(b, i), ci = digitAt(c, i), s = ai + bi + carryIn;
    const plus = carryIn ? " + 1 carried" : "";
    const sh = (n, d) => (n === rowName ? "?" : d);
    const col = rowName === "c"
      ? `${ai} + ${bi}${plus} = ${s}, so the digit is ${ans}`
      : `${sh("a", ai)} + ${sh("b", bi)}${plus} must end in ${ci}, so ? = ${ans}`;
    const svg = subtract ? columnSvg(show("c"), show("b"), show("a"), "−") : columnSvg(show("a"), show("b"), show("c"), "+");
    return {
      stem: `Find the missing digit in this column ${subtract ? "subtraction" : "addition"}.`,
      svg,
      answer: String(ans),
      choices: wrongDigits(ans, [ans + 1, ans - 1, ci, 10 - ans]),
      explain: `${subtract ? `A subtraction can be checked by adding: ${show("a")} + ${show("b")} = ${show("c")}. ` : ""}Work from the right. In the ${COL[i]} column: ${col}. Check: ${int(a)} + ${int(b)} = ${int(c)}.`
    };
  },

  /* use a given fact to work out related × and ÷ calculations */
  "mw-related"() {
    let a, b;
    do { a = randInt(12, 99); b = randInt(12, 99); } while (a % 10 === 0 || b % 10 === 0 || a === b);
    const p = a * b;
    const fact = `${a} × ${b} = ${int(p)}`;
    if (Math.random() < 0.55) {
      let ea, eb;
      do { ea = randInt(-2, 1); eb = randInt(-2, 1); } while ((!ea && !eb) || ea + eb < -3);
      const e = ea + eb, answer = dec(p, -e);
      const parts = [];
      if (ea) parts.push(`${dec(a, -ea)} is ${a} ${scaleWord(ea)}`);
      if (eb) parts.push(`${dec(b, -eb)} is ${b} ${scaleWord(eb)}`);
      const last = e ? `so the answer is ${int(p)} ${ea && eb && ea !== e ? `${scaleWord(ea)} ${scaleWord(eb)}` : scaleWord(e)} = ${answer}` : `the two changes cancel out, so the answer is still ${answer}`;
      return {
        stem: `${fact}. Use this to work out ${dec(a, -ea)} × ${dec(b, -eb)}`,
        answer,
        choices: wrongs(answer, shuffle([dec(p, -(e + 1)), dec(p, -(e - 1)), dec(p, -(e + (e < 0 ? 2 : -2)))])),
        explain: `${parts.join(" and ")}, ${last}. Check with an estimate: about ${dec(Math.round(a / 10) * 10, -ea)} × ${dec(Math.round(b / 10) * 10, -eb)}.`
      };
    }
    /* division: (p × 10^ep) ÷ (f × 10^eb) = other × 10^(ep − eb) */
    const [f, other] = Math.random() < 0.5 ? [b, a] : [a, b];
    let ep, eb;
    do { ep = randInt(-2, 1); eb = randInt(-1, 1); } while (ep - eb < -3 || ep - eb > 2);
    const e = ep - eb, answer = dec(other, -e);
    const D = dec(p, -ep), d = dec(f, -eb);
    const parts = ep || eb ? [`From the fact, ${int(p)} ÷ ${f} = ${other}`] : [];
    if (ep) parts.push(`${D} is ${int(p)} ${scaleWord(ep)}, so the answer is ${scaleWord(ep)} too`);
    if (eb) parts.push(`${d} is ${f} ${scaleWord(eb)}, so the answer is ${scaleWord(-eb)} (dividing by a ${eb > 0 ? "bigger" : "smaller"} number gives a ${eb > 0 ? "smaller" : "bigger"} answer)`);
    const last = !ep && !eb ? `× and ÷ are inverses: ${fact} means ${int(p)} ÷ ${f} = ${other}` : e ? `${other} ${scaleWord(e)} = ${answer}` : `the changes cancel out: ${answer}`;
    return {
      stem: `${fact}. Use this to work out ${D} ÷ ${d}`,
      answer,
      choices: wrongs(answer, shuffle([dec(other, -(e + 1)), dec(other, -(e - 1)), dec(f === a ? a : b, -e)])),
      explain: ep || eb ? `${parts.join(". ")}. So: ${last}.` : `${last}.`
    };
  },

  /* commutative, associative, distributive — name it, or true/false */
  "mw-property"() {
    let x, y, z;
    do { x = randInt(2, 12); y = randInt(2, 12); z = randInt(2, 9); } while (x === y + 1 || x === y || y === z);
    if (Math.random() < 0.6) {
      const kind = pick(["commutative", "associative", "distributive"]);
      const op = pick(["+", "×"]);
      const eq = {
        commutative: `${x} ${op} ${y + 1} = ${y + 1} ${op} ${x}`,
        associative: `(${x} ${op} ${y}) ${op} ${z} = ${x} ${op} (${y} ${op} ${z})`,
        distributive: pick([`${x} × (${y} + ${z}) = ${x} × ${y} + ${x} × ${z}`, `${x} × (${y + z + 2} − ${z}) = ${x} × ${y + z + 2} − ${x} × ${z}`, `(${y} + ${z}) × ${x} = ${y} × ${x} + ${z} × ${x}`])
      }[kind];
      const why = {
        commutative: `Commutative: the two numbers swap places and the answer stays the same. It works for ${op === "+" ? "adding" : "multiplying"}, not for − or ÷.`,
        associative: `Associative: the numbers stay in the same order, only the brackets move — it doesn't matter which pair you ${op === "+" ? "add" : "multiply"} first. It works for + and ×, not for − or ÷.`,
        distributive: "Distributive: the number outside the bracket multiplies each part inside it, and the answers are added (or subtracted)."
      }[kind];
      return {
        type: "mcq",
        stem: `Which law does this show? ${eq}`,
        answer: kind,
        choices: shuffle(["commutative", "associative", "distributive", "inverse operations"].filter(k => k !== kind)),
        explain: why
      };
    }
    const m = randInt(2, 4), zz = randInt(2, 5), yy = zz * m, k = randInt(2, 5), xx = yy * zz * k;
    const big = x + y + z;
    const s = pick([
      [`${big} − ${y} = ${y} − ${big}`, false, `False: ${big} − ${y} = ${big - y} but ${y} − ${big} = ${int(y - big)}. Subtraction is not commutative — the order matters.`],
      [`${yy * 3} ÷ ${yy} = ${yy} ÷ ${yy * 3}`, false, `False: ${yy * 3} ÷ ${yy} = 3 but ${yy} ÷ ${yy * 3} is less than 1. Division is not commutative.`],
      [`(${big} − ${y}) − ${z} = ${big} − (${y} − ${z})`, false, `False: the left side is ${big - y} − ${z} = ${big - y - z}, the right side is ${big} − ${br(y - z)} = ${big - y + z}. Subtraction is not associative.`],
      [`(${xx} ÷ ${yy}) ÷ ${zz} = ${xx} ÷ (${yy} ÷ ${zz})`, false, `False: the left side is ${xx / yy} ÷ ${zz} = ${k}, the right side is ${xx} ÷ ${m} = ${xx / m}. Division is not associative.`],
      [`${x} × (${y} + ${z}) = ${x} × ${y} + ${z}`, false, `False: the ${x} must multiply both parts: ${x} × ${y} + ${x} × ${z} = ${x * y + x * z}, not ${x * y + z}.`],
      [`${x} × ${y + 1} = ${y + 1} × ${x}`, true, `True: multiplication is commutative — both are ${x * (y + 1)}.`],
      [`(${x} + ${y}) + ${z} = ${x} + (${y} + ${z})`, true, `True: addition is associative — both are ${x + y + z}.`],
      [`${x} × (${y} + ${z}) = ${x} × ${y} + ${x} × ${z}`, true, `True: the distributive law — both are ${x * (y + z)}.`],
      [`(${x} × ${y}) × ${z} = ${x} × (${y} × ${z})`, true, `True: multiplication is associative — both are ${x * y * z}.`]
    ]);
    return { type: "tf", stem: `True or false? ${s[0]}`, answer: s[1], explain: s[2] };
  },

  /* use the distributive law to multiply in your head */
  "mw-distrib"() {
    const a = randInt(3, 9), form = randInt(0, 2);
    if (form === 0) {
      const t = randInt(2, 9), u = randInt(2, 9), b = 10 * t + u, answer = int(a * b);
      return {
        stem: `Work out ${a} × ${b} by splitting ${b} into ${10 * t} + ${u}.`,
        answer,
        choices: wrongs(answer, shuffle([int(a * 10 * t + u), int(a * t + a * u), int(a * 10 * t * u)])),
        explain: `${a} × ${b} = ${a} × ${10 * t} + ${a} × ${u} = ${a * 10 * t} + ${a * u} = ${answer}. Multiply both parts — that's the distributive law.`
      };
    }
    if (form === 1) {
      const round = pick([20, 30, 40, 50, 60, 70, 80, 90, 100, 100]), k = randInt(1, 3), b = round - k, answer = int(a * b);
      return {
        stem: `Work out ${a} × ${b}. Hint: ${b} = ${round} − ${k}.`,
        answer,
        choices: wrongs(answer, shuffle([int(a * round - k), int(a * round + a * k), int(a * round)])),
        explain: `${a} × ${b} = ${a} × ${round} − ${a} × ${k} = ${int(a * round)} − ${a * k} = ${answer}. Take away ${a} lots of ${k}, not just ${k}.`
      };
    }
    const t = randInt(2, 9), u = randInt(2, 9), b = 10 * t + u;
    return {
      type: "mcq",
      stem: `Which calculation has the same answer as ${a} × ${b}?`,
      answer: `${a} × ${10 * t} + ${a} × ${u}`,
      choices: shuffle([`${a} × ${10 * t} + ${u}`, `${a} × ${t} + ${a} × ${u}`, `${a} × ${10 * t} × ${u}`]),
      explain: `Split ${b} into ${10 * t} + ${u} and multiply both parts by ${a}: ${a * 10 * t} + ${a * u} = ${a * b}. (The ${t} in ${b} is worth ${10 * t}, so it's ${a} × ${10 * t}, not ${a} × ${t}.)`
    };
  },

  /* change the order and grouping to make easy pairs */
  "mw-reorder"() {
    if (Math.random() < 0.55) {
      const [x, y] = pick([[4, 25], [25, 4], [2, 50], [50, 2], [5, 20], [20, 5], [2, 5], [5, 2]]);
      let n; do { n = randInt(13, 99); } while (n % 10 === 0);
      const answer = int(x * y * n);
      return {
        stem: `Work out ${x} × ${n} × ${y} — no calculator, look for an easy pair.`,
        answer,
        choices: wrongs(answer, shuffle([int(n * (x + y)), int(x * y + n), int(x * y * n * 10)])),
        explain: `Multiplying can be done in any order (commutative and associative laws): ${x} × ${y} = ${x * y} first, then ${n} × ${x * y} = ${answer}.`
      };
    }
    const T = pick([100, 100, 50, 60, 80]);
    let a, c; do { a = randInt(11, T - 11); c = T - a; } while (a % 10 === 0);
    const b = randInt(13, 89), answer = int(T + b);
    return {
      stem: `Work out ${a} + ${b} + ${c} — no calculator, look for an easy pair.`,
      answer,
      choices: wrongs(answer, shuffle([int(T + b + 10), int(T + b - 10), int(T + b + 1)])),
      explain: `Adding can be done in any order: ${a} + ${c} = ${T} first, then ${T} + ${b} = ${answer}.`
    };
  },

  /* Operations of equal priority: left to right */
  "oo-left-right"() {
    let expr, ans, wrong, steps;
    for (;;) {
      const form = randInt(0, 4);
      if (form === 0) {
        const a = randInt(15, 40), b = randInt(3, 12), c = randInt(2, 12);
        [expr, ans, wrong] = [`${a} − ${b} + ${c}`, a - b + c, [a - (b + c), a + b + c, a - b - c]];
        steps = `+ and − are equal, so left to right: ${a} − ${b} = ${a - b}, then ${a - b} + ${c} = ${a - b + c}.`;
      } else if (form === 1) {
        const a = randInt(20, 50), b = randInt(5, 15), c = randInt(2, b - 1);
        [expr, ans, wrong] = [`${a} − ${b} − ${c}`, a - b - c, [a - (b - c), a - b + c, a + b - c]];
        steps = `Two subtractions, so left to right: ${a} − ${b} = ${a - b}, then ${a - b} − ${c} = ${a - b - c}. (${a} − ${b - c} would be ${a} − (${b} − ${c}).)`;
      } else if (form === 2) {
        const b = randInt(2, 9), k = randInt(2, 9), c = randInt(2, 6), a = b * k;
        [expr, ans, wrong] = [`${a} ÷ ${b} × ${c}`, k * c, [a / (b * c), a * c, k + c]];
        steps = `× and ÷ are equal, so left to right: ${a} ÷ ${b} = ${k}, then ${k} × ${c} = ${k * c}. (Doing × first would give ${a} ÷ ${b * c}.)`;
      } else if (form === 3) {
        const c = randInt(2, 4), m = randInt(2, 4), b = c * m, k = randInt(2, 6), a = b * c * k;
        [expr, ans, wrong] = [`${a} ÷ ${b} ÷ ${c}`, a / b / c, [a / m, a / b, a / (b * c) * 2]];
        steps = `Two divisions, so left to right: ${a} ÷ ${b} = ${a / b}, then ${a / b} ÷ ${c} = ${a / b / c}. (${a} ÷ (${b} ÷ ${c}) would be ${a / m}.)`;
      } else {
        const a = randInt(20, 50), b = randInt(3, 15), c = randInt(2, 6), d = randInt(2, 6);
        [expr, ans, wrong] = [`${a} − ${b} + ${c} × ${d}`, a - b + c * d, [a - (b + c * d), (a - b + c) * d, a - b - c * d]];
        steps = `Multiply first: ${c} × ${d} = ${c * d}. Then + and − are equal, so left to right: ${a} − ${b} = ${a - b}, then ${a - b} + ${c * d} = ${a - b + c * d}.`;
      }
      if (ans >= 0 && Number.isInteger(ans)) break;
    }
    const trap = wrong[0];
    if (Math.random() < 0.3 && Number.isInteger(trap) && trap !== ans) {
      const truth = Math.random() < 0.5;
      return { type: "tf", stem: `True or false? ${expr} = ${int(truth ? ans : trap)}`, answer: truth, explain: `${truth ? "True" : "False"}. ${steps}` };
    }
    const answer = int(ans);
    return {
      stem: `Work out ${expr}`,
      answer,
      choices: wrongs(answer, wrong.filter(Number.isInteger).map(int)),
      explain: steps
    };
  },

  /* Fact families for × and ÷ with negative numbers */
  "pn-family"() {
    let x, y;
    do { x = randInt(-12, 12); y = randInt(-12, 12); } while (Math.abs(x) < 2 || Math.abs(y) < 2 || Math.abs(x) === Math.abs(y) || (x > 0 && y > 0));
    const p = x * y;
    const fact = `${int(x)} × ${br(y)} = ${int(p)}`;
    const family = `${fact}, ${int(y)} × ${br(x)} = ${int(p)}, ${int(p)} ÷ ${br(y)} = ${int(x)} and ${int(p)} ÷ ${br(x)} = ${int(y)}`;
    const sign = (u, v) => ((u < 0) === (v < 0) ? "same signs → positive" : "different signs → negative");
    const form = randInt(0, 2);
    if (form === 1) return {
      type: "mcq",
      stem: `Which division fact is in the same fact family as ${fact}?`,
      answer: `${int(p)} ÷ ${br(y)} = ${int(x)}`,
      choices: shuffle([`${int(p)} ÷ ${br(y)} = ${int(-x)}`, `${int(-p)} ÷ ${br(x)} = ${int(y)}`, `${int(p)} ÷ ${br(-x)} = ${int(y)}`]),
      explain: `A fact family uses the same three numbers, signs and all: ${family}. Check the sign: ${int(p)} ÷ ${br(y)} has ${sign(p, y)}.`
    };
    const byY = Math.random() < 0.5;
    const [d, q] = byY ? [y, x] : [x, y];
    const answer = int(q);
    if (form === 2) return {
      stem: byY ? `Find the missing number: □ × ${br(y)} = ${int(p)}` : `Find the missing number: ${int(p)} ÷ □ = ${int(y)}`,
      answer: int(x),
      choices: wrongs(int(x), shuffle([int(-x), int(y), int(-y)])),
      explain: byY
        ? `Use the inverse: □ = ${int(p)} ÷ ${br(y)} = ${int(x)} (${sign(p, y)}). Check: ${fact}.`
        : `Use the fact family: ${int(p)} ÷ ${br(x)} = ${int(y)}, so □ = ${int(x)}. Check: ${int(p)} ÷ ${br(x)} has ${sign(p, x)}.`
    };
    return {
      stem: `${fact}. Use this fact to work out ${int(p)} ÷ ${br(d)}`,
      answer,
      choices: wrongs(answer, shuffle([int(-q), int(d), int(-d)])),
      explain: `× and ÷ are inverses, so the fact family is ${family}. Sign check: ${int(p)} ÷ ${br(d)} has ${sign(p, d)}: ${answer}.`
    };
  }
};

Object.assign(GENERATORS, TEST1, WRITTEN, ANGLE_GENERATORS, ALGEBRA_GENERATORS, GEOMETRY_GENERATORS, COORD_GENERATORS, FRACTION_GENERATORS);
