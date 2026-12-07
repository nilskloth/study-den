/* =========================================================
   Extra practice sections for an imported vocab bank.

   tools/vocab-extras/<lang>.json holds sections that are not on the
   chapter vocab sheets (workbook pages, lesson slides, speaking exam):
     { chapters: { "<number>": [ { id: "k2-x1", title, en, items: [{ <lang>, en, context?, note? }] } ] } }
   They are appended to their chapter with extra: true (the trainer
   lists them under "Extra practice — not on the sheet"). Item ids are
   <lang>-k<N>x-<slug>, so they never clash with the sheet's own ids.

   Usage: node tools/add-vocab-extras.mjs de   (re-run after editing
   the extras file; import-vocab.mjs applies them too)
   ========================================================= */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const slug = s => s.toLowerCase()
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export function applyExtras(bank, lang) {
  const file = join(ROOT, "tools", "vocab-extras", `${lang}.json`);
  if (!existsSync(file)) return bank;
  const extras = JSON.parse(readFileSync(file, "utf8")).chapters || {};
  const ids = new Set();
  for (const ch of bank.chapters) {
    ch.sections = ch.sections.filter(s => !s.extra);
    ch.sections.forEach(s => s.items.forEach(i => ids.add(i.id)));
  }
  for (const [n, sections] of Object.entries(extras)) {
    const ch = bank.chapters.find(c => c.number === Number(n));
    if (!ch) throw new Error(`extras: no chapter ${n} in ${lang}`);
    for (const sec of sections) {
      const items = sec.items.map(it => {
        let id = `${lang}-k${n}x-${slug(it[lang]) || "item"}`;
        for (let k = 2; ids.has(id); k++) id = `${lang}-k${n}x-${slug(it[lang])}-${k}`;
        ids.add(id);
        return { id, ...it };
      });
      ch.sections.push({ id: sec.id, title: sec.title, en: sec.en, extra: true, items });
    }
  }
  return bank;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lang = process.argv[2];
  if (!lang) { console.error("Usage: node tools/add-vocab-extras.mjs <lang>"); process.exit(1); }
  const dest = join(ROOT, "data", "content", "secondary", `${lang}.json`);
  const bank = applyExtras(JSON.parse(readFileSync(dest, "utf8")), lang);
  writeFileSync(dest, JSON.stringify(bank, null, 2) + "\n");
  const n = bank.chapters.flatMap(c => c.sections).filter(s => s.extra);
  console.log(`${n.length} extra sections, ${n.reduce((a, s) => a + s.items.length, 0)} entries → ${dest}`);
}
