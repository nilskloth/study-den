/* =========================================================
   The child's profile (#/me) — behind the avatar on every page.
     #/me            avatar, name, year; switch year or child,
                     messages / Tell us, change passcode, Grown-ups
     #/me/avatar     pick an animal and a colour (kept on this device)
     #/me/passcode   change your own passcode (accounts; old one first)
   Names are changed by a grown-up only (the name rules hold).
   ========================================================= */

import { getStore, getProfile, saveStore, currentYear } from "../core/store.js";
import { yearsOf } from "../core/profiles.js";
import { esc } from "../core/utils.js";
import { avatarHtml, avatarOf, initials, ANIMALS, COLOURS } from "../core/avatar.js";
import { boardToken, track } from "../core/kids.js";
import { changePasscode } from "../core/kids.js";
import { unreadCount } from "../core/tickets.js";

export function renderMe(el, params = []) {
  const p = getProfile();
  if (params[0] === "avatar") return renderAvatar(el, p);
  if (params[0] === "passcode") return renderPasscode(el, p);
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
    const where = (d.classes || []).map(c => [c.name, c.school].filter(Boolean).join(" · ")).join(", ");
    const line = el.querySelector("[data-where]");
    if (where && line) line.textContent = where;
  }).catch(() => {});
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
