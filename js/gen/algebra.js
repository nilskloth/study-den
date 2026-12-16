/* =========================================================
   Year 7 algebra: expanding brackets and factorising — fresh numbers
   every ask (merged into GENERATORS in gen/ks3maths.js; marked by
   core/algebra.js through q.match "expand" / "factor" / "alg").
   Each returns { stem, answer, choices (3 wrong), explain, match, tips? }.
   Tested by tools/test-maths.mjs (400 runs each) and tools/test-algebra.mjs.
   ========================================================= */

import { randInt } from "../core/utils.js";
import { parseAlg, formatPoly, checkAlgebra } from "../core/algebra.js";

const pick = arr => arr[randInt(0, arr.length - 1)];
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const MINUS = "−";
const LETTERS = ["x", "x", "x", "y", "a", "n", "p", "m"];

/* "3x + 12" from any expression we write ourselves */
const tidy = s => formatPoly(parseAlg(s).poly);
const sgn = n => (n < 0 ? ` ${MINUS} ${-n}` : ` + ${n}`);              // " + 4" / " − 4"
const coef = (k, v) => (k === 1 ? v : k === -1 ? `${MINUS}${v}` : `${k < 0 ? MINUS : ""}${Math.abs(k)}${v}`);
const term = (k, v) => (k < 0 ? ` ${MINUS} ${coef(-k, v)}` : ` + ${coef(k, v)}`);

/* three different wrong answers: the marker must mark each one wrong (a not-fully-factorised
   choice is equal in value but still wrong for "Factorise fully") */
function wrongs(answer, match, list) {
  const out = [];
  for (const w of list) {
    const s = String(w).trim();
    if (!parseAlg(s) || s === answer || out.includes(s) || checkAlgebra({ match, answer }, s).ok) continue;
    out.push(s);
    if (out.length === 3) return out;
  }
  for (let k = 1; out.length < 3; k++) {
    const s = match === "factor" ? answer.replace(/\)$/, ` + ${k})`) : tidy(`${answer} + ${k}`);
    if (!out.includes(s) && !checkAlgebra({ match, answer }, s).ok) out.push(s);
  }
  return out;
}

const EXPAND_TIP = "Multiply every term inside the bracket by what's outside — not just the first one.";
const SIGN_TIP = "Check the signs: a minus outside the bracket changes the sign of every term inside.";

