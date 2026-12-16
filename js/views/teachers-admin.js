/* =========================================================
   Grown-ups → Teachers (#/grown-ups/teachers) and
   Grown-ups → Curriculum plans (#/grown-ups/plans[/<id>]).
   Teachers: invite one (name + subjects) → a personal link,
   shown once, to send them; they choose a password from it.
   A new link resets their password; Turn off signs them out.
   Plans: what teachers sent (api/teach.php, SQLite) — status
   (Seen → Being prepared → Live, or Needs more / Not used),
   a reply the teacher sees, a private note, the files, and
   "Copy for Claude" = a plain-text brief to build the topic.
   Uses the upload password typed at the Grown-ups lock.
   ========================================================= */

import { grownUpsPassword } from "../core/grownups-lock.js";
import { guHead, guPage } from "./gu-head.js";
import { PLAN_STATUS } from "../core/teacher.js";
import { esc } from "../core/utils.js";

async function call(op, payload = {}) {
  const res = await fetch("api/teach.php", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, password: grownUpsPassword(), ...payload })
  }).catch(() => { throw new Error("Can't reach the server."); });
  const body = await res.json().catch(() => null);
  if (!body?.ok) throw new Error(body?.error?.message || `The server answered HTTP ${res.status}`);
  return body.data;
}

const day = iso => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
const fmtDate = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const inviteUrl = token => `${location.origin}${location.pathname}#/teach/invite/${token}`;
const pill = s => `<span class="status-pill status-${esc(s)}">${esc(PLAN_STATUS[s]?.[0] || s)}</span>`;
const lines = t => esc(t || "").replace(/\n/g, "<br>");

/* ---------- Teachers ---------- */

const STATE = { invited: "invite sent", active: "active", off: "turned off" };

function linkBox(name, token, expires) {
  const url = inviteUrl(token);
  return `<div class="mark-note correct teach-link" data-link-box>
      <p style="margin-top:0;"><strong>Invite link for ${esc(name)}</strong> — copy it now; it isn't shown again.
        It works once, until ${esc(day(expires))}. Send it to them directly (email or message), not in a group.</p>
      <p class="teach-link-row"><input type="text" readonly value="${esc(url)}" aria-label="Invite link" data-link>
        <button type="button" class="primary" data-copy>Copy</button></p>
      <p class="muted" style="margin-bottom:0;">A message you could send: “Hi ${esc(name)} — here's your link for Study Den, the practice
        site I mentioned. Open it, choose a password, and send me what you're teaching next: ${esc(url)}”</p>
    </div>`;
}

function wireCopy(root) {
  root.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {
    const input = b.closest("[data-link-box]").querySelector("[data-link]");
    input.select();
    try { await navigator.clipboard.writeText(input.value); b.textContent = "Copied"; } catch { b.textContent = "Select and copy"; }
  }));
}

