/* =========================================================
   Learning model — every objective, from the banks this site
   loads (browser). Banks that fail to load are skipped and
   named in `missing`.
   ========================================================= */

import { fromRevision, fromVocab, fromVerbs, fromSats, fromSpelling, fromYear1 } from "./objectives.js";
import { loadScience, loadMaths, loadGeography, loadRS, loadHistory, loadEnglish, loadCitizenship, loadComputing } from "../../views/secondary/revision.js";
import { loadBank, loadVerbs } from "../../views/secondary/langs.js";
import { loadYear1 } from "../../views/year1/word.js";
import { ensureContent } from "../loader.js";

let cached = null;

export function loadObjectives() {
  if (cached) return cached;
  cached = (async () => {
    const missing = [];
    const safe = async (name, f) => { try { return await f(); } catch { missing.push(name); return []; } };
    const parts = await Promise.all([
      safe("science", async () => fromRevision(await loadScience(), "science", "science")),
      safe("maths7", async () => fromRevision(await loadMaths(), "maths7", "maths7")),
      safe("geography", async () => fromRevision(await loadGeography(), "geography", "geography")),
      safe("rs", async () => fromRevision(await loadRS(), "rs", "rs")),
      safe("history", async () => fromRevision(await loadHistory(), "history", "history")),
      safe("english7", async () => fromRevision(await loadEnglish(), "english7", "english7")),
      safe("citizenship", async () => fromRevision(await loadCitizenship(), "citizenship", "citizenship")),
      safe("computing", async () => fromRevision(await loadComputing(), "computing", "computing")),
      safe("german", async () => fromVocab(await loadBank("de"), "de", "german")),
      safe("french", async () => fromVocab(await loadBank("fr"), "fr", "french")),
      safe("german verbs", async () => fromVerbs(await loadVerbs("de"), "de", "german")),
      safe("french verbs", async () => fromVerbs(await loadVerbs("fr"), "fr", "french")),
      safe("SATs", async () => {
        const d = await ensureContent();            // the SATs banks load on demand (core/loader.js)
        return [...fromSats(d.reading.questions, "reading"), ...fromSats(d.gps.questions, "gps"), ...fromSats(d.maths.questions, "maths"), ...fromSpelling(d.spelling)];
      }),
      safe("year 1", async () => fromYear1({ phonics: await loadYear1("phonics"), tricky: await loadYear1("tricky"), hfw: await loadYear1("hfw") }))
    ]);
    return { list: parts.flat(), missing };
  })();
  cached.catch(() => { cached = null; });
  return cached;
}
