#!/usr/bin/env node
/* =========================================================
   Draws the Year 7 history pictures (Norman England and the
   Medieval Church) as SVG:
     node tools/build-history-art.mjs
   → data/content/secondary/history/<name>.svg

   Our own simple drawings: a motte-and-bailey castle, the feudal
   system and the Church hierarchy (pyramids), a sketch map of 1066
   and a timeline, plus the Bayeux Tapestry scene from the homework
   (tools/history-art/, a photo of the 1070s embroidery). Labelled parts use the science-diagram format
   (<g class="lbl" data-part="…">: leader, dot, name, empty letter
   badge), so the trainer can ask "which part is C?" and each one
   becomes a "Name the parts" set. The timeline is plain.
   ========================================================= */

import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "content", "secondary", "history");
mkdirSync(OUT, { recursive: true });

const FONT = "Andika, 'Comic Sans MS', system-ui, sans-serif";
const INK = "#17181a";

const STYLE = `
  <style>
    text { font-family: ${FONT}; font-size: 14px; fill: ${INK}; }
    .cap { font-size: 12px; fill: #5c5f63; }
    .lbl .leader { stroke: #3d4248; stroke-width: 1.3; fill: none; }
    .lbl .dot { fill: #3d4248; }
    .lbl .name { font-weight: 700; paint-order: stroke; stroke: rgba(255,255,255,0.9); stroke-width: 3px; }
    .lbl .letter { display: none; }
    .lbl .letter circle { fill: ${INK}; }
    .lbl .letter text { fill: #fff; font-weight: 700; font-size: 12px; }
    .quiz .lbl .name { display: none; }
    .quiz .lbl .letter { display: block; }
    .lbl.ask .leader { stroke: #c0392b; stroke-width: 2.5; }
    .lbl.ask .dot { fill: #c0392b; r: 6; }
    .lbl.ask .letter circle { fill: #c0392b; }
  </style>`;

