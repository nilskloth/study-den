/* =========================================================
   Children's names (kids' accounts): a first name, optionally a
   surname or its initial — or an alias. Mirror of api/names.php
   (tested together by tools/test-names.mjs).
   - at most two words, letters only (a hyphen or apostrophe inside a word)
   - each word 1–14 letters, the first word at least 2; 24 characters in all
   - no letter three times in a row ("Saaam"), no rude words
   - capitalised: "sam BROWN" → "Sam Brown", "o'neil" → "O'Neil"
   Returns { name } or { error } with a child-friendly reason.
   ========================================================= */

/* Word stems that never appear in a name (lower case, letters only). Matched inside words,
   so keep them specific; SHORT ones only as a whole word. */
export const BLOCKED = ["fuck", "shit", "bullshit", "shithead", "shitt", "shite", "shitf", "shitb", "cunt", "bitch", "bastard", "wank", "twat", "bollock", "arse", "asshole", "dick", "cock", "pussy", "penis", "vagina", "boob", "tits", "porn", "sex", "nigg", "fag", "retard", "spastic", "slut", "whore", "nazi", "hitler", "rape", "poo", "pee", "fart", "bum", "piss", "crap", "damn", "kill", "die", "dead", "idiot", "stupid", "loser", "dumb", "noob", "poop", "suck", "hate", "kkk"];
/* these only as a whole word (they occur inside ordinary names: Dickens, Sussex, Fagan, Shital, Draper, Nazir…) */
export const WHOLE = new Set(["shit", "dick", "cock", "sex", "fag", "poo", "pee", "bum", "kill", "die", "dead", "arse", "tits", "hate", "suck", "damn", "crap", "dumb", "rape", "nazi", "poop"]);

const cap = w => w.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());

export function checkName(text) {
  const raw = String(text || "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (!raw) return { error: "Type your name first." };
  if (!/^[\p{L} '’-]+$/u.test(raw)) return { error: "Just letters, please." };
  const words = raw.split(" ");
  if (words.length > 2) return { error: "Two words at most — your first name and your surname (or its first letter)." };
  if (raw.length > 24) return { error: "That's a bit long — 24 letters at most." };
  for (const w of words) {
    if (!/^\p{L}+(?:['’-]\p{L}+)*$/u.test(w)) return { error: "Just letters, please." };
    if (w.replace(/['’-]/g, "").length > 14) return { error: "That word is too long for a name." };
  }
  if (words[0].replace(/['’-]/g, "").length < 2) return { error: "Start with your first name." };
  if (/(\p{L})\1\1/iu.test(raw)) return { error: "Please type your name normally." };
  const flat = words.map(w => w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, ""));
  const joined = flat.join("");
  for (const b of BLOCKED) {
    if (WHOLE.has(b) ? flat.includes(b) : joined.includes(b)) return { error: "Please choose a different name." };
  }
  return { name: words.map(cap).join(" ") };
}
