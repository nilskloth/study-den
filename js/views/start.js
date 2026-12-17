/* Start screen: who is practising? (core/profiles.js)
   #/start              Oskar, Finn, Guest
   #/start/<finn|oskar> PIN, once per device (checked by api/track.php op family)
   #/start/guest        the guests saved on this device + New + "I've been here before"
   #/start/guest/new    first name + Year 6 or Year 7 + passcode → an account (api/kids.php)
   #/start/guest/login  name + passcode: the same child on another device
   #/start/guest/claim/<id>  a guest from before accounts sets a passcode (keeps their progress)
   #/start/year         the chosen child's years: "carry on" with the last used,
                        then Primary / Secondary school (only for children with more than one year)
   #/start/year/<stage> the years in that school (Year 7, Year 8)
   Each child has their own progress; the choice is remembered on this device. */

import { setProfile, getProfile, currentYear, setYear } from "../core/store.js";
import { FAMILY, GUEST_YEARS, familyOnDevice, addFamilyToDevice, guests, cleanName, yearsOf } from "../core/profiles.js";
import { checkName } from "../core/names.js";
import { track, saveBoardToken, join, login, codeNeeded } from "../core/kids.js";
import { esc } from "../core/utils.js";

const HOME = { year1: "#/year1", primary: "#/home", secondary: "#/secondary" };

const card = ({ href, name, line, subject, current, attrs = "", badge = "" }) => `
  <a class="level-card${current ? " current" : ""}" href="${href}"${subject ? ` data-subject="${subject}"` : ""} ${attrs}>
    <span class="level-card-band"></span>
    ${badge ? `<span class="level-av" aria-hidden="true">${esc(badge)}</span>` : ""}
    <span class="level-card-body">
      <strong>${esc(name)}</strong>
      <span>${esc(line)}</span>
    </span>
  </a>`;

/* After choosing a child: their years first if they have several, else home. */
const next = p => (yearsOf(p).length > 1 ? "#/start/year" : HOME[p.stage]);

/* Choose a child and go on. */
function go(id) {
  setProfile(id);
  location.hash = next(getProfile());
}