const svg = (body, w, h, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="sci-fig" role="img" aria-label="${label}">${STYLE}\n${body}\n</svg>\n`;
const r1 = n => Math.round(n * 10) / 10;

/* Same label as the science, geography and RS diagrams. */
function label(part, name, [px, py], [tx, ty]) {
  const w = name.length * 7.6;
  const dx = px - tx, dy = py - ty;
  let lx = tx, ly = ty;
  if (Math.abs(dy) * (w / 2) > Math.abs(dx) * 9) ly = ty + Math.sign(dy) * 10;
  else lx = tx + Math.sign(dx) * (w / 2 + 3);
  const leader = Math.hypot(px - lx, py - ly) > 6 ? `<line class="leader" x1="${r1(lx)}" y1="${r1(ly)}" x2="${r1(px)}" y2="${r1(py)}"/>` : "";
  return `
  <g class="lbl" data-part="${part}">
    ${leader}
    <circle class="dot" cx="${r1(px)}" cy="${r1(py)}" r="3.5"/>
    <text class="name" x="${r1(tx)}" y="${r1(ty + 5)}" text-anchor="middle">${name}</text>
    <g class="letter"><circle cx="${r1(tx)}" cy="${r1(ty)}" r="10"/><text x="${r1(tx)}" y="${r1(ty + 4.5)}" text-anchor="middle"></text></g>
  </g>`;
}

const files = {};

/* ---------------- Motte-and-bailey castle ---------------- */
{
  const W = 680, H = 440;
  let b = "";
  /* ground */
  b += `<rect x="0" y="300" width="${W}" height="${H - 300}" fill="#dfe9c8"/>`;
  /* ditch (water-filled moat) round the bailey and the motte */
  b += `<ellipse cx="270" cy="338" rx="232" ry="66" fill="#9cc3dd" stroke="#5b8fb3" stroke-width="2"/>`;
  b += `<ellipse cx="490" cy="330" rx="122" ry="52" fill="#9cc3dd" stroke="#5b8fb3" stroke-width="2"/>`;
  /* bailey: a raised yard */
  b += `<ellipse cx="270" cy="330" rx="205" ry="50" fill="#cdb98a" stroke="#8a7445" stroke-width="2"/>`;
  /* buildings in the bailey */
  const hut = (x, y, w = 46, h = 26) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="#b98a55" stroke="#6d4c2a" stroke-width="1.5"/><path d="M${x - 5},${y - h} L${x + w / 2},${y - h - 18} L${x + w + 5},${y - h} Z" fill="#8c5a2b" stroke="#6d4c2a" stroke-width="1.5"/>`;
  b += hut(150, 336) + hut(222, 344, 54) + hut(300, 330, 40);
  /* palisade round the bailey: a row of stakes along the back and front */
  const stakes = (cx, cy, rx, ry, from, to, h) => {
    let s = "";
    for (let a = from; a <= to; a += 0.075) {
      const x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a);
      s += `<rect x="${r1(x - 3)}" y="${r1(y - h)}" width="6" height="${h}" fill="#a0723f" stroke="#5e4021" stroke-width="0.8"/>`;
    }
    return s;
  };
  b = b.replace(`<rect x="150"`, stakes(270, 330, 200, 46, Math.PI * 1.02, Math.PI * 1.98, 22) + `<rect x="150"`);
  b += stakes(270, 330, 200, 46, 0.05, Math.PI - 0.05, 18);
  /* motte: the earth mound */
  b += `<path d="M380,345 C420,240 450,170 470,150 L520,150 C540,170 575,250 600,342 C560,362 420,365 380,345 Z" fill="#a9b979" stroke="#6b7a3d" stroke-width="2"/>`;
  /* keep: wooden tower on top, with its own fence */
  b += `<rect x="470" y="88" width="50" height="64" fill="#b98a55" stroke="#6d4c2a" stroke-width="2"/>`;
  b += `<path d="M464,88 L495,62 L526,88 Z" fill="#8c5a2b" stroke="#6d4c2a" stroke-width="2"/>`;
  b += `<rect x="486" y="112" width="18" height="10" fill="#4a3320"/>`;
  b += `<line x1="495" y1="62" x2="495" y2="40" stroke="#4a3320" stroke-width="2"/><path d="M495,40 L515,46 L495,52 Z" fill="#c0392b"/>`;
  for (let x = 456; x <= 534; x += 8) b += `<rect x="${x}" y="140" width="6" height="16" fill="#a0723f" stroke="#5e4021" stroke-width="0.8"/>`;
  /* bridge / steps from bailey up the motte */
  b += `<path d="M400,318 L462,168" stroke="#6d4c2a" stroke-width="9" stroke-linecap="round"/>`;
  b += `<path d="M400,318 L462,168" stroke="#c49a63" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 5"/>`;
  /* gate on the front of the bailey */
  b += `<rect x="246" y="352" width="30" height="28" fill="#6d4c2a"/>`;

  b += label("keep", "Keep", [495, 100], [600, 60]);
  b += label("motte", "Motte", [540, 260], [628, 210]);
  b += label("bailey", "Bailey", [190, 318], [130, 200]);
  b += label("palisade", "Palisade (fence)", [96, 352], [80, 300]);
  b += label("ditch", "Ditch (moat)", [140, 386], [86, 420]);
  b += label("bridge", "Bridge", [430, 245], [350, 175]);
  b += label("gate", "Gatehouse", [262, 366], [300, 425]);
  files.castle = svg(b, W, H, "A motte-and-bailey castle");
}

