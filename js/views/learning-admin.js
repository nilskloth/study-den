/* =========================================================
   Grown-ups → Learning model (#/grown-ups/learning[/<child>]).
   Phase 2c: the parent checks the model before any child sees it.
   Per child: what the device holds (answers, rebuilt history,
   waiting to sync), the switch (off / shadow / parent / on),
   then every objective with answers, by subject: state, how much
   was tried, recalled, retained, accuracy, checks due.
   Server: events per child, export, delete history, and "sign
   out everywhere" for Finn and Oskar. Upload password.
   ========================================================= */

import { grownUpsPassword } from "../core/grownups-lock.js";
import { guHead, guPage } from "./gu-head.js";
import { deviceProfiles, profileById } from "../core/profiles.js";
import { getProfile, peekStore } from "../core/store.js";
import { track } from "../core/kids.js";
import { esc } from "../core/utils.js";
import { eventsOf, outboxCount, getMeta, modelMode, setModelMode, MODES } from "../core/learning/store.js";
import { foldChild, londonDay, STATES } from "../core/learning/rules.js";
import { canonQ, asMap } from "../core/learning/objectives.js";
import { loadObjectives } from "../core/learning/catalog.js";
import { planRebuild, runRebuild, rebuiltAlready } from "../core/learning/rebuild.js";
import { syncSoon } from "../core/learning/sync.js";

const SUBJECTS = { science: "Science", maths7: "Maths (Year 7)", geography: "Geography", rs: "RS", history: "History", english7: "English (Year 7)", citizenship: "Citizenship", computing: "Computing", german: "German", french: "French",
  reading: "SATs reading", gps: "SATs grammar", maths: "SATs maths", spelling: "Spelling", phonics: "Phonics", tricky: "Tricky words" };
const MODE_TEXT = {
  off: "Off — no answers are recorded for the model on this device.",
  shadow: "Recording — answers are kept and synced; nobody sees the model yet.",
  parent: "Grown-ups only — recording, and this page shows it (children still see nothing).",
  on: "Children — the model is shown to children too (only once Today and Progress are built)."
};
const STATE_CLASS = { "Not started": "", Learning: "partial", Understood: "correct", Secure: "correct", "Needs revisiting": "wrong" };

