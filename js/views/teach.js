/* =========================================================
   The teacher side (#/teach…) — for subject teachers invited by
   the parent (Grown-ups → Teachers). Teachers send in what they
   are teaching next (a "curriculum plan": topic, dates, the
   assessment, what pupils should know, key words, worksheets),
   so practice is ready before the topic starts. They see their
   own plans, the status and the parent's reply — never anything
   about children.
     #/teach/invite/<token>   choose a password (once per link)
     #/teach                  sign in, or the teacher's home
     #/teach/new              send a new plan
     #/teach/plan/<id>[/edit] one plan (change it while not yet being prepared)
     #/teach/password         change the password
   Not a child profile: no tabs, not counted as learning time.
   ========================================================= */

import { teach, teachAs, teacherSession, setTeacherSession, signOutTeacher, PLAN_STATUS } from "../core/teacher.js";
import { parseSize, prepareFiles } from "../core/files.js";
import { limits } from "../core/tickets.js";
import { esc } from "../core/utils.js";

let meta = null;                  // { subjects, subjectNames, years } from op "me"

async function getMeta() {
  if (!meta) meta = await teachAs("me");
  return meta;
}

const fmtDate = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const pill = s => `<span class="status-pill status-${esc(s)}">${esc(PLAN_STATUS[s]?.[0] || s)}</span>`;

function page(el, inner) {
  el.classList.add("sd-page", "teach-page");
  el.innerHTML = inner;
}

function failBox(el, err, back = "#/teach") {
  if (err.code === "signed_out") {
    /* the session ended (turned off, new link, password changed elsewhere): sign in here */
    meta = null;
    if (location.hash !== "#/teach") history.replaceState(null, "", "#/teach");
    return renderSignIn(el);
  }
  page(el, `<div class="card"><p>That didn't work.</p><p class="muted">${esc(err.message)}</p><a class="notes-back" href="${back}">‹ Back</a></div>`);
}

export function renderTeach(el, params = []) {
  if (params[0] === "invite") return renderInvite(el, params[1] || "");
  if (!teacherSession()) return renderSignIn(el);
  if (params[0] === "new") return renderForm(el, null);
  if (params[0] === "plan" && /^\d+$/.test(params[1] || "")) {
    return params[2] === "edit" ? renderForm(el, Number(params[1])) : renderPlan(el, Number(params[1]));
  }
  if (params[0] === "password") return renderPassword(el);
  return renderHome(el);
}

/* ---------- the invite link: choose a password ---------- */

async function renderInvite(el, token) {
  page(el, `<div class="start start-narrow"><p class="muted">Opening your invite…</p></div>`);
  let info;
  try {
    info = await teach("invite-info", { invite: token });
  } catch (err) {
    page(el, `<div class="start start-narrow">
      <h2>This link doesn't work</h2>
      <p class="muted">${esc(err.message)}</p>
      <p class="muted">Already chose a password? <a href="#/teach">Sign in</a></p></div>`);
    return;
  }
  /* the token stays out of the address bar and history from here on */
  history.replaceState(null, "", "#/teach/welcome");
  page(el, `
    <div class="start start-narrow teach-welcome">
      <p class="sd-eyebrow">Study Den for teachers</p>
      <h2>Welcome, ${esc(info.name)}</h2>
      <p>Thank you for helping. Tell us what you are teaching next and we'll turn it into practice — notes, questions and
        tests — before the topic starts, so pupils can practise, play and revise at home in step with your lessons.</p>
      <p class="muted">Choose a password to finish. You'll sign in with your name, <strong>${esc(info.name)}</strong>, and this password.</p>
      <form class="teach-form" data-form>
        <label class="feedback-field">Password <span class="muted">(at least 10 characters — a short sentence works well)</span>
          <input type="password" name="pw" autocomplete="new-password" minlength="10" required>
        </label>
        <label class="feedback-field">The same again
          <input type="password" name="pw2" autocomplete="new-password" minlength="10" required>
        </label>
        <p><button class="primary" type="submit">Start</button> <span class="muted" data-msg role="status"></span></p>
      </form>
      <p class="muted teach-small">You'll never see anything about individual pupils here, and we never need pupils' names.</p>
    </div>`);
  const form = el.querySelector("[data-form]");
  const msg = el.querySelector("[data-msg]");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.elements.pw.value !== form.elements.pw2.value) { msg.textContent = "The two passwords aren't the same."; return; }
    msg.textContent = "Saving…";
    try {
      const s = await teach("accept", { invite: token, password: form.elements.pw.value });
      setTeacherSession(s);
      meta = null;
      location.replace("#/teach");
    } catch (err) { msg.textContent = err.message; }
  });
}

