/* =========================================================
   Messages to the grown-ups (api/tickets.php): feedback, ideas,
   problems, school sheets, flagged questions and every "I was
   right". The child's own sends are kept on this device
   ("studyden_tickets": id + key per send) so Tell us → My
   messages can show the status and the grown-up's reply.
   Small sends that fail (offline) wait in "studyden_ticket_queue"
   and go with the next one, or at the next visit.

     submitTicket(t)            → {id, joined} (throws on failure)
     reportOverrule(info, credit) "I was right" → a ticket, never blocks; the answer stays
                                wrong until a grown-up approves it (applyCredits)
     flagHtml() + wireFlags()   the "Something wrong?" button + form
     refreshMine()              statuses and replies from the server
     unreadCount(childId)       new replies since Tell us was opened
   ========================================================= */

import { getProfile, currentYear, getStore, saveStore } from "./store.js";
import { applyResult } from "./adaptive.js";
import { correctOverrule } from "./learning/rebuild.js";
import { boardToken } from "./kids.js";
import { esc } from "./utils.js";

const MINE_KEY = "studyden_tickets";
const QUEUE_KEY = "studyden_ticket_queue";
const ENDPOINT = "api/tickets.php";

export const REASONS = [
  ["drawing", "The picture or map is wrong"],
  ["question", "The question is wrong or confusing"],
  ["answer", "The answer is wrong"],
  ["marking", "My answer should have counted"],
  ["spelling", "There's a spelling mistake"],
  ["fact", "Something in the notes is wrong"],
  ["other", "Something else"]
];
export const reasonLabel = r => (REASONS.find(x => x[0] === r) || [, "Something else"])[1];

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full or blocked */ }
};

/* The page the child was on before Tell us (for "where was the problem?"). */
let previousHash = "";
window.addEventListener("hashchange", e => {
  const old = (e.oldURL || "").split("#")[1] || "";
  if (old && !old.startsWith("/feedback")) previousHash = `#${old}`;
});
export const lastPage = () => previousHash;

async function post(op, payload = {}) {
  const { _credit, ...sendable } = payload;        // what the device keeps for itself never leaves it
  payload = sendable;
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, ...payload })
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server — check the internet connection and try again."), { code: "offline" });
  }
  const body = await res.json().catch(() => null);
  if (!body?.ok) {
    const fallback = res.status === 413 ? "Those files are too large — try fewer photos." : "Something went wrong — try again.";
    throw Object.assign(new Error(body?.error?.message || fallback), { code: body?.error?.code || (res.status === 413 ? "too_large" : "") });
  }
  return body.data;
}

export const limits = () => post("limits");

/* Who is sending (the child chosen on this device; none for Grown-ups-only visits). */
function sender() {
  const p = getProfile();
  if (!p) return {};
  return { child: p.id, name: p.name, year: currentYear() || p.year, token: boardToken(p.id) };
}

function remember(t, data) {
  const mine = read(MINE_KEY, []);
  mine.push({
    id: data.id, key: data.key, child: t.child || "", kind: t.kind, title: t.title || "",
    ts: Date.now(), status: "new", reply: "", updated: "",
    ...(t._credit ? { credit: t._credit } : {})
  });
  write(MINE_KEY, mine.slice(-300));
}

/* Send now; resolves {id, joined}. */
export async function submitTicket(t) {
  const full = { ...sender(), route: location.hash.slice(0, 200), ...t };
  const data = await post("submit", full);
  remember(full, data);
  flushQueue();
  return data;
}

/* Send in the background; if it fails, keep it for later (not sheets — too big). */
export function submitLater(t) {
  const full = { ...sender(), route: location.hash.slice(0, 200), ...t };
  return post("submit", full)
    .then(data => { remember(full, data); flushQueue(); return data; })
    .catch(err => {
      if (err.code === "offline" || err.code === "rate_limited" || !err.code) {
        write(QUEUE_KEY, [...read(QUEUE_KEY, []), full].slice(-50));
      }
      return null;
    });
}

let flushing = false;
export async function flushQueue() {
  if (flushing) return;
  const queue = read(QUEUE_KEY, []);
  if (!queue.length) return;
  flushing = true;
  write(QUEUE_KEY, []);
  const left = [];
  for (const t of queue) {
    try { remember(t, await post("submit", t)); }
    catch (err) { if (err.code === "offline" || err.code === "rate_limited" || !err.code) left.push(t); }
  }
  if (left.length) write(QUEUE_KEY, [...left, ...read(QUEUE_KEY, [])].slice(-50));
  flushing = false;
}

const clip = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/* "I was right": nothing counts yet. A grown-up checks it in Grown-ups → Messages; when
   they approve it ("approved" or "done"), applyCredits() turns that answer right in the
   child's practice stats on this device — once. Declined = it stays wrong. The answer is
   only added to the question bank by fixing the bank (Copy for Claude), never from here.
   credit = { store: vocab-state code, key: stat key } */
export function reportOverrule(info, credit) {
  const p = getProfile();
  return submitLater({
    kind: "overrule", bank: info.bank, qid: info.qid, area: info.area, answer: clip(info.answer, 300),
    title: clip(`“${clip(info.answer, 40)}” — I was right? ${info.prompt || info.qid}`, 160),
    snapshot: info.snapshot,
    ...(credit && p ? { _credit: { child: p.id, store: credit.store, key: credit.key } } : {})
  });
}

