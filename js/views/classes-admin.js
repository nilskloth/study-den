/* =========================================================
   Grown-ups → Classes (#/grown-ups/classes): who is in which
   class. A class's own material (class sheets, homework, Fix my
   test, checkpoints) shows to its members; a child may be in
   several classes. Saved to data/uploads/classes.json (track.php
   op "classes", upload password). Only child ids are saved.
   ========================================================= */

import { grownUpsPassword } from "../core/grownups-lock.js";
import { track } from "../core/kids.js";
import { FAMILY, deviceProfiles } from "../core/profiles.js";
import { loadClasses, schoolOf } from "../core/classes.js";
import { esc } from "../core/utils.js";

/* A school's class names: a fixed list (select), years + names ("Year 1 Globe": a year select + a name with
   the known ones offered), or anything. The combined name is read back by readClassName(). */
function classField(rule, name, ci) {
  const box = "display:block;width:100%;margin-top:4px;";
  if (Array.isArray(rule)) return `<select class="start-input" data-name style="${box}"><option value="">Choose…</option>
    ${rule.map(n => `<option${n === name ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
  if (rule && rule.years) {
    const m = /^Year (\d) (.+)$/.exec(name || "");
    return `<span style="display:flex;gap:6px;margin-top:4px;" data-name-parts>
      <select class="start-input" data-year style="flex:none;">${rule.years.map(y => `<option value="${y}"${m && Number(m[1]) === y ? " selected" : ""}>Year ${y}</option>`).join("")}</select>
      <input class="start-input" data-cname list="names-${ci}" value="${esc(m ? m[2] : "")}" maxlength="30" placeholder="e.g. Globe" style="flex:1;min-width:0;">
      <datalist id="names-${ci}">${(rule.names || []).map(n => `<option value="${esc(n)}">`).join("")}</datalist></span>`;
  }
  return `<input class="start-input" data-name value="${esc(name)}" maxlength="60" style="${box}">`;
}
const readClassName = box => {
  const parts = box.querySelector("[data-name-parts]");
  if (!parts) return box.querySelector("[data-name]").value.trim();
  const n = parts.querySelector("[data-cname]").value.trim().replace(/\s+/g, " ");
  return n ? `Year ${parts.querySelector("[data-year]").value} ${n.charAt(0).toUpperCase()}${n.slice(1)}` : "";
};

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "class";

export async function renderClassesAdmin(el) {
  el.innerHTML = `<div class="card"><p class="muted">Loading the classes…</p></div>`;
  let list, schools = {};
  try { const r = await track("classes", { password: grownUpsPassword() }); list = r.classes; schools = r.schools || {}; } catch { list = null; }
  if (!list) list = JSON.parse(JSON.stringify(await loadClasses({ fresh: true })));
  let kids = [];
  try { ({ kids } = await track("kid-list", { password: grownUpsPassword() })); } catch { /* offline: family + this device */ }
  const people = new Map();
  FAMILY.forEach(p => people.set(p.id, `${p.name} · ${p.year}`));
  kids.forEach(k => people.set(k.id, `${k.name} · ${k.year}`));
  deviceProfiles().forEach(p => { if (!people.has(p.id)) people.set(p.id, `${p.name} · ${p.year} (this device only)`); });
  list.forEach(c => c.members.forEach(m => { if (!people.has(m)) people.set(m, `${m} (account removed)`); }));

  const draw = msg => {
    el.innerHTML = `
      <div class="run-bar"><h2>Classes</h2><a class="btn quiet" href="#/grown-ups">Back</a></div>
      <div class="card">
        <p class="muted" style="margin-top:0;">Classes are grouped by school, so children from other schools can have their own later. A class's own material — class sheets, homework, Fix my test and checkpoints — shows to the
          children in that class. Everyone sees the syllabus topics. A child can be in more than one class. The first class is
          the one today's class material belongs to.</p>
      </div>
      ${[...new Set(list.map(schoolOf))].map(sch => `<h3 style="margin:var(--sp-4) 0 var(--sp-1);">${esc(sch)}</h3>` + list.map((c, ci) => schoolOf(c) !== sch ? "" : `
        <div class="card" data-class="${ci}">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-2);">
            <label class="muted">School
              <select class="start-input" data-school style="display:block;width:100%;margin-top:4px;">
                <option value="">Our school</option>
                ${Object.keys(schools).map(n => `<option${n === c.school ? " selected" : ""}>${esc(n)}</option>`).join("")}
              </select></label>
            <label class="muted">Class
              ${classField(schools[c.school], c.name, ci)}</label>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:var(--sp-1);margin-top:var(--sp-2);">
            ${[...people].map(([id, label]) => `<label><input type="checkbox" data-member="${esc(id)}"${c.members.includes(id) ? " checked" : ""}> ${esc(label)}</label>`).join("")}
          </div>
          ${ci ? `<p><button type="button" class="btn quiet" data-drop style="color:var(--wrong);">Remove this class</button></p>` : ""}
        </div>`).join("")).join("")}
      <div class="card">
        <p style="display:flex;gap:var(--sp-2);flex-wrap:wrap;align-items:center;margin:0;">
          <button type="button" class="btn" data-add>Add a class</button>
          <button type="button" class="primary" data-save>Save</button>
          <span class="muted" data-msg role="status">${esc(msg || "")}</span>
        </p>
      </div>`;
    const read = () => el.querySelectorAll("[data-class]").forEach(box => {
      const c = list[Number(box.dataset.class)];
      c.name = readClassName(box);
      c.school = box.querySelector("[data-school]").value.trim();
      c.members = [...box.querySelectorAll("[data-member]")].filter(x => x.checked).map(x => x.dataset.member);
    });
    el.querySelectorAll("[data-school]").forEach(sel => sel.addEventListener("change", () => { read(); draw(); }));
    el.querySelector("[data-add]").addEventListener("click", () => {
      read();
      let id = "class", n = 2;
      while (list.some(c => c.id === id)) id = `class-${n++}`;
      list.push({ id, school: list[list.length - 1]?.school || "", name: "", members: [] });
      draw();
    });
    el.querySelectorAll("[data-drop]").forEach(b => b.addEventListener("click", () => {
      read();
      list.splice(Number(b.closest("[data-class]").dataset.class), 1);
      draw();
    }));
    el.querySelector("[data-save]").addEventListener("click", async e => {
      read();
      if (list.some(c => !c.name)) { el.querySelector("[data-msg]").textContent = "Give every class a name."; return; }
      list.forEach(c => { if (/^class(-\d+)?$/.test(c.id)) { let id = slug(c.name), n = 2; const base = id; while (list.some(o => o !== c && o.id === id)) id = `${base}-${n++}`; c.id = id; } });
      e.target.disabled = true;
      try {
        await track("classes", { password: grownUpsPassword(), classes: list });
        await loadClasses({ fresh: true });
        draw("Saved — every device uses it from the next page it opens.");
      } catch (err) { e.target.disabled = false; el.querySelector("[data-msg]").textContent = err.message; }
    });
  };
  draw();
}
