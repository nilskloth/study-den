/* =========================================================
   Algebra for Year 7 maths (DOM-free, tested by tools/test-algebra.mjs
   and tools/test-maths.mjs): read a typed expression, compare it with
   the answer whatever the order of the terms, and check its form.

   parseAlg("3x(x + 2) − 4")  → { poly, terms, brackets } or null
     poly      the expression multiplied out: { "x^2": 3, "x": 6, "": -4 }
     terms     the top-level terms as typed (to see if like terms are collected)
   Typing allowed: spaces, × * · for times, ^2 ² or a digit straight after a
   letter for a power (x2 = x²), [ ] as brackets, one letter per variable.
   ========================================================= */

const SUP = { "²": "^2", "³": "^3" };

function tokenize(s) {
  const t = String(s ?? "").toLowerCase()
    .replace(/[−–—]/g, "-").replace(/[×·*]/g, "*").replace(/[[{]/g, "(").replace(/[\]}]/g, ")")
    .replace(/[²³]/g, m => SUP[m]).replace(/\s+/g, "");
  const out = [];
  for (let i = 0; i < t.length;) {
    const c = t[i];
    if (/\d/.test(c)) {
      let j = i; while (j < t.length && /[\d.]/.test(t[j])) j++;
      const n = Number(t.slice(i, j));
      if (!Number.isFinite(n)) return null;
      /* a digit straight after a letter is a power: x2 = x² (how children type it) */
      const prev = out[out.length - 1];
      if (prev && prev.k === "v" && Number.isInteger(n) && n >= 2 && n <= 3 && t[i - 1] === prev.v) out.push({ k: "^" }, { k: "n", v: n });
      else out.push({ k: "n", v: n });
      i = j; continue;
    }
    if (/[a-z]/.test(c)) { out.push({ k: "v", v: c }); i++; continue; }
    if ("+-*()^".includes(c)) { out.push({ k: c }); i++; continue; }
    return null;
  }
  return out;
}

/* polynomials: { monomialKey: coefficient }, key = "x^2*y" (letters in order), "" = number */
const keyOf = pw => Object.keys(pw).sort().filter(v => pw[v]).map(v => (pw[v] === 1 ? v : `${v}^${pw[v]}`)).join("*");
const powsOf = key => Object.fromEntries(key ? key.split("*").map(p => { const [v, e] = p.split("^"); return [v, Number(e || 1)]; }) : []);
const clean = p => Object.fromEntries(Object.entries(p).filter(([, c]) => Math.abs(c) > 1e-12));
function add(a, b, sign = 1) {
  const o = { ...a };
  for (const [k, c] of Object.entries(b)) o[k] = (o[k] || 0) + sign * c;
  return clean(o);
}
function mul(a, b) {
  let o = {};
  for (const [ka, ca] of Object.entries(a)) for (const [kb, cb] of Object.entries(b)) {
    const pw = powsOf(ka);
    for (const [v, e] of Object.entries(powsOf(kb))) pw[v] = (pw[v] || 0) + e;
    const k = keyOf(pw);
    o[k] = (o[k] || 0) + ca * cb;
  }
  return clean(o);
}
const constant = n => clean({ "": n });

/* recursive descent; every node carries its polynomial and whether it holds brackets */
function parse(tokens) {
  let i = 0;
  const peek = () => tokens[i];
  const eat = k => (tokens[i]?.k === k ? tokens[i++] : null);

  function expr() {                       // terms joined by + and −
    const terms = [];
    let sign = 1;
    if (eat("+")) sign = 1; else if (eat("-")) sign = -1;
    for (;;) {
      const t = term();
      if (!t) return null;
      terms.push({ ...t, poly: sign === 1 ? t.poly : mul(constant(-1), t.poly) });
      if (eat("+")) sign = 1; else if (eat("-")) sign = -1; else break;
    }
    return { poly: terms.reduce((p, t) => add(p, t.poly), {}), terms, brackets: terms.some(t => t.brackets) };
  }
  function term() {                       // factors multiplied, with or without ×
    const factors = [];
    for (;;) {
      const f = factor();
      if (!f) return factors.length ? null : null;
      factors.push(f);
      if (eat("*")) continue;
      const n = peek();
      if (n && (n.k === "n" || n.k === "v" || n.k === "(")) continue;   // 3x, x(…), (…)(…)
      break;
    }
    return { poly: factors.reduce((p, f) => mul(p, f.poly), constant(1)), factors, brackets: factors.some(f => f.group) };
  }
  function factor() {
    let node;
    const t = peek();
    if (!t) return null;
    if (t.k === "n") { i++; node = { poly: constant(t.v) }; }
    else if (t.k === "v") { i++; node = { poly: { [t.v]: 1 } }; }
    else if (t.k === "(") {
      i++;
      const e = expr();
      if (!e || !eat(")")) return null;
      node = { poly: e.poly, group: e };
    } else if (t.k === "-") {             // 3 × −2, x(−x + 1) handled by expr; here a sign inside a product
      i++;
      const f = factor();
      return f ? { ...f, poly: mul(constant(-1), f.poly) } : null;
    } else return null;
    if (eat("^")) {
      const e = eat("n");
      if (!e || !Number.isInteger(e.v) || e.v < 0 || e.v > 6) return null;
      let p = constant(1);
      for (let k = 0; k < e.v; k++) p = mul(p, node.poly);
      node = { ...node, poly: p, group: node.group ? { ...node.group, powered: true } : undefined };
    }
    return node;
  }
  const e = expr();
  return e && i === tokens.length ? e : null;
}