/* ---------------- Pyramids: the feudal system and the Church ---------------- */
function pyramid(levels, colours, extra = "") {
  const W = 660, H = 430, top = 30, base = 390, cx = 250, half = 210;
  const n = levels.length, step = (base - top) / n;
  let b = "";
  levels.forEach(([part, name, note], i) => {
    const y0 = top + i * step, y1 = y0 + step;
    const w0 = half * (i / n), w1 = half * ((i + 1) / n);
    b += `<path d="M${r1(cx - w0)},${r1(y0)} L${r1(cx + w0)},${r1(y0)} L${r1(cx + w1)},${r1(y1)} L${r1(cx - w1)},${r1(y1)} Z" fill="${colours[i]}" stroke="#4a4a4a" stroke-width="2"/>`;
    const ym = (y0 + y1) / 2 + (i === 0 ? 14 : 0);
    if (note) b += `<text x="${cx}" y="${r1(ym + 22)}" text-anchor="middle" class="cap">${note}</text>`;
    b += label(part, name, [cx, ym], [560, ym - 6]);
  });
  return svg(b + extra, W, H, "Pyramid");
}
{
  const arrows = `
    <defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#6d4c2a"/></marker></defs>
    <path d="M30,80 L30,360" stroke="#6d4c2a" stroke-width="2.5" marker-end="url(#ah)"/>
    <text x="40" y="230" class="cap" transform="rotate(90 40 230)" text-anchor="middle">land and protection go down</text>
    <path d="M470,360 L470,80" stroke="#6d4c2a" stroke-width="2.5" marker-end="url(#ah)"/>
    <text x="490" y="230" class="cap" transform="rotate(-90 490 230)" text-anchor="middle">loyalty, service, taxes and food go up</text>`;
  files.feudal = pyramid([
    ["king", "The King", ""],
    ["barons", "Barons", "land from the King"],
    ["knights", "Knights", "land from a baron"],
    ["peasants", "Peasants (villeins)", "work the land"]
  ], ["#f2d16b", "#e9b87c", "#c9d8a8", "#d8cfc0"], arrows).replace('aria-label="Pyramid"', 'aria-label="The feudal system"');
  files.church = pyramid([
    ["pope", "The Pope", ""],
    ["archbishops", "Archbishops", "Canterbury, York"],
    ["bishops", "Bishops", "run a diocese"],
    ["priests", "Priests", "run a parish"]
  ], ["#f2d16b", "#c8b6e2", "#a9c7e8", "#d8cfc0"]).replace('aria-label="Pyramid"', 'aria-label="The hierarchy of the Medieval Church"');
}

/* ---------------- Sketch map of 1066 (not to scale) ---------------- */
{
  const W = 620, H = 560;
  let b = `<rect width="${W}" height="${H}" fill="#cfe3f1"/>`;
  /* England and Wales, very roughly; Scotland cut off at the top */
  b += `<path d="M215,20 L300,22 L318,70 L350,120 L372,160 L400,205 L392,232 L420,250 L455,272 L470,300 L512,330 L525,360 L500,378 L470,385 L440,400 L398,410 L350,408 L300,415 L250,420 L205,428 L170,440 L130,452 L110,440 L150,420 L190,400 L215,370 L180,350 L150,345 L120,320 L150,300 L175,282 L160,255 L190,232 L215,210 L222,170 L205,130 L215,90 Z" fill="#e8e2c8" stroke="#8a8263" stroke-width="2"/>`;
  /* the Humber */
  b += `<path d="M420,250 L380,238" stroke="#cfe3f1" stroke-width="7" stroke-linecap="round"/>`;
  /* Normandy (France) */
  b += `<path d="M300,545 L330,500 L380,488 L430,500 L470,492 L520,505 L560,490 L620,486 L620,560 L300,560 Z" fill="#e8e2c8" stroke="#8a8263" stroke-width="2"/>`;
  b += `<text x="470" y="535" text-anchor="middle" class="cap">NORMANDY (France)</text>`;
  b += `<text x="540" y="90" text-anchor="middle" class="cap">to Norway →</text>`;
  b += `<text x="200" y="60" class="cap">ENGLAND</text>`;
  const town = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#2b2b2b"/>`;
  b += town(360, 218) + town(378, 212) + town(360, 228) + town(418, 384) + town(452, 380) + town(398, 345);
  /* routes */
  b += `<defs><marker id="m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#555"/></marker>
    <marker id="r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#c0392b"/></marker></defs>`;
  b += `<path d="M560,110 C520,170 470,220 425,246" fill="none" stroke="#555" stroke-width="2" stroke-dasharray="6 5" marker-end="url(#m)"/>`;
  b += `<path d="M440,496 C440,450 425,420 420,396" fill="none" stroke="#555" stroke-width="2" stroke-dasharray="6 5" marker-end="url(#m)"/>`;
  b += `<path d="M398,345 C395,300 380,260 370,232" fill="none" stroke="#c0392b" stroke-width="2.5" marker-end="url(#r)"/>`;
  b += `<path d="M372,226 C385,280 410,320 446,368" fill="none" stroke="#c0392b" stroke-width="2.5" stroke-dasharray="2 4" marker-end="url(#r)"/>`;
  b += `<text x="300" y="300" class="cap" fill="#c0392b">Harold's march</text>`;
  b += label("humber", "River Humber", [415, 248], [520, 250]);
  b += label("fulford", "Fulford (York)", [360, 228], [250, 250]);
  b += label("stamford", "Stamford Bridge", [378, 212], [430, 168]);
  b += label("london", "London", [398, 345], [300, 345]);
  b += label("pevensey", "Pevensey", [418, 384], [330, 440]);
  b += label("hastings", "Hastings", [452, 380], [545, 420]);
  b += `<text x="${W - 10}" y="${H - 8}" text-anchor="end" class="cap">sketch map — not to scale</text>`;
  files.map1066 = svg(b, W, H, "Sketch map of England in 1066");
}