export const ALGEBRA_GENERATORS = {
  /* a(x + b) */
  "alg-exp1"() {
    const v = pick(LETTERS), a = randInt(2, 9), b = randInt(1, 12) * pick([1, 1, -1]);
    const q = `${a}(${v}${sgn(b)})`;
    const answer = tidy(q);
    const only = tidy(`${a}${v}${sgn(b)}`);
    return {
      stem: `Expand ${q}`, match: "expand", answer,
      tips: [[only, EXPAND_TIP]],
      choices: wrongs(answer, "expand", [only, tidy(`${v}${sgn(a * b)}`), tidy(`${a}${v}${sgn(a + b)}`), tidy(`${a}${v}${sgn(-a * b)}`)]),
      explain: `Multiply each term inside by ${a}: ${a} × ${v} = ${a}${v} and ${a} × ${b < 0 ? `${MINUS}${-b}` : b} = ${a * b < 0 ? `${MINUS}${-a * b}` : a * b}. So ${q} = ${answer}.`
    };
  },

  /* a(bx + c) */
  "alg-exp2"() {
    const v = pick(LETTERS), a = randInt(2, 7), b = randInt(2, 6), c = randInt(1, 9) * pick([1, -1]);
    const q = `${a}(${b}${v}${sgn(c)})`;
    const answer = tidy(q);
    const only = tidy(`${a * b}${v}${sgn(c)}`);
    return {
      stem: `Expand ${q}`, match: "expand", answer,
      tips: [[only, EXPAND_TIP]],
      choices: wrongs(answer, "expand", [only, tidy(`${a + b}${v}${sgn(a * c)}`), tidy(`${b}${v}${sgn(a * c)}`), tidy(`${a * b}${v}${sgn(-a * c)}`)]),
      explain: `${a} × ${b}${v} = ${a * b}${v}, and ${a} × ${c < 0 ? `${MINUS}${-c}` : c} = ${a * c < 0 ? `${MINUS}${-a * c}` : a * c}. So ${q} = ${answer}.`
    };
  },

  /* −a(x + b): the sign changes every term */
  "alg-exp-neg"() {
    const v = pick(LETTERS), a = randInt(2, 6), b = randInt(1, 9) * pick([1, -1]);
    const q = `${MINUS}${a}(${v}${sgn(b)})`;
    const answer = tidy(q);
    const half = tidy(`${MINUS}${a}${v}${sgn(a * b)}`);
    return {
      stem: `Expand ${q}`, match: "expand", answer,
      tips: [[half, SIGN_TIP], [tidy(`${a}(${v}${sgn(b)})`), SIGN_TIP]],
      choices: wrongs(answer, "expand", [half, tidy(`${a}(${v}${sgn(b)})`), tidy(`${MINUS}${a}${v}${sgn(b)}`), tidy(`${a}${v}${sgn(-a * b)}`)]),
      explain: `${MINUS}${a} times each term: ${MINUS}${a} × ${v} = ${MINUS}${a}${v}, and ${MINUS}${a} × ${b < 0 ? `${MINUS}${-b}` : b} = ${-a * b < 0 ? `${MINUS}${a * b}` : -a * b}. Negative × negative is positive. So ${answer}.`
    };
  },

  /* x(x + b) and x(bx + c) */
  "alg-exp-var"() {
    const v = pick(LETTERS), b = randInt(1, 9) * pick([1, -1]), k = pick([1, 1, 2, 3]);
    const inside = `${coef(k, v)}${sgn(b)}`;
    const q = `${v}(${inside})`;
    const answer = tidy(q);
    return {
      stem: `Expand ${q}`, match: "expand", answer,
      tips: [[tidy(`${k * 2}${v}${sgn(b * 1)}`), `${v} × ${v} is ${v}², not 2${v}.`], [tidy(`${coef(k, v + "²")}${sgn(b)}`), EXPAND_TIP]],
      choices: wrongs(answer, "expand", [tidy(`${k * 2}${v}${sgn(b)}`), tidy(`${coef(k, v + "²")}${sgn(b)}`), tidy(`${coef(k, v + "²")}${term(-b, v)}`), tidy(`${k}${v}${sgn(b)}${v}`)]),
      explain: `${v} × ${coef(k, v)} = ${coef(k, v + "²")}${k === 1 ? "" : ` (${v} × ${v} = ${v}²)`}, and ${v} × ${b < 0 ? `${MINUS}${-b}` : b} = ${coef(b, v)}. So ${q} = ${answer}.`
    };
  },

  /* a(x + b) + c(x + d): expand both, then collect */
  "alg-exp-simp"() {
    const v = pick(LETTERS);
    const a = randInt(2, 6), c = randInt(2, 6), b = randInt(1, 8) * pick([1, -1]), d = randInt(1, 8) * pick([1, -1]);
    const minus = Math.random() < 0.35;
    const q = `${a}(${v}${sgn(b)}) ${minus ? MINUS : "+"} ${c}(${v}${sgn(d)})`;
    const answer = tidy(q);
    if (!/[a-z]/.test(answer) || !/\d$/.test(answer)) return ALGEBRA_GENERATORS["alg-exp-simp"]();
    const s = minus ? -1 : 1;
    const noSign = tidy(`${a}(${v}${sgn(b)}) ${minus ? MINUS : "+"} ${c}${v}${sgn(d * c)}`);
    return {
      stem: `Expand and simplify ${q}`, match: "expand", answer,
      tips: minus ? [[noSign, "The minus in front of the second bracket changes the sign of both its terms."]] : [],
      choices: wrongs(answer, "expand", [noSign, tidy(`${a + s * c}${v}${sgn(b + s * d)}`), tidy(`${a}${v}${sgn(b)} ${minus ? MINUS : "+"} ${c}${v}${sgn(d)}`), tidy(`${a + c}${v}${sgn(a * b + c * d + (minus ? 0 : 2))}`)]),
      explain: `Expand each bracket: ${tidy(`${a}(${v}${sgn(b)})`)} and ${minus ? MINUS : "+"}${tidy(`${s * c}(${v}${sgn(d)})`).replace(/^−/, " ")}. Then collect the ${v} terms and the numbers: ${answer}.`
    };
  },

  /* a rectangle a by (x + b): its area as an expression */
  "alg-area"() {
    const v = pick(["x", "x", "y"]), a = randInt(2, 9), b = randInt(1, 12);
    const answer = tidy(`${a}(${v} + ${b})`);
    return {
      stem: `A rectangle is ${a} cm wide and (${v} + ${b}) cm long. Write its area as an expression without brackets.`, match: "expand", answer,
      tips: [[tidy(`${a}${v} + ${b}`), EXPAND_TIP], [tidy(`2(${a} + ${v} + ${b})`), "That's the perimeter (all the way round). Area = width × length."]],
      choices: wrongs(answer, "expand", [tidy(`${a}${v} + ${b}`), tidy(`2(${a} + ${v} + ${b})`), tidy(`${v} + ${a + b}`), tidy(`${a}${v} + ${a + b}`)]),
      explain: `Area = width × length = ${a}(${v} + ${b}) = ${answer} cm².`
    };
  },

  /* ka x + kb → k(x + b) */
  "alg-fact1"() {
    const v = pick(LETTERS), k = randInt(2, 9), b = randInt(1, 11) * pick([1, 1, -1]);
    const start = tidy(`${k}${v}${sgn(k * b)}`);
    const answer = `${k}(${v}${sgn(b)})`;
    return {
      stem: `Factorise ${start}`, match: "factor", answer,
      choices: wrongs(answer, "factor", [`${k}(${v}${sgn(k * b)})`, `${k}${v}${sgn(b)}`, `${k}(${v}${sgn(-b)})`, `${v}(${k}${sgn(k * b)})`]),
      explain: `The highest common factor of ${coef(k, v)} and ${Math.abs(k * b)} is ${k}. Take it outside: ${coef(k, v)} ÷ ${k} = ${v}, ${k * b < 0 ? `${MINUS}${-k * b}` : k * b} ÷ ${k} = ${b < 0 ? `${MINUS}${-b}` : b}. So ${start} = ${answer}. Check: ${answer} multiplies back to ${start}.`
    };
  },

  /* kbx + kc with b, c sharing nothing → k(bx + c); a part-way answer is "not fully" */
  "alg-fact2"() {
    const v = pick(LETTERS);
    let b, c;
    do { b = randInt(2, 5); c = randInt(1, 9); } while (gcd(b, c) !== 1);
    const k = randInt(2, 6), s = pick([1, -1]);
    const start = tidy(`${k * b}${v}${sgn(s * k * c)}`);
    const answer = `${k}(${b}${v}${sgn(s * c)})`;
    const part = [...Array(k).keys()].map(i => i + 1).filter(d => d > 1 && d < k && k % d === 0);
    const notFully = part.length ? `${part[0]}(${(k / part[0]) * b}${v}${sgn((s * k * c) / part[0])})` : `${k}(${b}${v}${sgn(s * c * 2)})`;
    return {
      stem: `Factorise fully ${start}`, match: "factor", answer,
      choices: wrongs(answer, "factor", [notFully, `${k * b}(${v}${sgn(s * c)})`, `${b}(${k}${v}${sgn(s * k * c)})`, `${k}(${b}${v}${sgn(-s * c)})`]),
      explain: `The highest common factor of ${k * b}${v} and ${k * c} is ${k}${part.length ? ` (not just ${part[0]})` : ""}. ${start} = ${answer}. Nothing else divides both ${b}${v} and ${c}, so it's fully factorised.`
    };
  },

  /* x² + bx → x(x + b) */
  "alg-fact-var"() {
    const v = pick(LETTERS), b = randInt(1, 12) * pick([1, -1]);
    const answer = `${v}(${v}${sgn(b)})`;
    return {
      stem: `Factorise ${tidy(`${v}^2 ${b < 0 ? "-" : "+"} ${Math.abs(b)}${v}`)}`, match: "factor", answer,
      choices: wrongs(answer, "factor", [`${v}(${v}${sgn(-b)})`, `${v}²(${v}${sgn(b)})`, `${Math.abs(b)}(${v}${sgn(b)})`, `${v}(${v}${sgn(b * 2)})`]),
      explain: `Both terms have ${v} in them: ${v}² = ${v} × ${v} and ${coef(b, v)} = ${b < 0 ? MINUS : ""}${Math.abs(b)} × ${v}. Take ${v} outside: ${answer}.`
    };
  },

  /* kx² + kbx → kx(x + b): both the number and the letter come out */
  "alg-fact-full"() {
    const v = pick(["x", "x", "y", "a"]), k = randInt(2, 6), b = randInt(1, 9) * pick([1, -1]);
    const start = tidy(`${k}${v}^2 ${k * b < 0 ? "-" : "+"} ${Math.abs(k * b)}${v}`);
    const answer = `${k}${v}(${v}${sgn(b)})`;
    return {
      stem: `Factorise fully ${start}`, match: "factor", answer,
      choices: wrongs(answer, "factor", [`${k}(${v}²${term(b, v)})`, `${v}(${k}${v}${sgn(k * b)})`, `${k}${v}(${v}${sgn(k * b)})`, `${k}${v}(${v}${sgn(-b)})`]),
      explain: `The highest common factor of ${k}${v}² and ${Math.abs(k * b)}${v} is ${k}${v} — the number ${k} and the letter ${v}. ${start} = ${answer}.`
    };
  },

  /* the highest common factor of two terms */
  "alg-hcf"() {
    const v = pick(["x", "y", "a"]);
    let p, q;
    do { p = randInt(2, 6); q = randInt(2, 6); } while (gcd(p, q) !== 1 || p === q);
    const k = randInt(2, 6), withLetter = Math.random() < 0.5;
    const t1 = withLetter ? `${k * p}${v}²` : `${k * p}${v}`, t2 = withLetter ? `${k * q}${v}` : `${k * q}`;
    const answer = withLetter ? `${k}${v}` : `${k}`;
    return {
      stem: `What is the highest common factor of ${t1} and ${t2}?`, match: "alg", answer,
      choices: wrongs(answer, "alg", withLetter ? [`${k}`, `${v}`, `${k}${v}²`, `${k * p * q}${v}`] : [`${k}${v}`, `${k * p}`, `${k * p * q}`]),
      explain: `The biggest number that divides ${k * p} and ${k * q} is ${k}${withLetter ? `, and both terms have at least one ${v}` : `; ${t2} has no ${v}, so the ${v} can't come out`}. HCF = ${answer}.`
    };
  }
};