const APPROVED = ["approved", "done"];
/* Approved "I was right"s for the child in use: count that answer as right now. */
export function applyCredits() {
  const p = getProfile();
  if (!p) return 0;
  const mine = read(MINE_KEY, []);
  let n = 0;
  mine.forEach(t => {
    if (t.kind !== "overrule" || !t.credit || t.credit.child !== p.id) return;
    /* the learning model: the decision becomes a correction event (once) */
    if (!t.learned && (APPROVED.includes(t.status) || t.status === "declined")) {
      t.learned = true;
      correctOverrule(p.id, t.credit.key, t.status !== "declined", t.id).catch(() => { t.learned = false; });
    }
    if (t.credited) return;
    if (t.status === "declined") { t.credited = "no"; return; }
    if (!APPROVED.includes(t.status)) return;
    const s = getStore().vocab?.[t.credit.store]?.stats?.[t.credit.key];
    if (!s) return;                       // not saved yet (a test still open): try again later
    s.wrong = Math.max(0, (s.wrong || 0) - 1);
    s.attempts = Math.max(0, (s.attempts || 0) - 1);
    s.wrongStreak = 0;
    applyResult(s, true);
    n++;
    t.credited = Date.now();
  });
  if (n) saveStore();
  write(MINE_KEY, mine);
  return n;
}

/* ---------- the "Something wrong?" button on a question ---------- */

export const flagHtml = (i = "", label = "⚑ Something wrong?") =>
  `<button type="button" class="quiet flag-btn" data-flag="${i}">${label}</button><div class="flag-box" data-flag-box hidden></div>`;

/* Every [data-flag] in root opens a small form; infoFor(dataset value) →
   {bank, qid, area, prompt, answer?, snapshot, reasons?, right?} — after a right answer, "My answer should
   have counted" isn't offered (children picked it on right answers). */
export function wireFlags(root, infoFor) {
  root.querySelectorAll("[data-flag]").forEach(btn => btn.addEventListener("click", () => {
    const box = btn.nextElementSibling;
    if (!box?.matches("[data-flag-box]")) return;
    if (!box.hidden) { box.hidden = true; return; }
    const info = infoFor(btn.dataset.flag);
    const reasons = REASONS.filter(([r]) => (info.reasons ? info.reasons.includes(r) : r !== "fact") && !(r === "marking" && info.right));
    box.hidden = false;
    box.innerHTML = `
      <form class="flag-form" data-flag-form>
        <p class="flag-title"><strong>What's wrong?</strong> <span class="muted">A grown-up will check it.</span></p>
        <div class="flag-reasons">
          ${reasons.map(([r, label], i) => `<label><input type="radio" name="reason" value="${r}"${i ? "" : " required"}> ${esc(label)}</label>`).join("")}
        </div>
        <textarea name="message" rows="2" maxlength="1000" placeholder="Tell us more (you don't have to)"></textarea>
        <p class="flag-actions">
          <button class="primary" type="submit">Send</button>
          <button type="button" class="quiet" data-cancel>Cancel</button>
          <span class="muted" data-msg role="status"></span>
        </p>
      </form>`;
    const form = box.querySelector("form");
    box.querySelector("[data-cancel]").addEventListener("click", () => { box.hidden = true; });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const reason = form.reason.value;
      const msg = box.querySelector("[data-msg]");
      if (!reason) { msg.textContent = "Pick one first."; return; }
      msg.textContent = "Sending…";
      form.querySelectorAll("button").forEach(b => { b.disabled = true; });
      try {
        await submitTicket({
          kind: "flag", bank: info.bank, qid: info.qid, area: info.area, reason,
          answer: clip(info.answer, 300), message: form.message.value.trim().slice(0, 1000),
          title: clip(`${reasonLabel(reason)} — ${info.prompt || info.qid}`, 160), snapshot: info.snapshot
        });
        box.innerHTML = `<p class="flag-done">✓ Thanks — sent! A grown-up will look at it. The answer shows in <a href="#/feedback">Tell us → My messages</a>.</p>`;
        btn.disabled = true;
      } catch (err) {
        msg.textContent = err.message;
        form.querySelectorAll("button").forEach(b => { b.disabled = false; });
      }
    });
    form.querySelector("input[name=reason]")?.focus();
  }));
}

/* ---------- My messages ---------- */

export const myTickets = childId => read(MINE_KEY, []).filter(t => !childId || t.child === childId).reverse();

let lastRefresh = 0;
export async function refreshMine(force = false) {
  const mine = read(MINE_KEY, []);
  if (!mine.length || (!force && Date.now() - lastRefresh < 5 * 60 * 1000)) { applyCredits(); return mine; }
  lastRefresh = Date.now();
  const { tickets } = await post("mine", { tickets: mine.map(t => ({ id: t.id, key: t.key })) });
  const byId = new Map(tickets.map(t => [t.id, t]));
  const now = read(MINE_KEY, []);
  now.forEach(t => {
    const s = byId.get(t.id);
    if (!s) return;
    if ((s.reply && s.reply !== t.reply) || (t.status && s.status !== t.status && s.status !== "seen")) t.fresh = true;
    Object.assign(t, { status: s.status, reply: s.reply, updated: s.updated, reporters: s.reporters });
  });
  write(MINE_KEY, now);
  applyCredits();
  window.dispatchEvent(new Event("tickets-changed"));
  return now;
}

export const unreadCount = childId => read(MINE_KEY, []).filter(t => t.fresh && t.child === childId).length;

export function markRead(childId) {
  const mine = read(MINE_KEY, []);
  mine.forEach(t => { if (t.child === childId) delete t.fresh; });
  write(MINE_KEY, mine);
  window.dispatchEvent(new Event("tickets-changed"));
}

/* At boot: send anything left over, look for replies. */
export function startTickets() {
  flushQueue();
  refreshMine().catch(() => { /* offline */ });
}
