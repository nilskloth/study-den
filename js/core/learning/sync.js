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
    /* this child's waiting events first, then the batch limit (another child's backlog never blocks them) */
    const waiting = (await outbox(Infinity)).filter(e => e.child === child).slice(0, 500);
    if (!waiting.length) break;
    const r = await call("push", { child, token, events: waiting });
    const done = new Set(r.accepted);
    /* refused events: "no answer" (its answer not there yet) waits for the next round; anything else is
       kept on the device, taken out of the outbox and listed (meta "refused:<child>", Grown-ups → Learning model) */
    /* "no answer" waits for its answer — but not for ever: after 20 tries (≈ days of syncing) it is listed too */
    const tries = (await getMeta(`tries:${child}`)) || {};
    const late = x => x.why === "no answer" && (tries[x.id] = (tries[x.id] || 0) + 1) <= 20;
    const retry = new Set((r.refused || []).filter(late).map(x => x.id));
    const refused = (r.refused || []).filter(x => !retry.has(x.id));
    for (const id of Object.keys(tries)) if (!retry.has(id)) delete tries[id];
    await setMeta(`tries:${child}`, tries);
    if (refused.length) {
      const list = (await getMeta(`refused:${child}`)) || [];
      await setMeta(`refused:${child}`, [...list, ...refused.map(x => ({ ...x, at: Date.now() }))].slice(-200));
    }
    await clearOutbox(waiting.map(e => e.id).filter(id => !retry.has(id)));
    pushed += done.size;
    if (retry.size && retry.size === waiting.length) break;   // only waiting ones left: try again next time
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
