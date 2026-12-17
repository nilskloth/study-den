/* The school's report criteria (data/content/secondary/criteria.json) against the banks:
   ids unique, every topic / section / verb a line points at exists, links https.
   node tools/test-criteria.mjs   (--gaps lists the lines nothing practises yet) */
import { readFileSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url).pathname;
const J = p => JSON.parse(readFileSync(root + p, "utf8"));
const crit = J("data/content/secondary/criteria.json");
const BANKS = { history: "history", geography: "geography", rs: "rs", science: "science", maths7: "maths", english7: "english", citizenship: "citizenship", computing: "computing" };
let fail = 0;
const bad = m => { fail++; console.log("✗ " + m); };
const ids = new Set();
const gaps = [];
for (const [subject, terms] of Object.entries(crit.subjects)) {
  const lang = subject === "de" || subject === "fr";
  if (!lang && !BANKS[subject]) { bad(`${subject}: unknown subject`); continue; }
  const bank = lang ? J(`data/content/secondary/${subject}.json`) : J(`data/content/secondary/${BANKS[subject]}.json`);
  const verbsFile = `data/content/secondary/verbs/${subject}.json`;
  const verbs = lang && existsSync(root + verbsFile) ? J(verbsFile).verbs.map(v => v.id) : [];
  const topics = new Set(lang ? [] : bank.topics.map(t => t.id));
  const sections = new Set(lang ? bank.chapters.flatMap(c => c.sections.map(s => s.id)) : []);
  for (const [term, t] of Object.entries(terms)) {
    if (!["autumn", "spring", "summer"].includes(term)) bad(`${subject}: unknown term ${term}`);
    for (const l of t.links || []) if (!/^https:\/\//.test(l.url) || !l.title) bad(`${subject} ${term}: link ${l.url}`);
    for (const u of t.units) for (const it of u.items) {
      if (!it.id || ids.has(it.id)) bad(`${subject} ${term}: id ${it.id} missing or used twice`);
      ids.add(it.id);
      if (!it.text || it.text.length > 160) bad(`${it.id}: text missing or too long`);
      for (const x of it.topics || []) if (!topics.has(x)) bad(`${it.id}: no topic ${x} in ${subject}`);
      for (const x of it.sections || []) if (!sections.has(x)) bad(`${it.id}: no section ${x} in ${subject}`);
      for (const x of it.verbs || []) if (!verbs.includes(x)) bad(`${it.id}: no verb ${x} in ${subject}`);
      for (const x of it.qs || []) if (!lang && !bank.topics.some(t => t.questions.some(q => q.id === x))) bad(`${it.id}: no question ${x} in ${subject}`);
      if (it.href && !/^#\/secondary\//.test(it.href)) bad(`${it.id}: href ${it.href}`);
      if (!(it.topics || []).length && !(it.qs || []).length && !(it.sections || []).length && !(it.verbs || []).length && !it.href && !it.home && !it.practical) gaps.push(`${subject} ${term} ${it.id}: ${it.text}`);
    }
  }
}
if (process.argv.includes("--gaps")) gaps.forEach(g => console.log("  · " + g));
console.log(fail ? `${fail} problems` : `✓ criteria: ${ids.size} lines, every link and id checks out (${gaps.length} not practised yet)`);
process.exit(fail ? 1 : 0);
