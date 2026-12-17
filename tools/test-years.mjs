/* Who sees Year 6 SATs: Year 6 pupils only.   node tools/test-years.mjs */
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.location = { hash: "", replace() {} };
globalThis.addEventListener = () => {};
mem.studyden_family2 = JSON.stringify(["finn", "oskar"]);
mem.studyden_guests = JSON.stringify([
  { id: "gaaaaaaaa", name: "Six", year: "Year 6", account: true, setup: true },
  { id: "gbbbbbbbb", name: "Seven", year: "Year 7", account: true, setup: true }
]);
/* a device that was last left in Year 6 before the change */
mem.studyden_gbbbbbbbb = JSON.stringify({ version: 2, settings: { level: "primary", year: "Year 6" }, attempts: [], domainStats: {} });
const { profileById, stagesOf, yearsOf } = await import("../js/core/profiles.js");
const store = await import("../js/core/store.js");
const { subjectList } = await import("../js/core/subjects.js");
let fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`); };
for (const [id, sees] of [["finn", false], ["gbbbbbbbb", false], ["oskar", false], ["gaaaaaaaa", true]]) {
  const p = profileById(id);
  eq(`${p.name} (${p.year}): SATs in the subjects`, subjectList(p).some(s => s.key === "sats"), sees);
  eq(`${p.name}: may open SATs pages`, stagesOf(p).includes("primary"), sees);
  eq(`${p.name}: can pick Year 6`, yearsOf(p).some(y => y.year === "Year 6"), sees);
}
store.initStore();
store.setProfile("gbbbbbbbb");
eq("left in Year 6 before: now Year 7", store.currentYear(), "Year 7");
console.log(fail ? `${fail} failed` : "All passed.");
process.exit(fail ? 1 : 0);
