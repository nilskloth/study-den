/* =========================================================
   Learning model — events on this device (IndexedDB).
   Local-first: every answer event is saved here at once and
   queued in the outbox; core/learning/sync.js sends it on.

   localStorage (small, synchronous):
     studyden_learning      model switch: off | shadow | parent | on   (default shadow)
     studyden_learn_dev     { id, seq } — device id + event counter, saved before use
     studyden_learn_wrong   { day, keys } — questions answered wrong today ("seen" help)
   IndexedDB "studyden-learning": events (by child), outbox, meta.
   ========================================================= */

import { eventsFromAttempt, spellingEvent } from "./events.js";
import { londonDay } from "./rules.js";

const MODE_KEY = "studyden_learning";
const DEV_KEY = "studyden_learn_dev";
const WRONG_KEY = "studyden_learn_wrong";
export const MODES = ["off", "shadow", "parent", "on"];

const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } }
};

export const modelMode = () => (MODES.includes(ls.get(MODE_KEY, "shadow")) ? ls.get(MODE_KEY, "shadow") : "shadow");
export const setModelMode = m => { if (MODES.includes(m)) ls.set(MODE_KEY, m); };

/* Device id (10 random letters/digits) and a counter that is saved before it is used: a crash
   can skip a number, never reuse one. */
