/* =========================================================
   Learning model — start-up on this device: rebuild each
   child's history once (shadow mode, silently; spec "Migration"),
   then sync after new events, when the page is hidden, and
   every few minutes. Nothing here can stop the app.
   ========================================================= */

import { onEventsWritten, modelMode } from "./store.js";
import { syncSoon } from "./sync.js";
import { rebuiltAlready, runRebuild } from "./rebuild.js";
import { peekStore } from "../store.js";

let started = false;

export function startLearning(currentChild) {
  if (started || typeof window === "undefined") return;
  started = true;
  onEventsWritten(child => { setTimeout(() => syncSoon(child), 5000); });
  const tick = async () => {
    const child = currentChild();
    if (!child || modelMode() === "off") return;
    try {
      if (!(await rebuiltAlready(child))) {
        const s = peekStore(child);
        if (s?.attempts?.length) await runRebuild(s.attempts, child);
        else await runRebuild([], child);
      }
    } catch (err) { console.warn("Learning rebuild:", err.message); }
    syncSoon(child);
  };
  setTimeout(tick, 4000);
  setInterval(tick, 5 * 60_000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { const c = currentChild(); if (c) syncSoon(c, { force: true }); } });
  window.addEventListener("hashchange", () => { setTimeout(tick, 1500); }, { passive: true });
}
