/* =========================================================
   Usage monitor — the child's side. Counts active time per
   activity (the screen in use) and tallies answers, then sends
   small records to the proxy (op activity-log) for Grown-ups →
   Activity. Only timings, activity names, scores and a guest's
   first name leave the device — never typed answers or words.

   Three measures of time per session:
     length  first to last activity (start → end), breaks included
     open    the page is on screen (visible), until 15 min without input
     active  learning time: on screen and touched, typed or scrolled
             in the last 90 s
   A gap of 15 min starts a new session. Grown-ups and the start
   screen don't count.
   Records wait in localStorage (ks2_activity) until the server
   (api/track.php, no key needed) answers; a session is re-sent
   as it grows (the server keeps the newest copy).
   ========================================================= */

import { activeProfileId, profileById } from "./profiles.js";
import { boardToken } from "./kids.js";

const KEY = "ks2_activity";
const TICK_MS = 5000;
const IDLE_MS = 90 * 1000;
const SESSION_GAP_MS = 15 * 60 * 1000;
const SEND_EVERY_MS = 60 * 1000;
const MAX_OUTBOX = 2000;
const TRACK_URL = "api/track.php";

/* Areas, in the fixed order the dashboard colours them. */
export const AREAS = {
  reading: "Reading", gps: "Grammar & punctuation", maths: "Maths", spelling: "Spelling",
  german: "German", french: "French", science: "Science",
  phonics: "Phonics", tricky: "Tricky words", geography: "Geography", rs: "RS", history: "History",
  english: "English", citizenship: "Citizenship", computing: "Computing", menus: "Menus"
};

const PAPERS = {
  reading: ["reading", "Reading paper"], gps1: ["gps", "Grammar paper"], gps2: ["spelling", "Spelling paper"],
  maths1: ["maths", "Arithmetic paper"], maths2: ["maths", "Reasoning paper 2"], maths3: ["maths", "Reasoning paper 3"]
};
const LANG_AREA = { de: ["german", "German"], fr: ["french", "French"] };

/* Route → [area, activity label], or null when it shouldn't count. */
export function activityFor(hash) {
  const [path, ...p] = String(hash).replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!path || path === "start" || path === "grown-ups" || path === "board" || path === "feedback") return null;
  if (path === "home") return ["menus", "SATs home"];
  if (path === "year1") {
    if (p[0] === "sounds") return ["phonics", "Sounds"];
    if (p[0] === "read") return ["phonics", "Read words"];
    if (p[0] === "listen") return ["phonics", "Which word?"];
    if (p[0] === "alien") return ["phonics", "Real or alien?"];
    if (p[0] === "tricky") return ["tricky", "Tricky words"];
    if (p[0] === "words") return ["tricky", "Words to know"];
    return ["menus", "Year 1 home"];
  }
  if (path === "papers") {
    if (!p[0]) return ["menus", "Papers menu"];
    const [area, label] = PAPERS[p[0]] || ["menus", "Paper"];
    return [area, label];
  }
  if (path === "practice") {
    if (!p[0] || p[0] === "at") return ["menus", "Practice menu"];
    if (p[0] === "today") return ["menus", "Today's practice"];
    if (p[0] === "spelling") return ["spelling", "Spelling trainer"];
    if (p[0] === "division") return ["maths", "Short division"];
    if (p[0] === "prefixes") return ["gps", "Prefixes"];
    if (p[0] === "gps") return ["gps", "Grammar practice"];
    if (p[0] === "maths" && p[1] === "arithmetic") return ["maths", "Arithmetic drill"];
    if (AREAS[p[0]]) return [p[0], `${AREAS[p[0]]} practice`];
    return ["menus", "Practice"];
  }
  if (path === "secondary") {
    if (p[0] === "maths") return ["maths", p[1] === "learn" ? "Maths notes" : "Maths revision"];
    if (p[0] === "science") return ["science", p[1] === "learn" ? "Science notes" : p[1] === "label" ? "Science: name the parts" : p[1] === "explain" ? "Science: longer answers" : "Science revision"];
    if (p[0] === "geography") return ["geography", p[1] === "learn" ? "Geography notes" : p[1] === "label" ? "Geography: name the places" : "Geography revision"];
    if (p[0] === "history") return ["history", p[1] === "learn" ? "History notes" : p[1] === "label" ? "History: name the parts" : p[1] === "explain" ? "History: longer answers" : p[1] === "booklet" ? "History: revision booklet" : "History revision"];
    if (p[0] === "rs") return ["rs", p[1] === "learn" ? "RS notes" : p[1] === "label" ? "RS: name the symbols" : p[1] === "explain" ? "RS: longer answers" : "RS revision"];
    for (const [k, l] of [["english", "English"], ["citizenship", "Citizenship"], ["computing", "Computing"]]) {
      if (p[0] === k) return [k, p[1] === "learn" ? `${l} notes` : p[1] === "explain" ? `${l}: longer answers` : `${l} revision`];
    }
    const lang = LANG_AREA[p[0]];
    if (!lang) return ["menus", "Languages menu"];
    if (p[1] === "verbs") return [lang[0], `${lang[1]} verbs`];
    if (p[1] === "list") return [lang[0], `${lang[1]} word lists`];
    return [lang[0], `${lang[1]} vocabulary`];
  }
  return null;
}

