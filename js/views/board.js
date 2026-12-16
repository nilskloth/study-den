/* =========================================================
   Leaderboard (#/board[/<week|all>[/<area>]]): the active child's
   year league, per subject and overall, this week (from Monday)
   or all time. Only signed-in children see it (board token from
   their passcode, or Finn/Oskar's PIN). Worked out on the server
   from the usage monitor (api/kids.php): points = marks on questions
   new that day, none for "I was right" (the tally's third value,
   core/activity.js pointsFor; at most 100 a day per subject) + 10
   for each day with at least 10 answers in a subject. Time and %
   right are shown beside.
   ========================================================= */

import { getProfile } from "../core/store.js";
import { AREAS } from "../core/activity.js";
import { fetchBoard, boardToken, forgetBoardToken, loginId, track, saveBoardToken } from "../core/kids.js";
import { esc } from "../core/utils.js";
import { seg } from "./secondary/vocab.js";

const PERIODS = { week: "This week", all: "All time" };

const time = secs => {
  const m = Math.round(secs / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
};
const pct = r => (r.answered ? `${Math.round((r.right / r.answered) * 100)}%` : "–");
const medal = i => ["🥇", "🥈", "🥉"][i] || `${i + 1}`;

export async function renderBoard(el, params = []) {
  const p = getProfile();
  el.dataset.subject = p?.subject || "";
  if (!p) { location.replace("#/start"); return; }
  if (p.guest && !p.account) return renderClaimFirst(el, p);
  if (!boardToken(p.id)) return renderSignIn(el, p, params);

  el.innerHTML = `<div class="card"><p class="muted">Getting the leaderboard…</p></div>`;
  let data;
  try {
    data = await fetchBoard();
  } catch (err) {
    if (err.code === "signed_out") { forgetBoardToken(p.id); return renderSignIn(el, p, params); }
    el.innerHTML = `<div class="card"><p>The leaderboard couldn't load.</p><p class="muted">${esc(err.message)}</p></div>`;
    return;
  }
  draw(el, p, data, PERIODS[params[0]] ? params[0] : "week", params[1] || "all");
}

function draw(el, p, data, period, area) {
  const league = data.league || {};
  const areas = [...new Set(["all", ...Object.keys(league.week || {}), ...Object.keys(league.all || {})])]
    .filter(a => a === "all" || AREAS[a]);
  if (!areas.includes(area)) area = "all";
  const rows = league[period]?.[area] || [];
  const me = rows.findIndex(r => r.you);
  const since = new Date(`${data.weekStart}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const label = a => (a === "all" ? "All subjects" : AREAS[a]);
  const rules = data.rules || { dayCap: 100, dayBonus: 10, dayMin: 10 };

  el.innerHTML = `
    <div class="run-bar"><h2>Leaderboard · ${esc(data.year)}</h2></div>
    <div class="card setup-card">
      <div class="seg" role="radiogroup" aria-label="When">${Object.entries(PERIODS).map(([k, l]) => seg("period", k, l, period)).join("")}</div>
      <div class="board-areas" role="group" aria-label="Subject">
        ${areas.map(a => `<button type="button" class="chip${a === area ? " on" : ""}" data-area="${a}"${a === "all" ? "" : ` data-subject="${a}"`}>${esc(label(a))}</button>`).join("")}
      </div>
    </div>
    <div class="card">
      <h3 style="margin-top:0;">${esc(label(area))} · ${period === "week" ? `since ${esc(since)}` : "all time"}</h3>
      ${rows.length ? `
        <table class="board-table">
          <thead><tr><th></th><th>Name</th><th class="num">Points</th><th class="num">Time</th><th class="num">Right</th></tr></thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr class="${r.you ? "you" : ""}">
                <td class="rank">${medal(i)}</td>
                <td>${esc(r.name)}${r.you ? ` <span class="muted">(you)</span>` : ""}</td>
                <td class="num"><strong>${r.points}</strong></td>
                <td class="num">${time(r.secs)}</td>
                <td class="num">${pct(r)}</td>
              </tr>`).join("")}
          </tbody>
        </table>`
        : `<p class="muted">Nobody has points here ${period === "week" ? "this week" : "yet"} — be the first!</p>`}
      ${rows.length && me < 0 ? `<p class="muted">You're not on this board yet — every right answer is a point.</p>` : ""}
    </div>
    ${data.waiting ? `<p class="sd-wait">Only you can see your name here for now — a grown-up checks new names before they show to everyone. Your points still count.</p>` : ""}
    ${rows.length && rows.length < 3 ? `<p class="muted">Only ${rows.length === 1 ? "you" : "two of you"} in ${esc(data.year)} so far — race your own score from last week.</p>` : ""}
    <p class="muted board-rules">How points work: 1 point for each mark on a question you get right — a question counts once a day,
      so learning new ones scores more than repeating easy ones (up to ${rules.dayCap} a day in each subject), plus ${rules.dayBonus}
      for each day you answer at least ${rules.dayMin} questions in a subject. “I was right” answers score after a grown-up has
      checked them. A little practice every day beats one long go. The week starts again every Monday. Time = time spent
      practising; Right = how many answers were right. Points can take a minute or two to show up.</p>`;

  el.querySelectorAll('input[name="period"]').forEach(r => r.addEventListener("change", () => {
    location.hash = `#/board/${r.value}/${area}`;
  }));
  el.querySelectorAll("[data-area]").forEach(b => b.addEventListener("click", () => {
    location.hash = `#/board/${period}/${b.dataset.area}`;
  }));
}

/* Signed in on this device before boards existed (or after a reset): passcode / PIN once. */
function renderSignIn(el, p, params) {
  const family = !p.guest;
  el.innerHTML = `
    <div class="start start-narrow">
      <h2>Leaderboard</h2>
      <p class="muted">Type your ${family ? "PIN" : "passcode"} once to see the leaderboard on this device.</p>
      <form class="start-form" data-form>
        <input class="start-input start-pin" data-pin type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8"
          autocomplete="off" aria-label="${family ? "PIN" : "Passcode"}" placeholder="${family ? "PIN" : "Passcode"}">
        <button class="primary" type="submit">Go</button>
      </form>
      <p class="start-msg" data-msg role="status"></p>
      ${family ? "" : `<p class="muted">Forgot it? Ask a grown-up to reset it.</p>`}
    </div>`;
  const input = el.querySelector("[data-pin]");
  const msg = el.querySelector("[data-msg]");
  input.focus();
  el.querySelector("[data-form]").addEventListener("submit", async e => {
    e.preventDefault();
    const pin = input.value.trim();
    if (!/^\d{4,8}$/.test(pin)) { msg.textContent = "It's 4 to 8 numbers."; return; }
    msg.textContent = "Checking…";
    try {
      if (family) saveBoardToken(p.id, (await track("family", { child: p.id, pin })).token);
      else await loginId(p.id, pin);
      renderBoard(el, params);
    } catch (err) {
      msg.textContent = err.code === "bad_pin" ? "That's not right. Have another go." : err.message;
      input.value = "";
      input.focus();
    }
  });
}

/* A guest from before accounts: keep the name first. */
function renderClaimFirst(el, p) {
  el.innerHTML = `
    <div class="start start-narrow">
      <h2>Leaderboard</h2>
      <p>To be on the leaderboard, make up a passcode to keep your name, ${esc(p.name)}.</p>
      <p><a class="btn primary" href="#/start/guest/claim/${esc(p.id)}">Keep my name</a></p>
    </div>`;
}
