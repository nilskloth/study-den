/* =========================================================
   Grown-ups → Messages (#/grown-ups/messages[/<id>]): everything
   the children sent (api/tickets.php, SQLite on the server):
   flagged questions, "I was right" overrules, problems, ideas,
   feedback and school sheets waiting for approval.
   Per message: the question as the child saw it, who sent it (and
   how many — same flag / same overrule join one message), photos,
   a reply the child sees under Tell us → My messages, a private
   note, the status, and the history. "Copy for Claude" puts the
   open question reports on the clipboard as plain text, to fix
   in the banks; German/French sheets go to Word lists in one click.
   Uses the upload password typed at the Grown-ups lock.
   ========================================================= */

import { grownUpsPassword } from "../core/grownups-lock.js";
import { reasonLabel } from "../core/tickets.js";
import { esc } from "../core/utils.js";
import { setPendingSheet } from "./wordlists.js";

const KIND = {
  flag: ["⚑", "Flagged question"], overrule: ["✓", "“I was right”"], bug: ["🔧", "Problem"],
  idea: ["💡", "Idea"], feedback: ["💬", "Feedback"], sheet: ["📄", "School sheet"]
};
const STATUS = {
  new: "New", seen: "Seen", planned: "Planned", approved: "Approved", done: "Done", declined: "Declined"
};
/* what each status means for each kind (shown in the status menu) */
const STATUS_HINT = {
  overrule: { approved: "Approved — the child was right (counts for them now; add it to the answers)",
    done: "Done — the child was right and the answer is in the bank", declined: "Declined — the child's answer was wrong (stays wrong)" },
  flag: { done: "Done — fixed", declined: "Declined — nothing wrong" },
  sheet: { approved: "Approved — to be added", done: "Done — added to the site", declined: "Declined — not added" },
  idea: { planned: "Planned", done: "Done — built", declined: "Declined — not now" }
};
const statusOptions = kind => Object.keys(STATUS).filter(s => kind === "sheet" || kind === "idea" || kind === "bug" ? true : s !== "planned" && s !== "approved");

let filter = { status: "open", kind: "" };

async function call(op, payload = {}) {
  const res = await fetch("api/tickets.php", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, password: grownUpsPassword(), ...payload })
  }).catch(() => { throw new Error("Can't reach the server."); });
  const body = await res.json().catch(() => null);
  if (!body?.ok) throw new Error(body?.error?.message || `The server answered HTTP ${res.status}`);
  return body.data;
}

const when = iso => iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

