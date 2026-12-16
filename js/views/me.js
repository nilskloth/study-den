/* =========================================================
   The child's profile (#/me) — behind the avatar on every page.
     #/me            avatar, name, year; switch year or child,
                     messages / Tell us, change passcode, Grown-ups
     #/me/avatar     pick an animal and a colour (kept on this device)
     #/me/passcode   change your own passcode (accounts; old one first)
   Names are changed by a grown-up only (the name rules hold).
   ========================================================= */

import { getStore, getProfile, saveStore, currentYear } from "../core/store.js";
import { yearsOf, markSetup } from "../core/profiles.js";
import { esc } from "../core/utils.js";
import { avatarHtml, avatarOf, initials, ANIMALS, COLOURS } from "../core/avatar.js";
import { boardToken, track } from "../core/kids.js";
import { changePasscode } from "../core/kids.js";
import { unreadCount } from "../core/tickets.js";

export function renderMe(el, params = []) {
  const p = getProfile();
  if (params[0] === "avatar") return renderAvatar(el, p);
  if (params[0] === "passcode") return renderPasscode(el, p);
  if (params[0] === "setup") return renderSetup(el, p);
  const many = yearsOf(p).length > 1;
  const unread = unreadCount(p.id);
  const row = (href, title, sub = "") => `<li><a class="sd-row" href="${href}"><span class="sd-row-main"><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ""}</span><span class="sd-chev" aria-hidden="true">›</span></a></li>`;
  el.innerHTML = `
    <section class="sd-page sd-narrow">
      <header class="sd-me">
        <a href="#/me/avatar" class="sd-me-avatar" title="Change your picture">${avatarHtml(p, 88)}<span>Change</span></a>
        <h1 class="sd-title">${esc(p.name)}</h1>
        <p class="muted" data-where>${esc(currentYear() || p.year)}</p>
      </header>
      <p class="sd-wait" data-wait hidden>A grown-up still has to check your name — until then you're not on the League for others to see. Practise as normal: your points count.</p>
      <ul class="sd-list">
        ${many ? row("#/start/year", "Switch year", esc(yearsOf(p).map(y => y.year).join(" · "))) : ""}
        ${row("#/feedback", `My messages${unread ? ` <span class="nav-dot" aria-label="new reply">●</span>` : ""}`, "Replies from a grown-up, and telling us about a problem, an idea or a school sheet")}
        ${p.account ? row("#/me/passcode", "Change my passcode") : ""}
        ${row("#/board", "League", "This week's leaderboard for your year")}
        ${row("#/start", `Not ${esc(p.name.split(" ")[0])}? Switch`)}
        ${row("#/grown-ups", "Grown-ups", "Needs the grown-ups' password")}
      </ul>
      ${p.family ? `<p class="muted sd-note">Your PIN is changed by a grown-up.</p>` : ""}
    </section>`;
  /* your form and school — only you see this (asked with your own sign-in; never on the leaderboard) */
  const tok = boardToken(p.id);
  if (tok) track("my-class", { child: p.id, token: tok }).then(d => {
    const a = d.account;
    const where = (d.classes || []).map(c => [c.name, c.school].filter(Boolean).join(" · ")).join(", ")
      || (a?.form || a?.school ? [a.form, a.school].filter(Boolean).join(" · ") : "");
    const line = el.querySelector("[data-where]");
    if (where && line) line.textContent = where;
    const wait = el.querySelector("[data-wait]");
    if (wait && a && !a.approved) wait.hidden = false;
  }).catch(() => {});
}

/* One-time setup for a kids' account: check the name, pick school and form (from the server's list for
   their year). Shown after joining, and once to accounts made before this. Locked once a grown-up approves. */