export function deviceId() {
  let d = ls.get(DEV_KEY, null);
  if (!d || !/^[a-z0-9]{10}$/.test(d.id)) {
    const a = new Uint8Array(10);
    globalThis.crypto.getRandomValues(a);
    d = { id: [...a].map(x => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join(""), seq: 0 };
    ls.set(DEV_KEY, d);
  }
  return d;
}
export function nextId() {
  const d = deviceId();
  d.seq += 1;
  ls.set(DEV_KEY, d);
  /* + a random tail: two tabs reading the same counter still make different ids */
  return `${d.id}.${d.seq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function wrongToday(child) {
  const w = ls.get(WRONG_KEY, null);
  const today = londonDay(Date.now());
  const keys = w && w.day === today ? w.keys : {};
  return { set: new Set(Object.keys(keys).filter(k => k.startsWith(`${child}|`)).map(k => k.slice(child.length + 1))), keys, today };
}
function noteWrong(child, events) {
  const { keys, today } = wrongToday(child);
  for (const e of events) if (e.earned < e.of && !(e.of > 1 && e.earned / e.of >= 2 / 3)) keys[`${child}|${e.q}`] = 1;
  ls.set(WRONG_KEY, { day: today, keys });
}

/* ---------- IndexedDB, with an in-memory stand-in where there is none (tests) ---------- */

const DB = "studyden-learning";
let dbp = null;
const mem = { events: new Map(), outbox: new Map(), meta: new Map() };
const hasIDB = () => typeof indexedDB !== "undefined";

function open() {
  if (!hasIDB()) return Promise.resolve(null);
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      const ev = db.createObjectStore("events", { keyPath: "id" });
      ev.createIndex("child", "child");
      db.createObjectStore("outbox", { keyPath: "id" });
      db.createObjectStore("meta", { keyPath: "k" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }).catch(err => { console.warn("Learning store unavailable:", err); return null; });
  return dbp;
}
const done = tx => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

/* Save events (ignoring ids already here); queue them for the server unless they came from it. */
export async function putEvents(events, { fromServer = false } = {}) {
  if (!events.length) return 0;
  const db = await open();
  if (!db) {
    let n = 0;
    for (const e of events) if (!mem.events.has(e.id)) { mem.events.set(e.id, e); n++; if (!fromServer) mem.outbox.set(e.id, { id: e.id, child: e.child }); }
    return n;
  }
  const tx = db.transaction(["events", "outbox"], "readwrite");
  const ev = tx.objectStore("events"), ob = tx.objectStore("outbox");
  let n = 0;
  /* all requests from callbacks inside the one transaction (no awaits that could let it close) */
  for (const e of events) {
    const r = ev.getKey(e.id);
    r.onsuccess = () => {
      if (r.result !== undefined) return;
      ev.put(e); n++;
      if (!fromServer) ob.put({ id: e.id, child: e.child });
    };
  }
  await done(tx);
  return n;
}

export async function eventsOf(child) {
  const db = await open();
  if (!db) return [...mem.events.values()].filter(e => e.child === child);
  return req(db.transaction("events").objectStore("events").index("child").getAll(child));
}

export async function outbox(limit = 500) {
  const db = await open();
  const n = Number.isFinite(limit) ? limit : undefined;   // getAll takes no Infinity
  const rows = db ? await req(db.transaction("outbox").objectStore("outbox").getAll(null, n)) : [...mem.outbox.values()].slice(0, limit);
  if (!rows.length) return [];
  if (!db) return rows.map(r => mem.events.get(r.id)).filter(Boolean);
  const st = db.transaction("events").objectStore("events");
  return (await Promise.all(rows.map(r => req(st.get(r.id))))).filter(Boolean);
}
export async function clearOutbox(ids) {
  const db = await open();
  if (!db) { ids.forEach(id => mem.outbox.delete(id)); return; }
  const tx = db.transaction("outbox", "readwrite");
  ids.forEach(id => tx.objectStore("outbox").delete(id));
  await done(tx);
}
export async function outboxCount() {
  const db = await open();
  return db ? req(db.transaction("outbox").objectStore("outbox").count()) : mem.outbox.size;
}

export async function getMeta(k) {
  const db = await open();
  if (!db) return mem.meta.get(k)?.v;
  return (await req(db.transaction("meta").objectStore("meta").get(k)))?.v;
}
export async function setMeta(k, v) {
  const db = await open();
  if (!db) { mem.meta.set(k, { k, v }); return; }
  const tx = db.transaction("meta", "readwrite");
  tx.objectStore("meta").put({ k, v });
  await done(tx);
}

/* Remove one child's events from this device (a guest removed here). */
export async function forgetChild(child) {
  const db = await open();
  if (!db) { for (const [id, e] of mem.events) if (e.child === child) { mem.events.delete(id); mem.outbox.delete(id); } return; }
  const all = await eventsOf(child);
  const tx = db.transaction(["events", "outbox", "meta"], "readwrite");
  all.forEach(e => { tx.objectStore("events").delete(e.id); tx.objectStore("outbox").delete(e.id); });
  tx.objectStore("meta").delete(`rebuilt:${child}`);
  tx.objectStore("meta").delete(`sync:${child}`);
  await done(tx);
}

/* ---------- writing: live runs and spelling ---------- */

let onWrite = () => {};
export const onEventsWritten = fn => { onWrite = fn; };

/* From recordAttempt (core/store.js): never throws, never blocks the trainer. */
export function learnFromAttempt(attempt, child) {
  if (!child || modelMode() === "off") return;
  try {
    const events = eventsFromAttempt(attempt, { child, src: "live", nextId, wrongToday: wrongToday(child).set });
    noteWrong(child, events);
    putEvents(events).then(() => onWrite(child)).catch(err => console.warn("Learning events not saved:", err));
  } catch (err) { console.warn("Learning events not made:", err); }
}

export function learnSpelling(word, ok, child) {
  if (!child || modelMode() === "off") return;
  try {
    const e = spellingEvent(word, ok, { child, nextId, wrongToday: wrongToday(child).set });
    noteWrong(child, [e]);
    putEvents([e]).then(() => onWrite(child)).catch(() => {});
  } catch { /* never block spelling */ }
}

/* A grown-up's correction or void (an approved "I was right"). */
export function correction(child, ref, fields) {
  const ts = Date.now();
  return { id: nextId(), v: 1, kind: fields.kind || "correction", child, ts, day: londonDay(ts), ref, by: "parent", ...fields };
}