export async function renderTicketsAdmin(el, params = []) {
  if (params[0] && /^\d+$/.test(params[0])) return renderTicket(el, Number(params[0]));
  el.innerHTML = `<div class="card"><p class="muted">Loading the messages…</p></div>`;
  let data;
  try { data = await call("admin-list", filter); } catch (err) {
    el.innerHTML = `<div class="card"><p>The messages couldn't load.</p><p class="muted">${esc(err.message)}</p>
      <p class="muted">The server needs PHP with SQLite (PDO sqlite) — Strato has it.</p><a class="btn quiet" href="#/grown-ups">Back</a></div>`;
    return;
  }
  const open = {};
  data.counts.forEach(c => { if (!["done", "declined"].includes(c.status)) open[c.kind] = (open[c.kind] || 0) + c.n; });
  const newCount = data.counts.filter(c => c.status === "new").reduce((s, c) => s + c.n, 0);

  el.innerHTML = `
    <div class="run-bar"><h2>Messages</h2><a class="btn quiet" href="#/grown-ups">Back</a></div>
    <div class="card">
      <p class="muted" style="margin-top:0;">What the children sent: questions they flagged, answers they think were right (“I was right” — these
        stay wrong until you approve them), problems, ideas, feedback and school sheets. Nothing from a sheet goes on the
        site until you approve and add it. ${newCount ? `<strong>${newCount} new.</strong>` : ""}</p>
      <div class="ticket-filters">
        <span class="seg">
          ${[["open", "To do"], ["new", "New"], ["closed", "Done / declined"], ["", "All"]].map(([v, l]) =>
            `<button type="button" class="${filter.status === v ? "active" : ""}" data-status="${v}">${l}</button>`).join("")}
        </span>
        <span class="seg">
          <button type="button" class="${!filter.kind ? "active" : ""}" data-kind="">Everything</button>
          ${Object.entries(KIND).map(([k, [icon, label]]) =>
            `<button type="button" class="${filter.kind === k ? "active" : ""}" data-kind="${k}">${icon} ${label}${open[k] ? ` <span class="count">${open[k]}</span>` : ""}</button>`).join("")}
        </span>
      </div>
      ${data.tickets.length ? `
        <table class="board-table ticket-table">
          <thead><tr><th></th><th>Message</th><th>From</th><th>Updated</th><th>Status</th></tr></thead>
          <tbody>
            ${data.tickets.map(t => `
              <tr class="${t.status === "new" ? "is-new" : ""}" data-open="${t.id}" tabindex="0">
                <td aria-label="${esc(KIND[t.kind]?.[1] || t.kind)}">${KIND[t.kind]?.[0] || ""}</td>
                <td><a href="#/grown-ups/messages/${t.id}">${esc(t.title)}</a>
                  ${t.qid ? `<div class="muted ticket-sub">${esc(t.bank)} · ${esc(t.qid)}${t.reason ? ` · ${esc(reasonLabel(t.reason))}` : ""}</div>` : ""}
                  ${t.files ? `<div class="muted ticket-sub">${t.files} file${t.files === 1 ? "" : "s"}</div>` : ""}</td>
                <td>${esc(t.names || "—")}${t.reporters > 1 ? ` <span class="count">×${t.reporters}</span>` : ""}</td>
                <td class="muted">${esc(when(t.updated))}</td>
                <td><span class="status-pill status-${esc(t.status)}">${esc(STATUS[t.status] || t.status)}</span></td>
              </tr>`).join("")}
          </tbody>
        </table>` : `<p class="muted">Nothing here.</p>`}
      <p style="margin-bottom:0;display:flex;gap:var(--sp-2);flex-wrap:wrap;align-items:center;">
        <button type="button" data-copy>Copy open question reports for Claude</button>
        <button type="button" class="quiet" data-export>Download everything (JSON)</button>
        <span class="muted" data-msg role="status"></span>
      </p>
    </div>`;

  el.querySelectorAll("[data-status]").forEach(b => b.addEventListener("click", () => { filter.status = b.dataset.status; renderTicketsAdmin(el); }));
  el.querySelectorAll("[data-kind]").forEach(b => b.addEventListener("click", () => { filter.kind = b.dataset.kind; renderTicketsAdmin(el); }));
  el.querySelectorAll("[data-open]").forEach(r => {
    const go = () => { location.hash = `#/grown-ups/messages/${r.dataset.open}`; };
    r.addEventListener("click", e => { if (!e.target.closest("a")) go(); });
    r.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  });
  const msg = el.querySelector("[data-msg]");
  el.querySelector("[data-export]").addEventListener("click", async () => {
    msg.textContent = "Getting everything…";
    try {
      const all = await call("admin-export");
      download(`study-den-messages-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(all, null, 2), "application/json");
      msg.textContent = `${all.tickets.length} messages downloaded (photos stay on the server).`;
    } catch (err) { msg.textContent = err.message; }
  });
  el.querySelector("[data-copy]").addEventListener("click", async () => {
    msg.textContent = "Collecting…";
    try {
      const all = await call("admin-export");
      const text = forClaude(all.tickets);
      if (!text) { msg.textContent = "No open question reports."; return; }
      await navigator.clipboard.writeText(text).catch(() => download("study-den-question-reports.txt", text, "text/plain"));
      msg.textContent = "Copied — paste it into Claude Code to fix the questions, then mark them Done here.";
    } catch (err) { msg.textContent = err.message; }
  });
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* Open flags and overrules as plain text: where the question is, what it says, what was wrong. */
function forClaude(tickets) {
  const open = tickets.filter(t => ["flag", "overrule"].includes(t.kind) && !["done", "declined"].includes(t.status));
  if (!open.length) return "";
  const lines = [`Study Den — open question reports (${open.length}). Please check each against the bank and fix what is wrong; say which ones were fine.`, ""];
  open.forEach(t => {
    const s = t.snapshot || {};
    lines.push(`#${t.id} [${t.kind === "overrule" ? "I was right" : reasonLabel(t.reason)}] bank=${t.bank} qid=${t.qid}${t.reporters > 1 ? ` (×${t.reporters})` : ""}${t.status !== "new" ? ` status=${t.status}` : ""}`);
    if (s.where) lines.push(`  Where: ${s.where}${s.topic ? ` → ${s.topic}` : ""}${s.mode ? ` (${s.mode})` : ""}`);
    if (s.prompt) lines.push(`  Question: ${s.prompt}`);
    if (s.image) lines.push(`  Picture: ${s.image}${s.part ? ` (part ${s.part}${s.letter ? `, letter ${s.letter}` : ""})` : ""}`);
    if (s.svg) lines.push("  Picture: a generated map/diagram (see the message in Grown-ups)");
    if (s.correct !== undefined && s.correct !== "") lines.push(`  Expected: ${s.correct}${s.accept?.length ? ` · also accepted: ${s.accept.join(" | ")}` : ""}`);
    if (s.choices?.length) lines.push(`  Choices: ${s.choices.join(" | ")}`);
    t.reports.forEach(r => {
      const bits = [r.answer && `answered “${r.answer}”`, r.message && `said “${r.message}”`].filter(Boolean);
      if (bits.length) lines.push(`  - ${r.name || r.child || "someone"}: ${bits.join(", ")}`);
    });
    if (t.note) lines.push(`  Grown-up's note: ${t.note}`);
    lines.push("");
  });
  return lines.join("\n");
}

const SAFE_IMAGE = /^data\/content\/[a-z0-9/_.-]+\.(svg|png|jpe?g)$/i;

function snapshotHtml(s) {
  if (!s || !Object.keys(s).length) return "";
  const svg = typeof s.svg === "string" && s.svg.startsWith("<svg")
    ? `<img class="ticket-pic" alt="The picture the child saw" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}">` : "";
  const img = typeof s.image === "string" && SAFE_IMAGE.test(s.image) ? `<img class="ticket-pic" alt="${esc(s.image)}" src="${esc(s.image)}">` : "";
  const row = (label, v) => (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) ? ""
    : `<tr><th>${label}</th><td>${esc(Array.isArray(v) ? v.join(" · ") : String(v))}</td></tr>`;
  return `
    <table class="word-list ticket-snap">
      <tbody>
        ${row("Where", [s.where, s.topic].filter(Boolean).join(" → "))}
        ${row("Mode", s.mode)}
        ${row("Question", s.prompt)}
        ${row("Expected answer", s.correct)}
        ${row("Also accepted", s.accept)}
        ${row("Choices", s.choices)}
        ${row("Explanation shown", s.explain)}
        ${row("Picture", s.image ? `${s.image}${s.part ? ` · part “${s.part}”` : ""}${s.letter ? ` · letter ${s.letter}` : ""}` : "")}
        ${row("Child's answer", s.given)}
      </tbody>
    </table>
    ${svg || img ? `<div class="ticket-pics">${svg}${img}</div>` : ""}`;
}

async function renderTicket(el, id) {
  el.innerHTML = `<div class="card"><p class="muted">Loading…</p></div>`;
  let t;
  try { t = await call("admin-get", { id }); } catch (err) {
    el.innerHTML = `<div class="card"><p>${esc(err.message)}</p><a class="btn quiet" href="#/grown-ups/messages">Back</a></div>`;
    return;
  }
  /* opening a new one marks it seen */
  if (t.status === "new") {
    try { t = await call("admin-update", { id, status: "seen" }); } catch { /* keep going */ }
  }
  const [icon, kindLabel] = KIND[t.kind] || ["", t.kind];
  const hints = STATUS_HINT[t.kind] || {};
  const langSheet = t.kind === "sheet" && ["german", "french"].includes(t.area) && t.files.length;

  el.innerHTML = `
    <div class="run-bar"><h2>${icon} ${esc(kindLabel)} <span class="muted" style="font-weight:400;">#${t.id}</span></h2>
      <a class="btn quiet" href="#/grown-ups/messages">Back</a></div>
    <div class="card">
      <h3 style="margin-top:0;">${esc(t.title)}</h3>
      ${t.kind === "overrule" ? `<p class="ticket-verdict"><strong>The child's answer counts as wrong until you decide.</strong>
        <strong>Approved</strong> or <strong>Done</strong> = they were right: it turns right in their practice next time their device
        is online (score and leaderboard don't change). <strong>Declined</strong> = it stays wrong. Adding the answer to the
        question bank for everyone is a separate step: Copy for Claude.</p>` : ""}
      <p class="muted">${t.qid ? `${esc(t.bank)} · <code>${esc(t.qid)}</code> · ` : ""}${t.reason ? `${esc(reasonLabel(t.reason))} · ` : ""}${t.area ? `${esc(t.area)} · ` : ""}first sent ${esc(when(t.created))}${t.route ? ` · from <a href="${esc(t.route.startsWith("#/") ? t.route : "#")}">${esc(t.route)}</a>` : ""}</p>
      ${snapshotHtml(t.snapshot)}
      <h3>From ${t.reports.length === 1 ? "" : `${t.reports.length} sends`}</h3>
      <ul class="ticket-reports">
        ${t.reports.map(r => `
          <li><strong>${esc(r.name || r.child || "someone")}</strong>${r.year ? ` <span class="muted">${esc(r.year)}</span>` : ""}
            ${r.verified ? "" : ` <span class="muted" title="No sign-in token came with it — the name may not be who sent it">· not signed in</span>`}
            <span class="muted">· ${esc(when(r.created))}</span>
            ${r.answer ? `<div>Answered: “${esc(r.answer)}”</div>` : ""}
            ${r.message ? `<div class="ticket-message">${esc(r.message)}</div>` : ""}
            ${r.snapshot && r.snapshot.prompt && r.snapshot.prompt !== t.snapshot?.prompt ? `<details><summary class="muted">Their version of the question</summary>${snapshotHtml(r.snapshot)}</details>` : ""}
          </li>`).join("")}
      </ul>
      ${t.files.length ? `
        <h3>Files</h3>
        <div class="ticket-files" data-files>
          ${t.files.map(f => `<figure data-file="${f.id}" data-mime="${esc(f.mime)}" data-name="${esc(f.name)}">
            <div class="ticket-file-host muted">${f.mime === "application/pdf" ? "PDF" : "Loading…"}</div>
            <figcaption><button type="button" class="quiet" data-dl="${f.id}">${esc(f.name)}</button> <span class="muted">${Math.round(f.size / 1024)} KB</span></figcaption>
          </figure>`).join("")}
        </div>
        ${langSheet ? `<p><button type="button" class="primary" data-wordlists>Read it in Word lists →</button>
          <span class="muted">Claude reads the pages; you check the draft and publish. Then mark this Done.</span></p>` : ""}
        ${t.kind === "sheet" && !langSheet ? `<p class="muted">To add it: approve it here, download the pages and ask Claude Code to build the topic from them (“add the sheet from message #${t.id}”), then mark it Done.</p>` : ""}` : ""}
    </div>

    <form class="card" data-edit>
      <h3 style="margin-top:0;">Your answer</h3>
      <label class="feedback-field">Status
        <select name="status">${statusOptions(t.kind).map(s => `<option value="${s}"${s === t.status ? " selected" : ""}>${esc(hints[s] || STATUS[s])}</option>`).join("")}</select>
      </label>
      <label class="feedback-field">Reply to ${t.reports.length > 1 ? "the children" : esc(t.reports[0]?.name || "the child")} <span class="muted">(shown under Tell us → My messages)</span>
        <textarea name="reply" rows="3" maxlength="2000">${esc(t.reply)}</textarea>
      </label>
      <label class="feedback-field">Private note <span class="muted">(only here)</span>
        <textarea name="note" rows="2" maxlength="4000">${esc(t.note)}</textarea>
      </label>
      <p style="margin-bottom:0;display:flex;gap:var(--sp-2);flex-wrap:wrap;align-items:center;">
        <button class="primary" type="submit">Save</button>
        <span class="muted" data-msg role="status"></span>
        <span style="flex:1"></span>
        <button type="button" class="quiet" data-delete style="color:var(--wrong);">Delete…</button>
      </p>
    </form>

    ${t.related.length ? `<div class="card"><h3 style="margin-top:0;">Other messages about this question</h3><ul>
      ${t.related.map(r => `<li><a href="#/grown-ups/messages/${r.id}">#${r.id} ${esc(r.title)}</a> <span class="muted">${esc(STATUS[r.status] || r.status)}${r.reporters > 1 ? ` · ×${r.reporters}` : ""}</span></li>`).join("")}
    </ul></div>` : ""}

    <details class="card"><summary>History</summary>
      <ul class="ticket-history">${t.events.map(e => `<li><span class="muted">${esc(when(e.ts))}</span> ${esc(e.action)}${e.detail ? ` — ${esc(e.detail)}` : ""}</li>`).join("")}</ul>
    </details>`;

  /* photos: fetched with the password, shown as data URLs */
  const loaded = {};
  const fetchFile = async fid => (loaded[fid] ||= await call("admin-file", { id, file: fid }));
  el.querySelectorAll("[data-file]").forEach(async fig => {
    if (fig.dataset.mime === "application/pdf") return;
    try {
      const f = await fetchFile(Number(fig.dataset.file));
      fig.querySelector(".ticket-file-host").innerHTML = `<a href="data:${f.media_type};base64,${f.data}" target="_blank" rel="noopener"><img alt="${esc(f.name)}" src="data:${f.media_type};base64,${f.data}"></a>`;
    } catch (err) { fig.querySelector(".ticket-file-host").textContent = err.message; }
  });
  el.querySelectorAll("[data-dl]").forEach(b => b.addEventListener("click", async () => {
    const f = await fetchFile(Number(b.dataset.dl));
    const a = document.createElement("a");
    a.href = `data:${f.media_type};base64,${f.data}`;
    a.download = `message-${id}-${f.name}`;
    a.click();
  }));

  el.querySelector("[data-wordlists]")?.addEventListener("click", async e => {
    e.currentTarget.disabled = true;
    try {
      const files = [];
      for (const f of t.files) {
        const d = await fetchFile(f.id);
        files.push({ media_type: d.media_type, data: d.data, name: d.name });
      }
      if (t.status !== "approved") await call("admin-update", { id, status: "approved" });
      setPendingSheet({ lang: t.area === "french" ? "fr" : "de", files, label: `${t.title} (message #${id})` });
      location.hash = "#/grown-ups/word-lists";
    } catch (err) { el.querySelector("[data-edit] [data-msg]").textContent = err.message; e.currentTarget.disabled = false; }
  });

  const form = el.querySelector("[data-edit]");
  const msg = form.querySelector("[data-msg]");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    msg.textContent = "Saving…";
    try {
      await call("admin-update", { id, status: form.status.value, reply: form.reply.value, note: form.note.value });
      msg.textContent = "Saved.";
    } catch (err) { msg.textContent = err.message; }
  });
  el.querySelector("[data-delete]").addEventListener("click", async e => {
    const b = e.currentTarget;
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Really delete it (and its files)?"; return; }
    try { await call("admin-delete", { id }); location.hash = "#/grown-ups/messages"; } catch (err) { msg.textContent = err.message; }
  });
}

/* For the Grown-ups page: how many are new. */
export async function newMessageCount() {
  const { counts } = await call("admin-list", { status: "new" });
  return counts.filter(c => c.status === "new").reduce((s, c) => s + c.n, 0);
}
