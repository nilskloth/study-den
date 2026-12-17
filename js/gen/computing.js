/* =========================================================
   Year 7 computing: generated questions (fresh numbers every ask).
     den2bin8 / den2bin4   denary → binary (8-bit 0–255, 4-bit 0–15)
     bin2den8 / bin2den4   binary → denary
     bin-max               largest number / how many values in N bits
     units                 bits, nibbles, bytes, KB, MB, GB, TB
                           (1 KB = 1,000 bytes; 1,024 also counts)
     py-vars / py-if / py-for-count / py-for-last / py-for-total /
     py-while / py-input   trace a short Python program (code drawn as SVG)
     scratch-repeat        a Scratch repeat loop
   Returns { stem, answer, choices[3], explain, match?, value?, svg? }.
   DOM-free, so tools/test-computing.mjs can run it in Node.
   ========================================================= */

const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const fmt = n => n.toLocaleString("en-GB");
const toBin = (n, bits) => n.toString(2).padStart(bits, "0");
const PLACES = bits => Array.from({ length: bits }, (_, i) => 2 ** (bits - 1 - i));

/* three different wrong numbers from the candidates (never the answer or an
   alternative right answer), topped up with nearby numbers */
function wrongNums(answer, cands, { min = 0, max = Infinity, avoid = [] } = {}) {
  const out = [];
  const bad = new Set([answer, ...avoid]);
  for (const c of [...cands, ...Array.from({ length: 20 }, (_, i) => answer + (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1))]) {
    if (out.length === 3) break;
    if (Number.isInteger(c) && c >= min && c <= max && !bad.has(c) && !out.includes(c)) out.push(c);
  }
  return out;
}

/* ---------- Binary ---------- */
function den2bin(bits) {
  return () => {
    const max = 2 ** bits - 1;
    const v = bits === 8 ? int(16, 255) : int(1, 15);
    const answer = toBin(v, bits);
    const reversed = parseInt([...answer].reverse().join(""), 2);
    const wrong = wrongNums(v, [v ^ (1 << int(0, bits - 1)), reversed, v + 1, v - 1, v ^ 1, v ^ (1 << (bits - 1))], { max });
    const parts = PLACES(bits).filter(p => v & p);
    return {
      stem: `Convert the denary number ${v} into ${bits}-bit binary.`,
      answer, value: v, bits, match: "binary",
      choices: wrong.map(w => toBin(w, bits)),
      explain: `${parts.length === 1 ? `${v} is a place value on its own` : `${v} = ${parts.join(" + ")}`}. Put a 1 under ${parts.length === 1 ? "that place value" : "each of those place values"} (${PLACES(bits).join(", ")}) and 0 under the rest: ${answer}.`
    };
  };
}

function bin2den(bits) {
  return () => {
    const max = 2 ** bits - 1;
    const v = bits === 8 ? int(16, 255) : int(1, 15);
    const s = toBin(v, bits);
    const reversed = parseInt([...s].reverse().join(""), 2);
    const ones = [...s].filter(c => c === "1").length;
    const wrong = wrongNums(v, [reversed, v + 1, v - 1, v ^ (1 << int(0, bits - 1)), ones, v + 2], { max: max + 2 });
    const parts = PLACES(bits).filter(p => v & p);
    return {
      stem: `Convert the ${bits}-bit binary number ${s} into denary.`,
      answer: String(v), value: v, match: "denary",
      choices: wrong.map(String),
      explain: `Write the place values (${PLACES(bits).join(", ")}) over the bits and add up the ones with a 1: ${parts.length === 1 ? `only the ${v} is on, so it's ${v}` : `${parts.join(" + ")} = ${v}`}.`
    };
  };
}