function renderSetup(el, p) {
  if (!p.account) { location.replace("#/me"); return; }
  el.innerHTML = `
    <section class="sd-page sd-narrow">
      <p class="sd-eyebrow">One quick thing</p>
      <h1 class="sd-title">Set up your profile</h1>
      <p class="muted" data-msg>Loading…</p>
    </section>`;
  const tok = boardToken(p.id);
  const msgOf = () => el.querySelector("[data-msg]");
  if (!tok) { msgOf().textContent = "You're signed out on this device — sign in again from the start screen."; return; }
  track("my-class", { child: p.id, token: tok }).then(d => {
    const a = d.account || { options: {} };
    const schools = Object.keys(a.options || {});
    el.querySelector(".sd-page").innerHTML = `
      <p class="sd-eyebrow">One quick thing</p>
      <h1 class="sd-title">Set up your profile</h1>
      <form class="start-form start-form-stack" data-form>
        <span class="start-label">Your name</span>
        <p class="sd-check"><strong>${esc(p.name)}</strong> · ${esc(p.year)}<br><small class="muted">Not right? A grown-up can change it.</small></p>
        <label class="start-label" for="setup-school">Your school</label>
        <select class="start-input" id="setup-school" data-school>
          ${schools.map(s => `<option${s === a.school ? " selected" : ""}>${esc(s)}</option>`).join("")}
          <option value=""${a.setup && !a.school ? " selected" : ""}>Another school</option>
        </select>
        <div class="start-field" data-form-box>
          <label class="start-label" for="setup-form">Your form</label>
          <select class="start-input" id="setup-form" data-formsel></select>
        </div>
        <button class="primary" type="submit">Save</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      <p class="muted sd-note">Only you see your school and form — never other children, not even on the League.
        A grown-up checks new names before they show on the League.</p>`;
    const school = el.querySelector("[data-school]"), formSel = el.querySelector("[data-formsel]");
    const fill = () => {
      const forms = a.options[school.value] || [];
      el.querySelector("[data-form-box]").hidden = !school.value;
      formSel.innerHTML = forms.map(f => `<option${f === a.form ? " selected" : ""}>${esc(f)}</option>`).join("") + `<option value="">I'm not sure</option>`;
    };
    school.addEventListener("change", fill);
    fill();
    if (a.approved && a.setup) { school.disabled = formSel.disabled = true; msgOf().textContent = "A grown-up has checked this — ask them if it needs changing."; }
    el.querySelector("[data-form]").addEventListener("submit", async e => {
      e.preventDefault();
      msgOf().textContent = "Saving…";
      try {
        await track("kid-profile", { child: p.id, token: tok, school: school.value, form: school.value ? formSel.value : "" });
        markSetup(p.id);
        location.replace("#/today");
      } catch (err) {
        if (err.code === "approved") { markSetup(p.id); location.replace("#/me"); return; }
        msgOf().textContent = err.message;
      }
    });
  }).catch(err => {
    msgOf().textContent = err.code === "signed_out" ? "You're signed out on this device — sign in again from the start screen." : err.message;
  });
}

function renderAvatar(el, p) {
  let { a, c } = avatarOf(p);
  const draw = () => {
    el.innerHTML = `
      <section class="sd-page sd-narrow">
        <p><a href="#/me">‹ Back</a></p>
        <h1 class="sd-title">Your picture</h1>
        <div class="sd-me-preview">${avatarHtml(p, 96, { a, c })}</div>
        <h2 class="sd-h2">Animal</h2>
        <div class="sd-pick" role="radiogroup" aria-label="Animal">
          <button type="button" class="sd-pick-btn${a ? "" : " on"}" data-a="" aria-label="Just my initials">${esc(initials(p.name))}</button>
          ${ANIMALS.map(x => `<button type="button" class="sd-pick-btn${x === a ? " on" : ""}" data-a="${x}">${x}</button>`).join("")}
        </div>
        <h2 class="sd-h2">Colour</h2>
        <div class="sd-pick" role="radiogroup" aria-label="Colour">
          ${COLOURS.map(x => `<button type="button" class="sd-pick-btn sd-swatch${x === c ? " on" : ""}" data-c="${x}" style="--av:${x}" aria-label="colour"></button>`).join("")}
        </div>
        <p><button type="button" class="primary" data-save>Save</button></p>
      </section>`;
    el.querySelectorAll("[data-a]").forEach(b => b.addEventListener("click", () => { a = b.dataset.a; draw(); }));
    el.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { c = b.dataset.c; draw(); }));
    el.querySelector("[data-save]").addEventListener("click", () => {
      getStore().settings.avatar = { a, c };
      saveStore();
      window.dispatchEvent(new Event("avatar-changed"));
      location.hash = "#/me";
    });
  };
  draw();
}

function renderPasscode(el, p) {
  if (!p.account) { location.replace("#/me"); return; }
  const field = (attr, label) => `<label class="start-label">${label}
    <input class="start-input start-pin" ${attr} type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off"></label>`;
  el.innerHTML = `
    <section class="sd-page sd-narrow">
      <p><a href="#/me">‹ Back</a></p>
      <h1 class="sd-title">Change your passcode</h1>
      <form class="start-form start-form-stack" data-form>
        ${field("data-old", "Your passcode now")}
        ${field("data-new", "New passcode (4 to 8 numbers)")}
        ${field("data-new2", "New passcode again")}
        <button class="primary" type="submit">Change it</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      <p class="muted sd-note">On your other devices you'll type the new passcode once. Forgotten it? Ask a grown-up.</p>
    </section>`;
  const $ = s => el.querySelector(s), msg = $("[data-msg]");
  $("[data-old]").focus();
  $("[data-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const old = $("[data-old]").value.trim(), n1 = $("[data-new]").value.trim(), n2 = $("[data-new2]").value.trim();
    if (!/^\d{4,8}$/.test(old)) { msg.textContent = "Type your passcode now first."; return; }
    if (!/^\d{4,8}$/.test(n1)) { msg.textContent = "The new passcode is 4 to 8 numbers."; return; }
    if (n1 !== n2) { msg.textContent = "The two new passcodes aren't the same."; $("[data-new2]").value = ""; return; }
    if (n1 === old) { msg.textContent = "That's the same as now — pick a different one."; return; }
    msg.textContent = "Saving…";
    try {
      await changePasscode(p.id, old, n1);
      el.querySelector("[data-form]").remove();
      msg.textContent = "Done — your new passcode works from now on.";
    } catch (err) {
      msg.textContent = err.code === "bad_pin" ? "Your passcode now isn't right. Have another go." : err.message;
      $("[data-old]").value = "";
    }
  });
}