async function admin(op, payload = {}) {
  const res = await fetch("api/learning.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, password: grownUpsPassword(), ...payload }) });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(j?.error?.message || `HTTP ${res.status}`);
  return j.data;
}

export async function renderLearningAdmin(el, params = []) {
  guPage(el, { wide: true });
  const here = deviceProfiles();
  const child = profileById(params[0]) || getProfile() || here[0];
  if (!child) { el.innerHTML = `<div class="card"><p>No child on this device yet.</p></div>`; return; }
  el.innerHTML = `<div class="card"><p class="muted">Working out ${esc(child.name)}'s learning…</p></div>`;

  const [{ list, missing }, events, waiting, synced, rebuilt, refused] = await Promise.all([
    loadObjectives(), eventsOf(child.id), outboxCount(), getMeta(`synced:${child.id}`), rebuiltAlready(child.id), getMeta(`refused:${child.id}`)
  ]);
  const today = londonDay(Date.now());
  const objs = asMap(list);
  const states = foldChild(events, objs, today, { canon: canonQ });
  const answers = events.filter(e => (e.kind || "answer") === "answer");
  const live = answers.filter(e => e.src !== "rebuilt").length;
  const uncertain = answers.filter(e => e.conf === "uncertain").length;
  const corrections = events.filter(e => e.kind === "correction" || e.kind === "void").length;
  const known = new Set(list.flatMap(o => o.questions));
  const unmatched = new Set(answers.map(e => canonQ(e.q)).filter(q => !known.has(q)));
  const plan = rebuilt ? null : planRebuild(peekStore(child.id)?.attempts || [], child.id).summary;

  /* objectives with any answer, by subject */
  const bySub = {};
  for (const o of list) {
    const s = states[o.id];
    if (!s || !s.counts.tried) continue;
    (bySub[o.subject] ||= []).push({ o, s });
  }
  const mode = modelMode();
  const tab = p => `<a class="btn ${p.id === child.id ? "primary" : "quiet"}" href="#/grown-ups/learning/${esc(p.id)}">${esc(p.name)}</a>`;

  el.innerHTML = `
    ${guHead("Learning model")}
    <div class="card">
      <p class="muted" style="margin-top:0;">The new learning model, for you to check before any child sees it: does each topic's state match what
        you know of ${esc(child.name)}? Not started → Learning → Understood (most questions right without help) → Secure (remembered on two
        days at least 3 days apart) → Needs revisiting. Old practice from before today counts cautiously (we don't know whether answers were typed or picked).</p>
      <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap;">${here.map(tab).join("")}</div>
    </div>

    <div class="card">
      <h3 style="margin-top:0;">On this device</h3>
      <p><strong>${answers.length}</strong> answers (${live} new since the model started, ${answers.length - live} rebuilt from earlier practice${uncertain ? `, ${uncertain} counted cautiously` : ""})${corrections ? ` · ${corrections} grown-up decisions` : ""}.
        ${waiting ? `<br>${waiting} waiting to go to the server.` : ""}
        <br><span class="muted">${synced ? `Last synced ${esc(new Date(synced).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))}.` : "Not synced yet (it needs the child's sign-in on this device)."}</span></p>
      ${plan ? `<p>Earlier practice not added yet: <strong>${plan.events}</strong> answers from ${plan.runs} runs${plan.from ? ` (${esc(plan.from)} to ${esc(plan.to)})` : ""}. It happens on its own within a few minutes, or now:
        <button type="button" class="btn" data-rebuild>Add earlier practice now</button></p>` : ""}
      ${refused?.length ? `<details><summary>${refused.length} answer${refused.length === 1 ? "" : "s"} the server refused (kept on this device)</summary>
        <ul class="muted">${Object.entries(refused.reduce((m, x) => (m[x.why] = (m[x.why] || 0) + 1, m), {})).map(([why, n]) => `<li>${n} × ${esc(why)}</li>`).join("")}</ul>
        <p class="muted">“not approved” / “no ticket”: a decision on an “I was right” that the server couldn't match to a message you decided — usually harmless.
          “invalid”: something odd in the answer itself — tell Claude if this grows.</p></details>` : ""}
      ${unmatched.size ? `<p class="muted">${unmatched.size} answered question${unmatched.size === 1 ? "" : "s"} belong${unmatched.size === 1 ? "s" : ""} to no topic (removed from a bank, or an uploaded word list): they're kept but not counted.</p>` : ""}
      ${missing.length ? `<p class="muted">Couldn't load: ${esc(missing.join(", "))}.</p>` : ""}
      <p style="display:flex;gap:var(--sp-2);flex-wrap:wrap;">
        <button type="button" class="btn" data-sync>Sync now</button>
        <button type="button" class="btn quiet" data-download>Download this device's answers (JSON)</button>
        <span class="muted" data-msg role="status"></span>
      </p>
    </div>

    <div class="card">
      <h3 style="margin-top:0;">Who sees it (this device)</h3>
      <div class="seg" role="radiogroup" aria-label="Learning model on this device">
        ${MODES.map(m => `<button type="button" role="radio" aria-checked="${m === mode}" class="${m === mode ? "on" : ""}" data-mode="${m}" ${m === "on" ? "disabled title=\"After the check\"" : ""}>${{ off: "Off", shadow: "Recording", parent: "Grown-ups", on: "Children" }[m]}</button>`).join("")}
      </div>
      <p class="muted">${esc(MODE_TEXT[mode])}</p>
    </div>

    ${Object.keys(bySub).length ? Object.entries(bySub).map(([sub, rows]) => subjectCard(sub, rows)).join("") :
      `<div class="card"><p class="muted">No answers yet on this device${plan ? " — add the earlier practice above" : ""}.</p></div>`}

    <div class="card" data-server>
      <h3 style="margin-top:0;">On the server</h3>
      <p class="muted" data-server-body>Loading…</p>
    </div>`;

  const msg = el.querySelector("[data-msg]");
  el.querySelector("[data-rebuild]")?.addEventListener("click", async e => {
    e.target.disabled = true;
    try { const r = await runRebuild(peekStore(child.id)?.attempts || [], child.id); msg.textContent = `Added ${r.added} answers.`; renderLearningAdmin(el, [child.id]); }
    catch (err) { msg.textContent = err.message; e.target.disabled = false; }
  });
  el.querySelector("[data-sync]").addEventListener("click", async e => {
    e.target.disabled = true; msg.textContent = "Syncing…";
    const r = await syncSoon(child.id, { force: true });
    if (!r) msg.textContent = "Nothing to do right now.";
    else if (r.skipped === "guest") msg.textContent = `${child.name}'s answers stay on this device for now (only Finn and Oskar sync until you approve it for other children).`;
    else if (r.skipped) msg.textContent = `${child.name} isn't signed in on this device (type the PIN on the Leaderboard page), so nothing is sent.`;
    else if (r.error) msg.textContent = `Couldn't sync (${r.error}).`;
    else { msg.textContent = `Sent ${r.pushed}, received ${r.pulled}.`; setTimeout(() => renderLearningAdmin(el, [child.id]), 800); }
    e.target.disabled = false;
  });
  el.querySelector("[data-download]").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ child: child.id, exported: new Date().toISOString(), events }, null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `learning-${child.id}-${today}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  el.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => { setModelMode(b.dataset.mode); renderLearningAdmin(el, [child.id]); }));
  serverCard(el.querySelector("[data-server]"), child);
}

function subjectCard(sub, rows) {
  const tally = Object.fromEntries(STATES.map(s => [s, 0]));
  rows.forEach(r => tally[r.s.state]++);
  rows.sort((a, b) => STATES.indexOf(b.s.state) - STATES.indexOf(a.s.state) || b.s.counts.tried - a.s.counts.tried);
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "–");
  return `
    <details class="card" data-sub="${esc(sub)}">
      <summary><strong>${esc(SUBJECTS[sub] || sub)}</strong> <span class="muted">· ${rows.length} topic${rows.length === 1 ? "" : "s"} started ·
        ${STATES.filter(s => tally[s]).map(s => `${tally[s]} ${s.toLowerCase()}`).join(" · ")}</span></summary>
      <table class="board-table" style="margin-top:var(--sp-2);">
        <thead><tr><th>Topic</th><th>State</th><th class="num" title="questions tried of all">Tried</th><th class="num" title="right without help, latest">Recalled</th>
          <th class="num" title="remembered on two days ≥ 3 apart">Kept</th><th class="num" title="right / tried without help">Right</th></tr></thead>
        <tbody>${rows.map(({ o, s }) => {
          const c = s.counts;
          return `<tr>
            <td>${esc(o.title)}${o.unitTitle ? ` <span class="muted">· ${esc(o.unitTitle)}</span>` : ""}</td>
            <td><span class="mark-note ${STATE_CLASS[s.state]}" style="display:inline;padding:1px 6px;">${esc(s.state)}</span>${s.checkDue ? ` <span class="muted">· check due</span>` : ""}</td>
            <td class="num">${c.tried}/${c.n}</td><td class="num">${pct(c.recalled, c.n)}</td><td class="num">${pct(c.retained, c.n)}</td><td class="num">${pct(c.right, c.indTried)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table>
    </details>`;
}

async function serverCard(box, child) {
  const body = box.querySelector("[data-server-body]");
  let sum;
  try { sum = await admin("admin-summary"); }
  catch (err) { body.textContent = `The server copy couldn't load (${err.message}).`; return; }
  const row = sum.children.find(c => c.child === child.id);
  const family = child.family;
  box.innerHTML = `
    <h3 style="margin-top:0;">On the server</h3>
    <p>${row ? `<strong>${row.events}</strong> of ${esc(child.name)}'s events (${esc(row.from)} to ${esc(row.to)}), last received ${esc(new Date(row.last * 1000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))}.` : `Nothing from ${esc(child.name)} yet.`}
      <span class="muted">All children: ${sum.children.map(c => `${esc(c.child)} ${c.events}`).join(" · ") || "none"}. Only answers and marks are stored — never what was typed. Backed up daily.</span></p>
    <p style="display:flex;gap:var(--sp-2);flex-wrap:wrap;">
      ${row ? `<button type="button" class="btn quiet" data-export>Download from the server (JSON)</button>` : ""}
      ${family ? `<button type="button" class="btn quiet" data-signout>Sign ${esc(child.name)} out everywhere…</button>` : ""}
      ${row ? `<button type="button" class="btn quiet" data-delete style="color:var(--wrong);">Delete ${esc(child.name)}'s learning history on the server…</button>` : ""}
      <span class="muted" data-smsg role="status"></span>
    </p>`;
  const smsg = box.querySelector("[data-smsg]");
  box.querySelector("[data-export]")?.addEventListener("click", async () => {
    try {
      const d = await admin("admin-export", { child: child.id });
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: "application/json" })), download: `learning-${child.id}-server.json` });
      a.click();
    } catch (err) { smsg.textContent = err.message; }
  });
  box.querySelector("[data-signout]")?.addEventListener("click", async e => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = "1"; e.target.textContent = `Yes — ${child.name} types the PIN again on every device`; return; }
    try { await track("family-signout", { password: grownUpsPassword(), id: child.id }); smsg.textContent = `Done. Old sign-ins stop working; type ${child.name}'s PIN on the Leaderboard page on each device to carry on.`; }
    catch (err) { smsg.textContent = err.message; }
  });
  box.querySelector("[data-delete]")?.addEventListener("click", async e => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = "1"; e.target.textContent = "Yes, delete it — this can't be undone (devices keep their own copy)"; return; }
    try { const d = await admin("admin-delete", { child: child.id }); smsg.textContent = `Deleted ${d.deleted} events from the server.`; }
    catch (err) { smsg.textContent = err.message; }
  });
}