/* fresh = { name, invite, expires }: a link just made, shown again after the list reloads */
export async function renderTeachersAdmin(el, fresh = null) {
  guPage(el);
  el.innerHTML = `<div class="card"><p class="muted">Loading the teachers…</p></div>`;
  let data;
  try { data = await call("admin-teachers"); } catch (err) {
    el.innerHTML = `<div class="card"><p>The teachers couldn't load.</p><p class="muted">${esc(err.message)}</p><a class="notes-back" href="#/grown-ups">‹ Grown-ups</a></div>`;
    return;
  }
  const { teachers, subjects } = data;
  el.innerHTML = `
    ${guHead("Teachers", { intro: "Invite subject teachers with a personal link. They send in what they're teaching next (Curriculum plans); they never see anything about the children." })}
    <form class="card teach-form" data-invite>
      <h3 style="margin-top:0;">Invite a teacher</h3>
      <label class="feedback-field">Their name, as pupils say it <span class="muted">(e.g. Ms Smith — it's also how they sign in)</span>
        <input type="text" name="name" maxlength="40" required>
      </label>
      <div class="feedback-field">Subjects
        <div class="sd-chips teach-subjects">${Object.entries(subjects).map(([k, l]) =>
          `<label class="sd-chip"><input type="checkbox" name="subj" value="${esc(k)}"> ${esc(l)}</label>`).join("")}</div>
      </div>
      <label class="feedback-field">Note for you <span class="muted">(optional — e.g. "Finn's science teacher, met at parents' evening")</span>
        <input type="text" name="note" maxlength="200">
      </label>
      <p style="margin-bottom:0;"><button class="primary" type="submit">Make an invite link</button> <span class="muted" data-msg role="status"></span></p>
      <div data-new-link>${fresh ? linkBox(fresh.name, fresh.invite, fresh.expires) : ""}</div>
    </form>

    <h2 class="sd-h2">Invited</h2>
    ${teachers.length ? `<div class="kid-list">${teachers.map(t => `
      <div class="kid-card${t.status === "active" ? "" : " kid-waiting"}" data-id="${esc(t.id)}" data-name="${esc(t.name)}" data-status="${esc(t.status)}">
        <div class="kid-head"><strong class="kid-name">${esc(t.name)}</strong>
          <span class="kid-tag${t.status === "active" ? " kid-ok" : ""}">${esc(STATE[t.status] || t.status)}</span>
          ${t.status === "invited" && t.invite === "expired" ? `<span class="kid-tag kid-bad">link ran out</span>` : ""}
          ${t.locked ? `<span class="kid-tag">locked (wrong passwords)</span>` : ""}</div>
        <p class="kid-meta">
          <span>${esc(t.subjects.map(s => subjects[s] || s).join(", "))}</span>
          <span>${t.plans} plan${t.plans === 1 ? "" : "s"}</span>
          <span>invited ${esc(day(t.created))}</span>
          <span>${t.lastLogin ? `signed in ${esc(day(t.lastLogin))}` : "not signed in yet"}</span>
          ${t.note ? `<span>${esc(t.note)}</span>` : ""}
        </p>
        <div class="kid-actions">
          <button type="button" class="btn quiet" data-reinvite>${t.status === "invited" ? "New link" : "New link (resets password)…"}</button>
          ${t.status === "off" ? `<button type="button" class="btn quiet" data-on>Turn on</button>` : `<button type="button" class="btn quiet" data-off>Turn off</button>`}
          <button type="button" class="btn quiet kid-remove" data-remove>Remove…</button>
        </div>
        <div data-link-host></div>
      </div>`).join("")}</div>`
    : `<div class="card"><p class="muted" style="margin:0;">Nobody invited yet.</p></div>`}

    <details class="sd-fold">
      <summary>Good to know</summary>
      <ul class="muted">
        <li>Each link is personal, works once and runs out after 14 days. Only a fingerprint of it is stored, so it can't be shown again — make a new one if it's lost.</li>
        <li>A new link for someone who already has a password resets it and signs them out everywhere (use it for "forgot my password").</li>
        <li>Turn off stops a teacher signing in; their plans stay. Remove deletes the account; their plans stay with their name on them.</li>
        <li>Teachers see only their own plans and your replies. Not the children, their activity, the League or the other teachers.</li>
        <li>If the school itself gets involved (not just friendly teachers), talk to them about data protection before sharing anything about pupils.</li>
      </ul>
    </details>`;

  const form = el.querySelector("[data-invite]");
  const msg = form.querySelector("[data-msg]");
  if (fresh) { wireCopy(form); form.querySelector("[data-link]").select(); }
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const subj = [...form.querySelectorAll("[name=subj]:checked")].map(c => c.value);
    msg.textContent = "Making the link…";
    try {
      const r = await call("admin-invite", { name: form.elements.name.value, subjects: subj, note: form.elements.note.value });
      await renderTeachersAdmin(el, { name: r.teacher.name, invite: r.invite, expires: r.expires });
    } catch (err) { msg.textContent = err.message; }
  });

  el.querySelectorAll("[data-id]").forEach(card => {
    const id = card.dataset.id, name = card.dataset.name;
    card.querySelector("[data-reinvite]").addEventListener("click", async () => {
      if (card.dataset.status !== "invited" && !confirm(`Make a new link for ${name}? Their password stops working and they choose a new one from the link.`)) return;
      try {
        const r = await call("admin-reinvite", { id });
        card.querySelector("[data-link-host]").innerHTML = linkBox(name, r.invite, r.expires);
        wireCopy(card);
      } catch (err) { alert(err.message); }
    });
    card.querySelector("[data-off]")?.addEventListener("click", async () => {
      if (!confirm(`Turn ${name} off? They're signed out and can't sign in; their plans stay.`)) return;
      try { await call("admin-off", { id, off: true }); renderTeachersAdmin(el); } catch (err) { alert(err.message); }
    });
    card.querySelector("[data-on]")?.addEventListener("click", async () => {
      try { await call("admin-off", { id, off: false }); renderTeachersAdmin(el); } catch (err) { alert(err.message); }
    });
    card.querySelector("[data-remove]").addEventListener("click", async () => {
      if (!confirm(`Remove ${name}'s account? Their plans stay in Curriculum plans.`)) return;
      try { await call("admin-remove", { id }); renderTeachersAdmin(el); } catch (err) { alert(err.message); }
    });
  });
}

/* ---------- Curriculum plans ---------- */

let filter = "open";
const FILTERS = [["open", "To do"], ["new", "New"], ["needs-info", "Needs more"], ["live", "Live"], ["all", "All"]];

