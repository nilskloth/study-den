/* =========================================================
   Year 7 maths (summer term): equivalent fractions; fractions,
   decimals and percentages; adding, subtracting, multiplying
   and dividing fractions — fresh numbers every ask (merged into
   GENERATORS in gen/ks3maths.js).
   Fraction answers use match "frac" (core/maths-match.js): any
   equal value in its simplest form counts, "5/4" or "1 1/4";
   "6/8" or a decimal gets one more go with a tip.
   Percentages are answered "35%" (or just 35).
   Tested by tools/test-maths.mjs (400 runs each).
   ========================================================= */

import { randInt } from "../core/utils.js";

const pick = arr => arr[randInt(0, arr.length - 1)];
const shuffled = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a * b) / gcd(a, b);

/* [n, d] in lowest terms */
const simp = (n, d) => { const g = gcd(n, d) || 1; return [n / g, d / g]; };
/* 5/4 → "1 1/4", 6/3 → "2", 3/4 → "3/4" */
function fr(n, d) {
  const [a, b] = simp(n, d);
  if (b === 1) return String(a);
  if (a > b) return `${Math.floor(a / b)} ${a % b}/${b}`;
  return `${a}/${b}`;
}
/* as written in a calculation: never mixed */
const plain = (n, d) => `${n}/${d}`;
/* 0.375 → "0.375" (exact for the denominators we use) */
const decStr = x => String(Math.round(x * 1e6) / 1e6);

/* three wrong fractions: positive, a different value from n/d, distinct */
function fracWrongs(n, d, cands) {
  const out = [], vals = [n / d];
  const extra = [[n + 1, d], [n, d + 1], [n + d, d], [Math.max(1, n - 1), d], [n * 2, d], [d, n]];
  for (const [a, b] of [...cands, ...extra]) {
    if (out.length === 3) break;
    if (!(a > 0 && b > 0) || !Number.isInteger(a) || !Number.isInteger(b)) continue;
    const v = a / b;
    if (vals.some(x => Math.abs(x - v) < 1e-9)) continue;
    vals.push(v);
    out.push(fr(a, b));
  }
  return out;
}
/* three wrong numbers (as strings), a different value each */
function numWrongs(ans, cands, fmt = decStr) {
  const out = [], vals = [ans];
  for (const c of [...cands, ans * 10, ans / 10, ans + 1, ans * 2]) {
    if (out.length === 3) break;
    if (!(c > 0) || vals.some(v => Math.abs(v - c) < 1e-9)) continue;
    vals.push(c);
    out.push(fmt(c));
  }
  return out;
}

/* a proper fraction n/d in lowest terms with d from the list */
function proper(dens) {
  const d = pick(dens);
  let n;
  do { n = randInt(1, d - 1); } while (gcd(n, d) !== 1);
  return [n, d];
}
const pctAccept = p => [String(p), `${p} percent`, `${p} per cent`];

