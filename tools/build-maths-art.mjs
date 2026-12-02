#!/usr/bin/env node
/* =========================================================
   Draws the Year 7 maths homework diagrams into
   data/content/secondary/maths/<name>.svg with the same
   drawAngles() the generated questions use (js/gen/angles.js).
   Edit the specs here, then: node tools/build-maths-art.mjs
   Parts go anticlockwise from `start` and add up to 360
   (a straight line: its parts + one unlabelled 180).
   ========================================================= */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drawAngles } from "../js/gen/angles.js";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "data/content/secondary/maths");
const L = (v, label) => ({ v, label });
const RT = { v: 90, right: true };
const line = (start, ...parts) => ({ start, parts: [...parts, { v: 180 }] });
const point = (start, ...parts) => ({ start, parts });

/* HW Y7 7.1 Angles — redrawn (same numbers, our drawings) */
const ART = {
  "hw71-1a": line(-15, L(131, "131°"), L(49, "x")),
  "hw71-1b": line(-100, L(82, "82°"), L(98, "x")),
  "hw71-1c": line(15, L(75, "75°"), L(80, "80°"), L(25, "x")),
  "hw71-2a": point(35, L(72, "x"), L(288, "288°")),
  "hw71-2b": point(-110, L(195, "x"), L(165, "165°")),
  "hw71-2c": point(35, L(48, "x"), L(152, "152°"), L(160, "160°")),
  "hw71-3a": line(-15, RT, L(17, "x"), L(73, "73°")),
  "hw71-3b": line(-100, L(38, "x"), RT, L(52, "52°")),
  "hw71-3c": line(-10, L(23, "23°"), RT, L(39, "x"), L(28, "28°")),
  "hw71-4a": point(90, RT, L(48, "x"), L(222, "222°")),
  "hw71-4b": point(70, L(55, "55°"), L(51, "x"), L(164, "164°"), RT),
  "hw71-5a": line(40, L(31, "x"), L(31, "x"), L(118, "118°")),
  "hw71-5b": line(-65, L(45, "x"), RT, L(45, "x")),
  "hw71-5c": line(-15, L(78, "78°"), L(68, "2x"), L(34, "x")),
  "hw71-5d": line(30, L(67.5, "3x"), RT, L(22.5, "x")),
  "hw71-6a": point(60, L(36, "36°"), L(144, "y"), L(36, "x"), { v: 144 }),
  "hw71-6b": point(45, L(76, "76°"), L(142, "x"), L(142, "x")),
  "hw71-6c": point(85, L(108, "2x"), RT, L(162, "3x")),
  "hw71-6d": point(35, L(51, "x"), L(76, "76°"), L(53, "53°"), { v: 51 }, L(129, "y"))
};
/* 2d: 52° + 210° + x = 360° */
ART["hw71-2d"] = point(90, L(52, "52°"), L(98, "x"), L(210, "210°"));

for (const [name, spec] of Object.entries(ART)) writeFileSync(join(OUT, `${name}.svg`), drawAngles(spec) + "\n");
console.log(`${Object.keys(ART).length} diagrams → ${OUT}`);
