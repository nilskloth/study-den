/* =========================================================
   Grown-ups → Kids' accounts (#/grown-ups/kids): everyone who
   joined with a name + passcode (api/kids.php). A grown-up can
   set a new passcode (the child then signs in again on their
   other devices to see the leaderboard) or remove an account
   (their name comes off the leaderboard; activity records stay).
   Uses the upload password typed at the Grown-ups lock.
   ========================================================= */

import { grownUpsPassword } from "../core/grownups-lock.js";
import { track } from "../core/kids.js";
import { esc } from "../core/utils.js";
import { checkName } from "../core/names.js";

/* "today 14:05", "yesterday", "3 days ago", "12 Nov" */
function when(iso) {
  if (!iso) return "";
  const d = new Date(iso), now = new Date();
  const days = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (days <= 0) return `today ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export async function renderKidsAdmin(el) {
  const password = grownUpsPassword();
  el.innerHTML = `<div class="card"><p class="muted">Loading the accounts…</p></div>`;
  let kids, joinCode;
  try {
    ({ kids, joinCode } = await track("kid-list", { password }));
  } catch (err) {
    el.innerHTML = `<div class="card"><p>The accounts couldn't load.</p><p class="muted">${esc(err.message)}</p></div>`;
    return;
  }
  el.innerHTML = `
    <div class="run-bar"><h2>Kids' accounts</h2><a class="btn quiet" href="#/grown-ups">Back</a></div>
    <div class="card" style="margin-bottom:var(--sp-4);">
      <h3 style="margin-top:0;">School code</h3>
      <p class="muted" style="margin-top:0;">New children need this code to make an account — give it out to the real class (e.g. the class
        WhatsApp group). Change it if it gets around; accounts already made keep working.</p>
      <p style="font-size:var(--fs-4);margin:var(--sp-2) 0;" data-code-now>${joinCode ? `<strong>${esc(joinCode)}</strong>` : `<span style="color:var(--wrong);">No code — anyone can join</span>`}</p>
      <p style="display:flex;gap:var(--sp-2);flex-wrap:wrap;align-items:center;margin:0;">
        <button type="button" class="primary" data-code-new>${joinCode ? "Make a new code" : "Make a code"}</button>
        ${joinCode ? `<button type="button" class="btn quiet" data-code-off>Turn the code off</button>` : ""}
        <span class="muted" data-code-msg role="status"></span>
      </p>
    </div>
    <div class="card">
      <p style="margin-top:0;"><strong>Check new names:</strong> a child shows on other children's League only after you approve them.
        Approving also puts them in the form they picked (Grown-ups → Classes), so they get its class sheets.</p>
      <p class="muted" style="margin-top:0;">Names are a first name plus a surname or its initial, or an alias — two words at most, letters only,
        no rude words. Older names that break the rules are marked: Rename keeps the child's progress and points.</p>
      <p class="muted" style="margin-top:0;">Children who joined with a first name and a passcode. Finn and Oskar use their PINs
        (php tools/set-family-pin.php) and aren't listed. A new passcode signs the child out of the leaderboard on their other
        devices until they type it there; their practice on each device stays.</p>
      ${kids.length ? `
        <div class="kid-list">
          ${kids.map(k => `
            <div class="kid-card${k.approved ? "" : " kid-waiting"}" data-id="${esc(k.id)}">
              <div class="kid-head">
                <strong class="kid-name">${esc(k.name)}</strong>
                ${k.approved ? `<span class="kid-tag kid-ok">✓ approved</span>` : `<span class="kid-tag kid-wait">waiting</span>`}
                ${k.locked ? `<span class="kid-tag">locked (wrong passcodes)</span>` : ""}
                ${k.nameProblem ? `<span class="kid-tag kid-bad">${k.nameProblem === "capitals" ? "capitals" : "name breaks the rules"}</span>` : ""}
              </div>
              <p class="kid-meta">
                <span>${esc(k.year)}</span>
                <span>${k.setup ? esc([k.form || "form not sure", k.school || "another school"].join(" · ")) : "not set up yet"}</span>
                <span>joined ${k.created ? esc(new Date(k.created).toLocaleDateString("en-GB", { day: "numeric", month: "short" })) : "?"}</span>
                <span>active ${when(k.lastActive) || "never"}${k.lastLogin ? ` · signed in ${when(k.lastLogin)}` : ""}</span>
              </p>
              <div class="kid-actions">
                ${k.approved ? `<button type="button" class="btn quiet" data-unapprove>Hide from League</button>`
                  : `<button type="button" class="primary" data-approve>Approve</button>`}
                <button type="button" class="btn quiet" data-rename>Rename…</button>
                <button type="button" class="btn quiet" data-reset>New passcode…</button>
                <button type="button" class="btn quiet kid-remove" data-remove>Remove…</button>
              </div>
              <div data-rename-for="${esc(k.id)}" hidden>
                <form class="start-form kid-form" data-rename-form>
                  <input class="start-input" data-newname type="text" maxlength="24" value="${esc(k.name)}" aria-label="New name for ${esc(k.name)}">
                  <button class="primary" type="submit">Save</button>
                  <span class="muted" data-msg role="status">${k.nameProblem && k.nameProblem !== "capitals" ? esc(k.nameProblem) : ""}</span>
                </form>
              </div>
              <div data-form-for="${esc(k.id)}" hidden>
                <form class="start-form kid-form" data-reset-form>
                  <input class="start-input start-pin" data-pin type="text" inputmode="numeric" pattern="[0-9]*" maxlength="8"
                    autocomplete="off" aria-label="New passcode for ${esc(k.name)}" placeholder="New passcode">
                  <button class="primary" type="submit">Save</button>
                  <span class="muted" data-msg role="status"></span>
                </form>
              </div>
            </div>`).join("")}
        </div>
        <p style="margin-top:var(--sp-4);display:flex;gap:var(--sp-2);flex-wrap:wrap;align-items:center;">
          ${kids.some(k => !k.approved) ? `<button type="button" class="btn" data-approve-all>Approve all ${kids.filter(k => !k.approved).length} waiting</button>` : ""}
          <button type="button" class="btn quiet" data-remove-all style="color:var(--wrong);">Remove all ${kids.length} accounts…</button>
          <span class="muted" data-all-msg role="status"></span>
        </p>` : `<p class="muted">Nobody has joined yet.</p>`}
    </div>`;

  const codeMsg = el.querySelector("[data-code-msg]");
  const setCode = async payload => {
    codeMsg.textContent = "Saving…";
    try { await track("join-code", { password, ...payload }); renderKidsAdmin(el); }
    catch (err) { codeMsg.textContent = err.message; }
  };
  el.querySelector("[data-code-new]").addEventListener("click", () => setCode({ action: "new" }));
  el.querySelector("[data-code-off]")?.addEventListener("click", () => setCode({ code: "" }));
  const approve = async (ids, approved, msgEl) => {
    if (msgEl) msgEl.textContent = "Saving…";
    try { await track("kid-approve", { password, ids, approved }); renderKidsAdmin(el); }
    catch (err) { if (msgEl) msgEl.textContent = err.message; }
  };
  el.querySelector("[data-approve-all]")?.addEventListener("click", () =>
    approve(kids.filter(k => !k.approved).map(k => k.id), true, el.querySelector("[data-all-msg]")));
  el.querySelectorAll("[data-approve], [data-unapprove]").forEach(b => b.addEventListener("click", () =>
    approve([b.closest("[data-id]").dataset.id], b.hasAttribute("data-approve"), el.querySelector("[data-all-msg]"))));

  el.querySelector("[data-remove-all]")?.addEventListener("click", async e => {
    const b = e.currentTarget, m = el.querySelector("[data-all-msg]");
    if (b.dataset.sure !== "1") {
      b.dataset.sure = "1";
      b.textContent = `Yes — remove all ${kids.length} (Finn and Oskar stay)`;
      m.textContent = "Their names leave the leaderboard and their learning history is deleted from the server; anyone coming back joins again. A copy of the list is kept on the server.";
      return;
    }
    b.disabled = true;
    try {
      const r = await track("kid-remove-all", { password, confirm: "remove all" });
      m.textContent = `Removed ${r.removed}.`;
      setTimeout(() => renderKidsAdmin(el), 1200);
    } catch (err) { b.disabled = false; m.textContent = err.message; }
  });

  el.querySelectorAll(".kid-card[data-id]").forEach(row => {
    const id = row.dataset.id;
    const name = kids.find(k => k.id === id).name;
    const formRow = el.querySelector(`[data-form-for="${id}"]`);
    row.querySelector("[data-reset]").addEventListener("click", () => {
      formRow.hidden = !formRow.hidden;
      if (!formRow.hidden) formRow.querySelector("[data-pin]").focus();
    });
    formRow.querySelector("[data-reset-form]").addEventListener("submit", async e => {
      e.preventDefault();
      const pin = formRow.querySelector("[data-pin]").value.trim();
      const msg = formRow.querySelector("[data-msg]");
      if (!/^\d{4,8}$/.test(pin)) { msg.textContent = "4 to 8 numbers."; return; }
      msg.textContent = "Saving…";
      try {
        await track("kid-reset", { password, id, pin });
        msg.textContent = `Saved — tell ${name} the new passcode.`;
        formRow.querySelector("[data-pin]").value = "";
      } catch (err) { msg.textContent = err.message; }
    });
    const renameRow = el.querySelector(`[data-rename-for="${id}"]`);
    row.querySelector("[data-rename]").addEventListener("click", () => {
      renameRow.hidden = !renameRow.hidden;
      if (!renameRow.hidden) renameRow.querySelector("[data-newname]").focus();
    });
    renameRow.querySelector("[data-rename-form]").addEventListener("submit", async e => {
      e.preventDefault();
      const m = renameRow.querySelector("[data-msg]");
      const checked = checkName(renameRow.querySelector("[data-newname]").value);
      if (!checked.name) { m.textContent = checked.error; return; }
      m.textContent = "Saving…";
      try { await track("kid-rename", { password, id, name: checked.name }); renderKidsAdmin(el); }
      catch (err) { m.textContent = err.message; }
    });
    row.querySelector("[data-remove]").addEventListener("click", async e => {
      const b = e.currentTarget;
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.classList.add("kid-sure"); b.textContent = `Yes, remove ${name}`; return; }
      b.disabled = true;
      try {
        await track("kid-remove", { password, id });
        renderKidsAdmin(el);
      } catch (err) { b.textContent = err.message; }
    });
  });
}
