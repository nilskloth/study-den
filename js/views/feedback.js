/* =========================================================
   Tell us (#/feedback[/<kind>]): a child sends the grown-ups
   something — a problem, an idea, what they think, or a photo of
   a school sheet to add (nothing is added before a grown-up has
   checked it) — and reads the answers under My messages.
   Questions themselves are flagged from the question (⚑).
   ========================================================= */

import { getProfile } from "../core/store.js";
import { submitTicket, myTickets, refreshMine, markRead, lastPage, limits } from "../core/tickets.js";
import { parseSize, prepareFiles } from "../core/files.js";
import { esc } from "../core/utils.js";

const KINDS = {
  bug: { icon: "🔧", title: "Something's not working", sub: "A button that doesn't work, a page that looks wrong…",
    prompt: "What happened? What did you expect?" },
  idea: { icon: "💡", title: "I have an idea", sub: "Something new you'd like: a subject, a game, a feature",
    prompt: "What would you like the site to do?" },
  feedback: { icon: "💬", title: "Tell us what you think", sub: "What you like, what's hard, what's boring",
    prompt: "What would you like to tell us?" },
  sheet: { icon: "📄", title: "Add a school sheet", sub: "Photos of a word list, revision sheet or homework to practise",
    prompt: "What is it, and when do you need it? (e.g. French vocab for the test on Friday)" }
};

export const SUBJECTS = [
  ["german", "German"], ["french", "French"], ["maths", "Maths"], ["science", "Science"], ["geography", "Geography"],
  ["history", "History"], ["rs", "RS"], ["english", "English"], ["citizenship", "Citizenship"], ["computing", "Computing"], ["sats", "Year 6 SATs"], ["phonics", "Phonics / reading"], ["other", "Something else"]
];

export const STATUS_KID = {
  new: "Sent", seen: "A grown-up has seen it", planned: "On the list", approved: "Approved — being added",
  done: "Done ✓", declined: "Not this time"
};

