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

export async function renderKidsAdmin(el) {
  const password = grownUpsPassword();
  el.innerHTML = `<div class="card"><p class="muted">Loading the accounts…</p></div>`;
  let kids;
  try {
    ({ kids } = await track("kid-list", { password }));
  } catch (err) {
    el.innerHTML = `<div class="card"><p>The accounts couldn't load.</p><p class="muted">${esc(err.message)}</p></div>`;
    return;
  }
  el.innerHTML = `
    <div class="run-bar"><h2>Kids' accounts</h2><a class="btn quiet" href="#/grown-ups">Back</a></div>
    <div class="card">
      <p class="muted" style="margin-top:0;">Names are a first name plus a surname or its initial, or an alias — two words at most, letters only,
        no rude words. Older names that break the rules are marked: Rename keeps the child's progress and points.</p>
      <p class="muted" style="margin-top:0;">Children who joined with a first name and a passcode. Finn and Oskar use their PINs
        (php tools/set-family-pin.php) and aren't listed. A new passcode signs the child out of the leaderboard on their other
        devices until they type it there; their practice on each device stays.</p>
      ${kids.length ? `
        <table class="board-table">
          <thead><tr><th>Name</th><th>Year</th><th>Joined</th><th></th></tr></thead>
          <tbody>
            ${kids.map(k => `
              <tr data-id="${esc(k.id)}">
                <td>${esc(k.name)}${k.locked ? ` <span class="muted">· locked (wrong passcodes)</span>` : ""}${k.nameProblem ? ` <span style="color:var(--wrong);">· ${k.nameProblem === "capitals" ? "capitals" : "name breaks the rules"}</span>` : ""}</td>
                <td>${esc(k.year)}</td>
                <td>${k.created ? esc(new Date(k.created).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })) : ""}</td>
                <td class="num">
                  <button type="button" class="btn quiet" data-rename>Rename…</button>
                  <button type="button" class="btn quiet" data-reset>New passcode…</button>
                  <button type="button" class="btn quiet" data-remove style="color:var(--wrong);">Remove…</button>
                </td>
              </tr>
              <tr data-rename-for="${esc(k.id)}" hidden><td colspan="4">
                <form class="start-form" data-rename-form>
                  <input class="start-input" data-newname type="text" maxlength="24" value="${esc(k.name)}" aria-label="New name for ${esc(k.name)}">
                  <button class="primary" type="submit">Save</button>
                  <span class="muted" data-msg role="status">${k.nameProblem && k.nameProblem !== "capitals" ? esc(k.nameProblem) : ""}</span>
                </form>
              </td></tr>
              <tr data-form-for="${esc(k.id)}" hidden><td colspan="4">
                <form class="start-form" data-reset-form>
                  <input class="start-input start-pin" data-pin type="text" inputmode="numeric" pattern="[0-9]*" maxlength="8"
                    autocomplete="off" aria-label="New passcode for ${esc(k.name)}" placeholder="New passcode">
                  <button class="primary" type="submit">Save</button>
                  <span class="muted" data-msg role="status"></span>
                </form>
              </td></tr>`).join("")}
          </tbody>
        </table>
        <p style="margin-top:var(--sp-4);display:flex;gap:var(--sp-2);flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn quiet" data-remove-all style="color:var(--wrong);">Remove all ${kids.length} accounts…</button>
          <span class="muted" data-all-msg role="status"></span>
        </p>` : `<p class="muted">Nobody has joined yet.</p>`}
    </div>`;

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

  el.querySelectorAll("tr[data-id]").forEach(row => {
    const id = row.dataset.id;
    const name = kids.find(k => k.id === id).name;
    const formRow = el.querySelector(`tr[data-form-for="${id}"]`);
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
    const renameRow = el.querySelector(`tr[data-rename-for="${id}"]`);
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
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = `Really remove ${name}?`; return; }
      b.disabled = true;
      try {
        await track("kid-remove", { password, id });
        renderKidsAdmin(el);
      } catch (err) { b.textContent = err.message; }
    });
  });
}