/* ---------------- Timeline ---------------- */
{
  const ev = [
    ["5 Jan 1066", "Edward the Confessor dies"],
    ["6 Jan 1066", "Harold Godwinson crowned"],
    ["20 Sept 1066", "Battle of Fulford"],
    ["25 Sept 1066", "Battle of Stamford Bridge"],
    ["28 Sept 1066", "William lands at Pevensey"],
    ["14 Oct 1066", "Battle of Hastings"],
    ["25 Dec 1066", "William crowned King"],
    ["1069–70", "Harrying of the North"],
    ["1070", "Lanfranc, Archbishop of Canterbury"],
    ["1086", "Domesday Book completed"],
    ["1087", "William dies"]
  ];
  const W = 640, row = 40, top = 30, H = top + ev.length * row + 10, x = 170;
  let b = `<line x1="${x}" y1="${top - 10}" x2="${x}" y2="${H - 20}" stroke="#6d4c2a" stroke-width="4"/>`;
  ev.forEach(([d, e], i) => {
    const y = top + i * row + 10;
    const big = i < 7;
    b += `<circle cx="${x}" cy="${y}" r="${big ? 8 : 6}" fill="${big ? "#c0392b" : "#6d4c2a"}"/>`;
    b += `<text x="${x - 18}" y="${y + 5}" text-anchor="end" font-weight="700">${d}</text>`;
    b += `<text x="${x + 20}" y="${y + 5}">${e}</text>`;
  });
  files.timeline = svg(b, W, H, "Timeline 1066 to 1087");
}