/* ---------- sign in ---------- */

function renderSignIn(el) {
  page(el, `
    <div class="start start-narrow">
      <p class="sd-eyebrow">Study Den for teachers</p>
      <h2>Sign in</h2>
      <form class="teach-form" data-form>
        <label class="feedback-field">Your name, as on your invite <span class="muted">(e.g. Ms Smith)</span>
          <input type="text" name="name" autocomplete="username" required maxlength="40">
        </label>
        <label class="feedback-field">Password
          <input type="password" name="pw" autocomplete="current-password" required>
        </label>
        <p><button class="primary" type="submit">Sign in</button> <span class="muted" data-msg role="status"></span></p>
      </form>
      <p class="muted teach-small">New here? Teachers join with a personal invite link — open the link you were sent.
        Forgot your password? Ask for a new link.</p>
      <p class="muted start-grownups"><a href="#/start">‹ Study Den</a></p>
    </div>`);
  const form = el.querySelector("[data-form]");
  const msg = el.querySelector("[data-msg]");
  form.elements.name.focus();
  form.addEventListener("submit", async e => {
    e.preventDefault();
    msg.textContent = "Checking…";
    try {
      setTeacherSession(await teach("login", { name: form.elements.name.value, password: form.elements.pw.value }));
      meta = null;
      renderHome(el);
    } catch (err) { msg.textContent = err.message; form.elements.pw.value = ""; }
  });
}

/* ---------- home: how it works + their plans ---------- */

async function renderHome(el) {
  const s = teacherSession();
  page(el, `<p class="muted">Loading…</p>`);
  let plans, m;
  try {
    [m, { plans }] = await Promise.all([getMeta(), teachAs("plans")]);
  } catch (err) { return failBox(el, err, "#/start"); }
  const subj = id => m.subjectNames[id] || id;
  page(el, `
    <header class="notes-head">
      <p class="sd-eyebrow">Study Den for teachers</p>
      <h1 class="sd-title">Hello, ${esc(s.name)}</h1>
      <p class="notes-summary">Send us what you're teaching next. We turn it into notes, practice questions and tests before the
        topic starts, so pupils can practise, play and revise in step with your lessons.</p>
    </header>
    <div class="go-card teach-go">
      <a class="btn primary" href="#/teach/new">Send a new plan</a>
      <p class="muted" style="margin:0;">Takes about five minutes — a scheme of work, a revision list or photos of a booklet are all fine.</p>
    </div>

    <h2 class="sd-h2">Your plans</h2>
    ${plans.length ? `<ul class="sd-list sd-block ticket-list">
      ${plans.map(p => `<li><a class="sd-row" href="#/teach/plan/${p.id}">
        <span class="sd-row-main"><strong>${esc(p.title)}</strong>
          <small>${esc(subj(p.subject))} · ${esc(p.year)}${p.forms ? ` · ${esc(p.forms)}` : ""}${p.starts ? ` · from ${esc(fmtDate(p.starts))}` : ""}${p.reply ? " · <b>a reply for you</b>" : ""}</small></span>
        ${pill(p.status)}<span class="sd-chev" aria-hidden="true">›</span></a></li>`).join("")}
    </ul>` : `<div class="card"><p class="muted" style="margin:0;">Nothing sent yet. Your plans and our replies will show here.</p></div>`}

    <details class="sd-fold teach-how">
      <summary>How it works, and what we do with what you send</summary>
      <ol>
        <li><strong>You send a plan</strong> for one topic or unit: when it's taught, any assessment, what pupils should know
          or be able to do, key words, common mistakes, and any worksheets or links you already give pupils.</li>
        <li><strong>We read it</strong> and may reply with a question (you'll see "Needs a little more").</li>
        <li><strong>We prepare practice</strong> that follows your wording and order — notes, quick questions, longer answers
          marked against your points, a test before the assessment.</li>
        <li><strong>It goes live</strong> for pupils in the year and forms you named, ideally a few days before you start.</li>
      </ol>
      <p class="muted">Only send material you're happy for pupils to practise from at home. Please leave out pupils' names,
        marks and anything personal. You can change a plan until we start preparing it.</p>
    </details>

    <p class="muted teach-foot"><a href="#/teach/password">Change password</a> · <a href="#/teach" data-signout>Sign out</a></p>`);
  el.querySelector("[data-signout]").addEventListener("click", e => {
    e.preventDefault();
    signOutTeacher();
    meta = null;
    renderSignIn(el);
  });
}