/* Area of a recorded run, from its items' subject. */
const areaOfSubject = s => (AREAS[s] ? s : s === "maths7" ? "maths" : s === "english7" ? "english" : "menus");

let state = null;          // { dev, session, outbox: { id: record } }
let lastInput = 0;
let lastSent = 0;
let sending = false;

function load() {
  try { state = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { state = null; }
  if (!state || typeof state !== "object") state = {};
  if (!state.dev) state.dev = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  if (!state.outbox) state.outbox = {};
}

function save() {
  const ids = Object.keys(state.outbox);
  if (ids.length > MAX_OUTBOX) ids.slice(0, ids.length - MAX_OUTBOX).forEach(id => delete state.outbox[id]);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* full or blocked: keep counting in memory */ }
}

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPad|Macintosh.*Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Windows/.test(ua)) return "Windows";
  if (/Macintosh/.test(ua)) return "Mac";
  return "Browser";
}

/* The open session, starting a new one after a long gap or when
   another child takes over the device. */
function currentSession(now) {
  let s = state.session;
  const child = activeProfileId() || "";
  if (!s || now - s.end > SESSION_GAP_MS || (s.child || "") !== child) {
    /* a guest's first name goes with their records (Finn and Oskar are known by id) */
    const p = profileById(child);
    s = state.session = {
      kind: "session", id: `s-${state.dev}-${now.toString(36)}`, dev: deviceName(), child,
      ...(p?.guest ? { name: p.name } : {}),
      start: now, end: now, active: 0, open: 0, parts: {}, tally: {}
    };
  }
  return s;
}

/* A session goes with the child's board token, so its answers can count on the
   leaderboard (the server checks it and doesn't keep it). */
function queue(record) {
  const tok = record.kind === "session" && record.child ? boardToken(record.child) : "";
  state.outbox[record.id] = { ...record, parts: record.parts && { ...record.parts }, tally: record.tally && { ...record.tally }, ...(tok ? { tok } : {}) };
}

function tick() {
  const now = Date.now();
  if (now - lastSent > SEND_EVERY_MS) send();
  const act = activityFor(location.hash);
  if (document.visibilityState !== "visible" || !act) return;
  const secs = TICK_MS / 1000;
  if (now - lastInput > IDLE_MS) {
    /* on screen but idle: open time only, within the session */
    const s = state.session;
    if (!s || now - lastInput > SESSION_GAP_MS || now - s.end > SESSION_GAP_MS) return;
    s.open = (s.open || 0) + secs;
    queue(s);
    save();
    return;
  }
  const s = currentSession(now);
  const key = `${act[0]}|${act[1]}`;
  s.parts[key] = (s.parts[key] || 0) + secs;
  s.active += secs;
  s.open = (s.open || 0) + secs;
  s.end = now;
  queue(s);
  save();
}

/* Post the outbox; on success drop what was sent (unless it changed since). */
async function send({ leaving = false } = {}) {
  const records = Object.values(state.outbox).slice(0, 200);
  if (!records.length || (sending && !leaving)) return;
  sending = true;
  lastSent = Date.now();
  const sent = JSON.stringify(records);
  try {
    const res = await fetch(TRACK_URL, {
      method: "POST", keepalive: leaving,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op: "log", records })
    });
    const body = await res.json();
    if (body.ok) {
      const before = JSON.parse(sent);
      before.forEach(r => {
        if (JSON.stringify(state.outbox[r.id]) === JSON.stringify(r)) delete state.outbox[r.id];
      });
      save();
    }
  } catch { /* offline — try again later */ } finally {
    sending = false;
  }
}

