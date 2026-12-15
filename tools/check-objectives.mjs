/* Learning objectives (layer 1) from every bank: counts, oversized objectives, keys used twice.
   node tools/check-objectives.mjs [--list] */
import { readFileSync } from "node:fs";
import { fromRevision, fromVocab, fromVerbs, fromSats, fromSpelling, fromYear1, canonQ } from "../js/core/learning/objectives.js";

const j = p => JSON.parse(readFileSync(new URL(`../data/content/${p}`, import.meta.url)));
const all = [
  ...fromRevision(j("secondary/science.json"), "science", "science"),
  ...fromRevision(j("secondary/maths.json"), "maths7", "maths7"),
  ...fromRevision(j("secondary/geography.json"), "geography", "geography"),
  ...fromRevision(j("secondary/rs.json"), "rs", "rs"),
  ...fromRevision(j("secondary/history.json"), "history", "history"),
  ...fromVocab(j("secondary/de.json"), "de", "german"),
  ...fromVocab(j("secondary/fr.json"), "fr", "french"),
  ...fromVerbs(j("secondary/verbs/de.json"), "de", "german"),
  ...fromVerbs(j("secondary/verbs/fr.json"), "fr", "french"),
  ...fromSats(j("reading.json").questions, "reading"),
  ...fromSats(j("gps.json").questions, "gps"),
  ...fromSats(j("maths.json").questions, "maths"),
  ...fromSpelling(j("spelling.json")),
  ...fromYear1({ phonics: j("year1/phonics.json"), tricky: j("year1/tricky.json"), hfw: j("year1/hfw.json") })
];
let bad = 0;
const ids = new Set(), seen = new Map(), shared = [];
for (const o of all) {
  if (ids.has(o.id)) { bad++; console.log(`✗ objective id twice: ${o.id}`); }
  ids.add(o.id);
  for (const q of o.questions) {
    if (canonQ(q) !== q) { bad++; console.log(`✗ ${o.id}: key ${q} is not canonical`); }
    if (seen.has(q) && seen.get(q) !== o.id) shared.push(`${q} (${seen.get(q)}, ${o.id})`);   // allowed: a word on two lists
    seen.set(q, o.id);
  }
}
const by = {};
for (const o of all) (by[o.subject] ||= []).push(o.questions.length);
for (const [s, ns] of Object.entries(by)) console.log(`${s.padEnd(10)} ${String(ns.length).padStart(4)} objectives · questions ${ns.reduce((a, b) => a + b, 0)} · largest ${Math.max(...ns)}`);
const big = all.filter(o => o.questions.length > 40);
if (big.length) console.log(`\n⚠ over 40 questions (split into layer-2 objectives later):\n${big.map(o => `  ${o.id} (${o.questions.length}) ${o.title}`).join("\n")}`);
if (shared.length) console.log(`\nℹ ${shared.length} question(s) in two objectives: ${shared.slice(0, 5).join("; ")}`);
if (process.argv.includes("--list")) for (const o of all) console.log(`${o.id}\t${o.questions.length}\t${o.title}`);
console.log(bad ? `\n${bad} problems` : `\nAll ${all.length} objectives OK.`);
process.exit(bad ? 1 : 0);