/* ---------- one plan ---------- */

const lines = t => esc(t || "").replace(/\n/g, "<br>");

async function renderPlan(el, id) {
  page(el, `<p class="muted">Loading…</p>`);
  let p, m;
  try { [m, p] = await Promise.all([getMeta(), teachAs("plan-get", { id })]); } catch (err) { return failBox(el, err); }
  const row = (label, val) => val ? `<tr><th>${label}</th><td>${val}</td></tr>` : "";
  page(el, `
    <header class="notes-head">
      <a class="notes-back" href="#/teach">‹ Your plans</a>
      <h1 class="sd-title">${esc(p.title)}</h1>
      <p class="notes-summary">${pill(p.status)} <span class="muted">${esc(PLAN_STATUS[p.status]?.[1] || "")}</span></p>
    </header>
    ${p.reply ? `<div class="card teach-reply"><p class="sd-eyebrow" style="margin-top:0;">Our reply</p><p style="margin-bottom:0;">${lines(p.reply)}</p></div>` : ""}
    <div class="card">
      <table class="ticket-snap teach-table">
        ${row("Subject", esc(m.subjectNames[p.subject] || p.subject))}
        ${row("Year", esc(p.year) + (p.forms ? ` · ${esc(p.forms)}` : ""))}
        ${row("Taught", [p.starts && `from ${esc(fmtDate(p.starts))}`, p.ends && `to ${esc(fmtDate(p.ends))}`].filter(Boolean).join(" "))}
        ${row("Assessment", [esc(p.assessName), p.assessDate && esc(fmtDate(p.assessDate))].filter(Boolean).join(" · "))}
        ${row("By the end, pupils…", lines(p.objectives))}
        ${row("Key words", lines(p.keywords))}
        ${row("Common mistakes", lines(p.mistakes))}
        ${row("Links", p.links.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`).join("<br>"))}
        ${row("Anything else", lines(p.notes))}
        ${row("Files", p.files.map(f => `<button type="button" class="btn quiet teach-file" data-file="${f.id}">${esc(f.name)}</button>`).join(" "))}
      </table>
    </div>
    ${p.editable ? `<p><a class="btn" href="#/teach/plan/${p.id}/edit">Change this plan</a></p>`
      : `<p class="muted">${p.status === "live" ? "This one is live" : p.status === "declined" ? "This one wasn't used" : "We've started preparing this one"} — send a new plan if something changes.</p>`}`);
  el.querySelectorAll("[data-file]").forEach(b => b.addEventListener("click", async () => {
    try {
      const f = await teachAs("plan-file", { id, file: Number(b.dataset.file) });
      const a = Object.assign(document.createElement("a"), { href: `data:${f.media_type};base64,${f.data}`, download: f.name });
      a.click();
    } catch (err) { b.textContent = err.message; }
  }));
}

/* ---------- send / change a plan ---------- */

async function renderForm(el, id) {
  page(el, `<p class="muted">Loading…</p>`);
  let m, p = null;
  try {
    m = await getMeta();
    if (id) p = await teachAs("plan-get", { id });
  } catch (err) { return failBox(el, err); }
  if (p && !p.editable) { location.replace(`#/teach/plan/${id}`); return; }
  const v = k => esc(p?.[k] ?? "");
  const mine = m.subjects;
  const others = Object.keys(m.subjectNames).filter(s => !mine.includes(s));
  const opt = (val, label, sel) => `<option value="${esc(val)}"${sel ? " selected" : ""}>${esc(label)}</option>`;
  const subjSel = p?.subject || (mine.length === 1 ? mine[0] : "");
  page(el, `
    <header class="notes-head">
      <a class="notes-back" href="${id ? `#/teach/plan/${id}` : "#/teach"}">‹ ${id ? "The plan" : "Your plans"}</a>
      <h1 class="sd-title">${id ? "Change the plan" : "Send a new plan"}</h1>
      <p class="notes-summary">One topic or unit per plan. Only the starred parts are needed — everything else helps us match your teaching.</p>
    </header>
    <form class="card teach-form" data-form novalidate>
      <fieldset class="teach-set"><legend>What and who</legend>
        <div class="teach-grid">
          <label class="feedback-field">Subject *
            <select name="subject" required>
              <option value="">Choose…</option>
              ${mine.map(s => opt(s, m.subjectNames[s], s === subjSel)).join("")}
              ${others.length ? `<optgroup label="Other subjects">${others.map(s => opt(s, m.subjectNames[s], s === subjSel)).join("")}</optgroup>` : ""}
            </select>
          </label>
          <label class="feedback-field">Year group *
            <select name="year" required>
              <option value="">Choose…</option>
              ${m.years.map(y => opt(y, y, y === p?.year)).join("")}
            </select>
          </label>
        </div>
        <label class="feedback-field">Forms or sets <span class="muted">(leave empty for the whole year — e.g. 7A, 7C)</span>
          <input type="text" name="forms" maxlength="80" value="${v("forms")}">
        </label>
        <label class="feedback-field">Topic or unit *  <span class="muted">(as pupils know it — e.g. "Particles", "Kapitel 4: Meine Familie")</span>
          <input type="text" name="title" maxlength="120" required value="${v("title")}">
        </label>
      </fieldset>

      <fieldset class="teach-set"><legend>When</legend>
        <div class="teach-grid">
          <label class="feedback-field">Starts <input type="date" name="starts" value="${v("starts")}"></label>
          <label class="feedback-field">Ends <input type="date" name="ends" value="${v("ends")}"></label>
        </div>
        <div class="teach-grid">
          <label class="feedback-field">Assessment <span class="muted">(if any — e.g. "Checkpoint 3", "End of unit test")</span>
            <input type="text" name="assessName" maxlength="120" value="${v("assessName")}"></label>
          <label class="feedback-field">Its date <input type="date" name="assessDate" value="${v("assessDate")}"></label>
        </div>
      </fieldset>

      <fieldset class="teach-set"><legend>What pupils learn</legend>
        <label class="feedback-field">By the end, pupils should know or be able to… * <span class="muted">(one per line — your learning objectives or "I can" statements)</span>
          <textarea name="objectives" rows="6" maxlength="4000" required>${v("objectives")}</textarea>
        </label>
        <label class="feedback-field">Key words <span class="muted">(spellings, vocabulary, definitions you use)</span>
          <textarea name="keywords" rows="3" maxlength="2000">${v("keywords")}</textarea>
        </label>
        <label class="feedback-field">Common mistakes or misconceptions <span class="muted">(what you see pupils get wrong)</span>
          <textarea name="mistakes" rows="3" maxlength="2000">${v("mistakes")}</textarea>
        </label>
      </fieldset>

      <fieldset class="teach-set"><legend>Materials</legend>
        <label class="feedback-field">Links pupils may use <span class="muted">(one per line, https:// — e.g. BBC Bitesize pages you set)</span>
          <textarea name="links" rows="3" maxlength="3500" placeholder="https://www.bbc.co.uk/bitesize/…">${esc((p?.links || []).join("\n"))}</textarea>
        </label>
        <div class="feedback-field">Worksheets, revision lists, booklet pages <span class="muted">(photos or PDF — up to 8 at a time${p?.files?.length ? `; ${p.files.length} already sent` : ""})</span>
          <label class="btn" style="display:inline-block;margin-top:var(--sp-1);">Choose files
            <input type="file" name="files" accept="image/*,application/pdf" multiple class="visually-hidden">
          </label>
          <span class="muted" data-file-list></span>
        </div>
        <label class="feedback-field">Anything else <span class="muted">(how you'd like it practised, what to leave out, the textbook pages…)</span>
          <textarea name="notes" rows="3" maxlength="2000">${v("notes")}</textarea>
        </label>
      </fieldset>

      <fieldset class="teach-set teach-checks"><legend>Please confirm</legend>
        <label><input type="checkbox" name="permission"${p ? " checked" : ""}> These materials may be used to make practice for pupils at home.</label>
        <label><input type="checkbox" name="noPupilData"${p ? " checked" : ""}> There are no pupils' names, marks or personal details in what I'm sending.</label>
      </fieldset>

      <p style="margin-bottom:0;"><button class="primary" type="submit">${id ? "Save the changes" : "Send the plan"}</button>
        <span class="muted" data-msg role="status"></span></p>
    </form>`);

  const form = el.querySelector("[data-form]");
  const msg = el.querySelector("[data-msg]");
  const filesIn = form.querySelector("input[type=file]");
  filesIn.addEventListener("change", () => {
    el.querySelector("[data-file-list]").textContent = [...filesIn.files].map(f => f.name).join(", ");
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    const plan = {
      subject: form.elements.subject.value, year: form.elements.year.value, forms: form.elements.forms.value, title: form.elements.title.value,
      starts: form.elements.starts.value, ends: form.elements.ends.value, assessName: form.elements.assessName.value, assessDate: form.elements.assessDate.value,
      objectives: form.elements.objectives.value, keywords: form.elements.keywords.value, mistakes: form.elements.mistakes.value,
      links: form.elements.links.value.split(/\s+/).filter(Boolean), notes: form.elements.notes.value,
      permission: form.elements.permission.checked, noPupilData: form.elements.noPupilData.checked
    };
    btn.disabled = true;
    try {
      let files = [];
      if (filesIn.files.length) {
        if (filesIn.files.length > 8) throw new Error("Up to 8 files at a time — send the rest by changing the plan afterwards.");
        msg.textContent = "Getting the files ready…";
        const lim = await limits().catch(() => null);
        const budget = Math.min(parseSize(lim?.postMax) || 8e6, 16e6) * 0.8;
        files = await prepareFiles([...filesIn.files], budget);
      }
      msg.textContent = "Sending…";
      const saved = await teachAs("plan-save", { id: id || undefined, plan, files });
      location.hash = `#/teach/plan/${saved.id}`;
    } catch (err) {
      if (err.code === "signed_out") return failBox(el, err);
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
}

/* ---------- change password ---------- */

function renderPassword(el) {
  page(el, `
    <header class="notes-head">
      <a class="notes-back" href="#/teach">‹ Your plans</a>
      <h1 class="sd-title">Change password</h1>
      <p class="notes-summary">Your other devices will ask you to sign in again.</p>
    </header>
    <form class="card teach-form" data-form>
      <label class="feedback-field">Current password <input type="password" name="old" autocomplete="current-password" required></label>
      <label class="feedback-field">New password <span class="muted">(at least 10 characters)</span>
        <input type="password" name="pw" autocomplete="new-password" minlength="10" required></label>
      <label class="feedback-field">The same again <input type="password" name="pw2" autocomplete="new-password" minlength="10" required></label>
      <p style="margin-bottom:0;"><button class="primary" type="submit">Change it</button> <span class="muted" data-msg role="status"></span></p>
    </form>`);
  const form = el.querySelector("[data-form]");
  const msg = el.querySelector("[data-msg]");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.elements.pw.value !== form.elements.pw2.value) { msg.textContent = "The two new passwords aren't the same."; return; }
    try {
      const { token } = await teachAs("password", { old: form.elements.old.value, password: form.elements.pw.value });
      setTeacherSession({ ...teacherSession(), token });
      msg.textContent = "Changed.";
      form.reset();
    } catch (err) {
      /* a wrong current password isn't a sign-out */
      msg.textContent = err.message;
    }
  });
}