function binMax() {
  const n = int(1, 8);
  if (Math.random() < 0.5) {
    const v = 2 ** n - 1;
    return {
      stem: `What is the largest denary number you can store in ${n} bit${n === 1 ? "" : "s"}?`,
      answer: String(v), value: v, match: "denary",
      choices: wrongNums(v, [2 ** n, n * 2, 2 ** (n - 1), 2 ** (n + 1) - 1]).map(String),
      explain: `Make every bit a 1: ${"1".repeat(n)} = ${v}. That's one less than ${2 ** n} (the number of different values), because counting starts at 0.`
    };
  }
  const v = 2 ** n;
  return {
    stem: `How many different values can ${n} bit${n === 1 ? "" : "s"} store?`,
    answer: String(v), value: v, match: "denary",
    choices: wrongNums(v, [v - 1, n * 2, v * 2, n]).map(String),
    explain: `Each extra bit doubles the number of patterns: ${n} bit${n === 1 ? "" : "s"} ${n === 1 ? "gives" : "give"} ${v} values (0 to ${v - 1}).`
  };
}

/* ---------- Units ---------- */
const UNIT_STEPS = [["KB", "bytes"], ["MB", "KB"], ["GB", "MB"], ["TB", "GB"]];
const ALT_TIP = "Right if your class uses 1,024 — we use 1,000 (the newer way), and both are accepted.";
function units() {
  const kind = pick(["bits", "bytes", "nibbles", "big", "big", "big"]);
  if (kind === "bits") {
    const n = int(2, 16), v = n * 8;
    return { stem: `How many bits are there in ${n} bytes?`, answer: String(v), value: v, match: "denary", unit: "bits",
      choices: wrongNums(v, [n * 4, n * 10, n + 8, n * 16]).map(String),
      explain: `1 byte = 8 bits, so ${n} bytes = ${n} × 8 = ${v} bits.` };
  }
  if (kind === "bytes") {
    const n = int(2, 16), b = n * 8;
    return { stem: `How many bytes are ${b} bits?`, answer: String(n), value: n, match: "denary", unit: "bytes",
      choices: wrongNums(n, [b * 8, b / 4, n * 2, b / 2]).map(String),
      explain: `8 bits make 1 byte, so divide by 8: ${b} ÷ 8 = ${n} bytes.` };
  }
  if (kind === "nibbles") {
    const n = int(2, 9), v = n * 4;
    return { stem: `A nibble is half a byte. How many bits are there in ${n} nibbles?`, answer: String(v), value: v, match: "denary", unit: "bits",
      choices: wrongNums(v, [n * 8, n * 2, n + 4]).map(String),
      explain: `1 nibble = 4 bits (half of 8), so ${n} nibbles = ${n} × 4 = ${v} bits.` };
  }
  const [big, small] = pick(UNIT_STEPS);
  const n = int(2, 9), v = n * 1000, alt = n * 1024;
  return {
    stem: `How many ${small} are there in ${n} ${big}?`,
    answer: fmt(v), value: v, alt: [alt], altTip: ALT_TIP, match: "denary", unit: small,
    choices: wrongNums(v, [n * 100, n * 8, n * 10000, n * 1000000]).map(fmt),
    explain: `1 ${big} = 1,000 ${small}, so ${n} ${big} = ${n} × 1,000 = ${fmt(v)} ${small}. (Some books use 1,024: that gives ${fmt(alt)}.)`
  };
}