const ROUTE_NAMES = [
  [/^#\/secondary\/(de|fr)\/verbs/, "verb tables"], [/^#\/secondary\/de/, "German"], [/^#\/secondary\/fr/, "French"],
  [/^#\/secondary\/maths/, "Maths"], [/^#\/secondary\/science/, "Science"], [/^#\/secondary\/geography/, "Geography"],
  [/^#\/secondary\/rs/, "RS"], [/^#\/secondary\/history/, "History"], [/^#\/secondary\/english/, "English"], [/^#\/secondary\/citizenship/, "Citizenship"], [/^#\/secondary\/computing/, "Computing"], [/^#\/secondary/, "the home page"],
  [/^#\/year1/, "Year 1"], [/^#\/papers/, "the SATs papers"], [/^#\/practice/, "SATs practice"], [/^#\/home/, "the home page"],
  [/^#\/board/, "the leaderboard"]
];
const pageName = hash => (ROUTE_NAMES.find(([re]) => re.test(hash)) || [, ""])[1];

export function renderFeedback(el, params = []) {
  const kind = KINDS[params[0]] ? params[0] : "";
  return kind ? renderForm(el, kind) : renderHub(el);
}

function renderHub(el) {
  const p = getProfile();
  el.innerHTML = `
    <div class="run-bar"><h2>Tell us</h2></div>
    <p class="muted" style="margin-top:0;">Something wrong, a good idea, or a sheet from school? Send it to the grown-ups who look after Study Den.
      For a question that looks wrong, press <strong>⚑ Something wrong?</strong> next to it.</p>
    <div class="feedback-grid">
      ${Object.entries(KINDS).map(([k, x]) => `
        <a class="card feedback-card" href="#/feedback/${k}">
          <span class="feedback-icon" aria-hidden="true">${x.icon}</span>
          <strong>${esc(x.title)}</strong>
          <span class="muted">${esc(x.sub)}</span>
        </a>`).join("")}
    </div>
    <div class="card">
      <h3 style="margin-top:0;">My messages</h3>
      <div data-mine>${mineHtml(p)}</div>
    </div>`;
  const draw = () => { el.querySelector("[data-mine]").innerHTML = mineHtml(getProfile()); };
  refreshMine(true).then(() => { draw(); if (p) markRead(p.id); }).catch(() => {
    el.querySelector("[data-mine]").insertAdjacentHTML("beforeend", `<p class="muted">Couldn't check for answers — you may be offline.</p>`);
  });
}

function mineHtml(p) {
  const list = p ? myTickets(p.id) : [];
  if (!list.length) return `<p class="muted" style="margin-bottom:0;">Nothing sent from this device yet. Answers from the grown-ups show up here.</p>`;
  const kindIcon = { bug: "🔧", idea: "💡", feedback: "💬", sheet: "📄", flag: "⚑", overrule: "✓" };
  return `<ul class="mine-list">${list.map(t => `
    <li class="${t.fresh ? "is-fresh" : ""}">
      <span class="mine-icon" aria-hidden="true">${kindIcon[t.kind] || "•"}</span>
      <div>
        <div>${esc(t.title || "Message")}</div>
        <div class="muted">${esc(new Date(t.ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" }))} ·
          <span class="status-pill status-${esc(t.status || "new")}">${esc(statusText(t))}</span>${t.fresh ? ` <strong>New!</strong>` : ""}</div>
        ${t.reply ? `<div class="mine-reply"><span class="muted">Reply:</span> ${esc(t.reply)}</div>` : ""}
      </div>
    </li>`).join("")}</ul>`;
}

function statusText(t) {
  if (t.kind === "overrule" && (t.status === "done" || t.status === "approved")) return "Checked — you were right ✓ It counts now.";
  if (t.kind === "overrule" && t.status === "declined") return "Checked — the answer was different, so it stays wrong";
  if (t.kind === "sheet" && t.status === "done") return "Added to the site ✓";
  return STATUS_KID[t.status] || "Sent";
}

function renderForm(el, kind) {
  const k = KINDS[kind];
  const p = getProfile();
  const where = pageName(lastPage());
  el.innerHTML = `
    <div class="run-bar"><h2>${k.icon} ${esc(k.title)}</h2><a class="btn quiet" href="#/feedback">Back</a></div>
    <form class="card feedback-form" data-form>
      ${kind === "sheet" ? `
        <label class="feedback-field">Which subject?
          <select name="subject" required>
            <option value="">Choose…</option>
            ${SUBJECTS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}
          </select>
        </label>
        <label class="feedback-field">What is it called? <span class="muted">(e.g. "Kapitel 6 vocabulary")</span>
          <input name="title" type="text" maxlength="100" required>
        </label>
        <div class="feedback-field">Photos of the pages, or a PDF
          <label class="btn" style="display:inline-block;margin-top:var(--sp-1);">Choose photos
            <input type="file" name="files" accept="image/*,application/pdf" multiple class="visually-hidden">
          </label>
          <span class="muted" data-file-list>Straight and clear, one photo per page — up to 8.</span>
        </div>` : ""}
      ${kind === "bug" && where ? `<p class="muted" style="margin-top:0;">About ${esc(where)}? (the page you were just on — say if it's somewhere else)</p>` : ""}
      <label class="feedback-field">${esc(k.prompt)}
        <textarea name="message" rows="5" maxlength="3000" ${kind === "sheet" ? "" : "required"}></textarea>
      </label>
      ${kind === "sheet" ? `<p class="muted">A grown-up checks every sheet before it's added — that can take a few days.</p>` : ""}
      ${p ? "" : `<p class="muted">Nobody is chosen on this device — <a href="#/start">pick your name first</a> so the answer finds you.</p>`}
      <p style="margin-bottom:0;">
        <button class="primary" type="submit">Send</button>
        <span class="muted" data-msg role="status"></span>
      </p>
    </form>`;

  const form = el.querySelector("[data-form]");
  const msg = el.querySelector("[data-msg]");
  const filesIn = form.querySelector("input[type=file]");
  filesIn?.addEventListener("change", () => {
    el.querySelector("[data-file-list]").textContent = [...filesIn.files].map(f => f.name).join(", ") || "";
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    const message = form.message.value.trim();
    const t = { kind, message, area: kind === "sheet" ? form.subject.value : "" };
    if (kind === "sheet") {
      const files = [...filesIn.files];
      if (!files.length) { msg.textContent = "Add at least one photo of the sheet."; return; }
      if (files.length > 8) { msg.textContent = "Up to 8 photos at a time — send the rest separately."; return; }
      t.title = `${SUBJECTS.find(s => s[0] === form.subject.value)?.[1] || "Sheet"}: ${form.title.value.trim()}`;
      btn.disabled = true;
      msg.textContent = "Getting the photos ready…";
      try {
        const lim = await limits().catch(() => null);
        const budget = Math.min(parseSize(lim?.postMax) || 8e6, lim?.maxBody || 16e6) * 0.8;
        t.files = await prepareFiles(files, budget);
      } catch (err) { msg.textContent = err.message; btn.disabled = false; return; }
    } else {
      t.title = message.slice(0, 100);
      if (kind === "bug" && where) t.title = `${where}: ${t.title}`;
      t.route = kind === "bug" ? lastPage() : "";
    }
    btn.disabled = true;
    msg.textContent = kind === "sheet" ? "Sending the photos…" : "Sending…";
    try {
      await submitTicket(t);
      el.innerHTML = `
        <div class="card" style="text-align:center;">
          <p style="font-size:var(--fs-3);margin:0;">✓</p>
          <h2 style="margin-top:0;">Thank you${p ? `, ${esc(p.name)}` : ""}!</h2>
          <p>${kind === "sheet" ? "A grown-up will check the sheet and add it." : "A grown-up will read it."} The answer shows under <strong>My messages</strong>.</p>
          <p style="margin-bottom:0;"><a class="btn primary" href="#/feedback">My messages</a></p>
        </div>`;
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
}

