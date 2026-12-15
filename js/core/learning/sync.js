/* =========================================================
   Learning model — sync with api/learning.php.
   Local-first: the device keeps working offline; this sends
   the outbox (≤ 500 a push) and pulls the same child's events
   from other devices (by server sequence number). Only with
   the child's own board token; without one nothing leaves the
   device. Never throws into the app.
   ========================================================= */

import { boardToken } from "../kids.js";
import { profileById } from "../profiles.js";
import { outbox, clearOutbox, putEvents, getMeta, setMeta, modelMode } from "./store.js";

const URL = "api/learning.php";
let running = null;
let lastRun = 0;

async function call(op, payload) {
  const res = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, ...payload }) });
  let json = null;
  try { json = await res.json(); } catch { /* not JSON (no PHP locally) */ }
  if (!res.ok || !json?.ok) {
    const err = new Error(json?.error?.message || `HTTP ${res.status}`);
    err.code = json?.error?.code || "network";
    throw err;
  }
  return json.data;
}

/* One round for one child: push everything waiting (theirs only), then pull until up to date. */
/* Family first: other children's answers stay on their device until the grown-up has approved the
   privacy note for them (SYNC_GUESTS; decision pending, Phase 2a open point 4). */
export const SYNC_GUESTS = false;
export const syncsToServer = child => SYNC_GUESTS || !!profileById(child)?.family;

export async function syncChild(child) {
  if (!syncsToServer(child)) return { skipped: "guest" };
  const token = boardToken(child);
  if (!token) return { skipped: "no-token" };
  let pushed = 0, pulled = 0;
  for (let round = 0; round < 20; round++) {
    const waiting = (await outbox(2000)).filter(e => e.child === child).slice(0, 500);
    if (!waiting.length) break;
    const r = await call("push", { child, token, events: waiting });
    const done = new Set(r.accepted);
    /* rejected events stay out of the outbox too (they never will be accepted); they stay on the device */
    await clearOutbox(waiting.map(e => e.id));
    pushed += done.size;
  }
  let since = (await getMeta(`sync:${child}`)) || 0;
  for (let page = 0; page < 50; page++) {
    const r = await call("pull", { child, token, since });
    if (r.events.length) pulled += await putEvents(r.events, { fromServer: true });
    since = r.seq;
    await setMeta(`sync:${child}`, since);
    if (!r.more) break;
  }
  await setMeta(`synced:${child}`, Date.now());
  return { pushed, pulled };
}

/* From the app: at most once a minute unless forced; one at a time. */
export function syncSoon(child, { force = false } = {}) {
  if (!child || modelMode() === "off") return Promise.resolve(null);
  if (typeof navigator !== "undefined" && navigator.onLine === false) return Promise.resolve(null);
  if (running) return running;
  if (!force && Date.now() - lastRun < 60_000) return Promise.resolve(null);
  lastRun = Date.now();
  running = syncChild(child)
    .catch(err => { console.warn("Learning sync:", err.message); return { error: err.code || "network" }; })
    .finally(() => { running = null; });
  return running;
}