/* ---------- Python programs, drawn as code ---------- */
const xmlEsc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const CW = 9.6, LH = 26, PADX = 46, PADY = 40;
/* lines: strings with 4-space indents; a line-number gutter and a "Python" tab */
export function codeSvg(lines, lang = "Python") {
  const w = Math.max(480, PADX + 18 + Math.max(...lines.map(l => l.length)) * CW);
  const h = PADY + lines.length * LH + 10;
  let b = `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="10" fill="#f6f7f9" stroke="#c9ced6"/>`;
  b += `<rect x="1" y="1" width="${w - 2}" height="26" rx="10" fill="#e8ebf0"/><rect x="1" y="17" width="${w - 2}" height="10" fill="#e8ebf0"/>`;
  b += `<text x="14" y="19" font-size="13" font-weight="700" style="fill:#4a5563;font-family:system-ui,sans-serif">${lang}</text>`;
  lines.forEach((l, i) => {
    const y = PADY + i * LH + 14;
    const indent = l.match(/^ */)[0].length;
    b += `<text x="${PADX - 14}" y="${y}" text-anchor="end" font-size="13" style="fill:#9aa3ae;font-family:ui-monospace,Menlo,Consolas,monospace">${i + 1}</text>`;
    b += `<text x="${PADX + indent * CW}" y="${y}" font-size="16" style="fill:#17181a;font-family:ui-monospace,Menlo,Consolas,'Courier New',monospace">${xmlEsc(l.trimStart())}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(w)} ${h}" class="code-fig" role="img" aria-label="${xmlEsc(lang)} program: ${xmlEsc(lines.join(" / "))}">${b}</svg>`;
}

function pyVars() {
  const A = int(3, 9), B = int(2, 7);
  const t = int(1, 3);
  if (t === 1) {
    const v = A + B;
    return { lines: [`x = ${A}`, `y = ${B}`, `x = x + y`, `print(x)`], v, cands: [A, B, A * B, v + B],
      explain: `x starts as ${A}. Line 3 works out x + y = ${A} + ${B} = ${v} and stores it back in x, so ${v} is printed.` };
  }
  if (t === 2) {
    const v = A * 2 - Math.min(B, A);
    return { lines: [`score = ${A}`, `score = score * 2`, `score = score - ${Math.min(B, A)}`, `print(score)`], v, cands: [A * 2, A - Math.min(B, A), A * 2 + Math.min(B, A), A],
      explain: `score starts at ${A}, doubles to ${A * 2}, then ${Math.min(B, A)} is taken away: ${A * 2} − ${Math.min(B, A)} = ${v}.` };
  }
  const v = B;
  return { lines: [`a = ${A}`, `b = ${B}`, `a = b`, `print(a)`], v, cands: [A, A + B, A * B, 0],
    explain: `a = b copies the value of b (${B}) into a, replacing the ${A}. So a is now ${B}.` };
}

const pyProgram = make => () => {
  const p = make();
  return {
    stem: p.stem || "What does this program print?",
    answer: String(p.v), value: p.v, match: "number",
    choices: wrongNums(p.v, p.cands, { min: -99 }).map(String),
    explain: p.explain, svg: codeSvg(p.lines)
  };
};

function pyIf() {
  const hi = int(6, 8) * 10, lo = int(3, 5) * 10;
  const op = pick([">=", ">"]);
  const score = pick([hi, lo, hi + int(1, 9), lo + int(1, 9), int(0, lo - 1), hi - 1, lo - 1]);
  const pass = (s, t) => (op === ">=" ? s >= t : s > t);
  const answer = pass(score, hi) ? "Gold" : pass(score, lo) ? "Silver" : "Bronze";
  const words = ["Gold", "Silver", "Bronze", "Nothing"].filter(w => w !== answer);
  const sym = op === ">=" ? "≥ (at least)" : "> (more than)";
  const why = answer === "Gold" ? `${score} ${op} ${hi} is True, so the first branch runs`
    : answer === "Silver" ? `${score} ${op} ${hi} is False, but ${score} ${op} ${lo} is True, so the elif branch runs`
    : `${score} ${op} ${hi} and ${score} ${op} ${lo} are both False, so the else branch runs`;
  return {
    stem: "What does this program print?",
    answer, choices: words,
    explain: `${op} means ${sym}. ${why[0].toUpperCase()}${why.slice(1)}. Only one branch of an if / elif / else ever runs.`,
    svg: codeSvg([`score = ${score}`, `if score ${op} ${hi}:`, `    print("Gold")`, `elif score ${op} ${lo}:`, `    print("Silver")`, `else:`, `    print("Bronze")`])
  };
}

function pyForCount() {
  const n = int(2, 9), word = pick(["Hello", "Hip hip hooray", "Go team", "Beep"]);
  return { stem: `How many times does this program print "${word}"?`, v: n, cands: [n - 1, n + 1, 1],
    lines: [`for i in range(${n}):`, `    print("${word}")`],
    explain: `range(${n}) counts 0, 1, … ${n - 1} — that's ${n} numbers, so the indented line runs ${n} times.` };
}

function pyForLast() {
  const a = int(1, 5), b = a + int(3, 7);
  return { stem: "What is the last number this program prints?", v: b - 1, cands: [b, a, b + 1],
    lines: [`for i in range(${a}, ${b}):`, `    print(i)`],
    explain: `range(${a}, ${b}) starts at ${a} and stops before ${b}, so it prints ${a} up to ${b - 1}.` };
}

function pyForTotal() {
  const n = int(3, 6), v = (n * (n + 1)) / 2;
  return { v, cands: [v - n, n, v + n + 1, n + 1],
    lines: [`total = 0`, `for i in range(1, ${n + 1}):`, `    total = total + i`, `print(total)`],
    explain: `i takes the values 1 to ${n} (range stops before ${n + 1}), and each is added to total: ${Array.from({ length: n }, (_, i) => i + 1).join(" + ")} = ${v}. print is not indented, so it runs once, at the end.` };
}

function pyWhile() {
  const s = int(0, 5), k = int(2, 5), e = s + k * int(2, 4) + int(0, k - 1);
  let c = s; const seen = [s];
  while (c < e) { c += k; seen.push(c); }
  return { v: c, cands: [e, c - k, c + k, s],
    lines: [`count = ${s}`, `while count < ${e}:`, `    count = count + ${k}`, `print(count)`],
    explain: `count goes ${seen.join(" → ")}. When it reaches ${c}, "count < ${e}" is False, so the loop stops and ${c} is printed.` };
}

function pyInput() {
  const name = pick(["Sam", "Priya", "Leo", "Amara", "Kai", "Zofia", "Tom", "Noor"]);
  const greet = pick(["Hello", "Hi", "Welcome"]);
  const answer = `${greet} ${name}`;
  return {
    stem: `The user types ${name} when the program asks. What does it print?`,
    answer, accept: [`${greet}, ${name}`],
    choices: [`${greet} name`, `${greet}`, `${name} ${greet}`],
    explain: `input() stores what the user types (${name}) in the variable name. "${greet} " + name joins the two strings, so it prints ${answer} — not the word "name".`,
    svg: codeSvg([`name = input("What is your name? ")`, `print("${greet} " + name)`])
  };
}

function scratchRepeat() {
  const n = int(2, 10), s = pick([5, 10, 15, 20, 25, 50]), v = n * s;
  return {
    stem: `In Scratch, a sprite runs a "repeat ${n}" block with "move ${s} steps" inside it. How many steps does it move altogether?`,
    answer: String(v), value: v, match: "number",
    choices: wrongNums(v, [n + s, s, v + s, v - s]).map(String),
    explain: `The block inside the loop runs ${n} times: ${n} × ${s} = ${v} steps.`
  };
}

export const COMPUTING_GENERATORS = {
  "den2bin8": den2bin(8),
  "den2bin4": den2bin(4),
  "bin2den8": bin2den(8),
  "bin2den4": bin2den(4),
  "bin-max": binMax,
  "units": units,
  "py-vars": pyProgram(pyVars),
  "py-if": pyIf,
  "py-for-count": pyProgram(pyForCount),
  "py-for-last": pyProgram(pyForLast),
  "py-for-total": pyProgram(pyForTotal),
  "py-while": pyProgram(pyWhile),
  "py-input": pyInput,
  "scratch-repeat": scratchRepeat
};