export const FRACTION_GENERATORS = {
  /* --- equivalent fractions --- */

  "fr-equiv"() {
    const [a, b] = proper([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]), m = randInt(2, 9);
    if (Math.random() < 0.6) {
      return {
        stem: `Fill in the missing number: ${a}/${b} = ?/${b * m}`,
        answer: String(a * m),
        choices: numWrongs(a * m, [a + b * m - b, a * m + 1, b * m - a, a * (m + 1)], String),
        explain: `${b} × ${m} = ${b * m}, so multiply the top by ${m} too: ${a} × ${m} = ${a * m}. Whatever you do to the bottom, do to the top.`
      };
    }
    return {
      stem: `Fill in the missing number: ${a}/${b} = ${a * m}/?`,
      answer: String(b * m),
      choices: numWrongs(b * m, [b + a * m - a, b * m + m, a * m + 1, b * (m + 1)], String),
      explain: `${a} × ${m} = ${a * m}, so multiply the bottom by ${m} too: ${b} × ${m} = ${b * m}.`
    };
  },

  "fr-simplify"() {
    const [a, b] = proper([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), m = randInt(2, 8);
    return {
      stem: `Write ${a * m}/${b * m} in its simplest form.`,
      match: "frac", answer: fr(a, b),
      choices: fracWrongs(a, b, [[a * m - m, b * m - m], [a, b * m], [b, a], [a + 1, b + 1]]),
      explain: `The highest common factor of ${a * m} and ${b * m} is ${m}. Divide both by ${m}: ${a * m} ÷ ${m} = ${a}, ${b * m} ÷ ${m} = ${b}. So ${a * m}/${b * m} = ${fr(a, b)}.`
    };
  },

  /* which fraction is NOT equivalent? */
  "fr-odd"() {
    const [a, b] = proper([2, 3, 4, 5, 6]);
    const ms = shuffled([2, 3, 4, 5, 6, 10]).slice(0, 3);
    const same = ms.map(m => plain(a * m, b * m));
    const k = pick(ms);
    const odd = pick([[a * k + 1, b * k], [a + k, b + k], [a * k, b + k]].filter(([n, d]) => n * b !== a * d).map(([n, d]) => plain(n, d)));
    return {
      type: "mcq",
      stem: `Three of these are equal to ${a}/${b}. Which one is NOT?`,
      answer: odd,
      choices: same,
      explain: `${same.join(", ")} all simplify to ${a}/${b} (top and bottom multiplied by the same number). ${odd} doesn't — adding the same number to top and bottom, or changing just one of them, changes the fraction.`
    };
  },

  /* --- fractions, decimals and percentages --- */

  "fr-f2d"() {
    const [n, d] = proper([2, 4, 5, 8, 10, 20, 25, 50]);
    const x = n / d;
    return {
      stem: `Write ${n}/${d} as a decimal.`,
      answer: decStr(x),
      choices: numWrongs(x, [Number(`0.${n}`), Number(`${n}.${d}`), d / n > 1 ? d / n : x + 0.1, Number(`0.${d}`)]),
      explain: `${n}/${d} means ${n} ÷ ${d}. ${100 % d === 0 ? `Make the bottom 100: ${n}/${d} = ${n * 100 / d}/100 = ${decStr(x)}.` : `${n} ÷ ${d} = ${decStr(x)}.`}`
    };
  },

  "fr-f2p"() {
    const [n, d] = proper([2, 4, 5, 10, 20, 25, 50]);
    const p = (n * 100) / d;
    return {
      stem: `Write ${n}/${d} as a percentage.`,
      answer: `${p}%`, accept: pctAccept(p),
      choices: numWrongs(p, [Number(`${n}${d}`) < 1000 ? Number(`${n}${d}`) : p + 5, p / 10, 100 - p, n], v => `${decStr(v)}%`),
      explain: `Per cent means out of 100. ${100 / d === 1 ? "" : `Multiply top and bottom by ${100 / d}: `}${n}/${d} = ${p}/100 = ${p}%.`
    };
  },

  "fr-p2f"() {
    const p = pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 12.5]);
    const [n, d] = p === 12.5 ? [1, 8] : simp(p, 100);
    return {
      stem: `Write ${p}% as a fraction in its simplest form.`,
      match: "frac", answer: fr(n, d),
      choices: fracWrongs(n, d, [[1, Math.round(p) || 1], [Math.round(p), 10], [d, n * 10], [n + 1, d]]),
      explain: `${p}% = ${p}/100${p === 12.5 ? " = 125/1000" : ""}. Simplify: ${fr(n, d)}.`
    };
  },

  "fr-d2f"() {
    const [n, d] = proper([4, 5, 8, 10, 20, 25, 50, 100]);
    const x = decStr(n / d);
    const digits = x.split(".")[1];
    return {
      stem: `Write ${x} as a fraction in its simplest form.`,
      match: "frac", answer: fr(n, d),
      choices: fracWrongs(n, d, [[Number(digits), 10], [1, Number(digits)], [Number(digits), 1000], [Number(digits) + 1, 10 ** digits.length]]),
      explain: `${x} = ${Number(digits)}/${10 ** digits.length} (${digits.length === 1 ? "tenths" : digits.length === 2 ? "hundredths" : "thousandths"}). Simplify: ${fr(n, d)}.`
    };
  },

  "fr-p2d"() {
    const p = pick([randInt(1, 9), randInt(10, 99), randInt(10, 99), randInt(101, 250), 12.5, 2.5]);
    const x = p / 100;
    return {
      stem: `Write ${p}% as a decimal.`,
      answer: decStr(x),
      choices: numWrongs(x, [p / 10, p / 1000, p]),
      explain: `Divide by 100: ${p} ÷ 100 = ${decStr(x)}. (${p}% = ${p} hundredths.)`
    };
  },

  "fr-d2p"() {
    const x = pick([randInt(1, 9) / 10, randInt(1, 99) / 100, randInt(1, 9) / 100, randInt(11, 25) / 10]);
    const p = Math.round(x * 1000) / 10;
    return {
      stem: `Write ${decStr(x)} as a percentage.`,
      answer: `${decStr(p)}%`, accept: pctAccept(decStr(p)),
      choices: numWrongs(p, [p / 10, x, p * 10], v => `${decStr(v)}%`),
      explain: `Multiply by 100: ${decStr(x)} × 100 = ${decStr(p)}, so ${decStr(x)} = ${decStr(p)}%.`
    };
  },

  /* the biggest / smallest of a mixture */
  "fr-order"() {
    for (;;) {
      const vals = [];
      while (vals.length < 4) {
        const [n, d] = proper([2, 4, 5, 8, 10, 20, 25]);
        if (!vals.some(v => v.n * d === n * v.d)) vals.push({ n, d });
      }
      const shown = vals.map(v => {
        const form = pick(["f", "d", "p"]), x = v.n / v.d;
        return { x, text: form === "f" ? `${v.n}/${v.d}` : form === "d" ? decStr(x) : `${decStr(x * 100)}%` };
      });
      const big = Math.random() < 0.6;
      const best = shown.reduce((m, s) => ((big ? s.x > m.x : s.x < m.x) ? s : m));
      if (new Set(shown.map(s => s.text)).size < 4) continue;
      return {
        type: "mcq",
        stem: `Which is the ${big ? "largest" : "smallest"}?`,
        answer: best.text,
        choices: shown.filter(s => s !== best).map(s => s.text),
        explain: `Change them all to percentages: ${shown.map(s => `${s.text} = ${decStr(s.x * 100)}%`).join(", ")}. The ${big ? "largest" : "smallest"} is ${best.text}.`
      };
    }
  },

  /* --- calculating with fractions --- */

  "fc-add"() {
    const [a, b] = proper([2, 3, 4, 5, 6, 8, 10, 12]);
    let c, d;
    do { [c, d] = proper([2, 3, 4, 5, 6, 8, 10, 12]); } while (d === b);
    const L = lcm(b, d), n = a * (L / b) + c * (L / d);
    return {
      stem: `Work out ${a}/${b} + ${c}/${d}. Give your answer in its simplest form.`,
      match: "frac", answer: fr(n, L),
      choices: fracWrongs(...simp(n, L), [[a + c, b + d], [a + c, b * d], [a * d + c * b, b + d], [a * c, b * d]]),
      explain: `Make the denominators the same: ${L}. ${a}/${b} = ${a * (L / b)}/${L} and ${c}/${d} = ${c * (L / d)}/${L}. Add the tops: ${a * (L / b)} + ${c * (L / d)} = ${n}, so ${n}/${L}${fr(n, L) !== plain(n, L) ? ` = ${fr(n, L)}` : ""}. Never add the bottoms.`
    };
  },

  "fc-sub"() {
    for (;;) {
      const [a, b] = proper([2, 3, 4, 5, 6, 8, 10, 12]), [c, d] = proper([2, 3, 4, 5, 6, 8, 10, 12]);
      if (d === b || a * d <= c * b) continue;
      const L = lcm(b, d), n = a * (L / b) - c * (L / d);
      return {
        stem: `Work out ${a}/${b} − ${c}/${d}. Give your answer in its simplest form.`,
        match: "frac", answer: fr(n, L),
        choices: fracWrongs(...simp(n, L), [[Math.abs(a - c), Math.abs(b - d)], [Math.abs(a - c), b * d], [a * (L / b) + c * (L / d), L], [n + 1, L]]),
        explain: `Same denominator first: ${L}. ${a}/${b} = ${a * (L / b)}/${L} and ${c}/${d} = ${c * (L / d)}/${L}. Subtract the tops: ${a * (L / b)} − ${c * (L / d)} = ${n}, so ${n}/${L}${fr(n, L) !== plain(n, L) ? ` = ${fr(n, L)}` : ""}.`
      };
    }
  },

  "fc-mul"() {
    const [a, b] = proper([2, 3, 4, 5, 6, 7, 8, 9, 10]), [c, d] = proper([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    if (Math.random() < 0.3) {
      const k = d * randInt(1, 6);
      return {
        stem: `Work out ${c}/${d} × ${k}. Give your answer in its simplest form.`,
        match: "frac", answer: fr(c * k, d),
        choices: fracWrongs(c * k, d, [[c * k, d * k], [c, d * k], [k, d], [c + k, d]]),
        explain: `${c}/${d} of ${k}: ${k} ÷ ${d} = ${k / d}, then × ${c} = ${(c * k) / d}.`
      };
    }
    return {
      stem: `Work out ${a}/${b} × ${c}/${d}. Give your answer in its simplest form.`,
      match: "frac", answer: fr(a * c, b * d),
      choices: fracWrongs(...simp(a * c, b * d), [[a * d, b * c], [a + c, b + d], [a * c, b + d], [a * c, b * d * 2]]),
      explain: `Multiply the tops and multiply the bottoms: ${a} × ${c} = ${a * c}, ${b} × ${d} = ${b * d}. ${plain(a * c, b * d)}${fr(a * c, b * d) !== plain(a * c, b * d) ? ` = ${fr(a * c, b * d)} in its simplest form` : ""}.`
    };
  },

  "fc-div"() {
    const [a, b] = proper([2, 3, 4, 5, 6, 7, 8, 9, 10]), [c, d] = proper([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    if (a * d === b * c) return FRACTION_GENERATORS["fc-div"]();
    return {
      stem: `Work out ${a}/${b} ÷ ${c}/${d}. Give your answer in its simplest form.`,
      match: "frac", answer: fr(a * d, b * c),
      choices: fracWrongs(...simp(a * d, b * c), [[a * c, b * d], [b * c, a * d], [a * d, b * d], [a + d, b + c]]),
      explain: `Keep, change, flip: keep ${a}/${b}, change ÷ to ×, flip ${c}/${d} to ${d}/${c}. ${a}/${b} × ${d}/${c} = ${plain(a * d, b * c)}${fr(a * d, b * c) !== plain(a * d, b * c) ? ` = ${fr(a * d, b * c)}` : ""}.`
    };
  },

  "fc-mixed"() {
    const [a, b] = proper([2, 3, 4, 5, 6, 8]), [c, d] = proper([2, 3, 4, 5, 6, 8]);
    const w1 = randInt(1, 4), w2 = randInt(1, 3);
    const L = lcm(b, d), n = (w1 * b + a) * (L / b) + (w2 * d + c) * (L / d);
    return {
      stem: `Work out ${w1} ${a}/${b} + ${w2} ${c}/${d}. Give your answer as a mixed number in its simplest form.`,
      match: "frac", answer: fr(n, L),
      choices: fracWrongs(...simp(n, L), [[(w1 + w2) * (b + d) + a + c, b + d], [(w1 + w2) * L + a * (L / b), L], [n + L, L], [n - 1, L]]),
      explain: `Add the whole numbers: ${w1} + ${w2} = ${w1 + w2}. Add the fractions over ${L}: ${a * (L / b)}/${L} + ${c * (L / d)}/${L} = ${plain(a * (L / b) + c * (L / d), L)}. Together: ${fr(n, L)}.`
    };
  },

  /* a fraction of an amount */
  "fc-of"() {
    const [a, b] = proper([3, 4, 5, 6, 8, 10]), k = randInt(2, 12), amount = b * k;
    const unit = pick(["", "£", " kg", " cm"]);
    const show = v => (unit === "£" ? `£${v}` : `${v}${unit}`);
    return {
      stem: `Work out ${a}/${b} of ${show(amount)}.`,
      answer: show(a * k),
      choices: numWrongs(a * k, [k, amount / a, amount - a * k, a * amount], v => show(Math.round(v * 100) / 100)),
      explain: `Divide by the bottom, multiply by the top: ${amount} ÷ ${b} = ${k}, then ${k} × ${a} = ${a * k}.`
    };
  }
};
