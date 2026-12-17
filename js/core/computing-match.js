/* =========================================================
   Marking typed answers for Year 7 computing, where a word match
   isn't enough. checkComputing(q, typed) → { ok, tip? }, or null when
   the question is an ordinary word answer (the trainer's own matcher
   handles those: spelling slips, accept[] …).
     match "binary"  a binary number: leading zeros and spaces don't
                     matter ("0000 1010" = "1010"); typing the denary
                     value instead gets a tip
     match "denary"  a whole number ("3,000" = "3000", a unit word like
                     "bytes" may follow); typing it in binary gets a tip.
                     q.alt[] are also right (1 KB = 1,024 bytes), with q.altTip
     match "number"  a whole number, e.g. what a program prints (minus allowed)
   The value asked for is q.value, or else read from q.answer.
   DOM-free (tested by tools/test-computing.mjs).
   ========================================================= */

const squash = s => String(s ?? "").trim().replace(/[\s,_]/g, "");
const isBin = s => /^[01]+$/.test(s);
const binVal = s => parseInt(s, 2);
const UNITS = { bit: "bits", bits: "bits", b: "bytes", byte: "bytes", bytes: "bytes", kb: "KB", kilobyte: "KB", kilobytes: "KB",
  mb: "MB", megabyte: "MB", megabytes: "MB", gb: "GB", gigabyte: "GB", gigabytes: "GB", tb: "TB", terabyte: "TB", terabytes: "TB",
  nibble: "nibbles", nibbles: "nibbles" };

/* the answer's value: q.value, else the answer read as binary / denary */
const valueOf = q => q.value ?? (q.match === "binary" ? binVal(squash(q.answer)) : Number(squash(q.answer).replace(/[^\d-]/g, "")));

export function checkComputing(q, typed) {
  if (!["binary", "denary", "number"].includes(q.match)) return null;
  const raw = String(typed ?? "").trim();
  if (!raw) return { ok: false };
  /* the trainer only asks its word matcher when this returns null, so accept[] ("eight") is checked here */
  const words = s => String(s).toLowerCase().replace(/\s+/g, " ").trim();
  if ((q.accept || []).some(a => words(a) === words(raw))) return { ok: true };
  const want = valueOf(q);

  if (q.match === "binary") {
    const t = squash(raw);
    if (isBin(t)) {
      if (binVal(t) === want) {
        const bits = q.bits || squash(q.answer).length;
        return t.length < bits ? { ok: true, tip: `Right — written with all ${bits} bits it's ${squash(q.answer)}.` } : { ok: true };
      }
      if (Number(t) === want) return { ok: false, tip: "That's the denary number — write it in binary, with 0s and 1s." };
      if (t.length > 1 && binVal([...t].reverse().join("")) === want) return { ok: false, tip: "Your bits are back to front: the biggest place value (128 in a byte) is on the left." };
      return { ok: false };
    }
    if (/^\d+$/.test(t) && Number(t) === want) return { ok: false, tip: "That's the denary number — write it in binary, with 0s and 1s." };
    return { ok: false };
  }

  /* denary / number: digits, optional minus, optional unit word after */
  const m = raw.toLowerCase().replace(/[−–]/g, "-").match(/^(-?[\d,\s]*\d)\s*([a-z]+)?\.?$/);
  if (!m) return { ok: false };
  const digits = squash(m[1]);
  const n = Number(digits);
  if (m[2] && q.match === "denary") {
    const unit = UNITS[m[2]];
    if (!unit || (q.unit && unit !== q.unit)) return { ok: false, tip: q.unit ? `The answer is in ${q.unit}.` : undefined };
  } else if (m[2]) return { ok: false };
  if (n === want) return { ok: true };
  if ((q.alt || []).map(Number).includes(n)) return { ok: true, tip: q.altTip };
  if (q.match === "denary" && isBin(digits) && digits.length > 1 && binVal(digits) === want) {
    return { ok: false, tip: "That's still in binary — the question wants the denary (ordinary) number." };
  }
  return { ok: false };
}