export async function renderPlansAdmin(el, params = []) {
  guPage(el, { wide: true });
  if (/^\d+$/.test(params[0] || "")) return renderPlanAdmin(el, Number(params[0]));
  el.innerHTML = `<div class="card"><p class="muted">Loading the plans…</p></div>`;
  let data;
  try { data = await call("admin-plans", { status: filter }); } catch (err) {
    el.innerHTML = `<div class="card"><p>The plans couldn't load.</p><p class="muted">${esc(err.message)}</p><a class="notes-back" href="#/grown-ups">‹ Grown-ups</a></div>`;
    return;
  }
  const { plans, counts, subjects } = data;
  const n = k => k === "open" ? (counts.new || 0) + (counts.seen || 0) + (counts.preparing || 0) : k === "all" ? Object.values(counts).reduce((a, b) => a + b, 0) : counts[k] || 0;
  el.innerHTML = `
    ${guHead("Curriculum plans", { intro: "What teachers are teaching next. Prepare the practice before the start date, reply, and set it Live when pupils can use it." })}
    <div class="sd-chips ticket-filters">${FILTERS.map(([k, l]) =>
      `<button type="button" class="sd-chip${filter === k ? " active" : ""}" data-filter="${k}">${l} <span class="count">${n(k)}</span></button>`).join("")}</div>
    ${plans.length ? `<ul class="sd-list sd-block ticket-list">${plans.map(p => `
      <li class="${p.status === "new" ? "is-new" : ""}"><a class="sd-row" href="#/grown-ups/plans/${p.id}">
        <span class="sd-row-main"><strong>${esc(p.title)}</strong>
          <small>${esc(subjects[p.subject] || p.subject)} · ${esc(p.year)}${p.forms ? ` · ${esc(p.forms)}` : ""} · ${esc(p.teacher)}${p.starts ? ` · starts ${esc(fmtDate(p.starts))}` : ""}${p.assessDate ? ` · assessment ${esc(fmtDate(p.assessDate))}` : ""}</small></span>
        ${pill(p.status)}<span class="sd-chev" aria-hidden="true">›</span></a></li>`).join("")}</ul>`
    : `<div class="card"><p class="muted" style="margin:0;">Nothing here.${filter === "open" ? " Invite teachers in Grown-ups → Teachers." : ""}</p></div>`}`;
  el.querySelectorAll("[data-filter]").forEach(b => b.addEventListener("click", () => { filter = b.dataset.filter; renderPlansAdmin(el); }));
}

/* The brief to paste into Claude Code: everything the teacher said, and what to build. */
function briefFor(p, subjects) {
  const L = [];
  L.push(`Build Study Den practice from a teacher's curriculum plan (Grown-ups → Curriculum plans #${p.id}).`);
  L.push(`Follow the teacher's wording, order and key words; stay inside what they listed. Read CLAUDE.md for the bank formats.`);
  L.push("");
  L.push(`Teacher: ${p.teacher}`);
  L.push(`Subject: ${subjects[p.subject] || p.subject} · ${p.year}${p.forms ? ` · forms ${p.forms}` : " · whole year"}`);
  L.push(`Topic: ${p.title}`);
  if (p.starts || p.ends) L.push(`Taught: ${p.starts || "?"} to ${p.ends || "?"}  → give new topics added: "${new Date().toISOString().slice(0, 10)}"`);
  if (p.assessName || p.assessDate) L.push(`Assessment: ${p.assessName || "assessment"}${p.assessDate ? ` on ${p.assessDate} → a checkpoint (prep) topic with date "${p.assessDate}"` : ""}`);
  if (p.forms) L.push(`Class material: only for ${p.forms} → sheet topics with that class (Grown-ups → Classes)`);
  L.push("", "By the end, pupils should know or be able to:", ...p.objectives.split("\n").filter(Boolean).map(x => `- ${x.trim()}`));
  if (p.keywords) L.push("", "Key words:", p.keywords);
  if (p.mistakes) L.push("", "Common mistakes to target (good distractors and notes):", p.mistakes);
  if (p.links.length) L.push("", "Teacher links (links: [{title, url}] on the topic — only these):", ...p.links.map(u => `- ${u}`));
  if (p.notes) L.push("", "Teacher's other notes:", p.notes);
  if (p.files.length) L.push("", `Files (download them from the plan page and attach): ${p.files.map(f => f.name).join(", ")}`);
  if (p.note) L.push("", `My note: ${p.note}`);
  L.push("", "Nothing personal from the materials (pupil names, marks, teacher comments) goes on the site.");
  return L.join("\n");
}