/* A finished run (recordAttempt): tally its marks and log it by name. */
export function noteAttempt({ mode, paperId, items, style, seconds }) {
  if (!state || !items?.length) return;
  const now = Date.now();
  const s = currentSession(now);
  const byArea = {};
  const credit = creditBook(now);
  items.forEach(it => {
    const a = areaOfSubject(it.subject);
    const t = byArea[a] || (byArea[a] = [0, 0, 0]);
    t[0] += it.marks || 0;
    t[1] += it.earned || 0;
    t[2] += pointsFor(credit, s.child || "", a, it);
  });
  Object.entries(byArea).forEach(([a, [n, ok, pts]]) => {
    const t = s.tally[a] || [0, 0];
    s.tally[a] = [t[0] + n, t[1] + ok, (t[2] ?? t[1]) + pts];
  });
  queue(s);
  const area = Object.keys(byArea)[0];
  const act = activityFor(location.hash);
  queue({
    kind: "result", id: `r-${state.dev}-${now.toString(36)}`, ts: now, area, child: s.child || "",
    ...(s.name ? { name: s.name } : {}),
    mode: String(mode || ""), label: resultLabel(mode, paperId, area, act),
    ...(style === "type" || style === "choose" ? { style } : {}),     // how they answered: typed or picked from 4
    ...(seconds > 0 ? { secs: Math.min(Math.round(seconds), 36000) } : {}),
    earned: Object.values(byArea).reduce((x, t) => x + t[1], 0),
    marks: Object.values(byArea).reduce((x, t) => x + t[0], 0)
  });
  save();
}

function resultLabel(mode, paperId, area, act) {
  if (mode === "paper") return PAPERS[paperId]?.[1] || "Paper";
  if (mode === "vocab-test") return `${AREAS[area]} vocabulary test`;
  if (mode === "vocab-practise") return `${AREAS[area]} vocabulary practice`;
  if (mode === "verbs") return `${AREAS[area]} verbs`;
  if (mode === "maths-test") return "Maths test (Year 7)";
  if (mode === "maths-practise") return "Maths practice (Year 7)";
  if (mode === "science-test") return "Science test";
  if (mode === "science-practise") return "Science practice";
  if (mode === "science-label") return "Science: name the parts";
  if (mode === "science-explain") return "Science: longer answer";
  if (mode === "geography-test") return "Geography test";
  if (mode === "geography-practise") return "Geography practice";
  if (mode === "geography-label") return "Geography: name the places";
  if (mode === "rs-test") return "RS test";
  if (mode === "rs-practise") return "RS practice";
  if (mode === "rs-label") return "RS: name the symbols";
  if (mode === "rs-explain") return "RS: longer answer";
  if (mode === "history-test") return "History test";
  if (mode === "history-practise") return "History practice";
  if (mode === "history-label") return "History: name the parts";
  if (mode === "history-explain") return "History: longer answer";
  if (mode === "history-booklet") return "History: revision booklet";
  for (const [k, l] of [["english", "English"], ["citizenship", "Citizenship"], ["computing", "Computing"]]) {
    if (mode === `${k}-test`) return `${l} test`;
    if (mode === `${k}-practise`) return `${l} practice`;
    if (mode === `${k}-explain`) return `${l}: longer answer`;
  }
  return act && act[0] === area ? act[1] : `${AREAS[area]} practice`;
}

/* Leaderboard points (the tally's third value): a question earns its marks once a day —
   answering it again, or marking the same written answer again, adds only marks beyond the
   best already credited today — and "I was right" earns none until a grown-up has checked it.
   Items without a qid count as they are. */
const localDay = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function creditBook(now) {
  const day = localDay(now);
  if (state.credit?.day !== day) state.credit = { day, ids: {} };
  return state.credit.ids;
}
export function pointsFor(credit, child, area, it) {
  const earned = it.overruled ? 0 : Math.max(0, it.earned || 0);
  if (!it.qid) return earned;
  const k = `${child}|${area}|${it.qid}`;
  const had = credit[k] || 0;
  if (earned > had) credit[k] = earned;
  return Math.max(0, earned - had);
}

/* One answer outside a recorded run (the spelling trainer). */
export function noteAnswer(area, ok) {
  if (!state) return;
  const s = currentSession(Date.now());
  const t = s.tally[area] || [0, 0];
  s.tally[area] = [t[0] + 1, t[1] + (ok ? 1 : 0), (t[2] ?? t[1]) + (ok ? 1 : 0)];
  queue(s);
  save();
}

/* Pending records on this device (for Grown-ups). */
export function pendingCount() {
  return state ? Object.keys(state.outbox).length : 0;
}

export function startActivity() {
  load();
  lastInput = Date.now();
  const touch = () => { lastInput = Date.now(); };
  ["pointerdown", "keydown", "scroll", "touchstart", "input"].forEach(ev =>
    window.addEventListener(ev, touch, { passive: true, capture: true }));
  setInterval(tick, TICK_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send({ leaving: true });
    else touch();
  });
  window.addEventListener("pagehide", () => send({ leaving: true }));
  send();
}