/* ---------------- A Doom painting (our own simple drawing, laid out like the Coventry Doom) ----------------
   Jesus in judgement in the middle; on his right (our left) the saved rise from their graves and
   climb to Heaven, where St Peter waits with the key; on his left (our right) devils drag sinners
   to the mouth of Hell. Mary pleads for the sinners; an angel blows the last trumpet. */
{
  const W = 700, H = 420;
  let b = `<rect width="${W}" height="${H}" fill="#e9dcc0"/>`;
  b += `<path d="M0,420 L0,300 Q350,230 700,300 L700,420 Z" fill="#cdbb93"/>`;
  const person = (x, y, s = 1, col = "#f0d9b5") => `<g transform="translate(${x},${y}) scale(${s})"><circle cx="0" cy="-26" r="7" fill="${col}" stroke="#5a4630"/><path d="M-7,-18 L7,-18 L9,8 L-9,8 Z" fill="${col}" stroke="#5a4630"/></g>`;
  const halo = (x, y, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e3b23c" opacity="0.8"/>`;
  /* Jesus on a rainbow, the world at his feet */
  b += `<path d="M250,150 Q350,60 450,150" fill="none" stroke="#c0392b" stroke-width="6"/><path d="M262,152 Q350,78 438,152" fill="none" stroke="#e3b23c" stroke-width="6"/>`;
  b += halo(350, 70, 20) + `<circle cx="350" cy="72" r="13" fill="#f0d9b5" stroke="#5a4630"/>`;
  b += `<path d="M330,88 L370,88 L390,170 L310,170 Z" fill="#b3412f" stroke="#5a4630"/>`;
  b += `<path d="M330,96 L300,70 M370,96 L400,70" stroke="#5a4630" stroke-width="6" stroke-linecap="round"/>`;
  b += `<circle cx="350" cy="190" r="18" fill="#9cc3dd" stroke="#5a4630"/><path d="M332,190 H368 M350,172 V208" stroke="#5a4630"/>`;
  /* apostles either side */
  for (const x of [215, 245, 455, 485]) b += halo(x, 106) + person(x, 132, 0.95, "#d8c39a");
  /* Mary pleading (on Jesus's right, our left) */
  b += halo(275, 186) + person(275, 212, 1, "#7a93c4");
  /* angel with trumpet, top left */
  b += `<path d="M90,70 L140,52 L144,64 Z" fill="#e3b23c" stroke="#8a6b1f"/>` + person(78, 92, 1, "#fff") + `<path d="M62,70 Q50,50 66,52 M92,70 Q104,50 90,52" stroke="#bbb" fill="none" stroke-width="5"/>`;
  /* Heaven: a gateway with St Peter and his key, people climbing steps */
  b += `<rect x="20" y="150" width="70" height="110" fill="#f6efdc" stroke="#8a6b1f" stroke-width="2"/><path d="M20,150 L55,120 L90,150" fill="#e3b23c" stroke="#8a6b1f"/>`;
  b += halo(105, 192) + person(105, 218, 1, "#e8c46a") + `<path d="M118,206 l14,-6 m-4,2 v6 m4,-8 v6" stroke="#8a6b1f" stroke-width="3"/>`;
  for (let i = 0; i < 4; i++) b += `<rect x="${92 + i * 22}" y="${262 - i * 14}" width="26" height="8" fill="#b89a6a"/>`;
  b += person(150, 246, 0.8) + person(172, 270, 0.8);
  /* the dead rising from their graves */
  for (const [x, y] of [[150, 360], [230, 375], [320, 360], [400, 378]]) b += `<rect x="${x - 26}" y="${y - 6}" width="52" height="16" fill="#5a4630"/>` + person(x, y - 4, 0.75);
  /* Hell: the open mouth of a monster, devils, sinners */
  b += `<path d="M560,250 Q650,200 690,290 Q700,380 620,400 Q560,410 540,350 Z" fill="#4b5d3a" stroke="#2b3520" stroke-width="2"/>`;
  b += `<path d="M560,300 Q620,280 660,320 Q640,380 580,372 Q556,340 560,300 Z" fill="#d35400"/><circle cx="640" cy="250" r="9" fill="#fff"/><circle cx="642" cy="250" r="4" fill="#000"/>`;
  b += `<path d="M562,302 l8,10 l8,-10 l8,10 l8,-10 l8,10 l8,-10" fill="none" stroke="#fff" stroke-width="3"/>`;
  const devil = (x, y) => `<g transform="translate(${x},${y})"><circle cx="0" cy="-26" r="8" fill="#3d2b2b"/><path d="M-6,-32 l-4,-8 M6,-32 l4,-8" stroke="#3d2b2b" stroke-width="3"/><path d="M-8,-18 L8,-18 L10,8 L-10,8 Z" fill="#3d2b2b"/><path d="M10,0 q14,4 8,16" stroke="#3d2b2b" fill="none" stroke-width="2"/></g>`;
  b += devil(520, 250) + person(500, 252, 0.85) + devil(470, 300) + person(450, 300, 0.85);
  b += label("jesus", "Jesus the judge", [350, 120], [350, 18]);
  b += label("mary", "Mary pleads", [275, 200], [230, 262]);
  b += label("angel", "Angel's trumpet", [130, 60], [180, 28]);
  b += label("peter", "St Peter, key", [105, 205], [70, 300]);
  b += label("heaven", "Heaven", [55, 200], [55, 105]);
  b += label("graves", "The dead rise", [230, 370], [300, 410]);
  b += label("devil", "Devil", [470, 285], [430, 232]);
  b += label("hell", "Mouth of Hell", [610, 340], [610, 196]);
  files.doom = svg(b, W, H, "A Doom painting of the Last Judgement");
}

/* ---------------- Source: the Bayeux Tapestry (public-domain artwork, 1070s) ----------------
   The scene from the Battle of Hastings homework ("Source A"): HIC HAROLD REX INTERFECTUS EST.
   The photo lives in tools/history-art/ and is embedded, so the page needs no other file. */
{
  const jpg = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "history-art", "tapestry-harold-death.jpg")).toString("base64");
  files.tapestry = svg(`<image href="data:image/jpeg;base64,${jpg}" x="0" y="0" width="1000" height="424"/>`, 1000, 424,
    "The Bayeux Tapestry: the death of King Harold");
}

for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT, `${name}.svg`), text);
console.log(`Wrote ${Object.keys(files).length} pictures to ${OUT}`);