async function renderPlanAdmin(el, id) {
  el.innerHTML = `<div class="card"><p class="muted">Loading…</p></div>`;
  let p;
  try { p = await call("admin-plan", { id }); } catch (err) {
    el.innerHTML = `<div class="card"><p>The plan couldn't load.</p><p class="muted">${esc(err.message)}</p><a class="notes-back" href="#/grown-ups/plans">‹ Curriculum plans</a></div>`;
    return;
  }
  const subjects = p.subjects;
  const row = (label, val) => val ? `<tr><th>${label}</th><td>${val}</td></tr>` : "";
  el.innerHTML = `
    ${guHead(esc(p.title), { back: "#/grown-ups/plans", backText: "Curriculum plans",
      intro: `${esc(subjects[p.subject] || p.subject)} · ${esc(p.year)}${p.forms ? ` · ${esc(p.forms)}` : ""} · from ${esc(p.teacher)} · sent ${esc(day(p.created))}${p.updated !== p.created ? `, changed ${esc(day(p.updated))}` : ""}` })}
    <div class="card">
      <table class="ticket-snap teach-table">
        ${row("Taught", [p.starts && `from ${esc(fmtDate(p.starts))}`, p.ends && `to ${esc(fmtDate(p.ends))}`].filter(Boolean).join(" "))}
        ${row("Assessment", [esc(p.assessName), p.assessDate && esc(fmtDate(p.assessDate))].filter(Boolean).join(" · "))}
        ${row("By the end, pupils…", lines(p.objectives))}
        ${row("Key words", lines(p.keywords))}
        ${row("Common mistakes", lines(p.mistakes))}
        ${row("Links", p.links.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`).join("<br>"))}
        ${row("Anything else", lines(p.notes))}
        ${row("Files", p.files.map(f => `<button type="button" class="btn quiet teach-file" data-dl="${f.id}">${esc(f.name)}</button>`).join(" "))}
      </table>
      <p style="margin-bottom:0;"><button type="button" class="btn" data-brief>Copy for Claude</button>
        <span class="muted" data-brief-msg>a plain-text brief to build the topic in Claude Code</span></p>
    </div>

    <form class="card teach-form" data-update>
      <h3 style="margin-top:0;">Status and reply</h3>
      <label class="feedback-field">Status
        <select name="status">${Object.entries(PLAN_STATUS).map(([k, [l, hint]]) =>
          `<option value="${k}"${k === p.status ? " selected" : ""}>${esc(l)} — ${esc(hint)}</option>`).join("")}</select>
      </label>
      <label class="feedback-field">Reply to ${esc(p.teacher)} <span class="muted">(they see it on the plan)</span>
        <textarea name="reply" rows="3" maxlength="2000">${esc(p.reply)}</textarea>
      </label>
      <label class="feedback-field">Private note <span class="muted">(only you)</span>
        <textarea name="note" rows="2" maxlength="4000">${esc(p.note)}</textarea>
      </label>
      <p style="margin-bottom:0;"><button class="primary" type="submit">Save</button> <span class="muted" data-msg role="status"></span></p>
    </form>

    <details class="sd-fold">
      <summary>History</summary>
      <ul class="ticket-history">${p.events.map(e => `<li>${esc(day(e.ts))} — ${esc(e.who)}: ${esc(e.action)}${e.detail && e.action !== "reply" ? ` (${esc(e.detail)})` : ""}</li>`).join("")}</ul>
      <p><button type="button" class="btn quiet kid-remove" data-delete>Delete this plan…</button></p>
    </details>`;

  el.querySelectorAll("[data-dl]").forEach(b => b.addEventListener("click", async () => {
    try {
      const f = await call("admin-file", { id, file: Number(b.dataset.dl) });
      Object.assign(document.createElement("a"), { href: `data:${f.media_type};base64,${f.data}`, download: `plan-${id}-${f.name}` }).click();
    } catch (err) { b.textContent = err.message; }
  }));
  el.querySelector("[data-brief]").addEventListener("click", async () => {
    const text = briefFor(p, subjects);
    const m = el.querySelector("[data-brief-msg]");
    try { await navigator.clipboard.writeText(text); m.textContent = "Copied — paste it into Claude Code, with the files."; }
    catch { m.innerHTML = `<textarea rows="8" style="width:100%;" readonly>${esc(text)}</textarea>`; }
  });
  const form = el.querySelector("[data-update]");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const msg = form.querySelector("[data-msg]");
    msg.textContent = "Saving…";
    try {
      p = { ...p, ...await call("admin-update", { id, status: form.elements.status.value, reply: form.elements.reply.value, note: form.elements.note.value }) };
      msg.textContent = "Saved.";
    } catch (err) { msg.textContent = err.message; }
  });
  el.querySelector("[data-delete]").addEventListener("click", async () => {
    if (!confirm("Delete this plan and its files? The teacher won't see it any more.")) return;
    try { await call("admin-delete", { id }); location.hash = "#/grown-ups/plans"; } catch (err) { alert(err.message); }
  });
}
