/* The algebra marker (js/core/algebra.js): node tools/test-algebra.mjs */
import { checkAlgebra, parseAlg, formatPoly } from "../js/core/algebra.js";
let pass = 0, fail = 0;
const t = (name, got, want) => { if (got === want) pass++; else { fail++; console.log(`✗ ${name}: got ${got}, want ${want}`); } };
const ok = (q, typed) => checkAlgebra(q, typed).ok;
const tip = (q, typed) => checkAlgebra(q, typed).tip || "";

const ex = { match: "expand", answer: "3x + 12", tips: [["3x + 4", "Multiply every term inside the bracket."]] };
for (const a of ["3x + 12", "3x+12", "12 + 3x", "+3x + 12", "3 x + 12", "3*x+12", "3·x + 12", "12+3x "]) t(`expand ok: ${a}`, ok(ex, a), true);
for (const a of ["3(x + 4)", "3x + 4", "x + 12", "3x + 10 + 2", "15x", "", "3x +", "hello"]) t(`expand wrong: ${a}`, ok(ex, a), false);
t("tip: brackets left", tip(ex, "3(x+4)").includes("brackets"), true);
t("tip: collect", tip(ex, "3x + 10 + 2").includes("collect"), true);
t("tip: own slip", tip(ex, "4 + 3x").includes("every term"), true);

const sq = { match: "expand", answer: "x² − 5x" };
for (const a of ["x^2 - 5x", "x² − 5x", "x2 - 5x", "-5x + x^2", "x*x - 5x"]) t(`powers: ${a}`, ok(sq, a), a !== "x*x - 5x");
t("x*x not simplified", tip(sq, "x*x - 5x") === "" || ok(sq, "x*x - 5x") === false, true);

const fa = { match: "factor", answer: "6(x + 2)" };
for (const a of ["6(x + 2)", "6(2 + x)", "(x + 2)6", "6(x+2)", "6 × (x + 2)", "−6(−x − 2)"]) t(`factor ok: ${a}`, ok(fa, a), true);
for (const a of ["3(2x + 4)", "2(3x + 6)", "6x + 12", "6(x + 12)", "6(x)"]) t(`factor wrong: ${a}`, ok(fa, a), false);
t("tip: not fully", tip(fa, "2(3x + 6)").includes("fully"), true);
t("tip: no brackets", tip(fa, "6x + 12").includes("brackets"), true);
t("tip: check by expanding", tip(fa, "6(x + 12)").includes("multiply"), true);

const ff = { match: "factor", answer: "4x(x + 2)" };
for (const a of ["4x(x + 2)", "4x(2 + x)", "x(4x+8)", "4(x² + 2x)", "2x(2x + 4)"]) t(`fully: ${a}`, ok(ff, a), a === "4x(x + 2)" || a === "4x(2 + x)");

t("format", formatPoly(parseAlg("2(x - 3) + 4x^2 - x").poly), "4x² + x − 6");
t("format 1s", formatPoly(parseAlg("x(x - 1)").poly), "x² − x");
t("two letters", ok({ match: "expand", answer: "10a − 15b" }, "-15b + 10a"), true);
console.log(fail ? `${fail} failed, ${pass} passed` : `All passed (${pass}).`);
process.exit(fail ? 1 : 0);
