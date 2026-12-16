/* =========================================================
   Writes a deploy copy of index.html in which every JS module
   is requested as "<file>?v=<version>", via an import map.
   A browser can then never combine a new module with an old
   cached copy of another one (Safari kept July's files and
   failed with "Importing binding name … is not found").
   The repo's index.html stays unversioned for local work.

   Usage: node tools/build-index.mjs <version> <out-file> [staging]
   staging: a test copy — a "Test copy" banner, hidden from search
   engines, and its own browser storage (every localStorage key and
   the learning database get a "staging:" prefix), so trying a release
   on the same site never touches the children's real progress.
   ========================================================= */

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [version, out, mode] = process.argv.slice(2);
if (!version || !out) {
  console.error("Usage: node tools/build-index.mjs <version> <out-file>");
  process.exit(1);
}

const jsFiles = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".js")) jsFiles.push(relative(ROOT, p).split("\\").join("/"));
  }
})(join(ROOT, "js"));

const imports = Object.fromEntries(jsFiles.sort().map(f => [`./${f}`, `./${f}?v=${version}`]));
const map = `<script type="importmap">\n${JSON.stringify({ imports }, null, 2)}\n  </script>\n  `;

let html = readFileSync(join(ROOT, "index.html"), "utf8");
const entry = '<script type="module" src="js/core/app.js"></script>';
if (!html.includes(entry)) throw new Error("index.html: module entry script not found");
html = html
  .replace(entry, `${map}<script type="module" src="js/core/app.js?v=${version}"></script>`)
  .replace(/href="(css\/[^"]+\.css)"/g, `href="$1?v=${version}"`);

if (mode === "staging") {
  const shim = `<script>
    /* STAGING copy: its own storage, so the real site's progress on this device is never read or changed */
    (function () {
      var P = "staging:", real = window.localStorage;
      var store = {
        getItem: function (k) { return real.getItem(P + k); },
        setItem: function (k, v) { real.setItem(P + k, String(v)); },
        removeItem: function (k) { real.removeItem(P + k); },
        clear: function () { for (var i = real.length - 1; i >= 0; i--) { var k = real.key(i); if (k && k.indexOf(P) === 0) real.removeItem(k); } },
        key: function () { return null; },
        get length() { return 0; }
      };
      Object.defineProperty(window, "localStorage", { value: store, configurable: true });
      if (window.indexedDB) { var open = indexedDB.open.bind(indexedDB); indexedDB.open = function (n, v) { return open(P + n, v); }; }
    })();
  </script>
  `;
  html = html
    .replace("<head>", `<head>\n  <meta name="robots" content="noindex, nofollow">`)
    .replace(/<title>[^<]*<\/title>/, "<title>Study Den — TEST COPY</title>")
    .replace('<script type="importmap">', `${shim}<script type="importmap">`)
    .replace('<div class="app">', `<div style="position:sticky;top:0;z-index:100;background:#b42318;color:#fff;text-align:center;font:600 14px system-ui;padding:6px;">Test copy — not the real Study Den. Progress here is separate.</div>\n  <div class="app">`);
  if (!html.includes("staging:") || !html.includes("TEST COPY")) throw new Error("staging: index.html changed shape — banner or storage shim not added");
}
writeFileSync(out, html);
console.log(`index.html → ${out} (${jsFiles.length} modules, v=${version})`);