export function renderStart(el, params = []) {
  if (params[0] === "year") return renderYear(el, params[1]);
  if (params[0] === "guest") {
    if (params[1] === "new") return renderNewGuest(el);
    if (params[1] === "login") return renderLogin(el);
    const old = params[1] === "claim" && guests().find(g => g.id === params[2] && !g.account);
    return old ? renderClaim(el, old) : renderGuests(el);
  }
  const fam = FAMILY.find(p => p.id === params[0]);
  if (fam && !familyOnDevice(fam.id)) return renderPin(el, fam);

  const current = getProfile();
  el.innerHTML = `
    <div class="start">
      <p class="start-tag">Practice for school, a little every day</p>
      <h2>Who's practising?</h2>
      <p class="muted">Tap your name. To switch later, tap your picture at the top.</p>
      <div class="level-grid">
        ${FAMILY.map(p => card({
          href: familyOnDevice(p.id) ? next(p) : `#/start/${p.id}`, name: p.name, line: `${p.year} — ${p.sub}`,
          subject: p.subject, current: current?.id === p.id, attrs: familyOnDevice(p.id) ? `data-profile="${p.id}"` : "", badge: p.name[0]
        })).join("")}
        ${card({ href: "#/start/guest", name: "Someone else", line: current?.guest ? `Now: ${current.name}` : "Your own account — Year 6 or Year 7",
          current: !!current?.guest, badge: current?.guest ? current.name[0] : "+" })}
      </div>
      <p class="muted start-grownups"><a href="#/grown-ups">Grown-ups</a></p>
    </div>`;

  el.querySelectorAll("[data-profile]").forEach(a => {
    a.addEventListener("click", () => setProfile(a.dataset.profile));
  });
}

/* Finn or Oskar on a device they haven't used yet: their PIN, once. */
function renderPin(el, p) {
  el.innerHTML = `
    <div class="start start-narrow" data-subject="${p.subject}">
      <h2>Hi ${esc(p.name)}!</h2>
      <p class="muted">This is the first time on this device. Type your PIN — you only need it once here.</p>
      <form class="start-form" data-pin-form>
        <input class="start-input start-pin" data-pin type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8"
          autocomplete="off" aria-label="${esc(p.name)}'s PIN" placeholder="PIN">
        <button class="primary" type="submit">Go</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      <p class="muted start-back"><a href="#/start">‹ Not ${esc(p.name)}?</a></p>
    </div>`;

  const input = el.querySelector("[data-pin]");
  const msg = el.querySelector("[data-msg]");
  input.focus();
  el.querySelector("[data-pin-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const pin = input.value.trim();
    if (!/^\d{4,8}$/.test(pin)) { msg.textContent = "The PIN is the number you were given."; return; }
    msg.textContent = "Checking…";
    try {
      const { token } = await track("family", { child: p.id, pin });
      saveBoardToken(p.id, token);
      addFamilyToDevice(p.id);
      go(p.id);
    } catch (err) {
      msg.textContent = err.code === "bad_pin" ? "That's not the right PIN. Have another go." : err.message;
      input.value = "";
      input.focus();
    }
  });
}

/* The guests saved on this device, New, and "I've been here before". */
function renderGuests(el) {
  const current = getProfile();
  const years = Object.fromEntries(GUEST_YEARS.map(y => [y.year, y]));
  el.innerHTML = `
    <div class="start">
      <h2>Your account</h2>
      <p class="muted">Tap your name. New here? Make one with a passcode — then it works on any device.</p>
      <div class="level-grid">
        ${guests().map(g => g.account
          ? card({
            href: next(years[g.year] || GUEST_YEARS[1]), name: g.name, line: `${g.year} — ${years[g.year]?.sub || ""}`,
            subject: years[g.year]?.subject, current: current?.id === g.id, attrs: `data-guest="${g.id}"`, badge: g.name[0]
          })
          : card({
            href: `#/start/guest/claim/${g.id}`, name: g.name, line: `${g.year} — tap to set your passcode and keep your name`,
            subject: years[g.year]?.subject, current: current?.id === g.id, badge: g.name[0]
          })).join("")}
        <a class="level-card level-card-new" href="#/start/guest/new">
          <span class="level-card-band"></span><span class="level-av" aria-hidden="true">+</span>
          <span class="level-card-body"><strong>I'm new</strong><span>First time on Study Den</span></span>
        </a>
        <a class="level-card level-card-new" href="#/start/guest/login">
          <span class="level-card-band"></span><span class="level-av" aria-hidden="true">↩</span>
          <span class="level-card-body"><strong>I've been here before</strong><span>On another device? Type your name and passcode</span></span>
        </a>
      </div>
      <p class="muted start-grownups"><a href="#/start">‹ Back</a></p>
    </div>`;
  el.querySelectorAll("[data-guest]").forEach(a => a.addEventListener("click", () => setProfile(a.dataset.guest)));
}

const PASSCODE = (attr, label, hint = label) => `
  <input class="start-input start-pin" ${attr} type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8"
    autocomplete="off" aria-label="${label}" placeholder="${hint}">`;

const NOTE = `<p class="muted start-note">Your first name and your points show on the leaderboard to other children
  signed in to Study Den — nothing else. The grown-ups who run Study Den can see first names and how long people
  practise, never what you type. Forgot your passcode? Ask a grown-up to reset it.</p>`;

/* Check the passcode boxes; returns the passcode or "" (message shown). */
function passcodeFrom(el, msg) {
  const pin = el.querySelector("[data-pin]").value.trim();
  const again = el.querySelector("[data-pin2]").value.trim();
  if (!/^\d{4,8}$/.test(pin)) { msg.textContent = "Pick a passcode of 4 to 8 numbers."; return ""; }
  if (pin !== again) { msg.textContent = "The two passcodes don't match — type them again."; return ""; }
  return pin;
}

const takenMsg = name => `Someone already has the name ${name}. Add the first letter of your surname (e.g. ${name} B).`;

/* A new child: first name, year and passcode → an account. */
function renderNewGuest(el) {
  el.innerHTML = `
    <div class="start start-narrow">
      <h2>Welcome!</h2>
      <form class="start-form start-form-stack" data-new-form>
        <label class="start-label" for="guest-name">What's your name?</label>
        <input class="start-input" id="guest-name" data-name type="text" maxlength="24" autocomplete="name" autocapitalize="words" spellcheck="false">
        <span class="muted start-hint">Your first name, and your surname or its first letter if you like (Sam or Sam B). Two words at most.</span>
        <span class="start-label">Which year are you in?</span>
        <div class="start-years" role="radiogroup" aria-label="Year">
          ${GUEST_YEARS.map(y => `
            <label class="start-year" data-subject="${y.subject}">
              <input type="radio" name="guest-year" value="${y.year}">
              <span><strong>${esc(y.year)}</strong><span class="muted">${esc(y.sub)}</span></span>
            </label>`).join("")}
        </div>
        <span class="start-label">Make up a passcode (4 to 8 numbers) and remember it</span>
        ${PASSCODE("data-pin", "Passcode")}
        ${PASSCODE("data-pin2", "Passcode again", "Again")}
        <div class="start-field" data-code-box hidden>
          <label class="start-label" for="join-code">School code</label>
          <input class="start-input" id="join-code" data-code type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. OWL-123">
          <span class="muted start-hint">Ask a grown-up or your teacher for it.</span>
        </div>
        <button class="primary" type="submit">Start</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      ${NOTE}
      <p class="muted start-back"><a href="#/start/guest">‹ Back</a></p>
    </div>`;
  codeNeeded().then(need => { const b = el.querySelector("[data-code-box]"); if (b) b.hidden = !need; });

  const name = el.querySelector("[data-name]");
  const msg = el.querySelector("[data-msg]");
  name.focus();
  el.querySelector("[data-new-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const checked = checkName(name.value);
    const clean = checked.name;
    const year = el.querySelector('input[name="guest-year"]:checked')?.value;
    if (!clean) { msg.textContent = checked.error; name.focus(); return; }
    name.value = clean;
    if (FAMILY.some(p => p.name.toLowerCase() === clean.toLowerCase())) { msg.textContent = takenMsg(clean); return; }
    if (!year) { msg.textContent = "Which year are you in?"; return; }
    const pin = passcodeFrom(el, msg);
    if (!pin) return;
    msg.textContent = "Saving…";
    try {
      go((await join(clean, year, pin, "", el.querySelector("[data-code]").value.trim())).id);
    } catch (err) {
      msg.textContent = err.code === "name_taken" ? takenMsg(clean) : err.message;
    }
  });
}

/* The same child on another device: name + passcode. */
function renderLogin(el) {
  el.innerHTML = `
    <div class="start start-narrow">
      <h2>Welcome back!</h2>
      <form class="start-form start-form-stack" data-login-form>
        <label class="start-label" for="login-name">Your name on Study Den</label>
        <input class="start-input" id="login-name" data-name type="text" maxlength="24" autocomplete="username" autocapitalize="words" spellcheck="false">
        <span class="start-label">Your passcode</span>
        ${PASSCODE("data-pin", "Passcode")}
        <button class="primary" type="submit">Go</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      <p class="muted start-note">Your points follow you to this device. What you've practised (which words you know)
        stays on the device you used before.</p>
      <p class="muted start-back"><a href="#/start/guest">‹ Back</a></p>
    </div>`;
  const name = el.querySelector("[data-name]");
  const pinEl = el.querySelector("[data-pin]");
  const msg = el.querySelector("[data-msg]");
  name.focus();
  el.querySelector("[data-login-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const clean = cleanName(name.value);
    const pin = pinEl.value.trim();
    if (!clean) { msg.textContent = "Type your name the way you made it."; name.focus(); return; }
    if (!/^\d{4,8}$/.test(pin)) { msg.textContent = "Your passcode is 4 to 8 numbers."; pinEl.focus(); return; }
    msg.textContent = "Checking…";
    try {
      go((await login(clean, pin)).id);
    } catch (err) {
      msg.textContent = err.code === "bad_pin" ? "That's not the right passcode. Have another go."
        : err.code === "no_name" ? `Nobody called ${clean} yet — check the spelling, or go back and tap New.` : err.message;
      pinEl.value = "";
    }
  });
}

/* A guest from before accounts: set a passcode to keep the name (and progress on this device). */
function renderClaim(el, g) {
  el.innerHTML = `
    <div class="start start-narrow">
      <h2>Hi ${esc(g.name)}!</h2>
      <p class="muted">Study Den has a leaderboard now. Make up a passcode to keep your name — then you can use it on
        any device, and everything you've practised here stays.</p>
      <form class="start-form start-form-stack" data-claim-form>
        <label class="start-label" for="claim-name">Your name</label>
        <input class="start-input" id="claim-name" data-name type="text" maxlength="24" value="${esc(g.name)}" autocapitalize="words" spellcheck="false">
        <span class="muted start-hint">Your first name, and your surname or its first letter if you like. Two words at most.</span>
        <span class="start-label">Make up a passcode (4 to 8 numbers) and remember it</span>
        ${PASSCODE("data-pin", "Passcode")}
        ${PASSCODE("data-pin2", "Passcode again", "Again")}
        <div class="start-field" data-code-box hidden>
          <label class="start-label" for="join-code">School code</label>
          <input class="start-input" id="join-code" data-code type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. OWL-123">
          <span class="muted start-hint">Ask a grown-up or your teacher for it.</span>
        </div>
        <button class="primary" type="submit">Keep my name</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      ${NOTE}
      <p class="muted start-back"><a href="#/start/guest">‹ Back</a></p>
    </div>`;
  codeNeeded().then(need => { const b = el.querySelector("[data-code-box]"); if (b) b.hidden = !need; });
  const name = el.querySelector("[data-name]");
  const msg = el.querySelector("[data-msg]");
  el.querySelector("[data-pin]").focus();
  el.querySelector("[data-claim-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const checked = checkName(name.value);
    const clean = checked.name;
    if (!clean) { msg.textContent = checked.error; name.focus(); return; }
    name.value = clean;
    if (FAMILY.some(p => p.name.toLowerCase() === clean.toLowerCase())) { msg.textContent = takenMsg(clean); name.focus(); return; }
    const pin = passcodeFrom(el, msg);
    if (!pin) return;
    msg.textContent = "Saving…";
    try {
      go((await join(clean, g.year, pin, g.id, el.querySelector("[data-code]").value.trim())).id);
    } catch (err) {
      if (err.code === "name_taken") { msg.textContent = takenMsg(clean); name.focus(); name.select(); } else msg.textContent = err.message;
    }
  });
}

/* Which year? "Carry on" with the last one used, then the schools
   (primary, secondary); a school with several years opens a second
   step (#/start/year/<stage>), one with a single year goes straight in.
   All years in one school (every child today): the other years, directly. */
const SCHOOL = {
  year1: "Primary school", primary: "Primary school", secondary: "Secondary school"
};

function renderYear(el, stage) {
  const p = getProfile();
  if (!p) { location.replace("#/start"); return; }
  const ys = yearsOf(p);
  const last = ys.find(y => y.year === currentYear()) || ys[0];
  const subjectOf = y => (y.stage === "primary" ? "reading" : p.subject);
  const yearCard = (y, carry) => card({
    href: HOME[y.stage], name: carry ? `${y.year} — carry on` : y.year,
    line: carry ? `${SCHOOL[y.stage]} · ${y.sub}` : y.sub,
    subject: subjectOf(y), current: carry, attrs: `data-year="${esc(y.year)}"`
  });
  const stages = [...new Set(ys.map(y => y.stage))];
  const inStage = st => ys.filter(y => y.stage === st);
  const back = `<p class="muted start-grownups"><a href="#/start">‹ Not ${esc(p.name)}?</a></p>`;

  if (stage && stages.includes(stage)) {
    /* step 2: the years in one school, the last used marked */
    el.innerHTML = `
      <div class="start">
        <h2>${esc(SCHOOL[stage])}</h2>
        <p class="muted">Which year?</p>
        <div class="level-grid">${inStage(stage).map(y => yearCard(y, false).replace('class="level-card"', `class="level-card${y === last ? " current" : ""}"`)).join("")}</div>
        <p class="muted start-grownups"><a href="#/start/year">‹ Back</a></p>
      </div>`;
  } else {
    el.innerHTML = `
      <div class="start">
        <h2>Hi ${esc(p.name)}!</h2>
        <p class="muted">Carry on where you were, or pick another year.</p>
        <div class="level-grid">${yearCard(last, true)}</div>
        <p class="start-label start-years-head">Or choose</p>
        <div class="level-grid">
          ${stages.length === 1 ? ys.filter(y => y !== last).map(y => yearCard(y, false)).join("") : stages.map(st => {
            const list = inStage(st);
            return list.length === 1
              ? card({ href: HOME[st], name: SCHOOL[st], line: `${list[0].year} — ${list[0].sub}`, subject: subjectOf(list[0]), attrs: `data-year="${esc(list[0].year)}"` })
              : card({ href: `#/start/year/${st}`, name: SCHOOL[st], line: list.map(y => y.year).join(" or "), subject: subjectOf(list[0]) });
          }).join("")}
        </div>
        ${back}
      </div>`;
  }
  el.querySelectorAll("[data-year]").forEach(a => a.addEventListener("click", () => setYear(a.dataset.year)));
}
