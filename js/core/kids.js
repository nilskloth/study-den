/* =========================================================
   Kids' accounts and the leaderboard — the browser side of
   api/kids.php (ops in api/track.php, no shared key).
     join(name, year, pin, wantId?)  new child (or an old device-only
                                     guest claiming their name)
     login(name, pin) / loginId(id, pin)   same child, another device
     fetchBoard()                    the active child's league
   A sign-in returns a board token, kept per child on this device
   ("studyden_tokens"); Finn/Oskar get theirs from their PIN.
   ========================================================= */

import { activeProfileId, saveAccount } from "./profiles.js";

const TOKENS_KEY = "studyden_tokens";

const readTokens = () => {
  try { return JSON.parse(localStorage.getItem(TOKENS_KEY) || "{}") || {}; } catch { return {}; }
};

export const boardToken = id => readTokens()[id] || "";

export function saveBoardToken(id, token) {
  if (!token) return;
  try { localStorage.setItem(TOKENS_KEY, JSON.stringify({ ...readTokens(), [id]: token })); } catch { /* blocked */ }
}

export function forgetBoardToken(id) {
  const t = readTokens();
  delete t[id];
  try { localStorage.setItem(TOKENS_KEY, JSON.stringify(t)); } catch { /* blocked */ }
}

/* POST to track.php; resolves with data, throws {code, message}. */
export async function track(op, payload = {}) {
  let res;
  try {
    res = await fetch("api/track.php", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op, ...payload })
    });
  } catch {
    throw Object.assign(new Error("Can't reach the server — check the internet connection and try again."), { code: "offline" });
  }
  const body = await res.json().catch(() => null);
  if (!body?.ok) throw Object.assign(new Error(body?.error?.message || "Something went wrong — try again."), { code: body?.error?.code });
  return body.data;
}

/* An account on this device: listed with the guests, token kept for the board. */
function keep(k, fromId) {
  if (fromId && fromId !== k.id) {
    /* the server gave a new id: carry the old progress over */
    try {
      const old = localStorage.getItem(`studyden_${fromId}`);
      if (old !== null && localStorage.getItem(`studyden_${k.id}`) === null) localStorage.setItem(`studyden_${k.id}`, old);
    } catch { /* blocked */ }
  }
  saveAccount(k, fromId);
  saveBoardToken(k.id, k.token);
  return k;
}

export async function join(name, year, pin, wantId = "", code = "") {
  return keep(await track("kid-join", { name, year, pin, wantId, code }), wantId);
}

/* Is a school code needed to join? (No answer = show the box anyway.) */
export async function codeNeeded() {
  try { return (await track("join-info")).codeNeeded; } catch { return true; }
}

export async function login(name, pin) {
  return keep(await track("kid-login", { name, pin }));
}

export async function loginId(id, pin) {
  return keep(await track("kid-login", { id, pin }));
}

/* The child's own passcode change: old passcode first; the new board token replaces the old one here. */
export async function changePasscode(id, pin, newPin) {
  const k = await track("kid-passcode", { id, pin, newPin });
  saveBoardToken(k.id, k.token);
  return k;
}

export async function fetchBoard() {
  const child = activeProfileId();
  const data = await track("board", { child, token: boardToken(child) });
  return data;
}
