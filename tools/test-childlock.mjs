/* AI marking that finishes after another child took over the device (core/store.js childLock):
   node tools/test-childlock.mjs */
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.location = { hash: "", replace() {} };
globalThis.addEventListener = () => {};
const store = await import("../js/core/store.js");
const { profileById } = await import("../js/core/profiles.js");
let fail = 0;
const eq = (name, got, want) => { if (got !== want) { fail++; console.log(`✗ ${name}: got ${got}, want ${want}`); } else console.log(`✓ ${name}`); };
const keyOf = id => profileById(id).key;
const saved = id => JSON.parse(mem[keyOf(id)] || "null");
const item = { qid: "q-explain", domain: "Cells", subject: "science", marks: 3, earned: 2, marking: "ai" };

mem.studyden_family2 = JSON.stringify(["finn", "oskar"]);
store.initStore?.();
store.setProfile("finn");
store.saveStore();
store.setProfile("oskar");
store.saveStore();
store.setProfile("finn");

/* same child all along: normal path */
let lock = store.childLock();
eq("lock: same child", lock.ok(), true);
store.recordAttempt({ mode: "science-explain", seconds: 5, items: [item] }, lock);
eq("same child: recorded for Finn", saved("finn").attempts.length, 1);

/* Finn starts marking, Oskar takes over, marking finishes */
lock = store.childLock();
const finnStats = store.getStore().domainStats;           // objects the view holds
store.setProfile("oskar");
eq("lock: another child now", lock.ok(), false);
finnStats["science.Cells"].attempts += 0;                  // (the view keeps changing Finn's objects)
lock.apply(st => { st.settings.marker = "finn-only"; });
store.recordAttempt({ mode: "science-explain", seconds: 5, items: [item] }, lock);
eq("Finn's copy got the attempt", saved("finn").attempts.length, 2);
eq("Finn's copy got the view's change", saved("finn").settings.marker, "finn-only");
eq("Oskar's copy has no attempt", (saved("oskar").attempts || []).length, 0);
eq("Oskar's copy untouched by the view", saved("oskar").settings.marker, undefined);
eq("Oskar's store in memory untouched", store.getStore().attempts.length, 0);

/* Oskar saves later: Finn's result is not overwritten */
store.saveStore();
eq("Finn's result survives Oskar saving", saved("finn").attempts.length, 2);

/* Finn → Oskar → back to Finn, who practises more, then the old marking finishes */
store.setProfile("finn");
lock = store.childLock();
store.setProfile("oskar");
store.setProfile("finn");
store.recordAttempt({ mode: "science-practise", seconds: 5, items: [item] });   // newer progress (3 attempts)
lock.apply(() => {});
store.recordAttempt({ mode: "science-explain", seconds: 5, items: [item] }, lock);
eq("back to the same child: newer progress kept", saved("finn").attempts.length, 4);

/* the review's case: Finn → Oskar → Finn practises → Oskar → Finn's mark arrives (newer progress kept) */
store.setProfile("finn");
lock = store.childLock();
store.setProfile("oskar");
store.setProfile("finn");
for (let i = 0; i < 5; i++) store.recordAttempt({ mode: "science-practise", seconds: 5, items: [item] });
store.getStore().settings.newer = "yes";
store.saveStore();
const before = saved("finn").attempts.length;
store.setProfile("oskar");
eq("away again", lock.ok(), false);
lock.apply(st => { st.settings.lateMark = 3; });
store.recordAttempt({ mode: "science-explain", seconds: 5, items: [item] }, lock);
eq("A→B→A→B: Finn's newer attempts kept", saved("finn").attempts.length, before + 1);
eq("A→B→A→B: Finn's newer settings kept", saved("finn").settings.newer, "yes");
eq("A→B→A→B: the late mark is there", saved("finn").settings.lateMark, 3);
eq("A→B→A→B: Oskar untouched", (saved("oskar").attempts || []).length, 0);

/* same child re-read meanwhile (picked again on the start screen): the change lands in the live copy */
store.setProfile("finn");
lock = store.childLock();
store.setProfile("finn");
eq("re-read: same() false", lock.same(), false);
lock.apply(st => { st.settings.reread = 1; });
eq("re-read: change in the live copy", store.getStore().settings.reread, 1);
store.saveStore();
eq("re-read: and saved", saved("finn").settings.reread, 1);

console.log(fail ? `${fail} failed` : "All passed.");
process.exit(fail ? 1 : 0);