export function parseAlg(s) {
  const tokens = tokenize(s);
  if (!tokens || !tokens.length) return null;
  const e = parse(tokens);
  return e ? { poly: e.poly, terms: e.terms, brackets: e.brackets } : null;
}

export const samePoly = (a, b) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => Math.abs(a[k] - (b[k] ?? NaN)) < 1e-9);
};

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

/* What divides every term: the HCF of the numbers and the letters common to all terms. */
export function contentOf(poly) {
  const ks = Object.keys(poly);
  if (!ks.length) return { n: 0, letters: {} };
  const ints = Object.values(poly).every(c => Number.isInteger(c));
  const n = ints ? Object.values(poly).reduce((g, c) => gcd(g, c), 0) : 1;
  const pws = ks.map(powsOf);
  const letters = {};
  for (const v of Object.keys(pws[0])) {
    const m = Math.min(...pws.map(p => p[v] || 0));
    if (m > 0) letters[v] = m;
  }
  return { n, letters };
}

/* Expanded and simplified: no brackets, and each kind of term only once. */
export function isSimplified(parsed) {
  if (parsed.brackets || parsed.terms.length !== Math.max(1, Object.keys(parsed.poly).length)) return false;
  /* each term written once: one number at most, each letter once (x² not x × x, 6x not 2 × 3x) */
  return parsed.terms.every(t => {
    const nums = t.factors.filter(f => Object.keys(f.poly).length === 1 && "" in f.poly).length;
    const letters = t.factors.flatMap(f => Object.keys(f.poly).filter(k => k).flatMap(k => Object.keys(powsOf(k))));
    return nums <= 1 && new Set(letters).size === letters.length;
  });
}

/* Factorised fully: one product with a bracket, and nothing more divides every term of any bracket. */
export function isFactorisedFully(parsed) {
  if (parsed.terms.length !== 1) return false;
  const groups = parsed.terms[0].factors.filter(f => f.group);
  if (!groups.length) return false;
  return groups.every(g => {
    if (Object.keys(g.poly).length < 2 && !g.group.powered) return false;   // 3(x) isn't a factorisation
    const c = contentOf(g.group.powered ? g.group.poly : g.poly);
    return c.n === 1 && !Object.keys(c.letters).length;
  });
}

/* Nice printing: 3x² − 5x + 2 (terms by power, then letter) */
export function formatPoly(poly) {
  const ks = Object.keys(poly).sort((a, b) => {
    const da = Object.values(powsOf(a)).reduce((s, e) => s + e, 0), db = Object.values(powsOf(b)).reduce((s, e) => s + e, 0);
    return db - da || (a < b ? -1 : a > b ? 1 : 0);
  });
  if (!ks.length) return "0";
  return ks.map((k, i) => {
    const c = poly[k];
    const mon = k.replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\*/g, "");
    const abs = Math.abs(c);
    const body = mon ? (abs === 1 ? mon : `${abs}${mon}`) : `${abs}`;
    return i === 0 ? (c < 0 ? `−${body}` : body) : `${c < 0 ? " − " : " + "}${body}`;
  }).join("");
}

/* checkAlgebra(q, typed): q.match "expand" (multiply out and collect), "factor" (factorise fully),
   "alg" (any equal expression). q.tips: [[wrong answer, tip]] for common slips.
   again: the value is right but not in the form asked for — the trainer gives one more go. */
export function checkAlgebra(q, typed) {
  const got = parseAlg(typed);
  if (!got) return { ok: false, tip: /[a-z]/i.test(String(typed)) ? "I couldn't read that — type it like 3x + 12, x^2 + 5x or 3(x + 4)." : undefined };
  const want = parseAlg(q.answer);
  if (!want) return { ok: false };
  const same = samePoly(got.poly, want.poly);
  if (!same) {
    for (const [wrong, tip] of q.tips || []) {
      const w = parseAlg(wrong);
      if (w && samePoly(w.poly, got.poly)) return { ok: false, tip };
    }
    if (q.match === "factor" && got.brackets) return { ok: false, tip: "Check it: multiply your brackets out — you should get back what you started with." };
    return { ok: false };
  }
  if (q.match === "expand") {
    if (got.brackets) return { ok: false, tip: "That's still got brackets — multiply them out.", again: true };
    if (!isSimplified(got)) return { ok: false, tip: "Right so far — now collect the like terms into one.", again: true };
    return { ok: true };
  }
  if (q.match === "factor") {
    if (!got.brackets) return { ok: false, tip: "Now put it into brackets: take the highest common factor outside.", again: true };
    if (!isFactorisedFully(got)) return { ok: false, tip: "Right, but not fully factorised — something else still divides every term in the bracket.", again: true };
    return { ok: true };
  }
  return { ok: true };
}
