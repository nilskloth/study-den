#!/usr/bin/env node
/* =========================================================
   Writes the Year 7 history bank (Norman England and the
   Medieval Church):
     node tools/make-history-bank.mjs
   → data/content/secondary/history.json

   Edit this script, not the JSON. Question ids are
   "hi-<prefix>-NN", counted per topic in the order written here:
   add new questions at the END of a topic (or replace a retired
   one with skip()), never in the middle, or progress is lost.

   Sources: the teacher's revision booklet ("Norman England and the
   Medieval Church", Dec 2026 — the core of the assessment), the
   Battle of Hastings homework sheet, Finn's workbook (Sept–Dec 2026)
   and the Mid-Point Knowledge assessment (27 Nov). The notes and
   questions are ours; the booklet's "Memory master" questions and
   "Correct the mistakes" statements are kept as printed.
   ========================================================= */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "content", "secondary", "history.json");

let prefix = "", n = 0;
const id = () => `hi-${prefix}-${String(++n).padStart(2, "0")}`;
const skip = () => { n++; return null; };
const S = (stem, answer, choices, explain, more = {}) => ({ id: id(), type: "short", stem, answer, ...more, choices, explain });
const M = (stem, answer, choices, explain) => ({ id: id(), type: "mcq", stem, answer, choices, explain });
const T = (stem, answer, explain) => ({ id: id(), type: "tf", stem, answer, explain });
const E = (stem, marks, points, award, modelAnswer, tip) => ({
  id: id(), type: "explain", marks, stem,
  markScheme: { acceptablePoints: points.map(point => ({ point })), award, modelAnswer }, ...(tip ? { tip } : {})
});
const EI = (image, ...args) => ({ ...E(...args), image });
const topic = (p, t, qs) => { prefix = p; n = 0; return { ...t, questions: qs().filter(Boolean) }; };

/* the same names come up again and again */
const HAROLD = { accept: ["Harold", "King Harold", "Harold II", "Harold Godwinson (Earl of Wessex)"], reject: ["Harald", "Harald Hardrada"] };
const HARALD = { accept: ["Hardrada", "Harald", "Harald Sigurdsson", "King Harald of Norway"], reject: ["Harold", "Harold Godwinson"] };
const WILLIAM = { accept: ["William", "William of Normandy", "Duke William", "William the Conqueror", "William I"] };

/* the booklet's key word challenge (Challenge 2) */
const KEYWORDS = [
  ["succession", "who takes over as ruler when the king or queen dies"],
  ["heir", "the person who has the right to take over (the throne) next"],
  ["conquest", "taking control of a country by force"],
  ["shield wall", "rows of soldiers shoulder to shoulder with overlapping shields"],
  ["feigned retreat", "pretending to run away to trick the enemy into chasing"],
  ["rebellion", "fighting against the people in charge"],
  ["motte", "the tall earth mound of a castle, with the keep on top"],
  ["bailey", "the yard of a castle, inside a fence, where soldiers lived"],
  ["feudal system", "land given in return for loyalty and service, from the king down to the peasants"],
  ["patronage", "giving land, jobs or rewards to loyal supporters (and taking them away)"],
  ["Domesday Book", "William's 1086 survey of who owned what in England"],
  ["archbishop", "the most senior bishop in an area (Canterbury or York)"]
];

/* what a 1-mark definition must contain (the marker's point); otherwise the KEYWORDS meaning */
const DEF_POINTS = {
  succession: "who becomes the next ruler (takes the throne) when a king or queen dies",
  heir: "the person with the right to inherit / become the next king (or take over)",
  conquest: "taking over a country or land by force",
  "shield wall": "soldiers standing in a line with shields overlapping to protect each other",
  "feigned retreat": "pretending to run away so the enemy chases you and breaks formation",
  rebellion: "an uprising / fighting against the ruler or people in power",
  motte: "the raised earth mound of a castle (with the keep on top)",
  bailey: "the enclosed yard/courtyard of a castle, surrounded by a fence (palisade)",
  "feudal system": "a system where land was given in return for loyalty and service (king → barons → knights → peasants)",
  patronage: "giving land, jobs or rewards to loyal supporters (to keep their loyalty)",
  "Domesday Book": "William's survey (1086) recording who owned land and what it was worth, for tax",
  archbishop: "the most senior bishop, in charge of the other bishops in a large area (Canterbury or York)"
};

/* The booklet's six challenges: every booklet question gets its challenge and section, so the
   assessment card can test each challenge on its own (quick test + written answers). */
const CHALLENGES = [
  { n: 1, title: "Memory master", text: "Answer from memory: ten quick questions on 1066, castles, Domesday, the Harrying and the Church." },
  { n: 2, title: "The Norman knowledge organiser", text: "Three facts for each topic, plus the key word challenge: write a definition for each word." },
  { n: 3, title: "The Medieval Church", text: "The hierarchy, why the Church was so important, and correct the historical mistakes." },
  { n: 4, title: "Historical detective", also: ["sources"], text: "Source A (the Bayeux Tapestry) and Source B (the Coventry Doom): observation, inference, own knowledge, provenance, purpose, usefulness, limitation." },
  { n: 5, title: "Prepare for extended writing", also: ["control"], text: "Explain why events happened and why they were important: the planning grid for William's methods of control." },
  { n: 6, title: "The final revision quiz", text: "15 questions, as printed — no notes." }
];
const MEMORY_WRITTEN = ["What was a motte-and-bailey castle?", "What was the purpose of the Domesday Book?", "What was the Harrying of the North?", "What was a monastery?", "What was a tithe?"];
const SECTIONS = [
  [q => /^Name three/.test(q.stem) || +q.id.slice(-2) <= 10 || MEMORY_WRITTEN.includes(q.stem), 1, "Memory master"],
  [q => /^Key word/.test(q.stem), 2, "Key word challenge: write a definition"],
  [q => /^(Succession crisis|Battles of 1066|Battle of Hastings|Norman castles|Feudal system|Harrying of the North|Domesday Book|Norman Church):/.test(q.stem), 2, "The knowledge organiser"],
  [q => /^Which method of control do you think/.test(q.stem), 2, "Stretch and challenge"],
  [q => /^Put the Church in order/.test(q.stem), 3, "Task A: the hierarchy of the Church"],
  [q => /^Why was the Church important/.test(q.stem), 3, "Task B: why was the Church so important?"],
  [q => /^Rewrite this correctly/.test(q.stem) || q.type === "tf", 3, "Task C: correct the historical mistakes"],
  [q => /^Why might medieval people have feared/.test(q.stem), 3, "Stretch and challenge"],
  [q => /^Source A/.test(q.stem), 4, "Source A: the Bayeux Tapestry"],
  [q => /^Source B/.test(q.stem), 4, "Source B: the Coventry Doom"],
  [q => /^Method of control/.test(q.stem), 5, "Task A: build an explanation (the planning grid)"],
  [q => /^Explain why/.test(q.stem), 5, "Explain why it happened and why it was important"],
  [q => /^Quiz \d+\./.test(q.stem), 6, "The final revision quiz"]
];
/* (array order only changes list order; ids were given when written, so progress is kept) */
const grouped = qs => {
  const at = q => SECTIONS.findIndex(([test]) => test(q));
  const out = qs.filter(Boolean).map(q => {
    const i = at(q);
    if (i < 0) throw new Error(`booklet question without a challenge: ${q.id} ${q.stem}`);
    return { ...q, challenge: SECTIONS[i][1], group: `Challenge ${SECTIONS[i][1]} · ${SECTIONS[i][2]}` };
  });
  return out.map((q, k) => [q, k]).sort(([a, i], [b, j]) => (a.challenge - b.challenge) || (at(a) - at(b)) || (i - j)).map(([q]) => q);
};

const topics = [];

/* ------------------------------------------------------------------ */
topics.push(topic("bk", {
  id: "booklet", sheet: true, prep: true, date: "2026-12-11", challenges: CHALLENGES,
  covers: ["succession", "battles", "hastings", "castles", "feudal", "harrying", "domesday", "norman-church", "medieval-church", "sources", "control"],
  title: "Assessment: Norman England and the Medieval Church",
  source: "From the teacher's revision booklet (Year 7 History – Independent Revision Lesson): every challenge — Memory master, the knowledge organiser and key words, the Medieval Church (hierarchy, Task B, correct the mistakes), Historical detective (Source A the Bayeux Tapestry, Source B the Coventry Doom), the planning grid and the 15-question final quiz — with the questions as printed. The answers are ours. “Practise all of it” mixes these with every topic the booklet lists.",
  summary: "Everything the booklet says to revise: the succession crisis, the battles of 1066, why William won, castles, the feudal system, the Harrying of the North, the Domesday Book, the Church, and using sources.",
  images: [{ file: "timeline", caption: "The big dates, 1066 to 1087." }, { file: "tapestry-battle", caption: "Source A (the booklet): the Bayeux Tapestry, 1070s — Norman knights on horseback charge the English shield wall; the dead lie in the border below. (Public domain.)" }, { file: "coventry-doom", caption: "Source B (the booklet): the Coventry Doom, Holy Trinity Church, Coventry (about 1435), painted above the chancel arch so everyone saw it during services. Photo © Philip Halling, CC BY-SA 2.0." }],
  table: {
    title: "Am I assessment ready? (the booklet's checklist)",
    head: ["Topic", "Can I…"],
    rows: [
      ["The succession crisis of 1066", "name the four claimants and give each one's claim?"],
      ["The battles of 1066", "say who fought and who won at Fulford, Stamford Bridge and Hastings, with dates?"],
      ["Why William won at Hastings", "give three reasons, and say which was most important and why?"],
      ["Norman castles", "label a motte and bailey and explain how castles helped William control England?"],
      ["The feudal system", "draw the pyramid and say what each group gave and got?"],
      ["The Harrying of the North", "say why William did it, what happened and what it led to?"],
      ["The Domesday Book", "say when, what was recorded and why it was useful?"],
      ["Norman changes to the Church", "say who Lanfranc was and two changes William made?"],
      ["Medieval beliefs and the power of the Church", "explain Heaven, Hell, Purgatory, tithes and why people obeyed the Church?"],
      ["Life in a monastery", "describe what monks did each day and how monasteries helped people?"],
      ["Analysing sources", "use the seven skills: observation, inference, own knowledge, provenance, purpose, usefulness, limitation?"],
      ["Writing detailed explanations", "write a PEEL paragraph: point, evidence, explain, link?"]
    ]
  },
  facts: [
    "**1066 in order:** Edward the Confessor dies (5 Jan) → Harold Godwinson crowned (6 Jan) → **Fulford** (20 Sept) → **Stamford Bridge** (25 Sept) → William lands at **Pevensey** (28 Sept) → **Hastings** (14 Oct) → William crowned on **Christmas Day** 1066.",
    "**After 1066, how William kept control:** castles, the feudal system, the **Harrying of the North** (1069–70), changes to the Church (**Lanfranc**, 1070) and the **Domesday Book** (1086). William died in 1087.",
    "**The Medieval Church:** the **Pope** at the top, then archbishops, bishops and priests. People believed in **Heaven, Hell and Purgatory**, paid a **tithe** (a tenth) to the Church, and the Church ran monasteries, schools and care for the sick.",
    "**Sources:** for the **Bayeux Tapestry** and **Doom paintings**, practise all seven skills with the sentence starters: “In the source, I can see…”, “This suggests that…”, “From my own knowledge, I know that…”, “The source was created by…”, “The source may have been created to…”, “This source is useful to a historian because…”, “However, the source may be limited because…”.",
    "**Extended writing:** don't just remember facts — explain **why** things happened and **why they mattered**. Use PEEL: **P**oint, **E**vidence, **E**xplain, **L**ink back to the question."
  ],
  keywords: KEYWORDS
}, () => grouped([
  /* Challenge 1: Memory master, as printed */
  S("Who was King of England at the beginning of 1066?", "Edward the Confessor", ["Harold Godwinson", "William of Normandy", "Edgar Aetheling"],
    "Edward the Confessor was king until he died on 5 January 1066, with no children — which started the succession crisis.",
    { accept: ["Edward", "King Edward", "Edward the confessor"] }),
  E("Name three people who wanted to become King of England in 1066.", 3,
    ["Harold Godwinson", "William, Duke of Normandy", "Harald Hardrada (King of Norway)", "Edgar Aetheling"],
    { "1": "one claimant named", "2": "two claimants named", "3": "three claimants named" },
    "Harold Godwinson, William Duke of Normandy and Harald Hardrada (Edgar Aetheling also had a claim).",
    "Spell the two Harolds carefully: Harold Godwinson (English) and Harald Hardrada (Norwegian)."),
  S("Who won the Battle of Stamford Bridge?", "Harold Godwinson", ["Harald Hardrada", "William of Normandy", "Tostig"],
    "Harold Godwinson's army surprised and beat Harald Hardrada and Tostig at Stamford Bridge on 25 September 1066.", HAROLD),
  S("Who won the Battle of Hastings?", "William of Normandy", ["Harold Godwinson", "Harald Hardrada", "Edgar Aetheling"],
    "William of Normandy won on 14 October 1066; Harold Godwinson was killed.", WILLIAM),
  M("What was a motte-and-bailey castle?", "a wooden tower on an earth mound (motte), above a fenced yard (bailey)",
    ["a stone palace where the king lived", "a church with a tall tower", "a Saxon village with a wall"],
    "The first Norman castles: a keep on a motte, with a bailey (yard) round it, a palisade fence and a ditch. Quick to build, hard to attack."),
  M("What was the purpose of the Domesday Book?", "to record who owned what land and property, so William knew what taxes he could collect",
    ["to list everyone who fought at Hastings", "to write down the laws of the Church", "to tell the story of the Norman Conquest"],
    "The 1086 survey recorded land, people, animals and how much everything was worth — so William knew what he owned, what he could tax and who owed him what."),
  M("What was the Harrying of the North?", "William's destruction of villages, crops and animals in the north (1069–70) to crush a rebellion",
    ["a Viking raid on the north of England", "a battle between Harold and Hardrada", "a tax collected in the north"],
    "After a rebellion in the north, William's soldiers burned villages, crops and animals. Thousands died in the famine that followed."),
  S("Who was the leader of the Catholic Church?", "the Pope", ["the Archbishop of Canterbury", "the King", "a bishop"],
    "The Pope, in Rome, was head of the Catholic Church across western Europe.", { accept: ["Pope", "The Pope"], reject: ["priest", "bishops"] }),
  M("What was a monastery?", "a place where monks lived, prayed and worked together", ["a castle for knights", "a market town", "a school only for princes"],
    "Monks lived in monasteries under strict rules: praying many times a day, working, studying, copying books and caring for the sick and poor."),
  M("What was a tithe?", "a tenth of what people earned or grew, paid to the Church", ["a payment from the Church to peasants", "a type of castle", "a religious painting"],
    "Tithe means a tenth: everyone gave a tenth of their crops, animals or earnings to the Church."),
  /* Challenge 3 Task A: the hierarchy */
  M("Put the Church in order, from most powerful to least powerful.", "Pope → Archbishops → Bishops → Priests",
    ["Archbishops → Pope → Bishops → Priests", "Pope → Bishops → Archbishops → Priests", "Priests → Bishops → Archbishops → Pope"],
    "The Pope leads the whole Church; archbishops (Canterbury and York in England) are above bishops; priests look after one parish."),
  /* Challenge 3 Task C: correct the mistakes, as printed (all are false) */
  T("Medieval people did not believe in life after death.", false,
    "The mistake: medieval people **did** believe in life after death — in Heaven, Hell and Purgatory."),
  T("The Pope was the least powerful member of the Church.", false,
    "The mistake: the Pope was the **most** powerful member of the Church."),
  T("Monks spent all their time fighting in battles.", false,
    "The mistake: monks spent their time **praying**, working, studying and copying books — not fighting."),
  T("A tithe was a payment made by the Church to peasants.", false,
    "The mistake: a tithe was a payment made **by peasants (and everyone) to the Church** — a tenth of what they produced."),
  T("Monasteries were only used for praying.", false,
    "The mistake: monasteries were also used for **caring for the sick and poor, teaching, copying books and giving travellers a place to stay**."),
  T("William allowed all Anglo-Saxon bishops to remain in power.", false,
    "The mistake: William **replaced** most Anglo-Saxon bishops with Normans (by 1087 only one English bishop was left)."),
  E("Which method of control do you think was most effective for William? Explain your choice.", 6,
    ["names a method (castles, the feudal system, the Harrying of the North, the Domesday Book or changes to the Church)",
      "describes what William did (e.g. built about 500 castles / gave land for loyalty / destroyed the north 1069–70 / surveyed land in 1086 / made Lanfranc archbishop)",
      "explains how it helped him control England (e.g. soldiers could crush rebellions quickly / barons owed him loyalty and knights / fear stopped more rebellions / he knew what to tax / priests taught obedience)",
      "uses a specific fact or date as evidence",
      "compares it with at least one other method",
      "reaches a clear judgement linked back to the question (why it was the MOST effective)"],
    { "2": "a method described", "4": "a method explained with evidence", "6": "explained with evidence, compared with another method, and a clear judgement" },
    "I think castles were the most effective. William built about 500 castles, starting with quick motte-and-bailey castles in towns and by rivers and roads. Norman soldiers lived in them, so they could crush a rebellion before it spread, and the tall keeps reminded the Saxons who was in charge. The Harrying of the North also stopped rebellion, but only in one area and only through fear, while castles worked everywhere and for years. So castles were the most effective, because they gave William control all over England all the time.",
    "Pick ONE method, then compare: “…was more effective than … because …”."),
  /* ---- added 9 Dec: the rest of the booklet, so every task can be practised ---- */
  /* Challenge 2: key word challenge (12 words, as listed) */
  ...KEYWORDS.map(([w, d], i) => M(`Key word: what does “${w}” mean?`, d,
    KEYWORDS.filter((_, j) => j !== i).sort((a, b) => ((a[0].length * 7 + i * 3) % 11) - ((b[0].length * 7 + i * 3) % 11)).slice(0, 3).map(x => x[1]),
    `${w[0].toUpperCase() + w.slice(1)}: ${d}.`)),
  /* Challenge 6: the final revision quiz, as printed */
  M("Quiz 1. In which year did the Battle of Hastings take place?", "1066", ["1056", "1086", "1096"], "14 October 1066."),
  M("Quiz 2. Who defeated Harald Hardrada?", "Harold Godwinson", ["William", "Edward the Confessor", "Bishop Odo"], "Harold Godwinson, at Stamford Bridge on 25 September 1066."),
  M("Quiz 3. What was a feigned retreat?", "A pretend retreat", ["A defensive wall", "A type of castle", "A religious ceremony"], "The Normans pretended to run away; English soldiers chased them down the hill and were cut down."),
  M("Quiz 4. What was the raised mound of a Norman castle called?", "Motte", ["Bailey", "Keep", "Moat"], "The motte is the mound; the bailey is the yard; the keep is the tower on the motte."),
  M("Quiz 5. Who was at the top of the feudal system?", "The King", ["Knights", "Peasants", "Barons"], "King → barons → knights → peasants."),
  M("Quiz 6. Why did William carry out the Harrying of the North?", "To crush resistance", ["To build monasteries", "To invade Scotland", "To collect the Domesday Book"], "To crush the northern rebellion of 1069 and stop any more."),
  M("Quiz 7. When was the Domesday Book completed?", "1086", ["1066", "1070", "1100"], "Ordered at Christmas 1085, completed in 1086."),
  M("Quiz 8. Who became William's Archbishop of Canterbury in 1070?", "Lanfranc", ["Harald", "Edward", "Tostig"], "Lanfranc, an Italian-born monk from Normandy, replaced Stigand."),
  M("Quiz 9. Who was the head of the Catholic Church?", "The Pope", ["A monk", "A priest", "A bishop"], "The Pope, in Rome."),
  M("Quiz 10. What was a tithe?", "A payment to the Church", ["A castle", "A religious painting", "A monastery"], "A tenth of what you earned or grew, paid to the Church."),
  M("Quiz 11. What was Purgatory believed to be?", "A state of purification before Heaven", ["A monastery", "A place of eternal punishment", "A church tax"], "Souls were cleansed of their sins in Purgatory before going to Heaven. Hell was the eternal punishment."),
  M("Quiz 12. Where did monks live?", "Monasteries", ["Castles", "Manor houses", "Palaces"], "Monks lived, prayed and worked in monasteries."),
  M("Quiz 13. Which was a role of medieval monasteries?", "Caring for the sick", ["Organising invasions", "Electing kings", "Building Norman armies"], "Monasteries cared for the sick and poor, taught, copied books and gave travellers shelter."),
  M("Quiz 14. Why were Doom paintings displayed in churches?", "To teach people about judgement and the afterlife", ["To advertise markets", "To celebrate Norman castles", "To record taxes"], "Most people couldn't read, so pictures taught them what would happen on Judgement Day."),
  M("Quiz 15. Which statement best explains the power of the Medieval Church?", "It influenced beliefs, wealth and everyday life", ["It only controlled monks", "It had no influence outside churches", "It was controlled by peasants"], "The Church shaped what people believed, took a tenth of their wealth and was part of every stage of life."),
  /* Challenge 2: the knowledge organiser (the booklet's questions; at least three facts each) */
  E("Succession crisis: Why was there a succession crisis? Who were the main contenders? What were their claims?", 4,
    ["Edward the Confessor died in January 1066 with no children (no heir)", "Harold Godwinson: the most powerful earl, chosen by the Witan, Edward named him on his deathbed", "William of Normandy: Edward's cousin; said Edward promised him the throne and Harold swore an oath (1064)", "Harald Hardrada: King of Norway; a deal between earlier kings (Magnus and Harthacnut), backed by Tostig", "Edgar Aetheling: closest blood relative, but only a teenager"],
    { "1": "one reason or claimant", "2": "why + one claim", "3": "why + two claims", "4": "why + three claims explained" },
    "There was a succession crisis because Edward the Confessor died in January 1066 without an heir. Harold Godwinson was the most powerful earl, was chosen by the Witan and said Edward named him on his deathbed. William of Normandy said Edward had promised him the throne and that Harold had sworn an oath on holy relics to support him. Harald Hardrada, King of Norway, claimed it through an old deal between Viking kings and was backed by Harold's brother Tostig."),
  E("Battles of 1066: What happened at Fulford, Stamford Bridge and Hastings?", 4,
    ["Fulford, 20 September: Hardrada and Tostig beat the northern earls Edwin and Morcar near York", "Stamford Bridge, 25 September: Harold marched north, surprised the Vikings; Hardrada and Tostig killed", "William landed at Pevensey on 28 September while Harold was in the north", "Hastings, 14 October: William beat Harold's tired army; Harold killed", "William crowned on Christmas Day 1066"],
    { "1": "one battle described", "2": "two battles", "3": "all three battles", "4": "all three, with dates or winners and how they link" },
    "At Fulford on 20 September 1066 Harald Hardrada and Tostig beat Edwin and Morcar near York. Harold Godwinson marched north and surprised them at Stamford Bridge on 25 September, where Hardrada and Tostig were killed. Three days later William landed at Pevensey, so Harold had to rush south. At Hastings on 14 October William's army beat Harold's tired soldiers and Harold was killed."),
  E("Battle of Hastings: Why did William win? Why did Harold lose?", 4,
    ["William's army was well prepared: archers, infantry and cavalry (knights)", "the feigned retreat broke the shield wall", "Harold's army was tired after Stamford Bridge and the march south", "Harold rushed into battle instead of waiting for more troops", "luck: the wind delayed William until Harold was in the north; Harold was killed"],
    { "1": "one reason", "2": "two reasons", "3": "reasons for both sides", "4": "reasons for both sides, explained with detail" },
    "William won because his army had archers, foot soldiers and knights on horseback, and the feigned retreat tricked the English into leaving the shield wall. Harold lost partly because his men were exhausted after Stamford Bridge and the long march south, and he attacked quickly instead of waiting for more soldiers. Luck helped too: the wind kept William in Normandy until Harold was fighting in the north."),
  E("Norman castles: What were their main features? How did they help William control England?", 4,
    ["features: motte (mound), keep (tower), bailey (yard), palisade (fence), ditch/moat", "quick to build from wood and earth (about a week)", "built in towns, by rivers and roads — strategic places", "housed soldiers to crush rebellions quickly", "a symbol of Norman power that frightened the Saxons; later rebuilt in stone"],
    { "1": "one feature", "2": "features described", "3": "features + one way it helped", "4": "features + two ways it helped, explained" },
    "A motte-and-bailey castle had a keep on a tall earth mound (the motte) and a yard (the bailey) inside a wooden palisade, with a ditch round it. They could be built in about a week. William built them in towns and by rivers and roads, so Norman soldiers could ride out and crush rebellions quickly. They also showed the Saxons that the Normans were in charge."),
  E("Feudal system: Who was at the top and bottom? What did each group give and receive?", 4,
    ["the King at the top, peasants (villeins) at the bottom", "the King gave land to barons; barons gave loyalty, taxes and knights", "barons gave land to knights; knights gave military service (40 days a year)", "knights let peasants farm land; peasants gave work, food and services", "everyone swore loyalty (fealty) to the person above"],
    { "1": "top and bottom named", "2": "one exchange", "3": "two exchanges", "4": "the whole chain of give and receive" },
    "The King was at the top and the peasants at the bottom. The King gave land to barons, who gave him loyalty, taxes and knights. The barons gave land to knights, who promised to fight for 40 days a year. Knights let peasants farm small strips of land, and in return the peasants worked the knight's land and gave food. Everyone swore loyalty to the person above them."),
  E("Harrying of the North: Why did William do this? What happened? What were the consequences?", 4,
    ["why: the north rebelled in 1069, helped by the Danes; rebels killed Normans and took York", "what: in winter 1069–70 soldiers burned villages, crops, animals and tools between York and Durham", "consequence: famine — perhaps 100,000 died (Orderic Vitalis)", "consequence: no more big rebellions in the north; land still “waste” in 1086"],
    { "1": "why, what or a consequence", "2": "two of these", "3": "why, what and a consequence", "4": "all three, with detail" },
    "William did it because the north rebelled in 1069 with help from the Danes and killed Norman soldiers in York. In the winter of 1069–70 his men burned villages, crops and animals so that nobody could live there. Thousands starved — the monk Orderic Vitalis said 100,000 died — and many villages were still listed as “waste” in the Domesday Book. But there were no more big rebellions in the north."),
  E("Domesday Book: When was it completed? What information was collected? Why was it useful?", 4,
    ["completed in 1086 (ordered at Christmas 1085)", "recorded who owned land, how many people, animals, ploughs, mills and what it was worth", "commissioners visited every area and asked local juries", "useful: William knew how much tax he could collect and who owed him service", "useful: settled arguments about land; showed William's total control"],
    { "1": "date or what was collected", "2": "date and what was collected", "3": "plus one use", "4": "plus two uses explained" },
    "The Domesday Book was completed in 1086. Commissioners recorded who owned the land, how many people lived there, their animals, ploughs and mills, and what everything was worth. It was useful because William knew exactly how much tax he could collect and who owed him soldiers, and it settled arguments about who owned what."),
  E("Norman Church: Who was Lanfranc? How did William change the Church?", 4,
    ["Lanfranc: an Italian-born Norman monk, made Archbishop of Canterbury in 1070", "replaced the Saxon archbishop Stigand", "Saxon bishops and abbots replaced by Normans (only one English bishop by 1087)", "new stone cathedrals and churches (e.g. Durham, Canterbury)", "Church courts and stricter rules; the Church taught loyalty to the king"],
    { "1": "who Lanfranc was", "2": "Lanfranc + one change", "3": "Lanfranc + two changes", "4": "plus how it helped William" },
    "Lanfranc was a Norman monk, born in Italy, whom William made Archbishop of Canterbury in 1070 in place of the Saxon Stigand. William replaced Saxon bishops and abbots with Normans, so by 1087 only one English bishop was left. The Normans rebuilt cathedrals and churches in stone. This meant the Church, which spoke to everyone every week, was run by men loyal to William."),
  /* Challenge 3 Task B: why was the Church so important? */
  E("Why was the Church important — Religion: What did medieval people believe about Heaven, Hell and Purgatory?", 3,
    ["Heaven: where good souls went to be with God for ever", "Hell: eternal punishment for sinners", "Purgatory: where souls were cleansed of sins before Heaven", "prayers, Masses and good deeds could shorten time in Purgatory"],
    { "1": "one belief", "2": "two beliefs", "3": "all three explained" },
    "People believed that after death good souls went to Heaven, sinners to Hell for ever, and most people to Purgatory first, to be cleansed of their sins before Heaven. Prayers and good deeds could shorten their time there."),
  E("Why was the Church important — Wealth: How did the Church become wealthy? What were tithes?", 3,
    ["the tithe: everyone gave a tenth of what they earned or grew", "the Church owned huge amounts of land (about a quarter of England)", "fees for baptisms, marriages and burials; gifts and land left in wills"],
    { "1": "one source of wealth", "2": "tithe explained + one more", "3": "three sources" },
    "The Church collected the tithe — a tenth of everyone's crops or earnings. It also owned a lot of land, charged for services like burials, and people left it money and land in their wills to help their souls."),
  E("Why was the Church important — Education: How did the Church help educate people?", 3,
    ["monasteries and cathedrals ran schools", "monks copied books by hand in the scriptorium", "priests and monks were among the few who could read and write (Latin)", "boys trained to become priests; universities grew from Church schools"],
    { "1": "one way", "2": "two ways", "3": "three ways" },
    "Monasteries and cathedrals ran the only schools, and monks copied books by hand, keeping learning alive. Most people who could read and write were churchmen."),
  E("Why was the Church important — Healthcare: How did monasteries care for the sick and poor?", 3,
    ["infirmaries (hospitals) run by monks and nuns", "herb gardens for medicines", "gave food and alms to the poor", "gave travellers and pilgrims a place to stay"],
    { "1": "one way", "2": "two ways", "3": "three ways" },
    "Monasteries had infirmaries where monks and nuns looked after the sick using herbs from their gardens. They gave food to the poor at the gate and shelter to travellers."),
  E("Why was the Church important — Power: Why were the Pope and other Church leaders powerful?", 3,
    ["the Pope led the whole Church in western Europe, even above kings in religious matters", "could excommunicate people (and kings) — shut them out of Heaven", "huge wealth and land", "bishops and archbishops advised the king; Church courts"],
    { "1": "one reason", "2": "two reasons", "3": "three reasons" },
    "The Pope led the Church across Europe and could excommunicate even kings, which people believed would send them to Hell. The Church was very rich, and archbishops and bishops advised the king."),
  E("Why was the Church important — Everyday life: How did the Church influence people's lives from birth to death?", 3,
    ["baptism at birth, marriage, and burial in the churchyard", "Mass on Sundays; holy days were the holidays", "church bells set the hours of the day", "confession and penance for sins; the tithe"],
    { "1": "one way", "2": "two ways", "3": "three ways from birth to death" },
    "Babies were baptised, couples married and the dead buried by the Church. Everyone went to Mass on Sundays, holy days were the only holidays, and church bells marked the time of day."),
  E("Why was the Church important — Monasteries: What did monks do during their daily lives?", 3,
    ["prayed in church about eight times a day, starting in the night", "worked: farming, gardening, crafts", "studied and copied books in the scriptorium", "cared for the sick and poor; lived by vows of poverty, chastity and obedience"],
    { "1": "one activity", "2": "two activities", "3": "three activities" },
    "Monks went to church to pray about eight times a day, even in the night. In between they worked in the fields and gardens, copied books in the scriptorium and looked after the sick and poor."),
  /* Challenge 3 Task C: rewrite the statements correctly */
  E("Rewrite this correctly: “Medieval people did not believe in life after death.”", 1, ["Medieval people DID believe in life after death (Heaven, Hell and Purgatory)"], { "1": "the corrected statement" }, "Medieval people believed in life after death: Heaven, Hell and Purgatory."),
  E("Rewrite this correctly: “The Pope was the least powerful member of the Church.”", 1, ["The Pope was the MOST powerful member of the Church"], { "1": "the corrected statement" }, "The Pope was the most powerful member of the Church."),
  E("Rewrite this correctly: “Monks spent all their time fighting in battles.”", 1, ["Monks spent their time praying, working and studying (not fighting)"], { "1": "the corrected statement" }, "Monks spent their time praying, working, studying and copying books."),
  E("Rewrite this correctly: “A tithe was a payment made by the Church to peasants.”", 1, ["A tithe was a payment (a tenth) made BY peasants/people TO the Church"], { "1": "the corrected statement" }, "A tithe was a payment of a tenth of what people earned or grew, made by peasants to the Church."),
  E("Rewrite this correctly: “Monasteries were only used for praying.”", 1, ["Monasteries were also used for caring for the sick/poor, education/copying books or shelter for travellers"], { "1": "the corrected statement" }, "Monasteries were used for praying, but also for caring for the sick and poor, teaching and copying books."),
  E("Rewrite this correctly: “William allowed all Anglo-Saxon bishops to remain in power.”", 1, ["William replaced most Anglo-Saxon bishops with Normans"], { "1": "the corrected statement" }, "William replaced most Anglo-Saxon bishops with Normans."),
  /* Challenge 4: Historical detective — Source A, the Bayeux Tapestry */
  EI("tapestry-battle", "Source A (Bayeux Tapestry) — Observation: Identify three things you can see in the source.", 3,
    ["Norman knights on horseback (cavalry) charging", "English soldiers on foot in a shield wall with shields overlapping", "spears/lances being thrown or held", "dead soldiers lying in the bottom border", "helmets with nose guards and chain-mail armour", "Latin words along the top"],
    { "1": "one thing", "2": "two things", "3": "three things" },
    "In the source, I can see Norman knights on horseback charging with spears, English foot soldiers standing in a shield wall, and dead soldiers lying in the border at the bottom."),
  EI("tapestry-battle", "Source A (Bayeux Tapestry) — Inference: What does the source suggest about medieval warfare?", 2,
    ["it was violent / bloody — many were killed", "cavalry (knights on horses) were important to the Normans", "the English fought on foot in a shield wall", "soldiers used spears, swords, shields and chain mail; fighting was close up"],
    { "1": "one inference", "2": "two inferences, linked to the source" },
    "This suggests that medieval warfare was very violent, because the border is full of dead bodies. It also suggests that knights on horseback were important to the Normans, while the English fought on foot behind a wall of shields."),
  EI("tapestry-battle", "Source A (Bayeux Tapestry) — Own knowledge: What do you know about the Battle of Hastings that supports the source?", 2,
    ["the English formed a shield wall on Senlac Hill", "Norman knights charged uphill again and again", "the feigned retreat drew the English out", "the battle lasted all day (about nine hours) and thousands were killed", "14 October 1066; Harold was killed"],
    { "1": "one relevant fact", "2": "two facts linked to what the source shows" },
    "From my own knowledge, I know that the English stood in a shield wall at the top of Senlac Hill on 14 October 1066 and the Norman knights charged it again and again, which is what the source shows. The fighting lasted about nine hours and thousands died."),
  EI("tapestry-odo", "Source A (Bayeux Tapestry) — Provenance: Who is believed to have commissioned the tapestry?", 1,
    ["Bishop Odo of Bayeux, William's half-brother"], { "1": "Bishop Odo (William's half-brother)" },
    "The source was created for Bishop Odo of Bayeux, William's half-brother, in the years after 1066 (probably embroidered in England in the 1070s)."),
  EI("tapestry-battle", "Source A (Bayeux Tapestry) — Usefulness: Why might the tapestry be useful to a historian?", 3,
    ["made soon after 1066 (1070s), close to the events — a primary source", "shows details of weapons, armour, horses, ships and how the battle was fought", "tells the whole story from Harold's oath to his death", "shows how the Normans wanted the Conquest remembered"],
    { "1": "one reason", "2": "two reasons", "3": "two reasons with detail from the source" },
    "This source is useful to a historian because it was made only a few years after 1066, so the makers knew what armour, weapons and horses looked like. It shows the knights charging the shield wall, and it tells the whole story of 1066. It also shows us how the Normans wanted the Conquest to be remembered."),
  EI("tapestry-odo", "Source A (Bayeux Tapestry) — Limitation: Why might it present events from a Norman perspective?", 3,
    ["it was made for Bishop Odo, William's half-brother, who fought at Hastings", "it shows Harold breaking his oath, so William looks like the rightful king", "it was made to celebrate the Norman victory — propaganda", "it leaves out the English side (e.g. Harold's claim, Stamford Bridge); some parts like the arrow may be later repairs"],
    { "1": "one reason", "2": "two reasons", "3": "two reasons explained with provenance" },
    "However, the source may be limited because it was made for Bishop Odo, William's half-brother, so it tells the Norman side. It shows Harold swearing an oath to William and then taking the crown, so Harold looks like an oath-breaker and William the rightful king. It celebrates the Norman victory and leaves out the English point of view."),
  /* Challenge 4: Source B, the Coventry Doom */
  EI("coventry-doom", "Source B (Coventry Doom) — Observation: Describe three things you can see in the painting.", 3,
    ["Jesus sitting as judge in the centre", "apostles/saints sitting either side of Jesus", "the dead rising from their graves", "the saved climbing up to Heaven on the left", "sinners dragged by devils to Hell on the right"],
    { "1": "one thing", "2": "two things", "3": "three things" },
    "In the painting, I can see Jesus sitting in the centre as the judge, the dead climbing out of their graves at the bottom, and on the right devils dragging sinners down to Hell."),
  EI("coventry-doom", "Source B (Coventry Doom) — Inference: What does the painting suggest about medieval religious beliefs?", 2,
    ["people believed in a Judgement Day when everyone would be judged", "they believed in Heaven and Hell (life after death)", "they feared Hell and punishment for sins", "Jesus/God was all-powerful; sins like cheating would be punished"],
    { "1": "one inference", "2": "two inferences linked to the painting" },
    "This suggests that medieval people believed everyone would be judged by Jesus after death and sent to Heaven or Hell. The devils dragging sinners suggests they were very afraid of being punished for their sins."),
  EI("coventry-doom", "Source B (Coventry Doom) — Own knowledge: What do you know about medieval beliefs concerning Heaven and Hell?", 2,
    ["Heaven for the good, Hell for ever for sinners", "Purgatory: most souls cleansed there first", "prayers, Masses, pilgrimages and good deeds could help your soul", "the Church taught that disobeying it could send you to Hell (excommunication)"],
    { "1": "one relevant belief", "2": "two beliefs" },
    "From my own knowledge, I know that people believed good souls went to Heaven and sinners to Hell for ever, and that most souls went to Purgatory first to be cleansed. They prayed, went on pilgrimages and gave to the Church to help their souls."),
  EI("coventry-doom", "Source B (Coventry Doom) — Purpose: Why would the Church display a painting like this?", 2,
    ["to teach people who couldn't read (and services were in Latin)", "to warn people to obey the Church and not sin", "to frighten people about Hell", "it was over the chancel arch so everyone saw it every week"],
    { "1": "one reason", "2": "two reasons explained" },
    "The source may have been created to teach ordinary people, who couldn't read and didn't understand the Latin services, what would happen on Judgement Day. It warned them to obey the Church and stop sinning, or they would be dragged to Hell."),
  EI("coventry-doom", "Source B (Coventry Doom) — Usefulness: How does the painting help historians understand medieval society?", 3,
    ["shows what ordinary people believed about death and judgement", "shows how powerful the Church was / how it controlled people through fear", "shows everyday sins (e.g. cheating alewives) and that even kings and bishops could be judged", "it's a primary source from the time (about 1435), seen by the whole town"],
    { "1": "one way", "2": "two ways", "3": "two ways with detail from the painting" },
    "This source is useful to a historian because it shows what ordinary people in Coventry believed: that Jesus would judge everyone and sinners would go to Hell. It shows how the Church used fear to make people obey, and it even shows everyday sins, like alewives who cheated their customers."),
  /* Challenge 5: the planning grid — what did William do, how did it help? */
  E("Method of control — Castles: What did William do? How did this help him control England?", 2,
    ["did: built about 500 motte-and-bailey castles, in towns and by rivers and roads", "helped: soldiers based there crushed rebellions quickly and the castles frightened the Saxons"],
    { "1": "what he did", "2": "what he did and how it helped" },
    "William built about 500 motte-and-bailey castles. Norman soldiers lived in them, so they could crush rebellions quickly, and they showed the Saxons who was in charge."),
  E("Method of control — Feudal system: What did William do? How did this help him control England?", 2,
    ["did: took land from Saxons and gave it to loyal Norman barons in return for loyalty, taxes and knights", "helped: everyone owed loyalty to the person above, so William always had soldiers and money"],
    { "1": "what he did", "2": "what he did and how it helped" },
    "William gave land to loyal Norman barons in return for loyalty, taxes and knights. Everyone owed service to the person above, so William always had soldiers and money and the Saxon lords lost their power."),
  E("Method of control — Harrying of the North: What did William do? How did this help him control England?", 2,
    ["did: in 1069–70 burned villages, crops and animals in the north after a rebellion", "helped: fear and famine meant the north never rebelled on that scale again"],
    { "1": "what he did", "2": "what he did and how it helped" },
    "After the northern rebellion of 1069, William's soldiers burned villages, crops and animals. Thousands starved, and the fear meant there were no more big rebellions in the north."),
  E("Method of control — Domesday Book: What did William do? How did this help him control England?", 2,
    ["did: in 1085–86 had every area surveyed — land, people, animals and their value", "helped: he knew what he could tax and who owed him soldiers; it showed his total control"],
    { "1": "what he did", "2": "what he did and how it helped" },
    "In 1086 William had all of England surveyed for the Domesday Book. He knew exactly what everyone owned, so he could collect the right taxes and knew who owed him soldiers."),
  E("Method of control — Changes to the Church: What did William do? How did this help him control England?", 2,
    ["did: made Lanfranc Archbishop of Canterbury (1070) and replaced Saxon bishops with Normans; built stone cathedrals", "helped: the Church, which taught everyone every week, was run by loyal Normans and taught obedience to the king"],
    { "1": "what he did", "2": "what he did and how it helped" },
    "William made Lanfranc Archbishop of Canterbury in 1070 and replaced Saxon bishops with Normans. Because priests spoke to everyone every week, a loyal Church helped people accept William as king."),
  /* ---- added 9 Dec (2): "Write a definition for each of the following words" — written, not picked ---- */
  ...KEYWORDS.map(([w, d]) => E(`Key word — write a definition: ${w}`, 1, [DEF_POINTS[w] || d],
    { "1": "a correct definition in your own words" }, `${w[0].toUpperCase() + w.slice(1)}: ${d}.`,
    "One clear sentence. Say what it is, not just an example.")),
  /* ---- Challenge 5: "explain why events happened and why they were important" ---- */
  E("Explain why the Battle of Hastings was important.", 6,
    ["Harold, the last Anglo-Saxon king, was killed — England had no strong leader left", "William was crowned king on Christmas Day 1066 — the start of Norman rule", "Anglo-Saxon nobles lost their land to Normans (the feudal system)", "castles, the Domesday Book and a Norman Church followed — England changed for ever", "the Normans brought French words, stone buildings and new rulers for centuries", "a judgement on which consequence mattered most, explained"],
    { "2": "describes what happened at Hastings or one result", "4": "explains two results with detail", "6": "explains several results and why they mattered, with a judgement" },
    "The Battle of Hastings was important because Harold, the last Anglo-Saxon king, was killed, so England had no leader to stop William, who was crowned on Christmas Day 1066. This led to the end of Anglo-Saxon England: the Saxon nobles lost their land to Norman barons, and William built castles, took control of the Church and later made the Domesday Book. The most important result was that a new Norman ruling class took over, which changed England's language, buildings and government for centuries.",
    "“Important” = what happened BECAUSE of it. Use “This led to…” and “This mattered because…”."),
  E("Explain why William faced rebellions after 1066.", 4,
    ["only about 10,000 Normans ruled about 2 million English people", "the English lost their land and power to Normans and resented it", "Edgar Aetheling and English earls (Edwin and Morcar) still had supporters", "the Danes / Scots helped rebels, especially in the north (1069)", "Norman castles and taxes were hated"],
    { "1": "one reason", "2": "one reason explained", "3": "two reasons", "4": "two reasons fully explained" },
    "William faced rebellions because only about 10,000 Normans were trying to rule about 2 million English people, who resented losing their land and power to foreigners. There were still English leaders, like Edgar Aetheling and the earls Edwin and Morcar, who people would follow, and in 1069 the Danes sent ships to help the northern rebels."),
  E("Explain why the Harrying of the North was important.", 4,
    ["it ended the big rebellions in the north — William's control was secure", "it showed what happened to anyone who rebelled (fear)", "about 100,000 people may have died; the north was “waste” for years (Domesday 1086)", "even Normans like Orderic Vitalis criticised William for it — it damaged his reputation"],
    { "1": "one result", "2": "one result explained", "3": "two results", "4": "two results explained with detail" },
    "The Harrying of the North was important because it ended the big rebellions: after 1069–70 the north never rose against William on that scale again, because people had seen what happened to rebels. But it came at a terrible cost — perhaps 100,000 people died in the famine, and many villages were still “waste” in the Domesday Book in 1086."),
  E("Explain why the Domesday Book was important.", 4,
    ["William knew exactly what land and wealth there was — he could tax it fully", "he knew who held land and who owed him knights", "it settled arguments over who owned land — the book was final (“doomsday”)", "it showed Norman control: by 1086 almost all land was held by Normans", "it is still a unique record for historians today"],
    { "1": "one reason", "2": "one reason explained", "3": "two reasons", "4": "two reasons fully explained" },
    "The Domesday Book was important because William knew exactly what every area was worth, so he could collect as much tax as possible and knew who owed him knights. It also settled arguments about land, because what the book said was final, and it showed that by 1086 the Normans owned almost all of England. Today it is a unique record for historians."),
  E("Explain why William changed the Church, and why this was important.", 4,
    ["why: the Church reached everyone every week — a powerful way to control people", "why: Saxon churchmen like Stigand might stay loyal to the English", "what: Lanfranc archbishop (1070), Norman bishops, stone cathedrals", "important: priests taught obedience to the king; the Church supported Norman rule", "important: cathedrals and castles showed Norman power for centuries"],
    { "1": "one point", "2": "why OR why important explained", "3": "why and why important", "4": "both fully explained with detail" },
    "William changed the Church because it spoke to everyone every week, and Saxon leaders like Archbishop Stigand might have turned people against him. He made Lanfranc Archbishop of Canterbury in 1070 and replaced Saxon bishops with Normans. This was important because the Church then taught people to obey William, and the huge new stone cathedrals showed that the Normans were in charge."),
  E("Explain why the Church was so powerful in medieval England, and why people obeyed it.", 6,
    ["people believed the Church decided whether they went to Heaven or Hell", "fear of Hell and Purgatory — Doom paintings showed what would happen", "excommunication: being shut out of the Church meant Hell", "wealth: tithes and land made the Church very rich", "it was part of every stage of life — baptism, marriage, burial, Sunday Mass", "it ran schools and hospitals, and Church leaders advised the king"],
    { "2": "one or two reasons described", "4": "two or three reasons explained", "6": "several reasons explained and linked to why people obeyed" },
    "The Church was so powerful because people believed it held the key to Heaven. Doom paintings showed sinners being dragged to Hell, so people were terrified of disobeying, and anyone who was excommunicated was cut off from God. The Church was also very rich from tithes and land, and it was part of every stage of life, from baptism to burial. Because people's souls, money and daily lives all depended on it, they obeyed it.",
    "Two parts: WHY it was powerful, and WHY people obeyed. Use “because…” for each."),
  /* Challenge 3 stretch, as printed (also in the Medieval Church topic) */
  E("Why might medieval people have feared disobeying the Church?", 3,
    ["they believed sinners would go to Hell (Doom paintings showed terrible punishments)",
      "they could be excommunicated — thrown out of the Church, meaning no way to Heaven",
      "the Church controlled baptism, marriage and burial, and church courts could punish them",
      "longer in Purgatory / their soul's future depended on obeying"],
    { "1": "one reason", "3": "three reasons, or two explained" },
    "Medieval people believed that if they disobeyed the Church they would go to Hell — Doom paintings in every church showed devils punishing sinners. They could also be excommunicated, which meant they could not get to Heaven, and the Church controlled important moments like baptism, marriage and burial."),
  /* Memory master Q5, 6, 7, 9, 10 written from memory, as the booklet asks (the pick versions stay for quick-fire) */
  E("What was a motte-and-bailey castle?", 1,
    ["an early Norman castle: a wooden keep/tower on a raised earth mound (motte) with a fenced yard (bailey)"],
    { "1": "names the motte (mound + keep) and the bailey (yard)" },
    "An early Norman castle: a wooden tower (keep) on a tall earth mound called the motte, above a fenced yard called the bailey."),
  E("What was the purpose of the Domesday Book?", 1,
    ["to record who owned land and property in England and what it was worth, so William knew what tax he could collect"],
    { "1": "records land/property and its value, for tax" },
    "To record who owned what land and property and what it was worth, so William knew how much tax he could collect."),
  E("What was the Harrying of the North?", 1,
    ["William's destruction of villages, crops and animals in the north (1069–70) to crush a rebellion"],
    { "1": "destroying the north to crush rebellion (with a detail or date)" },
    "In 1069–70 William's soldiers destroyed villages, crops and animals in the north of England to crush a rebellion; thousands died in the famine."),
  E("What was a monastery?", 1,
    ["a place where monks lived, prayed and worked together (following religious rules)"],
    { "1": "a place where monks lived and prayed/worked" },
    "A building where monks lived together, praying, working and studying under strict religious rules."),
  E("What was a tithe?", 1,
    ["a payment of a tenth (10%) of what people earned or produced, given to the Church"],
    { "1": "a tenth of earnings/produce paid to the Church" },
    "A tithe was a tenth of everything people earned or grew, paid to the Church.")
])));

/* ------------------------------------------------------------------ */
topics.push(topic("fx", {
  id: "midpoint", sheet: true, fix: true, date: "2026-11-27",
  title: "Fix my test: Mid-point assessment",
  source: "From the Mid-Point Knowledge assessment on the Norman Conquest (27 Nov) and the teacher's comments in Finn's workbook — aimed at the marks that got away. The questions are ours.",
  summary: "The four slips from the mid-point quiz (where the Vikings landed, how far Harold marched, who won at Fulford, what the Tapestry shows) plus dates and judging a source.",
  images: [{ file: "map1066", caption: "Where it all happened (sketch map, not to scale)." }],
  table: {
    title: "The mix-ups",
    head: ["Easy to get wrong", "Remember"],
    rows: [
      ["Where did Hardrada and Tostig land?", "in the NORTH: they sailed up the River **Humber** towards York (William landed in the south, at Pevensey)"],
      ["How far did Harold march?", "about **185 miles**, London to York — very fast for an army on foot"],
      ["Who won at Fulford?", "the **Vikings** (Hardrada and Tostig) beat the northern earls **Edwin and Morcar**. Harold wasn't there"],
      ["Does the Bayeux Tapestry show Harold crowned?", "**yes** — it shows him on the throne in January 1066"],
      ["Harold or Harald?", "**Harold Godwinson** = English, Earl of Wessex; **Harald Hardrada** = King of Norway"],
      ["Is a source accurate?", "say **who made it, when and why** (provenance) — “it is man-made” isn't enough"]
    ]
  },
  facts: [
    "**Three battles, three different winners:** Fulford (20 Sept) — **Vikings** win; Stamford Bridge (25 Sept) — **Harold** wins; Hastings (14 Oct) — **William** wins.",
    "**Fulford** was fought near **York** by the northern earls **Edwin and Morcar**. Harold was still in the south, waiting for William. Hardrada and Tostig had sailed up the **River Humber** with about 300 ships.",
    "Harold then marched about **185 miles** north (the figure from class — historians aren't sure of the exact distance or how many days it took), surprised the Vikings at **Stamford Bridge** and won. Hardrada and Tostig were killed.",
    "The **Bayeux Tapestry** shows the whole story from the Norman side: Harold's oath on holy relics (1064), **Harold crowned** (January 1066), the Norman fleet, the battle and Harold's death.",
    "**Dates matter** (the teacher's comment on the baseline): learn the timeline — 1066, 1069–70, 1070, 1086, 1087.",
    "**Full sentences** and **“why?”**: when you answer, add a reason with “because…” and an example."
  ],
  keywords: [
    ["Humber", "the river estuary in the north where Hardrada and Tostig sailed in"],
    ["Edwin and Morcar", "the northern earls beaten at Fulford"],
    ["provenance", "who made a source, when and why"]
  ]
}, () => [
  S("Where did Harald Hardrada and Tostig land when they invaded England in 1066?", "the River Humber", ["Dover", "Pevensey", "Hastings"],
    "They sailed up the Humber estuary in the north, then marched on York. Dover, Pevensey and Hastings are all in the south — William's side of the story.",
    { accept: ["Humber", "the Humber", "Humber estuary", "River Humber", "near York", "Riccall"] }),
  S("About how far did Harold Godwinson march his army to fight at Stamford Bridge?", "185 miles", ["50 miles", "100 miles", "250 miles"],
    "About 185 miles from London to York, in about four days — which left his army exhausted.", { accept: ["185", "185 mi", "about 185 miles"] }),
  M("Who won the Battle of Fulford (20 September 1066)?", "Harald Hardrada and Tostig", ["Harold Godwinson", "Edwin and Morcar", "William of Normandy"],
    "The Vikings won. The English side was led by the northern earls Edwin and Morcar; Harold Godwinson wasn't there."),
  T("The Battle of Fulford was a victory for Harold Godwinson.", false,
    "False: Harold wasn't at Fulford. Hardrada and Tostig beat Edwin and Morcar. Harold's victory came five days later at Stamford Bridge."),
  T("The Bayeux Tapestry shows Harold being crowned King of England.", true,
    "True: one scene shows Harold on the throne after Edward's death — with the Normans' hint that he broke his oath to William."),
  S("Which English earls fought Harald Hardrada at Fulford?", "Edwin and Morcar", ["Harold and Tostig", "William and Odo", "Godwin and Leofric"],
    "Edwin (Earl of Mercia) and Morcar (Earl of Northumbria) — and they lost.", { accept: ["Edwin & Morcar", "Morcar and Edwin", "Edwin, Morcar"] }),
  M("Put the three battles of 1066 in order.", "Fulford → Stamford Bridge → Hastings",
    ["Stamford Bridge → Fulford → Hastings", "Hastings → Fulford → Stamford Bridge", "Fulford → Hastings → Stamford Bridge"],
    "Fulford 20 Sept, Stamford Bridge 25 Sept, Hastings 14 Oct."),
  M("Who won each battle?", "Fulford: Vikings · Stamford Bridge: Harold · Hastings: William",
    ["Fulford: Harold · Stamford Bridge: Vikings · Hastings: William", "Fulford: Vikings · Stamford Bridge: William · Hastings: Harold", "Fulford: Harold · Stamford Bridge: Harold · Hastings: William"],
    "Three battles, three different winners."),
  S("Where did William land in England on 28 September 1066?", "Pevensey", ["the River Humber", "York", "London"],
    "Pevensey, on the south coast. Harold was in the north, so nobody stopped him.", { accept: ["Pevensey Bay", "Pevensey, Sussex"] }),
  T("Harold Godwinson and Harald Hardrada are two different people.", true,
    "Harold Godwinson was the English earl crowned in January 1066; Harald Hardrada was the King of Norway. Spell them carefully."),
  E("Does the Bayeux Tapestry give an accurate version of the Battle of Hastings? Use your own knowledge.", 4,
    ["it was made for the Normans (probably for Bishop Odo, William's half-brother), soon after 1066",
      "so it shows the Norman side / is biased: e.g. Harold breaking his oath makes William look like the rightful king",
      "some details are uncertain, e.g. Harold killed by an arrow in the eye — other sources say he was cut down by knights",
      "but it agrees with other evidence in many ways, e.g. the shield wall, cavalry, archers, Harold dying in the battle",
      "a judgement: partly accurate / useful but one-sided"],
    { "2": "one reason it may not be accurate, with a fact", "4": "reasons for and against, with facts, and a judgement" },
    "Only partly. The Tapestry was made in the 1070s for the Normans, probably for Bishop Odo, William's half-brother, so it tells William's side — for example it shows Harold swearing an oath to support William, which makes Harold look like an oath-breaker. Some details may not be right: it seems to show Harold shot in the eye, but other sources say Norman knights cut him down. But much of it matches what we know, like the shield wall, the cavalry and the archers. So it is useful but one-sided.",
    "Your homework said “it is man-made” — go further: WHO made it, WHEN and WHY.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("sc", {
  id: "succession", number: 1,
  title: "The succession crisis of 1066",
  source: "From the revision booklet (Challenge 2: succession crisis) and Finn's workbook (9 Oct “Who should be the next King of England in 1066?”, the claimants' strengths and weaknesses; 14 Oct key words). The notes and questions are ours.",
  summary: "Edward the Confessor died with no children. Four men claimed the throne: Harold Godwinson, William of Normandy, Harald Hardrada and Edgar Aetheling.",
  images: [{ file: "tapestry-oath", caption: "The Bayeux Tapestry: Harold swears an oath to William on holy relics (1064) — the Normans' proof that Harold broke his promise. (Public domain.)" }, { file: "tapestry-funeral", caption: "The Bayeux Tapestry: Edward the Confessor's body is carried to Westminster Abbey (January 1066). (Public domain.)" }, { file: "tapestry-crowned", caption: "The Bayeux Tapestry: “HIC RESIDET HAROLD REX ANGLORUM” — Harold sits on the throne as King of the English, with Archbishop Stigand. (Public domain.)" }],
  table: {
    title: "The claimants",
    head: ["Claimant", "Claim", "Strengths", "Weaknesses"],
    rows: [
      ["Harold Godwinson", "Earl of Wessex, Edward's brother-in-law; said Edward named him on his deathbed; chosen by the Witan", "most powerful nobleman in England; English; good military leader with a strong army", "his power made him unpopular with some nobles; he had sworn (1064) to support William"],
      ["William, Duke of Normandy", "Edward's distant cousin; said Edward promised him the throne (1051); Harold swore on holy relics to support him", "strong, experienced leader; well-trained army with knights; support from the Pope (a papal banner)", "French (Norman), not English; some doubted the promise"],
      ["Harald Hardrada", "King of Norway; an old agreement between two earlier kings (Magnus of Norway and Harthacnut)", "experienced, fierce Viking warrior; Tostig (Harold's brother) joined him", "Norwegian, not English; his claim rested on an old promise many didn't think valid"],
      ["Edgar Aetheling", "Edward's great-nephew — the closest blood relative", "royal blood: the old royal family", "only about 14, with no army and no powerful supporters"]
    ]
  },
  facts: [
    "**Edward the Confessor** died on **5 January 1066** with **no children**, so there was no clear **heir**. This was the **succession crisis**.",
    "**Harold Godwinson** was crowned the very next day, **6 January 1066**, in Westminster Abbey. The **Witan** (the council of the most important nobles and churchmen) chose him.",
    "**William, Duke of Normandy** said Edward had promised him the throne, and that Harold had **sworn on holy relics** in **1064** to support him. Breaking an oath on relics was a terrible sin, so William said Harold was an oath-breaker. The **Pope** backed William and sent him a **papal banner**.",
    "**Harald Hardrada**, the **King of Norway**, claimed the throne because of an old agreement between earlier kings of Norway and England. **Tostig**, Harold's exiled brother, joined him.",
    "**Edgar Aetheling** was Edward's closest blood relative, but he was a teenager with no army.",
    "Each claimant's claim was based on one of: **blood** (family), **promise** (being named by Edward), **power** (an army) or **being chosen** by the Witan."
  ],
  keywords: [
    ["succession", "who takes over as ruler when the king or queen dies"],
    ["heir", "the person with the right to take the throne next"],
    ["claimant", "someone who says they should be king"],
    ["Witan", "the council of nobles and churchmen who advised the king and chose Harold"],
    ["oath", "a solemn promise, often sworn on holy relics"],
    ["relics", "holy objects, e.g. bones of a saint"],
    ["invasion", "an army entering another country by force to take control of it"]
  ]
}, () => [
  S("When did Edward the Confessor die?", "5 January 1066", ["25 December 1066", "14 October 1066", "6 January 1066"],
    "5 January 1066 — Harold was crowned the next day.", { accept: ["5th January 1066", "January 1066", "5 Jan 1066", "5/1/1066"] }),
  M("Why was there a succession crisis in 1066?", "Edward the Confessor died with no children, so there was no clear heir",
    ["the Vikings had killed the king", "William had already been crowned", "the Pope refused to choose a king"],
    "No children = no clear heir, so several men said they should be king."),
  S("Who was crowned King of England in January 1066?", "Harold Godwinson", ["William of Normandy", "Harald Hardrada", "Edgar Aetheling"],
    "Harold Godwinson, on 6 January 1066, the day after Edward died.", HAROLD),
  M("Who chose Harold Godwinson as king?", "the Witan", ["the Pope", "William of Normandy", "the King of Norway"],
    "The Witan — the council of the most important English nobles and churchmen."),
  S("What was Harold Godwinson's title before he became king?", "Earl of Wessex", ["Duke of Normandy", "King of Norway", "Archbishop of Canterbury"],
    "He was Earl of Wessex, the most powerful nobleman in England.", { accept: ["Earl of Wessex", "earl of wessex", "the Earl of Wessex"] }),
  M("How was Harold Godwinson related to Edward the Confessor?", "he was Edward's brother-in-law", ["he was Edward's son", "he was Edward's cousin from Normandy", "he was not related at all"],
    "Edward had married Harold's sister, Edith."),
  M("What did William say Edward had done?", "promised William the throne", ["made William an English earl", "given William half of England", "asked the Pope to crown William"],
    "William said Edward promised him the throne (in 1051)."),
  S("What did Harold swear on in 1064 to support William's claim?", "holy relics", ["a sword", "a crown", "a Bible"],
    "Holy relics — so breaking the oath was a terrible sin in the eyes of the Church.", { accept: ["relics", "religious relics", "saints' relics", "saints relics"] }),
  M("Who gave William a papal banner to support his invasion?", "the Pope", ["the King of France", "Harold Godwinson", "Edward the Confessor"],
    "The Pope — it made William's invasion look like God's will."),
  S("Harald Hardrada was the king of which country?", "Norway", ["Denmark", "Normandy", "Scotland"], "Harald Hardrada, the fierce Viking King of Norway.",
    { accept: ["Norway", "norway"], reject: ["Normandy"] }),
  S("Which of Harold's brothers joined Harald Hardrada?", "Tostig", ["Edwin", "Morcar", "Odo"],
    "Tostig Godwinson, who had been thrown out of England and wanted revenge.", { accept: ["Tostig Godwinson"] }),
  M("What was Harald Hardrada's claim based on?", "an old agreement between two earlier kings", ["he was Edward's son", "Edward named him on his deathbed", "the Witan chose him"],
    "An old agreement between King Magnus of Norway and King Harthacnut — many people didn't think it was valid."),
  M("Why did Edgar Aetheling have a strong claim by blood but a weak claim in practice?", "he was Edward's closest relative, but only a teenager with no army",
    ["he was Norwegian", "he had broken an oath", "he was a monk"],
    "Royal blood, but only about 14, with no army or powerful supporters."),
  T("William, Duke of Normandy, was English.", false, "False: he was Norman (from Normandy in France) — one of his weaknesses as a claimant."),
  T("William said Harold was an oath-breaker.", true, "True: Harold had sworn on holy relics in 1064 to support William, then took the crown himself."),
  E("Explain why there was a succession crisis in 1066.", 4,
    ["Edward the Confessor died (5 January 1066) with no children / no clear heir",
      "several people claimed the throne (Harold Godwinson, William, Harald Hardrada, Edgar Aetheling)",
      "their claims were based on different things: promise, blood, power, being chosen by the Witan",
      "Harold was crowned quickly, but William and Hardrada were ready to invade to take the throne"],
    { "2": "one reason explained", "4": "the cause and the competing claims explained" },
    "Edward the Confessor died on 5 January 1066 with no children, so there was no clear heir. Several men claimed the throne: Harold Godwinson was chosen by the Witan and crowned the next day, but William of Normandy said Edward had promised him the crown, and Harald Hardrada claimed it from an old agreement. Because the claims were based on different things, none of the others accepted Harold, so William and Hardrada prepared to invade."),
  E("Who had the strongest claim to the throne in 1066? Explain your answer.", 6,
    ["names a claimant and gives their claim (e.g. Harold: chosen by the Witan, named by Edward / William: promise and Harold's oath / Hardrada: old agreement / Edgar: blood)",
      "gives a strength of that claim with a fact",
      "gives a weakness of that claim",
      "compares with at least one other claimant",
      "uses accurate detail (dates, names, the oath, the Pope's banner, the Witan)",
      "reaches a clear judgement"],
    { "2": "one claim described", "4": "a claim explained with strengths and weaknesses", "6": "claims compared, with detail, and a clear judgement" },
    "I think Harold Godwinson had the strongest claim. He was the most powerful nobleman in England, Edward named him on his deathbed and the Witan chose him, so he was crowned on 6 January 1066. William said Edward had promised him the throne and that Harold had sworn on relics to support him, and the Pope backed him — but William was Norman, and the oath may have been forced. Hardrada's claim was only an old agreement. So Harold's claim was strongest, because the English themselves chose him.",
    "There is no single right answer — the marks come from comparing claims and backing your choice with facts.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("bt", {
  id: "battles", number: 2,
  title: "The battles of 1066",
  source: "From the revision booklet (Challenge 2: battles of 1066) and Finn's workbook (14 Oct “What happened to Stamford Bridge?”, Fulford, Stamford Bridge and the 4 Nov quiz). The notes and questions are ours.",
  summary: "Hardrada and Tostig beat Edwin and Morcar at Fulford. Harold marched north and beat them at Stamford Bridge — then William landed in the south.",
  images: [{ file: "map1066", caption: "1066: the Vikings land in the north, William in the south (sketch map, not to scale)." }, { file: "timeline", caption: "The timeline of 1066 and after." }],
  table: {
    title: "The three battles",
    head: ["Battle", "Date", "Who fought", "Result"],
    rows: [
      ["Fulford (near York)", "20 Sept 1066", "Hardrada and Tostig v. Earls Edwin and Morcar", "Viking victory; York surrendered"],
      ["Stamford Bridge (near York)", "25 Sept 1066", "Harold Godwinson v. Hardrada and Tostig", "Harold won; Hardrada and Tostig killed"],
      ["Hastings (Senlac Hill)", "14 Oct 1066", "Harold Godwinson v. William of Normandy", "William won; Harold killed"]
    ]
  },
  facts: [
    "**Fulford, 20 September 1066:** Harald Hardrada and Tostig sailed up the **River Humber** with about **300 ships** and beat the northern earls **Edwin and Morcar** near **York**. York surrendered.",
    "Harold had spent the summer waiting on the south coast for William. When he heard about the Vikings he marched about **185 miles** north, very fast (your class sheet says four days; historians argue about how long it took).",
    "**Stamford Bridge, 25 September 1066:** Harold took the Vikings **by surprise** — many had left their armour at their ships. **Hardrada** was killed by an **arrow (in the throat)** and **Tostig** was killed. So few Vikings survived that only about 20–24 of their 300 ships were needed to take them home.",
    "Stamford Bridge was a great victory, but Harold **lost many of his best soldiers** (housecarls) and his army was **exhausted**.",
    "**William** had waited weeks for the **wind** to change. On **28 September 1066** — three days after Stamford Bridge — he landed at **Pevensey** on the south coast, with **no one to stop him**. He built a wooden fort and burned villages around **Hastings** to draw Harold south.",
    "Harold rushed back south and fought William at **Hastings** on **14 October 1066**."
  ],
  keywords: [
    ["Fulford", "battle near York, 20 Sept 1066 — the Vikings won"],
    ["Stamford Bridge", "battle near York, 25 Sept 1066 — Harold won"],
    ["Pevensey", "where William landed, 28 Sept 1066"],
    ["housecarls", "Harold's professional, well-trained soldiers"]
  ]
}, () => [
  S("On what date was the Battle of Fulford?", "20 September 1066", ["25 September 1066", "14 October 1066", "28 September 1066"],
    "20 September 1066.", { accept: ["20th September 1066", "20 Sept 1066", "20/9/1066", "20 September"] }),
  S("On what date was the Battle of Stamford Bridge?", "25 September 1066", ["20 September 1066", "14 October 1066", "25 December 1066"],
    "25 September 1066 — five days after Fulford.", { accept: ["25th September 1066", "25 Sept 1066", "25/9/1066", "25 September"] }),
  S("Which city is near both Fulford and Stamford Bridge?", "York", ["London", "Hastings", "Dover"], "Both battles were fought near York, in the north.", { accept: ["york"] }),
  S("Who was killed at Stamford Bridge along with Hardrada?", "Tostig", ["Harold Godwinson", "Edwin", "Odo"],
    "Tostig, Harold's own brother, who had joined the Vikings.", { accept: ["Tostig Godwinson"] }),
  M("What happened to Harald Hardrada at Stamford Bridge?", "he was killed by an arrow", ["he was captured", "he fled back to Norway", "he defeated Harold"],
    "He was killed by an arrow (in the throat)."),
  M("Why were the Vikings caught by surprise at Stamford Bridge?", "Harold marched north very fast, and many Vikings had left their armour at their ships",
    ["William warned them too late", "they were asleep in York", "they had already gone home"],
    "Harold's fast march meant the Vikings didn't expect him; many weren't wearing armour."),
  M("Why did William take so long to cross the Channel?", "he was waiting for the wind to change", ["he was fighting the Vikings", "he had no ships", "the Pope told him to wait"],
    "The wind blew the wrong way for weeks; it changed in late September."),
  S("On what date did William land at Pevensey?", "28 September 1066", ["14 October 1066", "20 September 1066", "25 December 1066"],
    "28 September 1066 — three days after Stamford Bridge.", { accept: ["28th September 1066", "28 Sept 1066", "28/9/1066", "28 September"] }),
  T("When William landed, Harold's army was waiting for him on the south coast.", false,
    "False: Harold was in the north after Stamford Bridge, so William landed with no one to stop him."),
  M("What did William do after landing, to make Harold come and fight?", "built a fort and burned villages around Hastings", ["marched straight to London", "sailed north to York", "waited on his ships"],
    "He built a wooden fort and burned the area round Hastings — Harold's own lands — to draw him south quickly."),
  T("Stamford Bridge was a victory for Harold, but it left his army tired and weaker.", true,
    "True: he lost many housecarls and his men had marched hundreds of miles."),
  M("What happened to York after the Battle of Fulford?", "it surrendered to Hardrada", ["William burned it", "Harold moved his capital there", "it was destroyed by the Pope"],
    "York surrendered to the Vikings."),
  skip(),   /* how many days: sources disagree (4 days in class; English Heritage: under a fortnight) */
  E("Why was the Battle of Stamford Bridge important for William's later success?", 4,
    ["Harold's army had to march about 185 miles north and was exhausted",
      "Harold lost many of his best soldiers (housecarls) in the battle",
      "while Harold was in the north, William landed at Pevensey with no one to stop him",
      "Harold had to rush back south without resting or gathering all his troops / he was over-confident after winning"],
    { "2": "one reason explained", "4": "two or more reasons explained" },
    "Stamford Bridge helped William because Harold's army had to march about 185 miles north and lost many of its best housecarls, so it was tired and weaker. While Harold was in the north, William landed at Pevensey with no one to stop him. Then Harold had to rush back south without resting, so his army was not ready at Hastings."),
  S("On the map, which place is {L}?", "River Humber", ["Pevensey", "Hastings", "London"], "The Humber estuary, where Hardrada and Tostig sailed in.", { image: "map1066", part: "humber", accept: ["Humber", "the Humber", "the River Humber"] }),
  S("On the map, which place is {L}?", "Fulford", ["Hastings", "Pevensey", "London"], "Fulford, just south of York — the Vikings won here on 20 Sept.", { image: "map1066", part: "fulford", accept: ["Fulford (York)", "York", "Fulford, York"] }),
  S("On the map, which place is {L}?", "Stamford Bridge", ["Fulford", "Hastings", "London"], "Stamford Bridge, east of York — Harold won here on 25 Sept.", { image: "map1066", part: "stamford", accept: ["Stamford"] }),
  S("On the map, which place is {L}?", "London", ["York", "Hastings", "Pevensey"], "London: Harold marched north from here and back again.", { image: "map1066", part: "london", accept: ["london"] }),
  S("On the map, which place is {L}?", "Pevensey", ["Hastings", "Dover", "London"], "Pevensey, where William landed on 28 Sept.", { image: "map1066", part: "pevensey", accept: ["Pevensey Bay"] }),
  S("On the map, which place is {L}?", "Hastings", ["Pevensey", "Dover", "London"], "Hastings: the battle was fought on a hill about seven miles away, on 14 Oct.", { image: "map1066", part: "hastings", accept: ["hastings", "Battle"] })
]));

/* ------------------------------------------------------------------ */
topics.push(topic("hs", {
  id: "hastings", number: 3,
  title: "The Battle of Hastings: why William won",
  source: "From the revision booklet (Challenge 2: Battle of Hastings), the homework sheet “What happened at the Battle of Hastings?” and Finn's workbook (16 Oct, 4 Nov the two armies, 13 Nov SMART and PEEL, the storyboard). The notes and questions are ours.",
  summary: "On 14 October 1066 Harold's shield wall held Senlac Hill all morning, but William's feigned retreats, mixed army and leadership broke it. Harold was killed.",
  images: [{ file: "tapestry-battle", caption: "Source A (the booklet): the Bayeux Tapestry, 1070s — Norman knights on horseback charge the English shield wall; the dead lie in the border below. (Public domain.)" }, { file: "tapestry-odo", caption: "The Bayeux Tapestry: “HIC ODO EPS(copus)” — Bishop Odo, William's half-brother, holding a club and urging on the young soldiers. Odo is believed to have commissioned the Tapestry. (Public domain.)" }, { file: "tapestry", caption: "Source A (the homework): the Bayeux Tapestry, 1070s. The Latin says “HIC HAROLD REX INTERFECTUS EST” — “Here King Harold was killed”." }],
  table: {
    title: "The two armies",
    head: ["", "Harold (English / Anglo-Saxon)", "William (Norman)"],
    rows: [
      ["Soldiers", "housecarls (professional, with two-handed battle axes) and the fyrd (part-time farmers called up to fight)", "a mixed army: knights on horseback (cavalry), infantry (foot soldiers) and archers"],
      ["Tactic", "a shield wall on top of Senlac Hill", "archers, then cavalry and infantry charges; the feigned retreat"],
      ["Condition", "tired after Stamford Bridge and the march south", "rested, well-prepared and fed"]
    ]
  },
  facts: [
    "**14 October 1066, Senlac Hill**, about seven miles from Hastings (where Battle Abbey stands today). The battle began at about **9 in the morning** and lasted about **nine hours** — all day. Each army had roughly **5,000–7,000 men**. Harold's army stood along the top of the ridge in a **shield wall** — rows of men shoulder to shoulder with overlapping shields. A very strong defence.",
    "**Morning:** William's **archers** fired uphill but most arrows fell short or bounced off the shields. His **cavalry and infantry** charged uphill but were forced back.",
    "**The feigned retreat:** some Normans ran back down the hill. Parts of the English **fyrd** thought they were fleeing and chased them, **breaking holes in the shield wall**. The Normans turned and cut them down. William used this trick several times.",
    "A rumour spread that **William was dead** and some of his troops on one side panicked and fled. He **lifted his helmet** to show his face and shouted that he was alive — this **restored Norman morale**.",
    "**Late afternoon, as the light faded:** Harold's brothers **Gyrth and Leofwine** were probably already dead. The archers fired **high**, so arrows rained down on the English while the cavalry and infantry attacked the front. The shield wall collapsed and **Harold was killed** — the Bayeux Tapestry seems to show an **arrow in the eye**, but some sources say Norman knights cut him down. The English fled.",
    "**How did Harold die?** We can't be sure. One early account says he was **hacked down by William and three knights**; the **arrow-in-the-eye** story was written down later, and the Tapestry figure was changed when it was repaired (the arrow may once have been a spear). William later built **Battle Abbey** (about 1071), with its altar where Harold was said to have fallen.",
    "William was **crowned King on Christmas Day 1066** in **Westminster Abbey** (by Archbishop Ealdred of York).",
    "**Why William won — SMART:** **S**trong leadership · **M**ixed troops (cavalry, archers, infantry) · **A** clever tactic (the feigned retreat) · **R**ested and ready · **T**iming and luck (the wind, and Harold fighting the Vikings first).",
    "**Why Harold lost:** a tired army after Stamford Bridge and the march, many housecarls already lost, he didn't wait for more troops, the fyrd **lost discipline** and chased the Normans, and he was killed."
  ],
  keywords: [
    ["shield wall", "rows of soldiers shoulder to shoulder with overlapping shields"],
    ["feigned retreat", "pretending to run away to trick the enemy into chasing"],
    ["housecarls", "Harold's professional soldiers"],
    ["fyrd", "part-time English soldiers, mostly farmers"],
    ["cavalry", "soldiers on horseback (William's knights)"],
    ["infantry", "soldiers on foot"],
    ["morale", "how confident and determined soldiers feel"],
    ["Senlac Hill", "where Harold's army stood at Hastings"]
  ]
}, () => [
  S("In what year was the Battle of Hastings fought?", "1066", ["1056", "1076", "1086"], "14 October 1066."),
  S("On what date was the Battle of Hastings?", "14 October 1066", ["25 December 1066", "25 September 1066", "28 September 1066"],
    "14 October 1066.", { accept: ["14th October 1066", "14 Oct 1066", "14/10/1066", "14 October"] }),
  S("Where did Harold set up his army at Hastings?", "Senlac Hill", ["Pevensey", "Dover Castle", "London"], "On the top of Senlac Hill.", { accept: ["Senlac", "senlac hill", "on Senlac Hill"] }),
  S("What defensive formation did Harold's army use?", "a shield wall", ["a phalanx", "a spear circle", "a pike square"],
    "A shield wall — men shoulder to shoulder with overlapping shields.", { accept: ["shield wall", "shieldwall", "shield-wall"] }),
  S("Which tactic broke the shield wall?", "the feigned retreat", ["an ambush", "a fire attack", "a surprise night attack"],
    "The feigned (pretend) retreat tricked the English into leaving the shield wall.", { accept: ["feigned retreat", "a feigned retreat", "fake retreat", "pretend retreat", "a fake retreat"] }),
  M("What was a feigned retreat?", "pretending to run away so the enemy chases you out of position", ["a real retreat", "a castle wall", "a religious ceremony"],
    "Feigned = pretend. The English who chased the Normans left gaps in the shield wall and were cut down."),
  S("What weapon did Harold's housecarls fight with?", "a two-handed battle axe", ["a crossbow", "a longbow", "a lance"],
    "A huge two-handed battle axe that could cut down a horse.", { accept: ["battle axe", "an axe", "axe", "axes", "battle axes", "two-handed axe", "Danish axe"] }),
  M("What was the fyrd?", "part-time soldiers — mostly farmers called up to fight", ["the king's bodyguard", "Norman knights", "Viking archers"],
    "The fyrd were ordinary men called up to fight; less trained than the housecarls."),
  M("What was William's army made of?", "knights (cavalry), infantry and archers", ["only knights on horseback", "housecarls and the fyrd", "only archers"],
    "A mixed army — the M in SMART."),
  T("William's army had no cavalry at Hastings.", false, "False: William's knights fought on horseback — cavalry was one of his strengths."),
  M("Why did William lift his helmet during the battle?", "to show his soldiers he was still alive", ["to see the English better", "because he was injured", "to surrender"],
    "A rumour said he was dead; showing his face restored Norman morale."),
  M("What did William's archers do in the afternoon?", "fired high so the arrows rained down on the English", ["stopped shooting", "joined the English side", "fired at the Norman cavalry"],
    "Arrows coming down from above, while the cavalry and infantry attacked the front."),
  M("How does the Bayeux Tapestry show Harold's death?", "hit by an arrow in the eye / cut down", ["falling from his horse", "drowning in a river", "burning in a fire"],
    "It seems to show an arrow in the eye and then a knight cutting him down — historians argue about it."),
  S("Where was William crowned King of England?", "Westminster Abbey", ["Canterbury Cathedral", "York Minster", "Battle Abbey"],
    "In Westminster Abbey, London.", { accept: ["Westminster", "Westminster Abbey, London"] }),
  S("On what date was William crowned?", "25 December 1066", ["14 October 1066", "1 January 1067", "6 January 1066"],
    "Christmas Day 1066.", { accept: ["Christmas Day 1066", "25th December 1066", "Christmas 1066", "25 Dec 1066", "25/12/1066"] }),
  M("In SMART, what does the M stand for?", "Mixed troops", ["More money", "Monks' support", "Moving fast"], "S strong leadership, M mixed troops, A a clever tactic, R rested and ready, T timing and luck."),
  M("Which of these was a weakness of Harold's at Hastings?", "his army was tired after Stamford Bridge and the march", ["he had too many cavalry", "he was not on a hill", "he had no shield wall"],
    "His men had fought and marched for weeks; some of the fyrd also lost discipline and chased the Normans."),
  T("The shield wall held all morning.", true, "True: arrows and charges couldn't break it until the feigned retreats."),
  E("Why did William win the Battle of Hastings? Write a PEEL paragraph about the most important reason.", 4,
    ["Point: names a clear reason (e.g. the feigned retreat / mixed army / leadership / rested army / luck and timing)",
      "Evidence: a specific fact (e.g. English soldiers chased the Normans down the hill, opening gaps in the shield wall)",
      "Explain: how this led to victory (e.g. the shield wall was broken so cavalry and archers could get through / Harold was killed)",
      "Link: back to the question — why this reason was the most important / why William won"],
    { "1": "a point", "2": "a point with evidence", "3": "point, evidence and explanation", "4": "a full PEEL paragraph" },
    "The most important reason William won was the feigned retreat. Some Normans pretended to run away, and parts of the English fyrd chased them down the hill, leaving holes in the shield wall. This meant the Norman cavalry could get through and cut the English down, and the wall grew weaker each time. This explains why William won, because without breaking the shield wall he could not have killed Harold.",
    "Your PEEL in class was good — add one more specific fact in E (e.g. “several times”, “down Senlac Hill”) and say WHY it's the most important in L."),
  E("Explain two reasons why Harold lost the Battle of Hastings.", 4,
    ["his army was tired after Stamford Bridge and the 185-mile march / no time to rest",
      "he had lost many housecarls at Stamford Bridge",
      "he didn't wait to gather more troops before fighting",
      "the fyrd lost discipline and broke the shield wall chasing the Normans",
      "Harold was killed, so the English lost their leader and fled"],
    { "2": "one reason explained", "4": "two reasons explained" },
    "First, Harold's army was exhausted: they had just fought at Stamford Bridge and marched about 185 miles north and then back south, losing many housecarls. Second, the fyrd lost discipline: when the Normans pretended to retreat, they chased them down the hill and broke the shield wall, so the Normans could attack through the gaps."),
  M("About how long did the Battle of Hastings last?", "about nine hours — all day", ["about one hour", "three days", "a week"], "It began at about 9am and was decided as darkness fell."),
  M("Roughly how big was each army at Hastings?", "about 5,000–7,000 men", ["about 500 men", "about 50,000 men", "about 2 million men"], "Historians think the two armies were fairly evenly matched."),
  M("Which of Harold's brothers died fighting at Hastings?", "Gyrth and Leofwine", ["Tostig and Edwin", "Odo and Robert", "Edwin and Morcar"], "Gyrth and Leofwine died at Hastings; Tostig had died fighting AGAINST Harold at Stamford Bridge."),
  T("Historians are certain Harold was killed by an arrow in the eye.", false,
    "False: one early account says knights hacked him down; the arrow story was written later, and the Tapestry was altered in repairs."),
  M("Why did William build Battle Abbey?", "to remember his victory and as a penance for the killing, with its altar where Harold fell", ["as a castle to guard the coast", "as a market for Hastings", "to house the Domesday Book"], "A memorial and a penance, founded about 1071.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("cs", {
  id: "castles", number: 4,
  title: "Norman castles",
  source: "From the revision booklet (Challenge 2: Norman castles) and Finn's workbook (18 Nov: motte and bailey, labelled castle, the video questions, strategic / defensive / symbolic). The notes and questions are ours.",
  summary: "William built about 500 castles. The first were quick motte-and-bailey castles; later ones were stone. They housed soldiers to crush rebellions and reminded the Saxons who was in charge.",
  images: [{ file: "castle", caption: "A motte-and-bailey castle (our drawing)." }, { file: "tapestry-motte", caption: "The Bayeux Tapestry: Norman knights attack the wooden castle on a motte at Dinan, in Brittany — a real motte-and-bailey castle, 1060s. (Public domain.)" }],
  table: {
    title: "Why castles helped William control England",
    head: ["Reason", "How"],
    rows: [
      ["Strategic", "built near rivers, roads and towns to control movement and trade; troops stationed there could stop rebellions quickly"],
      ["Defensive", "hard to attack: the motte, keep, palisade and ditch; a base for the small Norman army"],
      ["Symbolic", "tall keeps towered over villages and reminded the Saxons who was in charge; Saxon houses were knocked down to make space"]
    ]
  },
  facts: [
    "The first Norman castles were **motte-and-bailey** castles, made of **earth and wood**. They could be built in **a few weeks**, often by forcing local Saxons to do the work.",
    "**Motte:** a tall mound of earth. **Keep:** a wooden tower on top of the motte — a **lookout** and the **last place to defend**. **Bailey:** the yard below, where soldiers lived, with stables, stores and a blacksmith. A **palisade** (wooden fence) and a **ditch** (sometimes filled with water — a moat) went round them.",
    "The Normans built about **500 castles** across England, many in towns, by rivers and on roads, so soldiers could ride out quickly to stop a **rebellion**.",
    "William had only a **small army** to control millions of Saxons. Castles let a few soldiers control a large area.",
    "Later, wooden keeps were rebuilt in **stone** — stronger and could not be burned. The **Tower of London** (the White Tower) and **Dover Castle** are famous stone castles.",
    "Castles were **strategic**, **defensive** and **symbolic**: a reminder to the Saxons of **Norman power** and their own powerlessness."
  ],
  keywords: [
    ["motte", "a tall mound of earth with the keep on top"],
    ["bailey", "the castle yard, inside a fence, where soldiers lived"],
    ["keep", "the tower on top of the motte — the strongest part"],
    ["palisade", "a fence of wooden stakes"],
    ["rebellion", "fighting against the people in charge"],
    ["strategic", "carefully placed to give control (rivers, roads, towns)"]
  ]
}, () => [
  S("Which part of the castle is {L}?", "keep", ["motte", "bailey", "palisade"], "The keep: the tower on top of the motte.", { image: "castle", part: "keep", accept: ["the keep", "tower", "keep tower"] }),
  S("Which part of the castle is {L}?", "motte", ["bailey", "keep", "ditch"], "The motte: the earth mound.", { image: "castle", part: "motte", accept: ["the motte", "mound", "earth mound"], reject: ["moat"] }),
  S("Which part of the castle is {L}?", "bailey", ["motte", "keep", "gatehouse"], "The bailey: the yard where soldiers lived.", { image: "castle", part: "bailey", accept: ["the bailey", "yard", "courtyard"] }),
  S("Which part of the castle is {L}?", "palisade", ["ditch", "bailey", "bridge"], "The palisade: a fence of wooden stakes.", { image: "castle", part: "palisade", accept: ["fence", "wooden fence", "the palisade", "palisade fence", "wall"] }),
  S("Which part of the castle is {L}?", "ditch", ["palisade", "motte", "bailey"], "The ditch, sometimes filled with water as a moat.", { image: "castle", part: "ditch", accept: ["moat", "the ditch", "the moat", "ditch (moat)"] }),
  S("Which part of the castle is {L}?", "bridge", ["gatehouse", "keep", "palisade"], "The bridge or steps from the bailey up to the keep — easy to cut down in an attack.", { image: "castle", part: "bridge", accept: ["the bridge", "steps", "stairs", "walkway", "flying bridge"] }),
  S("Which part of the castle is {L}?", "gatehouse", ["keep", "bridge", "ditch"], "The gatehouse — the way into the bailey.", { image: "castle", part: "gate", accept: ["gate", "the gate", "the gatehouse", "entrance"] }),
  S("What was the tall earth mound of a castle called?", "motte", ["bailey", "keep", "moat"], "The motte, with the keep on top.", { accept: ["the motte", "a motte"], reject: ["moat"] }),
  S("About how many castles did the Normans build in England?", "500", ["100", "200", "300"], "About 500 castles.", { accept: ["about 500", "five hundred", "500 castles"] }),
  M("Why were the first Norman castles made of earth and wood?", "they could be built quickly", ["stone was not allowed", "the Pope ordered it", "the Saxons asked for them"],
    "Speed mattered: William needed control fast. Stone came later."),
  M("What was the keep used for?", "a lookout and the last place to defend", ["a church", "a market", "a prison for peasants only"], "High up, the keep let soldiers see far and hold out longest."),
  M("Where did the Normans like to build castles?", "near rivers, roads and towns", ["in the middle of forests", "only on the coast", "far away from any people"],
    "To control movement and trade, and to watch the towns."),
  M("How did castles help William control England?", "soldiers living there could crush rebellions quickly", ["they gave peasants somewhere to live", "they were used to collect tithes", "they were churches"],
    "Strategic and defensive: a base for soldiers in every area."),
  M("What did castles represent to the Saxons?", "a reminder of their own powerlessness", ["a symbol of peace", "a sign of Saxon resistance", "a gift from William"],
    "Symbolic: towering keeps showed who was in charge."),
  T("Later Norman castles were rebuilt in stone.", true, "True: stone keeps like the White Tower (Tower of London) were stronger and couldn't be burned."),
  T("Saxon houses were sometimes knocked down to make space for castles.", true, "True — another way of showing Norman power."),
  E("How did castles help William control England?", 4,
    ["housed Norman soldiers who could crush rebellions quickly",
      "built in strategic places (near rivers, roads and towns) to control movement and trade",
      "hard to attack (motte, keep, palisade, ditch), so a small army could hold out",
      "symbolic: towered over villages and reminded the Saxons who was in charge",
      "about 500 were built, so there was control all over England"],
    { "2": "one way explained", "4": "two or more ways explained with detail" },
    "Castles helped William control England in several ways. They housed Norman soldiers, so a rebellion could be crushed quickly before it spread. They were built in strategic places near rivers, roads and towns, so the Normans controlled movement and trade. They were also symbolic: the tall keeps towered over villages and reminded the Saxons that the Normans were in charge.",
    "Finn wrote that defence was the main reason — that's fine, but give a fact and explain HOW it helped William control people.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("fd", {
  id: "feudal", number: 5,
  title: "The feudal system",
  source: "From the revision booklet (Challenge 2: feudal system) and Finn's workbook (“How did the feudal system change the lives of those living in England?”: king, barons, knights, peasants). The notes and questions are ours.",
  summary: "William owned all the land. He gave it to barons for loyalty and knights; barons gave land to knights for military service; peasants worked the land for protection.",
  images: [{ file: "feudal", caption: "The feudal system." }],
  table: {
    title: "Who gave what, who got what",
    head: ["Group", "Got", "Gave"],
    rows: [
      ["The King", "loyalty, knights for his army, taxes", "land to the barons (and could take it back)"],
      ["Barons", "land from the King", "loyalty, knights and taxes to the King; land to knights"],
      ["Knights", "land from a baron", "military service — fighting for the baron and the King (about 40 days a year)"],
      ["Peasants (villeins)", "a strip of land to farm and protection", "work on the lord's land, food and crops; they were tied to the land"]
    ]
  },
  facts: [
    "The **feudal system** was a **hierarchy** where **land was exchanged for loyalty, service and protection**.",
    "After 1066 **William owned all the land in England**. He kept some and gave the rest to about 200 **barons**, mostly Normans who had helped him. In return they swore an **oath of loyalty** (fealty) and supplied **knights** for his army.",
    "Barons gave land to **knights**, who promised to fight for them. **Peasants (villeins)** worked the land and gave food and labour in return for protection and a small strip to farm.",
    "**How it changed lives:** the **King** had much more power and controlled all the land. **Barons** had power but the King could **take the land away**. **Knights** got land, wealth and honour but owed service. **Peasants** lost freedom: they were **tied to the land** and could not leave or buy their freedom.",
    "**Patronage:** William rewarded loyal followers with land and jobs — and could take them away. This kept the barons loyal.",
    "Barons' land was often **spread around the country**, so no baron could build up a power base big enough to rebel."
  ],
  keywords: [
    ["feudal system", "land given in return for loyalty and service, from the king down"],
    ["hierarchy", "a system with groups ranked from most to least powerful"],
    ["baron", "a powerful noble given land by the king"],
    ["knight", "a soldier on horseback given land for military service"],
    ["villein", "a peasant tied to the land who worked for the lord"],
    ["patronage", "giving land or jobs to loyal supporters (and taking them away)"],
    ["fealty", "an oath of loyalty to a lord"]
  ]
}, () => [
  S("Which group is {L} in the feudal system?", "the King", ["barons", "knights", "peasants"], "The King, at the top: he owned all the land.", { image: "feudal", part: "king", accept: ["King", "the king", "William", "king"] }),
  S("Which group is {L} in the feudal system?", "barons", ["knights", "peasants", "the King"], "Barons: given land by the King.", { image: "feudal", part: "barons", accept: ["baron", "the barons", "nobles", "lords"] }),
  S("Which group is {L} in the feudal system?", "knights", ["barons", "peasants", "the King"], "Knights: land from a baron for military service.", { image: "feudal", part: "knights", accept: ["knight", "the knights"] }),
  S("Which group is {L} in the feudal system?", "peasants", ["knights", "barons", "the King"], "Peasants (villeins): worked the land.", { image: "feudal", part: "peasants", accept: ["peasant", "villeins", "villein", "the peasants", "serfs"] }),
  S("Who was at the top of the feudal system?", "the King", ["barons", "knights", "peasants"], "The King owned all the land.", { accept: ["King", "the king", "William", "king"] }),
  S("Who was at the bottom of the feudal system?", "peasants", ["knights", "barons", "the King"], "Peasants (villeins) — the largest group.", { accept: ["peasant", "villeins", "the peasants", "serfs", "villein"] }),
  M("What was exchanged in the feudal system?", "land, in return for loyalty, service and protection", ["money, in return for castles", "food, in return for books", "churches, in return for knights"],
    "Land went down the pyramid; loyalty, service, food and taxes went up."),
  M("What did barons give the King in return for land?", "loyalty, knights for his army and taxes", ["food from their own fields", "nothing", "churches and monasteries"], "Barons swore loyalty and supplied knights."),
  M("What did knights give in return for land?", "military service", ["a tenth of their crops to the King", "work in the fields", "prayers for the King"], "Knights fought for their lord and the King."),
  M("What did peasants get from the feudal system?", "a strip of land to farm and protection", ["their own castle", "freedom to leave", "a seat on the Witan"], "Protection and land — but they were tied to it."),
  M("How did the feudal system change life for peasants?", "they lost freedom and were tied to the land", ["they became knights", "they owned their own land", "they paid no taxes"],
    "Finn's own example: before, a peasant could buy freedom; now they couldn't leave the land."),
  M("Why couldn't barons easily rebel against William?", "the King could take their land away, and it was spread around the country", ["they had no knights", "they lived in Normandy", "the Pope banned it"],
    "Patronage — and scattered land meant no single power base."),
  S("What word means giving land or jobs to loyal supporters?", "patronage", ["fealty", "tithe", "conquest"], "Patronage — and William could take it away again.", { accept: ["patronage"] }),
  T("In the feudal system, William owned all the land in England.", true, "True — he gave it out in return for loyalty and service, and could take it back."),
  T("Knights were at the very top of the feudal system.", false, "False: King, then barons, then knights, then peasants."),
  E("How did the feudal system help William control England?", 4,
    ["William owned all the land and gave it out in return for loyalty",
      "barons swore an oath of loyalty and supplied knights for his army",
      "he could take land away from anyone disloyal (patronage), so barons stayed loyal",
      "barons' land was spread out so none could build a power base",
      "peasants were tied to the land and controlled by their lords"],
    { "2": "one way explained", "4": "two or more ways explained" },
    "The feudal system helped William control England because he owned all the land and only gave it to barons who swore loyalty to him and supplied knights for his army. If a baron was disloyal, William could take the land away, so they had good reason to obey. Everyone below — knights and peasants — owed loyalty and service to their lord, so control ran all the way from the King down to the villages.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("hn", {
  id: "harrying", number: 6,
  title: "The Harrying of the North",
  source: "From the revision booklet (Challenge 2: Harrying of the North). Not yet in the workbook pages we've seen — the notes and questions are ours.",
  summary: "In 1069–70, after a rebellion in the north, William's soldiers destroyed villages, crops and animals. Thousands died, and the north never rebelled on that scale again.",
  images: [],
  table: {
    title: "Why, what and what next",
    head: ["", ""],
    rows: [
      ["Why?", "rebellions in the north (1069) — rebels, helped by a Danish army and Edgar Aetheling, killed Norman soldiers and took York"],
      ["What happened?", "winter 1069–70: soldiers burned villages, crops, food stores and tools and killed animals between York and Durham"],
      ["Consequences", "famine: many thousands died (one monk wrote 100,000); survivors fled; land was still “waste” in the Domesday Book; no more big rebellions in the north"]
    ]
  },
  facts: [
    "After 1066 there were several **rebellions** against the Normans. The biggest was in the **north** in **1069**: rebels, helped by a **Danish army** and **Edgar Aetheling**, killed hundreds of Norman soldiers and captured **York**.",
    "William marched north, took back York and then, over the winter of **1069–70**, ordered his soldiers to **destroy** the land: villages, houses, **crops**, food stores, ploughs and **animals** were burned or killed.",
    "The result was a terrible **famine**. A monk, **Orderic Vitalis**, wrote that about **100,000** people died. Many survivors fled.",
    "Seventeen years later the **Domesday Book** still described many villages in Yorkshire as **“waste”**.",
    "**Consequences:** the north never rebelled on that scale again, so William had **control** — but he became known for **cruelty**. Orderic says William later regretted it.",
    "“To **harry**” means to attack and destroy over and over again."
  ],
  keywords: [
    ["Harrying of the North", "William's destruction of the north of England, 1069–70"],
    ["rebellion", "fighting against the people in charge"],
    ["famine", "when there is not enough food and people starve"],
    ["Orderic Vitalis", "a monk who wrote about the Harrying of the North"]
  ]
}, () => [
  S("When was the Harrying of the North?", "1069–70", ["1066", "1086", "1087"], "Over the winter of 1069–70.",
    { accept: ["1069-70", "1069-1070", "1069 to 1070", "1069", "1070", "1069–1070", "winter 1069"] }),
  M("Why did William carry out the Harrying of the North?", "to crush resistance after a rebellion in the north", ["to build monasteries", "to invade Scotland", "to collect the Domesday Book"],
    "Rebels with Danish help had killed Normans and taken York."),
  M("Who helped the northern rebels in 1069?", "a Danish army and Edgar Aetheling", ["the Pope", "Harold Godwinson", "William's barons"], "The Danes and Edgar Aetheling joined the rebellion."),
  S("Which city did the rebels capture in 1069?", "York", ["London", "Durham", "Hastings"], "York — the main city of the north.", { accept: ["york"] }),
  M("What did William's soldiers destroy?", "villages, crops, food stores and animals", ["only castles", "only churches", "ships on the coast"], "Everything people needed to survive."),
  M("What was the result for the people of the north?", "famine — thousands starved or fled", ["they became rich", "they were given new land", "nothing changed"], "A famine; one monk wrote 100,000 died."),
  S("About how many people did the monk Orderic Vitalis say died?", "100,000", ["1,000", "10,000", "1,000,000"], "About 100,000 — probably an estimate, but it shows how terrible it was.", { accept: ["100000", "100 000", "a hundred thousand", "one hundred thousand"] }),
  T("After the Harrying of the North there were no more big rebellions in the north.", true, "True — fear and destruction ended northern resistance."),
  T("The Domesday Book (1086) still described many northern villages as “waste”.", true, "True: 17 years later the land still hadn't recovered."),
  M("What does “harry” mean?", "to attack and destroy again and again", ["to build quickly", "to pray for", "to count carefully"], "The Harrying of the North: repeated destruction."),
  E("Explain why William carried out the Harrying of the North, and what its consequences were.", 6,
    ["there was a rebellion in the north in 1069 (with Danish help / Edgar Aetheling)",
      "rebels killed Norman soldiers and captured York",
      "William wanted to crush the rebellion and stop it ever happening again / scare the north",
      "his soldiers burned villages, crops and food and killed animals (winter 1069–70)",
      "famine: many thousands died (about 100,000 according to Orderic Vitalis); people fled; land was 'waste' in Domesday",
      "no more big northern rebellions — William had control, but a reputation for cruelty"],
    { "2": "a reason or a consequence", "4": "reasons and consequences explained", "6": "reasons and consequences explained with accurate detail" },
    "In 1069 the north rebelled: rebels helped by a Danish army and Edgar Aetheling killed Norman soldiers and captured York. William wanted to crush the rebellion and make sure the north never rose again, so over the winter of 1069–70 his soldiers burned villages, crops and food stores and killed animals. This caused a famine — the monk Orderic Vitalis said about 100,000 people died — and in 1086 the Domesday Book still called much of Yorkshire 'waste'. As a result the north never rebelled on that scale again, so William had control, but he was remembered for his cruelty.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("db", {
  id: "domesday", number: 7,
  title: "The Domesday Book",
  source: "From the revision booklet (Challenge 2: Domesday Book). Not yet in the workbook pages we've seen — the notes and questions are ours.",
  summary: "In 1085 William ordered a survey of England. Completed in 1086, the Domesday Book recorded who held the land and what it was worth — so he knew what to tax and who owed him what.",
  images: [{ file: "domesday", caption: "The Domesday Book: Great Domesday (large) and Little Domesday (small), now kept at The National Archives in Kew (19th-century engraving, public domain)." }],
  table: {
    title: "The Domesday Book",
    head: ["Question", "Answer"],
    rows: [
      ["When?", "ordered at Christmas 1085; the survey was done and the book completed in 1086"],
      ["What was recorded?", "who owned each piece of land (in 1066 and in 1086), how many people lived there, ploughs, animals (pigs, oxen…), mills, woods and fishponds, and how much it was worth"],
      ["Why was it useful?", "William knew how much tax he could collect; it settled arguments about land; it showed what each baron owed; it showed Norman control everywhere"]
    ]
  },
  facts: [
    "At Christmas **1085** William ordered a great **survey** of England. Royal officials (commissioners) rode round the country asking questions in every village. The book was completed in **1086**.",
    "It recorded **who held the land**, **how much land** there was, **how many people** (villeins and others), **ploughs**, **animals**, **mills**, woods and fishponds, and **what it was worth** — in 1066 and in 1086.",
    "It covers over **13,000 places**. A few areas were left out, such as London and the far north.",
    "**Why it was useful:** William knew exactly **what he owned** and **how much tax** (the geld) he could collect; it settled **arguments about land**; and it showed which barons owed him what, including **knights** for his army.",
    "It was called **Domesday** because, like the **Day of Judgement** (doomsday), there was **no appeal** — what the book said was final. People saw it as a sign of William's total control.",
    "You can still see the Domesday Book today at **The National Archives**."
  ],
  keywords: [
    ["Domesday Book", "William's survey of who owned what in England, completed in 1086"],
    ["survey", "collecting information by asking questions everywhere"],
    ["tax", "money people must pay to the king"],
    ["commissioners", "royal officials who collected the Domesday information"]
  ]
}, () => [
  S("When was the Domesday Book completed?", "1086", ["1066", "1070", "1100"], "1086, the year before William died."),
  S("When did William order the Domesday survey?", "1085", ["1066", "1070", "1087"], "At Christmas 1085.", { accept: ["Christmas 1085", "1085 (Christmas)"] }),
  M("What was the main purpose of the Domesday Book?", "to find out who owned what, so William knew what tax he could collect", ["to record the Battle of Hastings", "to list the names of all the monks", "to write new laws"],
    "Land, people, animals and value: what he owned and what he could tax."),
  M("Which of these was recorded in the Domesday Book?", "the number of ploughs, animals and mills in each place", ["the names of every soldier at Hastings", "the prayers said in each church", "the size of each castle's keep"],
    "Ploughs, pigs, oxen, mills, woods, fishponds — and the value."),
  M("Why was it called the Domesday Book?", "like the Day of Judgement, its decisions were final — no appeal", ["it was finished on a Sunday", "it was about the end of the world", "it was written by a man called Domes"],
    "Doomsday = Judgement Day; you couldn't argue with it."),
  S("About how many places are in the Domesday Book?", "13,000", ["130", "1,300", "130,000"], "Over 13,000 places.", { accept: ["13000", "13 000", "over 13,000", "thirteen thousand"] }),
  M("Who collected the information?", "royal officials (commissioners) who visited every area", ["the Pope's bishops", "Harold's housecarls", "Viking raiders"], "Commissioners asked questions in every village."),
  T("The Domesday Book helped William know how much tax he could collect.", true, "True — that was its main purpose."),
  T("The Domesday Book recorded what land was worth in 1066 as well as in 1086.", true, "True: it compared before and after the Conquest."),
  S("Where is the Domesday Book kept today?", "The National Archives", ["the Tower of London", "Westminster Abbey", "the British Museum"],
    "At The National Archives in Kew, London.", { accept: ["National Archives", "the national archives", "Kew"] }),
  E("Why was the Domesday Book useful to William?", 4,
    ["he knew exactly what land and property everyone had / what he owned",
      "he knew how much tax he could collect",
      "it settled arguments about who owned land",
      "he knew what each baron owed him, including knights for his army",
      "it showed his control over the whole country"],
    { "2": "one reason explained", "4": "two or more reasons explained" },
    "The Domesday Book was useful because it recorded who owned all the land in England and what it was worth, so William knew exactly how much tax he could collect. It also settled arguments about who owned land and showed what each baron owed him, including knights for his army. It made it clear that William controlled the whole country.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("nc", {
  id: "norman-church", number: 8,
  title: "William and the Church",
  source: "From the revision booklet (Challenge 2: Norman Church; Task C “William allowed all Anglo-Saxon bishops to remain in power”). Not yet in the workbook pages we've seen — the notes and questions are ours.",
  summary: "William made Lanfranc Archbishop of Canterbury in 1070, replaced Anglo-Saxon bishops with Normans and rebuilt churches and cathedrals in stone. The Church helped him control England.",
  images: [],
  table: {
    title: "How William changed the Church",
    head: ["Change", "Why it helped William"],
    rows: [
      ["Lanfranc made Archbishop of Canterbury (1070), replacing Stigand", "a loyal, reforming leader at the top of the English Church"],
      ["Anglo-Saxon bishops and abbots replaced by Normans", "loyal Normans ran the Church; by 1087 only one English bishop was left"],
      ["Cathedrals and churches rebuilt in stone, much bigger", "showed Norman power and wealth — like castles for God"],
      ["Church courts, priests not to marry, more monasteries", "a stricter, better-organised Church that preached obedience to the King"]
    ]
  },
  facts: [
    "The Church was hugely important to everyone, so **controlling the Church helped William control England**. Priests could tell people to **obey the King**.",
    "In **1070** William replaced the Anglo-Saxon archbishop **Stigand** with **Lanfranc**, an Italian monk who had run an abbey in Normandy (at Caen). Lanfranc became **Archbishop of Canterbury** — the top churchman in England.",
    "William and Lanfranc **replaced Anglo-Saxon bishops and abbots with Normans**. By 1087 only **one English bishop** (Wulfstan of Worcester) was left.",
    "The Normans **rebuilt cathedrals and churches in stone**, much bigger than before — for example Canterbury, Durham and Winchester. Like castles, they showed **Norman power**.",
    "**Reforms:** separate **Church courts** for priests, priests told **not to marry**, more discipline, and many new **monasteries**. William also built **Battle Abbey** on the site of the Battle of Hastings.",
    "**Bishop Odo**, William's half-brother, was Bishop of Bayeux and Earl of Kent — and probably ordered the **Bayeux Tapestry**."
  ],
  keywords: [
    ["Lanfranc", "the Italian monk William made Archbishop of Canterbury in 1070"],
    ["archbishop", "the most senior bishop in an area (Canterbury or York)"],
    ["Stigand", "the Anglo-Saxon Archbishop of Canterbury replaced in 1070"],
    ["abbot", "the head of a monastery (an abbey)"],
    ["cathedral", "the main church of a bishop's area (diocese)"],
    ["Bishop Odo", "William's half-brother, Bishop of Bayeux"]
  ]
}, () => [
  S("Who became William's Archbishop of Canterbury in 1070?", "Lanfranc", ["Stigand", "Odo", "Tostig"], "Lanfranc, an Italian monk from Normandy.", { accept: ["lanfranc", "Archbishop Lanfranc"] }),
  S("Which Anglo-Saxon archbishop did Lanfranc replace?", "Stigand", ["Lanfranc", "Odo", "Wulfstan"], "Stigand was removed in 1070.", { accept: ["stigand", "Archbishop Stigand"] }),
  S("In what year did Lanfranc become Archbishop of Canterbury?", "1070", ["1066", "1086", "1087"], "1070."),
  M("Where did Lanfranc come from?", "he was an Italian monk who had run an abbey in Normandy", ["he was an English earl", "he was a Viking from Norway", "he was Harold's brother"],
    "Born in Italy; abbot of an abbey at Caen in Normandy."),
  M("What did William do with most Anglo-Saxon bishops?", "replaced them with Normans", ["let them all stay", "made them knights", "sent them to Norway"],
    "By 1087 only one English bishop was left."),
  T("William allowed all Anglo-Saxon bishops to remain in power.", false, "False — he replaced almost all of them with Normans."),
  M("How did the Normans change church buildings?", "rebuilt them in stone, much bigger", ["knocked them all down", "made them out of wood", "turned them into castles"],
    "Huge stone cathedrals like Canterbury and Durham showed Norman power."),
  M("Why did controlling the Church help William control England?", "priests and bishops could tell everyone to obey the King", ["the Church paid for his army", "monks fought in his battles", "the Church owned all the castles"],
    "The Church reached every village; loyal Norman bishops spread William's message."),
  S("Who was William's half-brother, the Bishop of Bayeux?", "Odo", ["Lanfranc", "Stigand", "Tostig"], "Bishop Odo — probably the one who ordered the Bayeux Tapestry.", { accept: ["Bishop Odo", "odo"] }),
  M("What did William build on the site of the Battle of Hastings?", "Battle Abbey", ["the Tower of London", "Westminster Abbey", "Dover Castle"], "Battle Abbey, as a penance for the bloodshed."),
  E("How did William change the Church in England, and how did this help him control the country?", 4,
    ["made Lanfranc Archbishop of Canterbury in 1070 (replacing Stigand)",
      "replaced Anglo-Saxon bishops and abbots with Normans",
      "rebuilt cathedrals and churches in stone, bigger — showing Norman power",
      "the Church influenced everyone, so loyal Norman churchmen could tell people to obey the King",
      "reforms: Church courts, priests not to marry, more monasteries"],
    { "2": "changes described", "4": "changes described and explained how they helped control" },
    "In 1070 William made Lanfranc, a loyal Italian monk from Normandy, Archbishop of Canterbury in place of Stigand, and replaced most Anglo-Saxon bishops with Normans. He also rebuilt cathedrals in stone, much bigger than before. This helped him control England because the Church reached every village: loyal Norman bishops and priests could tell people to obey the King, and the huge new buildings showed Norman power.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("mc", {
  id: "medieval-church", number: 9,
  title: "The Medieval Church",
  source: "From the revision booklet (Challenge 3: the hierarchy, why the Church was so important — religion, wealth, education, healthcare, power, everyday life, monasteries; Challenge 4 Source B, Doom paintings). Not yet in the workbook pages we've seen — the notes and questions are ours.",
  summary: "The Catholic Church, led by the Pope, shaped everyone's life from birth to death: beliefs about Heaven, Hell and Purgatory, the tithe, monasteries, schools and care for the sick.",
  images: [{ file: "church", caption: "The hierarchy of the Medieval Church." }, { file: "doom", caption: "The Last Judgement from the Bedford Hours (a prayer book, about 1420, British Library) — the same picture as a Doom painting, easier to see: Jesus the judge, Mary pleading, angels' trumpets, devils and the mouth of Hell. (Public domain.)" }, { file: "coventry-doom", caption: "Source B (the booklet): the Coventry Doom, Holy Trinity Church, Coventry (about 1435), painted above the chancel arch so everyone saw it during services. Photo © Philip Halling, CC BY-SA 2.0." }, { file: "monk", caption: "A monk copying a book by hand in a monastery's scriptorium (19th-century engraving of a medieval picture, public domain)." }],
  table: {
    title: "Why was the Church so important?",
    head: ["Factor", "What to know"],
    rows: [
      ["Religion", "everyone believed in God and life after death: Heaven, Hell and Purgatory. Doom paintings showed the Last Judgement"],
      ["Wealth", "the tithe (a tenth of everything), its own land, fees, gifts and pilgrims made the Church very rich"],
      ["Education", "priests and monks could read and write (Latin); they ran schools and copied books by hand"],
      ["Healthcare", "monasteries cared for the sick, the poor and travellers, with infirmaries and herb gardens"],
      ["Power", "the Pope could excommunicate even kings; bishops advised kings; people feared Hell"],
      ["Everyday life", "baptism, marriage, burial, Sunday Mass, holy days (holidays) and church bells marked the time"],
      ["Monasteries", "monks prayed many times a day, worked, studied and copied books; vows of poverty, chastity and obedience"]
    ]
  },
  facts: [
    "Everyone in medieval England belonged to the **Catholic Church**. At the top was the **Pope** in **Rome**, then **archbishops** (Canterbury and York), **bishops** (each ran a diocese from a cathedral) and **priests** (each looked after a parish).",
    "People believed that after death they would be judged: **Heaven** for the good, **Hell** for sinners, and **Purgatory** — a place (state) where souls were **purified of their sins** before going to Heaven. Prayers and Masses could shorten time in Purgatory.",
    "**Doom paintings** of the **Last Judgement** were painted on church walls: Heaven on one side, devils dragging sinners to Hell on the other. Most people **couldn't read**, so pictures **taught** them — and **scared them into being good**. (The Coventry Doom painting is a famous one.)",
    "**Wealth:** everyone paid a **tithe** — a **tenth** of their crops, animals or earnings — to the Church. It also owned lots of land and was given gifts and money for services.",
    "**Monasteries:** **monks** (and nuns) lived by strict rules, promised **poverty, chastity and obedience**, prayed at services through the day and night, worked, studied and **copied books by hand**. Monasteries **cared for the sick and poor**, ran schools and gave travellers a bed.",
    "**Power:** the Pope could **excommunicate** people (throw them out of the Church — meaning Hell), even kings. Because people **feared Hell**, they obeyed the Church.",
    "The Church touched life **from birth to death**: baptism, marriage, confession, Sunday Mass, **holy days** (the origin of “holidays”) and burial.",
    "**Reading a Doom painting:** **Jesus** sits in the middle as judge, showing the wounds in his hands and feet, with the world at his feet and the apostles beside him. An **angel blows a trumpet** and the **dead climb out of their graves**. On Jesus's right the saved are led up to **Heaven**, where **St Peter** waits with the **key**; on his left **devils** drag sinners into the **mouth of Hell**, drawn as a monster. **Mary** (and John the Baptist) beg Jesus to save the sinners.",
    "**The message:** everyone will be judged — the saved and the damned include **kings, queens, bishops and ordinary people**, so being rich or important won't save you. The **Coventry Doom** even shows **alewives** (women who sold watered-down ale) dragged off to Hell, and a **book** recording everyone's sins: nothing stays hidden.",
    "**Why paint it?** Few people could read and the Bible was in **Latin**, so pictures taught the Church's message. Pope Gregory the Great said pictures in churches were for people who couldn't read books.",
    "**What happened to them:** in the **Reformation** (1500s) Protestant rulers ordered church paintings to be **whitewashed** over. The Coventry Doom was rediscovered in **1831**, cleaned in **2002–04**, and survived the bombing of Coventry in **1940**."
  ],
  keywords: [
    ["Pope", "the head of the Catholic Church, in Rome"],
    ["Purgatory", "where souls were purified of sins before going to Heaven"],
    ["tithe", "a tenth of what people earned or grew, paid to the Church"],
    ["monastery", "where monks lived, prayed and worked"],
    ["Doom painting", "a church wall painting of the Last Judgement"],
    ["excommunicate", "throw someone out of the Church"],
    ["parish", "the area a priest and his church looked after"],
    ["diocese", "the area a bishop looked after"]
  ]
}, () => [
  S("Who is {L} in the Church hierarchy?", "the Pope", ["archbishops", "bishops", "priests"], "The Pope, at the top.", { image: "church", part: "pope", accept: ["Pope", "pope"] }),
  S("Who is {L} in the Church hierarchy?", "archbishops", ["bishops", "priests", "the Pope"], "Archbishops: Canterbury and York.", { image: "church", part: "archbishops", accept: ["archbishop", "the archbishops"], reject: ["bishops", "bishop"] }),
  S("Who is {L} in the Church hierarchy?", "bishops", ["archbishops", "priests", "the Pope"], "Bishops: each runs a diocese.", { image: "church", part: "bishops", accept: ["bishop", "a bishop", "the bishops"], reject: ["archbishops", "archbishop"] }),
  S("Who is {L} in the Church hierarchy?", "priests", ["bishops", "monks", "the Pope"], "Priests: each looks after a parish.", { image: "church", part: "priests", accept: ["priest", "a priest", "the priests", "parish priests"] }),
  S("Who was the head of the Catholic Church?", "the Pope", ["a monk", "a priest", "a bishop"], "The Pope, in Rome.", { accept: ["Pope", "pope"] }),
  S("In which city did the Pope live?", "Rome", ["Canterbury", "London", "Paris"], "Rome.", { accept: ["rome"] }),
  M("What was Purgatory believed to be?", "a place where souls were purified of sins before Heaven", ["a place of eternal punishment", "a monastery", "a church tax"],
    "Not Hell — a waiting place to be cleansed before Heaven. Prayers could shorten the time."),
  M("What was a tithe?", "a payment to the Church of a tenth of what you grew or earned", ["a castle", "a religious painting", "a monastery"], "Tithe = a tenth."),
  S("What fraction of their produce did people pay as a tithe?", "a tenth", ["a half", "a quarter", "a hundredth"], "One tenth (10%).", { accept: ["1/10", "one tenth", "10%", "tenth", "a 10th"] }),
  S("Where did monks live?", "monasteries", ["castles", "manor houses", "palaces"], "In monasteries (abbeys).", { accept: ["monastery", "a monastery", "abbeys", "an abbey", "abbey"] }),
  M("Which was a role of medieval monasteries?", "caring for the sick and poor", ["organising invasions", "electing kings", "building Norman armies"], "Also teaching, copying books and housing travellers."),
  M("Why were Doom paintings displayed in churches?", "to teach people about judgement and the afterlife", ["to advertise markets", "to celebrate Norman castles", "to record taxes"],
    "Most people couldn't read, so the pictures taught them — and warned them about Hell."),
  M("Which statement best explains the power of the Medieval Church?", "it influenced beliefs, wealth and everyday life", ["it only controlled monks", "it had no influence outside churches", "it was controlled by peasants"], "From birth to death, the Church was part of everything."),
  M("What three promises (vows) did monks make?", "poverty, chastity and obedience", ["wealth, power and fame", "fighting, farming and building", "reading, writing and counting"], "No possessions, no marriage, obey the abbot."),
  M("How did the Church help educate people?", "monks and priests could read and write and ran schools", ["it gave every peasant a book", "it built universities in every village", "it banned reading"], "They taught and copied books by hand, in Latin."),
  M("What did it mean to be excommunicated?", "to be thrown out of the Church — people believed you would go to Hell", ["to be made a bishop", "to be sent to a monastery", "to pay a tithe"], "A terrifying punishment — even kings feared it."),
  T("Medieval people believed in Heaven, Hell and Purgatory.", true, "True — life after death mattered more to them than almost anything."),
  T("Monks spent most of their day praying, working and studying.", true, "True: services through the day and night, plus work, study and copying books."),
  M("How did the Church become wealthy?", "tithes, owning land, fees and gifts", ["selling castles", "winning battles", "taxing the Pope"], "Every household paid a tithe; the Church also owned lots of land."),
  E("Why was the Church so important in medieval England?", 6,
    ["religion: everyone believed in Heaven, Hell and Purgatory, so they wanted to get to Heaven",
      "power: the Pope and bishops were powerful — they could excommunicate people, even kings / bishops advised kings",
      "wealth: the tithe (a tenth of everything) and land made it very rich",
      "education: priests and monks could read and write and ran schools",
      "healthcare: monasteries cared for the sick and poor",
      "everyday life: baptism, marriage, Mass, holy days and burial — from birth to death",
      "Doom paintings taught people who couldn't read about judgement"],
    { "2": "one reason explained", "4": "two or three reasons explained", "6": "several reasons explained with detail" },
    "The Church was important because everyone believed in life after death — Heaven, Hell and Purgatory — and wanted to reach Heaven, so they obeyed it. It was also very powerful and wealthy: everyone paid a tithe of a tenth of what they produced, and the Pope could even excommunicate kings. The Church shaped everyday life from baptism to burial, and monasteries cared for the sick and poor and taught people to read and write.",
    "Use the booklet's factors: religion, wealth, education, healthcare, power, everyday life."),
  E("Why might medieval people have feared disobeying the Church?", 3,
    ["they believed sinners would go to Hell (Doom paintings showed terrible punishments)",
      "they could be excommunicated — thrown out of the Church, meaning no way to Heaven",
      "the Church controlled baptism, marriage and burial, and church courts could punish them",
      "longer in Purgatory / their soul's future depended on obeying"],
    { "1": "one reason", "3": "three reasons, or two explained" },
    "Medieval people believed that if they disobeyed the Church they would go to Hell — Doom paintings in every church showed devils punishing sinners. They could also be excommunicated, which meant they could not get to Heaven, and the Church controlled important moments like baptism, marriage and burial."),
  S("In the Doom painting, who is {L}?", "Jesus", ["St Peter", "the Pope", "an angel"], "Jesus, the judge, in the centre.", { image: "doom", part: "jesus", accept: ["Jesus the judge", "Christ", "Jesus Christ", "God"] }),
  skip(),   /* St Peter: not clear on the real paintings (the drawing was replaced by the Bedford Hours and Coventry Doom) */
  S("In the Doom painting, who is {L}?", "Mary", ["St Peter", "an angel", "a devil"], "Mary, Jesus's mother, begging him to save the sinners.", { image: "doom", part: "mary", accept: ["Mary pleads", "Virgin Mary", "the Virgin Mary", "Jesus's mother"] }),
  S("In the Doom painting, what is {L}?", "the mouth of Hell", ["Heaven", "a grave", "the world"], "Hell, drawn as the open mouth of a monster.", { image: "doom", part: "hell", accept: ["Hell", "mouth of Hell", "hell mouth", "hellmouth", "Hell's mouth"] }),
  S("In the Coventry Doom, where are the people at {L} going?", "Heaven", ["Hell", "a castle", "their graves"], "On Jesus's right (our left) the saved climb up to the gate of Heaven.", { image: "coventry-doom", part: "heaven", accept: ["heaven", "the gate of Heaven", "Heaven's gate", "up to Heaven", "the saved go up to Heaven", "to Heaven"] }),
  S("In the Doom painting, who is {L}?", "a devil", ["an angel", "St Peter", "Mary"], "A devil dragging sinners to Hell.", { image: "doom", part: "devil", accept: ["devil", "devils", "demon", "the Devil"] }),
  S("In the Coventry Doom, what is happening at {L}?", "the dead rise from their graves", ["peasants dig a field", "soldiers build a castle", "monks pray"], "The dead climbing out of their graves to be judged.", { image: "coventry-doom", part: "graves", accept: ["the dead rise", "dead rising", "rising from graves", "the dead rising from their graves", "people rising from their graves"] }),
  S("In the Doom painting, what is {L}?", "an angel blowing a trumpet", ["a devil with a pitchfork", "St Peter's key", "a knight's horn"], "An angel blowing the last trumpet to wake the dead.", { image: "doom", part: "angel", accept: ["angel", "angel's trumpet", "an angel", "trumpet", "angel with a trumpet"] }),
  M("Why do Doom paintings show kings, queens and bishops among the people being judged?", "to show everyone is judged the same — being rich or important won't save you",
    ["because only kings were allowed in church", "to show kings always go to Heaven", "because the painter was paid by the king"], "Equal before God: some important people are even shown going to Hell."),
  M("Why did pictures matter so much in medieval churches?", "most people couldn't read, and the Bible was in Latin", ["paper had not been invented", "the Pope banned books", "priests could not speak"], "Pictures taught the Church's message to people who couldn't read."),
  M("What happened to many Doom paintings during the Reformation?", "they were whitewashed (painted over)", ["they were sold to France", "they were moved into castles", "they were made bigger"], "Protestant rulers had them covered; some were rediscovered centuries later, like Coventry's in 1831."),
  M("In the Coventry Doom, why are some alewives shown being taken to Hell?", "they cheated customers by selling watered-down ale", ["they refused to pay the tithe", "they fought at Hastings", "they built castles"], "A warning to ordinary people that everyday cheating was a sin."),
  M("In a Doom painting, what does the book of evidence suggest?", "nobody can hide their sins — they are all recorded", ["people should learn to read", "the Church is wealthy", "the Bible was written in English"], "Every sin is written down for Judgement Day."),
  S("In the Coventry Doom, who is {L}?", "Jesus", ["St Peter", "the Pope", "a devil"], "Jesus the judge sits in the centre, with the apostles either side.", { image: "coventry-doom", part: "jesus", accept: ["Jesus the judge", "Christ", "Jesus Christ", "God"] }),
  S("In the Coventry Doom, what is happening at {L}?", "sinners are dragged to Hell", ["the saved go up to Heaven", "the dead rise from their graves", "monks pray"], "On Jesus's left (our right) devils drag sinners — among them the cheating alewives — down to Hell.", { image: "coventry-doom", part: "hell", accept: ["sinners dragged to Hell", "sinners going to Hell", "people dragged to Hell", "devils drag sinners to Hell", "going to Hell", "Hell", "the damned go to Hell"] })
]));

/* ------------------------------------------------------------------ */
topics.push(topic("sr", {
  id: "sources", number: 10,
  title: "Using sources",
  source: "From the revision booklet (Challenge 4 “Historical detective”: the Bayeux Tapestry and the Coventry Doom painting, with the sentence starters), the homework sheet “What happened at the Battle of Hastings?” (Source A) and Finn's workbook (definitions; AO3/AO4 source work). The notes and questions are ours.",
  summary: "Historians use sources to find out about the past. For any source: what can I see, what does it suggest, what do I already know, who made it and why, how is it useful, and what are its limits?",
  images: [{ file: "tapestry-battle", caption: "Source A (the booklet): the Bayeux Tapestry, 1070s — Norman knights on horseback charge the English shield wall; the dead lie in the border below. (Public domain.)" }, { file: "tapestry-odo", caption: "The Bayeux Tapestry: “HIC ODO EPS(copus)” — Bishop Odo, William's half-brother, holding a club and urging on the young soldiers. Odo is believed to have commissioned the Tapestry. (Public domain.)" }, { file: "tapestry", caption: "Source A (the homework): the Bayeux Tapestry, 1070s. The Latin says “HIC HAROLD REX INTERFECTUS EST” — “Here King Harold was killed”." }, { file: "coventry-doom", caption: "Source B (the booklet): the Coventry Doom, Holy Trinity Church, Coventry (about 1435), painted above the chancel arch so everyone saw it during services. Photo © Philip Halling, CC BY-SA 2.0." }],
  table: {
    title: "The seven skills and sentence starters",
    head: ["Skill", "Ask yourself", "Start with…"],
    rows: [
      ["Observation", "What can I see?", "In the source, I can see…"],
      ["Inference", "What does it suggest?", "This suggests that…"],
      ["Own knowledge", "What do I already know about this?", "From my own knowledge, I know that…"],
      ["Provenance", "Who made it, when, where?", "The source was created by…"],
      ["Purpose", "Why was it made?", "The source may have been created to…"],
      ["Usefulness", "What can it tell a historian?", "This source is useful to a historian because…"],
      ["Limitation", "What can't it tell us? Is it one-sided?", "However, the source may be limited because…"]
    ]
  },
  facts: [
    "**History** is the study of the past through **sources**, to understand people, events and how they shaped our world. A **source** is anything that gives us information about the past. **Chronology** is putting events in the order they happened.",
    "A **primary source** comes from the time (e.g. the Bayeux Tapestry, the Domesday Book). A **secondary source** was made later by someone looking back (e.g. a textbook, a documentary).",
    "**The Bayeux Tapestry** is really an **embroidery**, about **70 metres** long, made in the **1070s** — only a few years after 1066 — probably in England, and probably ordered by **Bishop Odo**, **William's half-brother**. It tells the story from Harold's oath (1064) to the Battle of Hastings, with **Latin** captions (e.g. “HAROLD REX INTERFECTUS EST” — “King Harold was killed”).",
    "**Useful:** made soon after the events; shows **weapons, armour, horses, ships**, the shield wall, cavalry and archers. **Limited:** made for the **Normans**, so it is **one-sided** — it shows Harold swearing an oath to William so that William looks like the rightful king; some details are uncertain — early writers say Harold was **hacked down by Norman knights**, and the **arrow in his eye** may have been added when the Tapestry was repaired in the 1800s.",
    "**Doom paintings** (e.g. the **Coventry Doom**) show the **Last Judgement**: Jesus judging, the saved going to Heaven, sinners dragged to Hell by devils. **Purpose:** to teach people who couldn't read and to encourage them to be good and obey the Church. **Useful:** shows what medieval people believed and feared.",
    "**The Coventry Doom** is in **Holy Trinity Church, Coventry**, painted in the **1400s** above the chancel arch. It shows **Jesus** in judgement at the centre, **St Peter** with the key to Heaven, angels blowing trumpets, the dead **rising from their graves**, and **devils** pushing sinners into the **mouth of Hell**. It was whitewashed over during the Reformation and rediscovered in **1831**.",
    "To judge **accuracy**, don't just say “it is man-made” or “it's biased”: say **who** made it, **when**, **why** (purpose) and what **other evidence** agrees or disagrees."
  ],
  keywords: [
    ["source", "anything that gives us information about the past"],
    ["chronology", "putting events in the order they happened"],
    ["primary source", "a source from the time being studied"],
    ["secondary source", "a source made later, looking back"],
    ["provenance", "who made a source, when and where"],
    ["purpose", "why a source was made"],
    ["bias", "showing one side more favourably than the other"],
    ["inference", "working something out from what a source suggests"]
  ]
}, () => [
  M("What is a source?", "anything that gives us information about the past", ["only a book written by a historian", "a type of castle", "a list of kings"], "Objects, pictures, documents, buildings — all sources."),
  S("What word means putting events in the order they happened?", "chronology", ["provenance", "inference", "succession"], "Chronology — from earliest to most recent.", { accept: ["chronological order", "chronology"] }),
  M("What is a primary source?", "a source from the time being studied", ["a source made by a historian today", "the first source in a book", "a source about schools"], "E.g. the Bayeux Tapestry or the Domesday Book."),
  M("What is a secondary source?", "a source made later by someone looking back", ["a source from the time", "a source written by a king", "a picture of a battle made during it"], "E.g. a textbook or a documentary."),
  M("Who is believed to have ordered (commissioned) the Bayeux Tapestry?", "Bishop Odo, William's half-brother", ["Harold Godwinson", "the Pope", "Edward the Confessor"], "That's why it tells the Norman side."),
  M("When was the Bayeux Tapestry made?", "in the 1070s, a few years after 1066", ["during the Battle of Hastings", "in the 1500s", "in Victorian times"], "Soon after the events — useful, but made by the winners."),
  M("Why might the Bayeux Tapestry show events from a Norman point of view?", "it was made for the Normans, who wanted to show William as the rightful king", ["it was made by Vikings", "Harold paid for it", "it was made in 2006"],
    "E.g. it shows Harold's oath to William, making Harold look like an oath-breaker."),
  M("Why might the Bayeux Tapestry be useful to a historian?", "it was made soon after 1066 and shows weapons, armour, ships and the battle", ["it is completely unbiased", "it was written in English", "it has photographs"], "A detailed picture of the time — but check its point of view."),
  S("What is the skill name for “who made a source, when and where”?", "provenance", ["inference", "observation", "chronology"], "Provenance.", { accept: ["provenance"] }),
  M("Which sentence starter is for inference?", "This suggests that…", ["In the source, I can see…", "The source was created by…", "However, the source may be limited because…"], "Inference = what the source suggests."),
  M("What does a Doom painting show?", "the Last Judgement: people going to Heaven or Hell", ["a Norman castle", "the Battle of Hastings", "a list of taxes"], "Painted on church walls."),
  M("Why would the Church display a Doom painting?", "to teach people who couldn't read about Heaven and Hell, and make them behave", ["to decorate castles", "to record taxes", "to celebrate William's victory"], "Purpose: teaching and warning."),
  T("Saying a source is “man-made” is enough to show it isn't accurate.", false,
    "False: almost every source is made by people! Say WHO made it, WHEN, WHY, and what other evidence agrees or disagrees."),
  T("The Bayeux Tapestry has Latin captions.", true, "True — e.g. “HAROLD REX INTERFECTUS EST”: King Harold was killed."),
  E("Look at the Bayeux Tapestry. How useful is it to a historian studying the Battle of Hastings?", 6,
    ["observation: describes something it shows (e.g. soldiers, horses, shields, armour, weapons, arrows, the dead at the bottom, Latin words)",
      "useful: made soon after 1066 (1070s), so the makers knew what weapons and armour looked like",
      "useful: matches own knowledge, e.g. the shield wall, Norman cavalry and archers, Harold's death",
      "provenance: made for the Normans, probably ordered by Bishop Odo, William's half-brother",
      "limitation: one-sided / Norman propaganda — e.g. shows Harold's oath so William looks like the rightful king",
      "limitation: some details uncertain, e.g. the arrow in Harold's eye; parts repaired later",
      "a judgement on how useful it is overall"],
    { "2": "describes the source", "4": "explains usefulness and a limitation", "6": "usefulness, provenance and limitations explained with own knowledge and a judgement" },
    "In the source I can see Norman knights on horseback attacking English soldiers with shields, and dead men along the bottom. It is useful because it was made in the 1070s, soon after the battle, so it shows the real weapons, armour and tactics — the cavalry and archers match what I know about Hastings. However, it was probably ordered by Bishop Odo, William's half-brother, so it shows the Norman side, for example making Harold look like an oath-breaker, and some details, like the arrow in Harold's eye, are uncertain. So it is very useful for how the battle was fought, but less reliable about who was in the right.",
    "Use the sentence starters, and always give the provenance: who made it, when, why."),
  E("Look at a medieval Doom painting. What does it suggest about medieval religious beliefs, and why would the Church display it?", 4,
    ["inference: people believed in a Last Judgement after death",
      "they believed the good went to Heaven and sinners to Hell (and in devils / punishment)",
      "purpose: to teach people who couldn't read about the afterlife",
      "purpose: to frighten people into being good / obeying the Church"],
    { "2": "a belief or a purpose", "4": "beliefs and purpose explained" },
    "This suggests medieval people believed that after death everyone would be judged, with the good going to Heaven and sinners dragged to Hell by devils. The Church displayed paintings like this because most people couldn't read, so pictures taught them what would happen — and frightened them into being good and obeying the Church."),
  S("In which city is the famous Doom painting in Holy Trinity Church?", "Coventry", ["Canterbury", "York", "London"], "The Coventry Doom, painted in the 1400s.", { accept: ["coventry"] }),
  M("Who sits at the centre of a Doom painting?", "Jesus, judging everyone", ["the King", "the Pope", "William the Conqueror"], "Jesus in judgement, with the saved on one side and Hell on the other."),
  T("Some people think the arrow in Harold's eye on the Bayeux Tapestry may have been added during repairs centuries later.", true,
    "True — and early writers say Norman knights cut him down. A good example of a source's limitation.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("ct", {
  id: "control", number: 11,
  title: "How William gained and kept control",
  source: "From the revision booklet (Challenge 5 “Prepare for extended writing”: methods of control; stretch question) and Finn's workbook (2 Dec “How did William gain and maintain control?”). The notes and questions are ours.",
  summary: "Winning at Hastings gave William the crown; castles, the feudal system, the Harrying of the North, the Domesday Book and the Church let a few thousand Normans keep control of England.",
  images: [],
  table: {
    title: "Methods of control (the booklet's planning grid)",
    head: ["Method", "What did William do?", "How did this help him control England?"],
    rows: [
      ["Castles", "built about 500, first motte and bailey, later stone", "soldiers could crush rebellions quickly; showed Norman power"],
      ["Feudal system", "gave land to barons in return for loyalty and knights", "everyone owed loyalty and service to the King; he could take land away"],
      ["Harrying of the North", "destroyed villages, crops and animals in the north, 1069–70", "fear: no more big rebellions in the north"],
      ["Domesday Book", "surveyed who owned what, 1086", "knew what to tax and what each baron owed"],
      ["Changes to the Church", "made Lanfranc archbishop (1070), replaced English bishops with Normans", "the Church told people to obey the King"]
    ]
  },
  facts: [
    "**Gaining control:** William won at **Hastings** (14 Oct 1066), marched towards London burning land on the way, and the English leaders — including **Edgar Aetheling**, whom some had chosen as king after Hastings — **submitted** to him at Berkhamsted. He was **crowned on Christmas Day 1066**.",
    "**Keeping control** was harder: there were only about **10,000 Normans** and around **2 million** English. Rebellions broke out from 1067 to 1071.",
    "William used **force** (castles, the Harrying of the North) and **systems** (the feudal system, the Domesday Book, the Church). Historians sometimes call this **“carrot and stick”**: rewards for the loyal (land — **patronage**), punishment for rebels.",
    "**Short term:** castles and the Harrying stopped rebellions quickly. **Long term:** the feudal system, the Church and the Domesday Book changed how England was run for centuries.",
    "In an answer about the **most effective method**, pick one, explain how it worked with a fact, **compare** it with another, and give a **judgement**."
  ],
  keywords: [
    ["control", "having power over a country and its people"],
    ["rebellion", "fighting against the people in charge"],
    ["submit", "give in and accept someone as ruler"],
    ["carrot and stick", "rewards for the loyal and punishment for rebels"]
  ]
}, () => [
  M("Which method of control destroyed villages and crops to stop rebellion?", "the Harrying of the North", ["the Domesday Book", "the feudal system", "changes to the Church"], "1069–70."),
  M("Which method of control told William what to tax?", "the Domesday Book", ["castles", "the Harrying of the North", "the feigned retreat"], "The 1086 survey."),
  M("Which method of control gave land in return for loyalty?", "the feudal system", ["the Domesday Book", "castles", "the Harrying of the North"], "Land for loyalty and service."),
  M("Which method of control put loyal Normans in charge of the Church?", "changes to the Church (Lanfranc, Norman bishops)", ["the Domesday Book", "the Harrying of the North", "castles"], "From 1070."),
  M("Which method of control housed soldiers to crush rebellions quickly?", "castles", ["the Domesday Book", "the feudal system", "tithes"], "About 500 of them."),
  M("Put these in order: Domesday Book · Harrying of the North · Battle of Hastings · Lanfranc becomes archbishop", "Hastings (1066) → Harrying (1069–70) → Lanfranc (1070) → Domesday (1086)",
    ["Harrying → Hastings → Domesday → Lanfranc", "Hastings → Domesday → Harrying → Lanfranc", "Lanfranc → Hastings → Harrying → Domesday"], "1066, 1069–70, 1070, 1086."),
  S("In what year did William die?", "1087", ["1066", "1086", "1100"], "1087, the year after the Domesday Book was completed."),
  M("Roughly how many Normans came to control about 2 million English people?", "about 10,000", ["about 100", "about 1 million", "about 2 million"], "A tiny minority — which is why control methods mattered."),
  M("What is meant by “carrot and stick”?", "rewards for the loyal and punishment for rebels", ["growing vegetables for the army", "a type of castle", "a Norman weapon"], "Land and jobs for loyal followers; castles and the Harrying for rebels."),
  T("Castles and the Harrying of the North were mainly ways of using force.", true, "True; the feudal system, Domesday and the Church were ways of organising and controlling."),
  E("How did William gain and maintain control of England after 1066?", 6,
    ["gained control by winning at Hastings and being crowned on Christmas Day 1066",
      "castles: about 500, soldiers crushed rebellions, showed power",
      "feudal system: land for loyalty and knights; land could be taken away",
      "Harrying of the North (1069–70): destroyed the north, ended big rebellions",
      "Domesday Book (1086): knew what everyone owned and what to tax",
      "changes to the Church: Lanfranc and Norman bishops; the Church told people to obey",
      "explains how at least two methods worked together / a judgement"],
    { "2": "methods listed", "4": "two or three methods explained", "6": "several methods explained with detail, linked to control" },
    "William gained control by defeating Harold at Hastings in 1066 and being crowned on Christmas Day. To keep control he built about 500 castles, where Norman soldiers could crush rebellions quickly. He used the feudal system so barons owed him loyalty and knights, or lost their land. When the north rebelled he carried out the Harrying of the North in 1069–70, which ended big rebellions through fear. He made Lanfranc Archbishop of Canterbury and replaced English bishops with Normans, so the Church supported him, and the Domesday Book of 1086 told him what everyone owned and what he could tax. Together, force and organisation let a small number of Normans control England."),
  E("Which method of control was more important in the short term, and which in the long term? Explain.", 4,
    ["short term: castles or the Harrying of the North stopped rebellions quickly (by force)",
      "explains why (e.g. soldiers ready to act / fear after the destruction)",
      "long term: the feudal system, the Church or the Domesday Book changed how England was run",
      "explains why (e.g. loyalty built into land-holding / records lasted / Normans ran the Church for generations)"],
    { "2": "one explained", "4": "short and long term both explained" },
    "In the short term, castles were most important, because Norman soldiers in them could stop a rebellion as soon as it started. In the long term, the feudal system mattered more, because every baron, knight and peasant owed loyalty and service to the King through the land they held — a system that lasted for centuries.",
    "In class you said one source was “short term” because of the route to Normandy — give the reason AND say how it kept control.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("in", {
  id: "interpretations", number: 12, added: "2026-12-17",
  title: "Interpretations: Harold's death and William",
  source: "For the autumn-term criteria (different interpretations of Harold's death and of William the Conqueror). The notes and questions are ours. The writers named are real medieval chroniclers; who wrote what, and when, is still argued about by historians — the notes say where.",
  summary: "People in the past and historians today tell the same story in different ways. How did Harold die — an arrow in the eye, or cut down by knights? Was William a strong ruler who brought order, or a brutal conqueror?",
  images: [{ file: "tapestry", caption: "The Bayeux Tapestry, 1070s: “HIC HAROLD REX INTERFECTUS EST” — “Here King Harold was killed”. Which figure is Harold — the man with the arrow, the man cut down by the knight, or both?" }],
  table: {
    title: "Two big disagreements",
    head: ["Question", "One interpretation", "Another interpretation", "Why they differ"],
    rows: [
      ["How did Harold die?", "shot by an arrow in (or near) the eye", "cut down by Norman knights with swords", "the Tapestry scene is unclear and was repaired later; writers wrote at different times, for different people"],
      ["What was William like?", "a strong ruler who brought order: castles, the Domesday Book, a reformed Church, firm law", "a brutal conqueror: the Harrying of the North, land taken from the English, heavy taxes", "Norman writers worked for him; English writers lived under him; each chose different evidence"]
    ]
  },
  facts: [
    "An **interpretation** is someone's **view or explanation** of the past. People can use the **same sources** and still reach **different interpretations**, because of **who** they are, **when** they wrote, **why** they wrote and **which evidence** they chose.",
    "**Harold's death — the Bayeux Tapestry:** under the words “Harold the King is killed” there are **two figures**: one holding an **arrow near his eye**, and one being **cut down by a knight** on horseback. Historians disagree: is Harold the first, the second, or **both** (shot, then cut down)?",
    "The Tapestry was **repaired (restored) in the 1800s**. Drawings made **before** the repairs show the first figure holding something that may be a **spear** rather than an arrow — so some historians think the arrow was **changed or added** later. Others disagree.",
    "**Early writers disagree too.** **William of Poitiers**, **William's own chaplain**, wrote in the 1070s that Harold was killed but **doesn't say how**. A poem, the *Song of the Battle of Hastings*, probably by **Guy, Bishop of Amiens** (its date is argued about), says **four knights, William among them, cut Harold down**. **Amatus of Montecassino**, writing in **Italy around 1080**, is often said to be the **first to mention an arrow in the eye** (his book only survives in a later French translation).",
    "Writers **after 1100** (e.g. **William of Malmesbury**, 1120s) usually tell the **arrow** story, sometimes with a knight striking Harold as he fell. The later a writer, the more they may be **repeating stories** rather than using evidence from the time.",
    "Why might the arrow matter? Some historians think it was meant to look like **God punishing Harold** for **breaking his oath** to William — useful **Norman propaganda**.",
    "**William the Conqueror — a strong ruler?** He built about **500 castles**, ended rebellions, made the **Domesday Book** (1086), reformed the **Church** (Lanfranc, new stone cathedrals) and kept **firm law and order**. **William of Poitiers** praised him as a brave, fair king chosen by God.",
    "**A brutal conqueror?** The **Harrying of the North** (1069–70) burned villages and crops, and many thousands starved. The English lost their land to Norman barons. **Orderic Vitalis**, a monk with an English mother and a Norman father (writing in the 1120s–1130s), praised William elsewhere but called the Harrying **cruel** and said God would punish it. The **Anglo-Saxon Chronicle**, written by English monks, said at his death (1087) that he was **very wise and powerful** but **stern and harsh**, built castles and **oppressed the poor**.",
    "**In extended writing** use the key terms: **interpretation**, **source**, **provenance**, **purpose**, **bias**, **reliable**, **evidence** — and end with your own **judgement** (“Overall, I think … because …”)."
  ],
  keywords: [
    ["interpretation", "someone's view or explanation of the past"],
    ["chronicler", "a person (often a monk) who wrote down events year by year"],
    ["chaplain", "a priest who works for one person or household — William of Poitiers was William's"],
    ["propaganda", "information made to make people believe one side"],
    ["restoration", "repairing an old object — the Tapestry was restored in the 1800s"],
    ["reliable", "able to be trusted as evidence"],
    ["judgement", "your own conclusion, backed up with reasons"]
  ]
}, () => [
  S("What word means a person's view or explanation of the past?", "interpretation", ["provenance", "chronology", "inference"], "An interpretation — people can interpret the same events differently.", { accept: ["an interpretation", "interpretations"] }),
  M("Why can two people have different interpretations of the same event?", "who they are, when and why they wrote, and which evidence they chose all shape their view", ["one of them must be lying", "the event never happened", "only one of them could read"], "Different backgrounds, purposes and evidence lead to different views — that doesn't make one of them a liar."),
  M("What does the Bayeux Tapestry show under the words “Harold the King is killed”?", "one figure with an arrow near his eye and another being cut down by a knight on horseback", ["Harold being crowned", "Harold escaping by boat", "Harold kneeling to William"], "Two figures — which is why the scene can be read in different ways."),
  M("Why is the Tapestry's picture of Harold's death hard to interpret?", "it isn't clear which figure is Harold — the man with the arrow, the man cut down by the knight, or both", ["the scene is missing", "the words are in Old English", "Harold isn't named"], "Harold is named above the scene, but the name sits over both figures."),
  T("The Bayeux Tapestry was repaired in the 1800s, and some historians think the arrow may have been changed or added then.", true,
    "True — drawings made before the repairs show the figure holding something that may be a spear. Historians still argue about it."),
  M("The poem probably written by Guy, Bishop of Amiens, says Harold was killed how?", "four knights, William among them, cut him down", ["an arrow in the eye", "he drowned crossing the Channel", "he died of illness years later"], "This early account has no arrow at all."),
  M("Amatus of Montecassino, writing in Italy around 1080, is often said to be the first writer to mention…", "an arrow in Harold's eye", ["the Domesday Book", "Harold's coronation", "the feigned retreat"], "But Amatus was far away in Italy, and his book only survives in a later French translation."),
  M("William of Poitiers was William's chaplain. Why might his account of 1066 be one-sided?", "he worked for William, so he wanted to show William as the rightful, heroic king", ["he was English and hated the Normans", "he wrote 500 years later", "he was Harold's brother"], "Check the provenance: who wrote it and why."),
  M("Some historians think the Normans liked the “arrow in the eye” story because…", "it made Harold's death look like God's punishment for breaking his oath to William", ["arrows were a new invention", "the English had no archers", "Harold asked to be shot"], "If God punished Harold, William's claim looked right — propaganda."),
  T("Every writer from the 1000s agrees exactly how Harold died.", false, "False — some say knights cut him down, some an arrow, and William's chaplain doesn't say how."),
  M("Which interpretation of William would a Norman writer like William of Poitiers most likely give?", "a brave, fair ruler chosen by God who brought order", ["a cruel tyrant who destroyed the north", "a weak king who lost control", "a Viking raider"], "He worked for William and praised him."),
  M("Orderic Vitalis had an English mother and a Norman father. What did he write about the Harrying of the North?", "it was cruel, and God would punish William for it", ["it never happened", "it was William's greatest achievement", "it helped the people of the north"], "Even though he praised William elsewhere — a mixed interpretation."),
  M("When William died in 1087, the Anglo-Saxon Chronicle said he was very wise and powerful, but also…", "stern and harsh — he built castles and oppressed the poor", ["kind and gentle to everyone", "never in England", "a great sailor"], "Written by English monks: it gives both sides."),
  M("Which evidence supports the interpretation that William was a strong ruler who brought order?", "about 500 castles, the Domesday Book and a reorganised Church", ["the Harrying of the North", "the English losing their land", "the Battle of Stamford Bridge"], "These show organisation and control."),
  M("Which evidence supports the interpretation that William was a brutal conqueror?", "the Harrying of the North, 1069–70", ["building stone cathedrals", "making Lanfranc archbishop", "being crowned on Christmas Day"], "Villages and crops burned; many thousands starved."),
  T("Two historians can use the same sources and still reach different interpretations.", true, "True — they may ask different questions or weigh the evidence differently."),
  E("Historians disagree about how King Harold died at Hastings. Explain why there are different interpretations of his death.", 4,
    ["the Bayeux Tapestry is unclear: two figures (arrow near the eye / cut down by a knight) under Harold's name",
      "the Tapestry was restored in the 1800s; the arrow may have been changed or added",
      "early writers disagree: Guy of Amiens' poem says knights cut him down; Amatus (around 1080) and later writers say an arrow",
      "William of Poitiers (William's chaplain) doesn't say how he died",
      "purpose: the arrow could be Norman propaganda (God punishing the oath-breaker)",
      "many accounts were written long after, or far away, so they may repeat stories"],
    { "2": "one reason explained", "4": "two or more reasons explained with detail (sources named)" },
    "There are different interpretations because the evidence is unclear. On the Bayeux Tapestry, Harold's name is above two figures, one with an arrow near his eye and one cut down by a knight, and the Tapestry was restored in the 1800s, so the arrow may have been changed. The written accounts also disagree: the poem probably by Guy of Amiens says four knights, including William, cut Harold down, while Amatus, writing in Italy around 1080, mentions an arrow in the eye. The arrow story may also have suited the Normans, because it made Harold's death look like God's punishment for breaking his oath.",
    "Name the sources (the Tapestry, Guy of Amiens, Amatus) and say WHY they differ — don't just say what each one says."),
  E("“William the Conqueror was a strong ruler who brought order to England.” How far do you agree?", 6,
    ["agree: castles (about 500) crushed rebellions and kept order",
      "agree: the Domesday Book (1086) — knew what everyone owned and what to tax",
      "agree: reformed the Church (Lanfranc, Norman bishops, stone cathedrals) / firm law",
      "disagree: the Harrying of the North (1069–70) — villages and crops burned, many thousands starved",
      "disagree: the English lost their land to Norman barons / heavy taxes",
      "interpretations: Norman writers (William of Poitiers) praised him; English writers (Anglo-Saxon Chronicle, Orderic Vitalis) called him harsh or cruel",
      "a clear judgement backed by a reason"],
    { "2": "one side explained", "4": "both sides explained with detail", "6": "both sides explained, interpretations/sources used, and a supported judgement" },
    "I partly agree. William did bring order: he built about 500 castles so Norman soldiers could crush rebellions, he reformed the Church under Lanfranc, and the Domesday Book of 1086 let him tax the whole country. William of Poitiers, his chaplain, praised him as a fair king chosen by God. However, the order came through brutal force. In the Harrying of the North in 1069–70 his men burned villages and crops and many thousands starved, and the English lost their land to Norman barons. Orderic Vitalis called the Harrying cruel, and the Anglo-Saxon Chronicle said he was stern and oppressed the poor. Overall, I think he was a strong ruler who brought order, but only by being a brutal conqueror first — so both interpretations are partly right.",
    "Use the key terms (interpretation, evidence, reliable) and finish with “Overall, I think … because …”."),
  E("Why might a Norman writer and an English writer give different interpretations of William the Conqueror?", 4,
    ["a Norman writer (e.g. William of Poitiers, his chaplain) worked for William / wanted to praise him",
      "an English writer (e.g. the Anglo-Saxon Chronicle, Orderic Vitalis) lived under Norman rule / saw the English suffer",
      "they chose different evidence: castles, Domesday, order vs the Harrying of the North, land taken",
      "purpose and audience: to justify the conquest vs to record what happened to the English"],
    { "2": "one side explained", "4": "both explained, with an example" },
    "A Norman writer like William of Poitiers was William's chaplain, so he wanted to show William as a brave, fair king chosen by God, and wrote about his victories and the order he brought. An English writer, like the monks of the Anglo-Saxon Chronicle, lived under Norman rule and saw the English lose their land, so they said he was stern and harsh and oppressed the poor. Their different backgrounds and purposes made them choose different evidence.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("bf", {
  id: "before1066", number: 13, added: "2026-12-17",
  title: "Before 1066: Romans, Anglo-Saxons and Vikings",
  source: "From Finn's workbook, September 2026 (the first history lessons: what history is, the Romans in Britain, Londinium fact sheet, the Anglo-Saxons and Old English, the Vikings and the Danelaw). Migration to Britain before 1066 is part of the autumn-term criteria. The questions are ours.",
  summary: "The Romans invaded in AD 43 and ruled for nearly 400 years; then came the Anglo-Saxons, who brought Old English, and the Vikings, who settled the Danelaw.",
  images: [],
  table: {
    title: "Who came when",
    head: ["People", "When", "What they left"],
    rows: [
      ["Romans", "AD 43 to about AD 410", "roads, towns (Londinium), Latin, written law, coins, baths and forums"],
      ["Anglo-Saxons", "from the 400s", "Old English (house, bread, water), the name England, kingdoms"],
      ["Vikings", "from the late 700s", "place names ending in -by and -thorpe, the Danelaw, words like sky and egg"]
    ]
  },
  facts: [
    "The **Romans** invaded Britain in **AD 43** and ruled for nearly **400 years**. They wanted gold and other resources, power, taxes and trade.",
    "They built **roads** and towns, standardised **weights, measures and coins**, brought **Latin** and **written law**, and built baths, forums and amphitheatres. **Londinium** was their name for **London**, on the north bank of the Thames.",
    "**Boudica**, queen of the **Iceni** tribe, rebelled in **AD 60–61** and burned Londinium to the ground. The Romans built the **London Wall** around AD 200. Roman soldiers left Britain around **AD 410**.",
    "The **Anglo-Saxons** came from what is now **Germany, Denmark and the Netherlands**. They brought **Old English**: everyday words like **house, bread and water** are Old English. (**King** is Old English too; **church** comes into Old English from Greek through the Church.)",
    "The **Vikings** came from **Scandinavia**. Towns ending in **-by** and **-thorpe** were Viking settlements. The **Danelaw** was the region of England under Viking laws."
  ],
  keywords: [
    ["Londinium", "the Roman name for London"],
    ["Iceni", "Boudica's tribe"],
    ["Old English", "the language of the Anglo-Saxons"],
    ["Danelaw", "the part of England under Viking law"]
  ]
}, () => [
  S("In what year did the Romans invade Britain?", "AD 43", ["AD 410", "1066", "AD 60"], "AD 43.", { accept: ["43", "43 AD", "AD43", "43AD"] }),
  S("What did the Romans call London?", "Londinium", ["Eboracum", "Camulodunum", "Danelaw"], "Londinium.", { accept: ["londinium"] }),
  S("Which queen of the Iceni burned Londinium?", "Boudica", ["Victoria", "Edith", "Matilda"], "Boudica, in AD 60–61.", { accept: ["Boudicca", "Boadicea", "Queen Boudica", "Boudicea"] }),
  M("Which language did the Romans bring to Britain?", "Latin", ["Old English", "Norse", "French"], "Latin."),
  M("Which language did the Anglo-Saxons bring?", "Old English", ["Latin", "French", "Greek"], "Old English — the root of many everyday words."),
  M("Where did the Vikings come from?", "Scandinavia", ["Normandy", "Italy", "Germany only"], "Norway, Sweden and Denmark."),
  M("Town names ending in -by and -thorpe usually show…", "a Viking settlement", ["a Roman fort", "a Norman castle", "a monastery"], "e.g. Grimsby, Scunthorpe."),
  S("What was the region of England under Viking laws called?", "the Danelaw", ["Wessex", "Normandy", "Londinium"], "The Danelaw.", { accept: ["Danelaw", "danelaw"] }),
  T("The Romans ruled Britain for nearly 400 years.", true, "From AD 43 to about AD 410."),
  T("“House”, “bread” and “water” are Old English words.", true, "They come from the Anglo-Saxons.")
]));

/* ==================================================================
   Spring and summer terms (Dec 2026): built ahead from the school's
   published Year 7 report criteria — no class material yet, so the
   notes and questions are ours. Each topic carries `term`; no `added`
   (they are for coming terms, so they mustn't be ticked by themselves).
   ================================================================== */
const OURS = "Built ahead for the spring-term criteria (King John, Henry VIII and Elizabeth I); no class material yet, so the notes and questions are ours.";
const OURS_SUMMER = "Built ahead for the summer-term criteria (the Black Death, Tang China and the Industrial Revolution); no class material yet, so the notes and questions are ours.";

/* ------------------------------------------------------------------ */
topics.push(topic("jn", {
  id: "king-john", number: 14, term: "spring",
  title: "King John: a good medieval king?",
  source: OURS,
  summary: "What did people expect from a medieval king? King John (1199–1216) lost Normandy, quarrelled with the Pope, taxed the barons hard and was forced to agree to Magna Carta in 1215.",
  images: [],
  table: {
    title: "John's reign: the events historians use as evidence",
    head: ["When", "What happened", "What it suggests"],
    rows: [
      ["1199", "John becomes king after his brother Richard I dies", "he inherits huge debts from Richard's crusade and ransom"],
      ["1203", "his nephew and rival Arthur of Brittany disappears in John's prison", "many believed John had him killed"],
      ["1204", "John loses Normandy to King Philip II of France", "a failure as a warrior; nicknamed “Softsword”"],
      ["1208–1214", "the Pope puts England under an Interdict; John is excommunicated (1209)", "a bad relationship with the Church"],
      ["1200s–1214", "heavy taxes, including scutage, to win back his French lands", "the barons are angry"],
      ["1214", "John's allies lose the Battle of Bouvines", "his plan to win back Normandy fails"],
      ["1215", "the barons rebel; John agrees to Magna Carta at Runnymede (15 June)", "the king must obey the law"],
      ["1215–1216", "the Pope cancels Magna Carta; the First Barons' War; Prince Louis of France invades", "civil war"],
      ["October 1216", "John loses baggage crossing the Wash (the legend says his treasure); dies at Newark", "his son Henry III, aged 9, becomes king"]
    ]
  },
  facts: [
    "A **good medieval king** was expected to be a **strong warrior** who defended his lands, keep the **barons loyal** (fair with land and rewards), stay on good terms with the **Church**, give **fair justice**, manage **money** without overtaxing, and leave an **heir**.",
    "**John** was the youngest son of Henry II. He became king in **1199** after his brother **Richard I (the Lionheart)** died. Richard's crusade and his **ransom** had cost England a fortune.",
    "In **1204** John lost **Normandy** (and soon Anjou) to **King Philip II of France**. Barons with lands in Normandy lost them too. Some called John **“Softsword”**.",
    "John and **Pope Innocent III** quarrelled over who should be **Archbishop of Canterbury** (the Pope chose **Stephen Langton**). In **1208** the Pope put England under an **Interdict**: churches were closed, and there were no church weddings or burials in holy ground (baptism and last rites were still allowed). In **1209** John was **excommunicated**. He gave in in **1213**.",
    "To pay for wars to win back his French lands, John raised taxes again and again — especially **scutage** (“shield money”, paid by barons instead of fighting), which he raised far more often than earlier kings. He also charged huge fees and fines.",
    "In **1215** many barons **rebelled** and took London. On **15 June 1215**, at **Runnymede** by the Thames, John agreed to **Magna Carta** (“the Great Charter”).",
    "Magna Carta said, among other things: the **Church** should be free; no **free man** could be imprisoned or punished **without a fair trial** by the law of the land; justice must not be **sold** or delayed; certain taxes needed the **agreement** of the barons; and **25 barons** could check that the king kept his word.",
    "Within weeks the **Pope cancelled** Magna Carta and the **First Barons' War** began. The barons invited **Prince Louis of France** to be king, and he landed in 1216.",
    "In **October 1216** John's baggage train was lost crossing the tidal sands of **the Wash** — the **legend** says his crown jewels and treasure were lost; historians argue about how much really was. John died of **dysentery** at **Newark** a few days later and was buried in **Worcester Cathedral**. His son **Henry III** was 9.",
    "Magna Carta was **reissued** in 1216, 1217 and 1225, and became a symbol that **the king is not above the law**. Only a few of its clauses are still law today."
  ],
  keywords: [
    ["baron", "a powerful lord who held land from the king"],
    ["Interdict", "a punishment from the Pope that stopped most church services in a whole country"],
    ["excommunicate", "to throw someone out of the Church"],
    ["scutage", "“shield money”: a tax barons paid instead of fighting for the king"],
    ["Magna Carta", "“the Great Charter” of 1215: a list of rights the king agreed to"],
    ["charter", "a written document giving rights"],
    ["rebellion", "fighting against the ruler"]
  ]
}, () => [
  M("Which of these was a medieval king most expected to be?", "a strong warrior who defended his lands", ["a good painter", "an elected leader", "a merchant"], "Kings were expected to lead armies and protect their lands — losing land looked like weakness."),
  M("Why did a good medieval king need to keep the barons loyal?", "they held land from him and provided knights and money — and could rebel", ["they chose the Pope", "they wrote the laws alone", "they were his only family"], "The barons were the king's knights and money; an angry baron could rebel."),
  S("In what year did John become king?", "1199", ["1066", "1215", "1216"], "John became king in 1199 after his brother Richard I died.", { accept: ["1199 AD"] }),
  M("Which brother did John follow as king?", "Richard I (the Lionheart)", ["Henry VIII", "William I", "Harold II"], "Richard the Lionheart died in 1199. His crusade and ransom left big debts."),
  S("In 1204 John lost which part of France to King Philip II?", "Normandy", ["Scotland", "Wales", "Brittany"], "Normandy — the Norman kings' homeland, lost in 1204.", { accept: ["the duchy of Normandy"] }),
  M("What was the Interdict of 1208?", "the Pope stopping most church services in England", ["a new tax on the barons", "a peace treaty with France", "a castle-building plan"], "Churches were shut; there were no church weddings or burials in holy ground."),
  M("Why did John and Pope Innocent III quarrel?", "over who should be Archbishop of Canterbury", ["over the Battle of Hastings", "over the Domesday Book", "over the crusades only"], "The Pope chose Stephen Langton; John refused to accept him."),
  S("What word means being thrown out of the Church, as happened to John in 1209?", "excommunicated", ["crowned", "knighted", "pardoned"], "Excommunicated — a terrible punishment for a Christian king.", { accept: ["excommunication", "excommunicate"] }),
  S("What was the tax called that barons paid instead of fighting?", "scutage", ["tithe", "geld", "poll tax"], "Scutage, or “shield money”. John raised it far more often than earlier kings.", { accept: ["shield money", "scutage tax"] }),
  S("In what year did John agree to Magna Carta?", "1215", ["1204", "1216", "1066"], "15 June 1215, at Runnymede.", { accept: ["1215 AD"] }),
  M("Where did John agree to Magna Carta?", "Runnymede, by the River Thames", ["Hastings", "York", "Canterbury Cathedral"], "A meadow by the Thames, between Windsor and Staines."),
  M("Which of these did Magna Carta say?", "no free man could be imprisoned without a fair trial by the law of the land", ["everyone could vote", "the king must give up the crown", "slavery was banned"], "That idea — the king must follow the law too — is why Magna Carta is remembered."),
  T("Magna Carta ended the quarrel between John and the barons for good.", false, "False — the Pope cancelled it within weeks and the First Barons' War began."),
  M("Who did the rebel barons invite to be king in 1216?", "Prince Louis of France", ["Philip II of Spain", "Stephen Langton", "Arthur of Brittany"], "Louis landed in 1216; the war only ended after John's death."),
  T("The legend says John lost his treasure crossing the Wash in 1216.", true, "True — his baggage was lost on the tidal sands. How much treasure really went is argued about."),
  E("What made a good king in the Middle Ages? Explain two qualities.", 4,
    ["a strong warrior / defends and wins land",
      "keeps the barons loyal (fair with land, rewards and punishments)",
      "good relations with the Church / is religious",
      "gives fair justice / keeps law and order",
      "manages money well without overtaxing",
      "has an heir so the throne passes safely"],
    { "2": "one quality explained", "4": "two qualities explained, with why they mattered" },
    "A good medieval king had to be a strong warrior, because his barons expected him to defend his lands and win battles — losing land made him look weak. He also needed good relations with the Church, because people believed kings were chosen by God, and a quarrel with the Pope could close every church in the country."),
  E("Use two events from John's reign as evidence to judge him as a king.", 4,
    ["loss of Normandy (1204) — a failure as a warrior",
      "quarrel with the Pope / Interdict (1208) / excommunication (1209)",
      "heavy taxes / scutage angered the barons",
      "barons' rebellion and Magna Carta (1215) — he lost the barons' trust",
      "the First Barons' War / Louis invades / death in 1216 with the country in civil war",
      "links each event to a quality of a good king (warrior, Church, money, barons)"],
    { "2": "one event used as evidence", "4": "two events used, each linked to what a good king should do" },
    "Losing Normandy to Philip II in 1204 is evidence that John was a poor warrior, and a medieval king was expected to defend his lands. His quarrel with Pope Innocent III led to the Interdict of 1208, when churches across England closed, and to his excommunication — so he also failed to keep good relations with the Church.",
    "Name the event, give the date, then say which part of being a good king it shows.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("js", {
  id: "john-sources", number: 15, term: "spring",
  title: "King John: sources and interpretations",
  source: OURS + " The chroniclers and historians named are real; the short quotations are old enough to be out of copyright or are only paraphrased.",
  summary: "Most of what was written about John came from monks who disliked him. Government records tell a different story. So was King John good, bad or unlucky?",
  images: [],
  table: {
    title: "Three views of King John",
    head: ["View", "Who held it", "Evidence they use"],
    rows: [
      ["Bad", "monk chroniclers (Roger of Wendover, Matthew Paris); many Victorian historians", "lost Normandy, quarrel with the Church, cruel to enemies, broke promises, Arthur's disappearance"],
      ["Unlucky", "many modern historians", "huge debts from Richard I, prices rising fast, a strong and rich King Philip II of France"],
      ["Hard-working ruler", "historians who studied government records (e.g. W. L. Warren, 1961)", "travelled the country judging cases, kept careful records, ran the money system well"]
    ]
  },
  facts: [
    "**Chroniclers** were usually **monks** who wrote down events year by year. The best-known writers about John, **Roger of Wendover** and **Matthew Paris**, were monks at **St Albans Abbey**.",
    "They wrote **after John died** (Roger in the 1220s–30s; Matthew Paris later), and the **Church** had suffered under John during the **Interdict** — so they had reasons to dislike him. **Matthew Paris** wrote that Hell itself was made fouler by John's presence.",
    "Some chroniclers added **gossip and stories** to make a point, and later writers copied them. That doesn't make every story untrue, but it means we must check the **provenance**: **who** wrote it, **when**, and **why**.",
    "**Government records** survive from John's reign: the **pipe rolls** (the Exchequer's yearly accounts of money owed and paid) and the **Chancery rolls** (copies of the king's letters and charters, kept regularly from his reign on). They were written to **run the country**, not to judge John, so historians see them as **more reliable** for facts — but they don't show what people **thought** of him.",
    "The records show John **travelled constantly**, heard **law cases** himself and took a close interest in **money** — a **hard-working administrator**. They also show the huge **fines** he demanded from barons.",
    "**Victorian historians** (1800s), such as **William Stubbs** and **J. R. Green**, mostly followed the chroniclers and called John one of England's **worst kings**.",
    "From the **1900s**, historians who studied the records (for example **W. L. Warren**, 1961) argued he was a **capable but unlucky** king: he inherited **debts** from Richard I, faced **fast-rising prices**, and fought a **stronger and richer** Philip II.",
    "Most historians still agree John had serious faults: he was **distrusted**, often **cruel** to enemies, and many believed he had his nephew **Arthur** killed in 1203. So the debate is about **how much** was his fault.",
    "**Big question — was King John good, bad or unlucky?** A strong answer uses **events as evidence**, judges the **sources**, explains **different interpretations**, and ends with **your own judgement** (“Overall, I think … because …”)."
  ],
  keywords: [
    ["chronicler", "a writer (often a monk) who recorded events year by year"],
    ["pipe rolls", "the Exchequer's yearly records of royal money"],
    ["provenance", "who made a source, when and why"],
    ["reliable", "able to be trusted as evidence"],
    ["interpretation", "someone's view or explanation of the past"],
    ["administrator", "someone who runs things — government, money and law"]
  ]
}, () => [
  M("Who wrote most of the medieval chronicles about King John?", "monks", ["the barons", "John himself", "French kings"], "Monks could read and write — and the Church had suffered under John."),
  S("Name one monk chronicler who wrote about King John.", "Matthew Paris", ["William of Poitiers", "Stephen Langton", "Orderic Vitalis"], "Matthew Paris and Roger of Wendover, both monks at St Albans Abbey.", { accept: ["Paris", "Roger of Wendover", "Wendover", "Roger"] }),
  M("Why might monk chroniclers have disliked John?", "the Church suffered during the Interdict and his quarrel with the Pope", ["John banned writing", "they were French", "John made them barons"], "Churches were shut and Church money was taken — monks had reasons to be hostile."),
  T("Roger of Wendover and Matthew Paris wrote after John had died.", true, "True — so they were not eyewitnesses to much of what they described."),
  M("What are the pipe rolls?", "the Exchequer's yearly records of money owed to and paid to the king", ["a chronicle written by monks", "Magna Carta's clauses", "songs about Robin Hood"], "Written to run the country, so they are useful for facts about money."),
  M("Why do historians often trust government records more than chronicles for facts?", "they were written to run the country, not to judge the king", ["they were written by John's enemies", "they include lots of gossip", "they were written centuries later"], "Purpose matters — records had no reason to make John look bad or good."),
  M("What can't government records tell us very well?", "what people thought and felt about John", ["how much tax was paid", "which letters the king sent", "who owed the king money"], "Records list facts and money, not opinions."),
  S("Which word means who made a source, when and why?", "provenance", ["interpretation", "chronology", "inference"], "Provenance — always check it before trusting a source.", { accept: ["the provenance"] }),
  M("How did most Victorian historians see King John?", "as one of England's worst kings", ["as England's greatest king", "as a saint", "as unlucky but hard-working"], "They mostly followed the monk chroniclers."),
  M("Which evidence supports the view that John was unlucky?", "he inherited big debts from Richard I and prices were rising fast", ["he lost Normandy in 1204", "he quarrelled with the Pope", "many believed he had Arthur killed"], "These problems weren't John's fault — though he still had to deal with them."),
  M("Which evidence supports the view that John was a hard-working administrator?", "records show he travelled the country hearing law cases and checking money", ["he lost the crown jewels in the Wash", "he was excommunicated", "the barons rebelled"], "The records show a king who worked hard at government."),
  T("Modern historians all agree John was a good king.", false, "False — many think he was capable but unlucky; most still say he was distrusted and could be cruel."),
  M("Why do interpretations of John change over time?", "historians find and use different evidence, such as the government records", ["John's body was found", "Magna Carta was rewritten", "the chronicles were lost"], "Studying the records from the 1900s on gave a fuller picture."),
  E("How reliable are the chronicles of Roger of Wendover and Matthew Paris as evidence about King John?", 4,
    ["they were monks — the Church suffered under John (Interdict), so they may be biased",
      "they wrote after John died / not eyewitnesses",
      "they included gossip and stories, copied by later writers",
      "but they are useful for what some people thought of John / some events can be checked against records",
      "compared with government records (pipe rolls), which were written to run the country",
      "a judgement about how far they can be trusted"],
    { "2": "one reason about reliability explained", "4": "provenance explained with a balanced judgement" },
    "They are not fully reliable. Roger of Wendover and Matthew Paris were monks at St Albans, and the Church had suffered under John during the Interdict, so they had reasons to make him look bad. They also wrote after he died and included gossip that later writers copied. However, they are still useful, because they show how many people saw John, and some of their facts can be checked against government records like the pipe rolls."),
  E("Was King John good, bad or unlucky? Explain your answer.", 6,
    ["bad: lost Normandy (1204) — failed as a warrior",
      "bad: quarrel with the Pope / Interdict / excommunication",
      "bad: heavy taxes and fines, barons rebelled, broke Magna Carta, civil war",
      "bad: distrusted / cruel — Arthur's disappearance",
      "unlucky: Richard I's debts, rising prices, a strong Philip II",
      "good: hard-working administrator — heard law cases, kept records",
      "interpretations / sources: monk chroniclers and Victorians vs modern historians using records",
      "a clear overall judgement backed with reasons"],
    { "2": "one side explained", "4": "two views explained with events as evidence", "6": "several views explained, sources or interpretations used, and a supported judgement" },
    "John was partly bad. He lost Normandy to Philip II in 1204, his quarrel with Pope Innocent III led to the Interdict of 1208, and his heavy taxes like scutage made the barons rebel, so by 1216 England was in civil war. However, he was also unlucky: he inherited huge debts from Richard I's crusade and ransom, prices were rising fast, and Philip II was richer and stronger. Government records like the pipe rolls show he worked hard hearing law cases and running the country's money, which is why modern historians are kinder than the monk chroniclers and Victorians. Overall, I think he was unlucky, but his own mistakes — breaking promises and losing the barons' trust — turned bad luck into disaster.",
    "Use events as evidence for each view, say why the sources disagree, and finish with “Overall, I think … because …”.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("rf", {
  id: "reformation", number: 16, term: "spring",
  title: "The Renaissance and the Reformation",
  source: OURS,
  summary: "Around 1400–1600 new ideas spread across Europe: the Renaissance rediscovered Greek and Roman learning, the printing press spread books fast, and in 1517 Martin Luther challenged the Catholic Church.",
  images: [],
  table: {
    title: "New ideas that could change England",
    head: ["Change", "When", "What it meant"],
    rows: [
      ["The Renaissance", "from about 1400, starting in Italy", "a “rebirth” of Greek and Roman learning; new art, science and questions"],
      ["Humanism", "1400s–1500s", "go back to the original texts (including the Bible in Greek and Hebrew); education matters"],
      ["The printing press", "Gutenberg, about 1440; Caxton in England, 1476", "books became cheaper and quicker to make, so ideas spread fast"],
      ["The Reformation", "from 1517 (Martin Luther)", "challenges to the Catholic Church; new Protestant Churches"]
    ]
  },
  facts: [
    "**Renaissance** means **“rebirth”**: from about **1400**, starting in **Italy** (especially Florence), scholars and artists rediscovered the learning of **ancient Greece and Rome**. Artists such as **Leonardo da Vinci** and **Michelangelo** worked in this time.",
    "**Humanists** like **Erasmus** wanted people to read the **original texts** — including the Bible in Greek and Hebrew — and to question what they'd been told.",
    "**Johannes Gutenberg** built a **printing press** with movable metal type in Germany around **1440**. **William Caxton** set up the first printing press in **England** in **1476**, at Westminster. Books became **cheaper** and ideas spread **much faster** than when monks copied by hand.",
    "In **1517** a German monk, **Martin Luther**, wrote his **95 Theses** criticising the Church — especially the sale of **indulgences** (paying to shorten time in **Purgatory**).",
    "Luther said people were saved by **faith**, not by paying the Church, and that the **Bible** should be in people's **own language**. The Pope **excommunicated** him (1521). His followers became known as **Protestants**.",
    "This split in Western Christianity is called the **Reformation**. Thanks to printing, Luther's ideas reached England within a few years; **William Tyndale's** English New Testament (1526) was printed abroad and smuggled in.",
    "At first **Henry VIII** attacked Luther, and the Pope gave him the title **“Defender of the Faith”** (1521). Later, Henry broke with Rome for his own reasons.",
    "**How could they change England?** People could read the Bible for themselves, question the priests, and the Church's power and wealth could be challenged — ideas that helped make Henry's break with Rome possible."
  ],
  keywords: [
    ["Renaissance", "the “rebirth” of Greek and Roman learning, art and ideas, from about 1400"],
    ["humanism", "studying the original ancient texts and valuing education and human ability"],
    ["Reformation", "the 1500s split from the Catholic Church that created Protestant Churches"],
    ["Protestant", "a Christian who protested against the Catholic Church and broke away from it"],
    ["indulgence", "a paper sold by the Church that was said to shorten time in Purgatory"],
    ["printing press", "a machine to print many copies of a book quickly"]
  ]
}, () => [
  S("What does the word Renaissance mean?", "rebirth", ["reform", "revolution", "return"], "A rebirth of ancient Greek and Roman learning.", { accept: ["re-birth", "rebirth of learning"] }),
  M("In which country did the Renaissance begin?", "Italy", ["England", "Spain", "Scotland"], "In cities like Florence, from about 1400."),
  M("What did humanists want people to do?", "read the original ancient texts and question what they'd been told", ["stop learning to read", "only listen to priests", "burn old books"], "Going back to the original sources — even the Bible in Greek and Hebrew."),
  S("Who built a printing press with movable type around 1440?", "Gutenberg", ["Caxton", "Luther", "Erasmus"], "Johannes Gutenberg, in Germany.", { accept: ["Johannes Gutenberg", "Johann Gutenberg"] }),
  S("Who set up the first printing press in England in 1476?", "Caxton", ["Gutenberg", "Tyndale", "Cromwell"], "William Caxton, at Westminster.", { accept: ["William Caxton"] }),
  M("Why did the printing press matter so much?", "books became cheaper and ideas spread much faster", ["it made books more expensive", "only kings could use it", "it stopped people reading the Bible"], "Before, books were copied by hand — slow and costly."),
  S("Who wrote the 95 Theses in 1517?", "Martin Luther", ["Henry VIII", "Thomas Cromwell", "William Caxton"], "A German monk who criticised the Church.", { accept: ["Luther"] }),
  S("In what year did Luther write his 95 Theses?", "1517", ["1534", "1066", "1476"], "1517 — the usual start of the Reformation.", { accept: ["1517 AD"] }),
  M("What were indulgences?", "papers sold by the Church that were said to shorten time in Purgatory", ["books of prayers", "taxes paid to the king", "new church buildings"], "Luther thought selling forgiveness was wrong."),
  M("What did Luther say people were saved by?", "faith in God", ["paying the Church", "going on crusade", "obeying the king"], "Faith, not money — a direct challenge to the Church."),
  S("What were Luther's followers and those who broke from the Catholic Church called?", "Protestants", ["Catholics", "Puritans", "Normans"], "Protestants — they protested against the Church.", { accept: ["Protestant"] }),
  T("Henry VIII was given the title “Defender of the Faith” by the Pope for attacking Luther's ideas.", true, "True — in 1521. English monarchs still use the title."),
  M("How could printing help the Reformation spread to England?", "Luther's ideas and English Bibles could be printed and smuggled in quickly", ["it banned books from Germany", "printed books were only in Latin", "the Pope controlled every press"], "Tyndale's English New Testament (1526) was printed abroad and smuggled in."),
  E("How could the Renaissance and the Reformation change England? Explain two ways.", 4,
    ["printing (Caxton 1476) — books and ideas spread faster / more people could read",
      "people could read the Bible in English and question the priests",
      "the Catholic Church's power and wealth could be challenged (Luther, indulgences)",
      "Protestant ideas spread to England — division between Catholics and Protestants",
      "Renaissance learning / humanism: questioning old ideas, new education",
      "helped make Henry VIII's break with Rome possible"],
    { "2": "one way explained", "4": "two ways explained with detail" },
    "First, the printing press meant books could be made quickly and cheaply, so Luther's ideas and English Bibles like Tyndale's New Testament could spread into England. Second, once people could read the Bible for themselves, they could question the priests and the Pope, so the Catholic Church's power and wealth could be challenged — which helped Henry VIII break with Rome."),
  E("Why did Martin Luther challenge the Catholic Church in 1517? Explain two reasons.", 4,
    ["the sale of indulgences — paying to shorten time in Purgatory / forgiveness for money",
      "he believed people were saved by faith, not by paying the Church or good works",
      "the Bible should be read in people's own language, not only Latin",
      "the Church / Pope was too rich and powerful, or priests were corrupt",
      "names the 95 Theses (1517)"],
    { "2": "one reason explained", "4": "two reasons explained with detail" },
    "In 1517 Luther wrote his 95 Theses mainly against the sale of indulgences, because he thought it was wrong for the Church to take money for forgiveness and less time in Purgatory. He also believed people were saved by their faith in God, not by paying the Church, and that everyone should be able to read the Bible in their own language rather than only hearing it in Latin from priests.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("h8", {
  id: "henry8", number: 17, term: "spring",
  title: "Henry VIII and the break with Rome",
  source: OURS,
  summary: "Henry VIII (1509–1547) wanted a son and a new wife. When the Pope said no, Henry broke with Rome, made himself Head of the Church of England and closed the monasteries.",
  images: [],
  table: {
    title: "Henry's six wives (the old rhyme: divorced, beheaded, died, divorced, beheaded, survived)",
    head: ["Wife", "What happened", "Children"],
    rows: [
      ["Catherine of Aragon", "marriage annulled, 1533", "Mary (Mary I)"],
      ["Anne Boleyn", "executed, 1536", "Elizabeth (Elizabeth I)"],
      ["Jane Seymour", "died after giving birth, 1537", "Edward (Edward VI)"],
      ["Anne of Cleves", "marriage annulled, 1540", "none"],
      ["Catherine Howard", "executed, 1542", "none"],
      ["Catherine Parr", "outlived Henry", "none"]
    ]
  },
  facts: [
    "**Henry VIII** was king from **1509 to 1547**. He married **Catherine of Aragon**; they had a daughter, **Mary**, but no surviving son. Henry believed he needed a **male heir** to keep England safe.",
    "From about **1527** Henry asked **Pope Clement VII** to **annul** (cancel) the marriage. The Pope refused — partly because Catherine's nephew, the powerful **Emperor Charles V**, controlled Rome.",
    "Henry married **Anne Boleyn** in **1533**. His new **Archbishop of Canterbury, Thomas Cranmer**, declared the first marriage invalid. Their daughter **Elizabeth** was born that year.",
    "The **Act of Supremacy (1534)** made Henry **Supreme Head of the Church of England** instead of the Pope. This is the **break with Rome**. People who refused to accept it, like **Sir Thomas More**, could be executed.",
    "With his minister **Thomas Cromwell**, Henry **dissolved (closed) the monasteries** (**1536–1540**) — over 800 religious houses. Their **land and wealth** went to the Crown and much was sold to nobles and gentry.",
    "Many northerners rebelled in the **Pilgrimage of Grace (1536)**, partly to defend the monasteries. Henry crushed it and executed its leaders.",
    "Henry **wasn't fully Protestant**: he kept most Catholic beliefs and services (e.g. the **Six Articles**, 1539), but an **English Bible** was put in every church (the **Great Bible**, 1539).",
    "**Why it mattered:** the **monarch**, not the Pope, now led the Church in England; the Crown became **richer**; the monasteries' care for the poor and sick and their schooling were lost; and the door was opened to **Protestant** change under his son **Edward VI** — and the religious conflict that followed.",
    "Henry had **six wives**. Only **three children** survived him and each ruled in turn: **Edward VI**, **Mary I** and **Elizabeth I**."
  ],
  keywords: [
    ["annulment", "a ruling that a marriage was never valid"],
    ["break with Rome", "Henry VIII ending the Pope's power over the Church in England"],
    ["Act of Supremacy", "the 1534 law making Henry Supreme Head of the Church of England"],
    ["dissolution", "closing down (the monasteries, 1536–1540)"],
    ["heir", "the person who will rule next"],
    ["Church of England", "the Church in England led by the monarch, not the Pope"]
  ]
}, () => [
  M("When did Henry VIII reign?", "1509–1547", ["1199–1216", "1558–1603", "1066–1087"], "Henry ruled for 38 years."),
  M("Why did Henry want to end his marriage to Catherine of Aragon?", "he wanted a son to be his heir", ["she was French", "she was a Protestant", "the barons told him to"], "They had a daughter, Mary, but no surviving son."),
  M("Why did Pope Clement VII refuse Henry's annulment?", "Catherine's nephew, Emperor Charles V, controlled Rome", ["the Pope wanted to marry Catherine", "Henry was a Protestant", "Henry had no money"], "The Pope couldn't afford to upset Charles V."),
  S("Who was Henry's second wife and Elizabeth I's mother?", "Anne Boleyn", ["Jane Seymour", "Catherine Parr", "Anne of Cleves"], "Married 1533, executed 1536.", { accept: ["Boleyn"], reject: ["Anne of Cleves"] }),
  S("Which archbishop declared Henry's first marriage invalid in 1533?", "Cranmer", ["Lanfranc", "Langton", "Wolsey"], "Thomas Cranmer, Archbishop of Canterbury.", { accept: ["Thomas Cranmer", "Archbishop Cranmer"] }),
  S("In what year was the Act of Supremacy passed?", "1534", ["1517", "1559", "1588"], "1534 — Henry became Supreme Head of the Church of England.", { accept: ["1534 AD"] }),
  M("What did the Act of Supremacy (1534) do?", "made Henry Supreme Head of the Church of England instead of the Pope", ["made England Catholic again", "closed all churches", "let the Pope choose the king"], "This is the break with Rome."),
  M("What was the dissolution of the monasteries?", "closing the monasteries and taking their land and wealth (1536–1540)", ["building new monasteries", "making monks into knights", "a new tax on churches"], "Over 800 religious houses were closed."),
  S("Which minister organised the dissolution of the monasteries?", "Thomas Cromwell", ["Thomas More", "Thomas Cranmer", "Oliver Cromwell"], "Thomas Cromwell (not Oliver Cromwell, who lived a century later).", { accept: ["Cromwell"], reject: ["Oliver Cromwell"] }),
  M("Why did Henry close the monasteries? Pick the best answer.", "to take their wealth and remove support for the Pope", ["because monks had all left", "to build castles on the land", "because the Pope asked him to"], "They were rich, and loyal to Rome — closing them did both jobs."),
  M("What was the Pilgrimage of Grace (1536)?", "a northern rebellion partly to defend the monasteries", ["a trip to Rome by Henry", "a new church service", "Henry's wedding to Jane Seymour"], "Henry crushed it and executed the leaders."),
  T("Henry VIII became a full Protestant and banned all Catholic services.", false, "False — he kept most Catholic beliefs; he just replaced the Pope as head of the Church."),
  T("Henry's three children who survived him all became monarchs.", true, "True — Edward VI, Mary I and Elizabeth I."),
  M("Which wife gave Henry his son, Edward?", "Jane Seymour", ["Catherine Howard", "Anne Boleyn", "Catherine Parr"], "She died soon after Edward's birth in 1537."),
  E("Why did Henry VIII break with Rome? Explain two reasons.", 4,
    ["he wanted a male heir / Catherine had no surviving son",
      "the Pope refused the annulment (Charles V controlled Rome)",
      "he wanted to marry Anne Boleyn",
      "money: the Church's wealth (monasteries) could go to the Crown",
      "power: he didn't want to share power with the Pope",
      "new ideas: Reformation / Protestant advisers (Cranmer, Cromwell, Anne)"],
    { "2": "one reason explained", "4": "two reasons explained with detail" },
    "First, Henry wanted a son to rule after him, but Catherine of Aragon had only a daughter, Mary. When Pope Clement VII refused to annul the marriage, because Catherine's nephew Charles V controlled Rome, Henry decided to take control of the Church himself so Cranmer could end the marriage. Second, money and power mattered: as Supreme Head after the Act of Supremacy in 1534, Henry could take the monasteries' huge wealth and no longer share power with the Pope."),
  E("Why did Henry VIII's changes to the Church matter? Explain how significant they were.", 4,
    ["the monarch, not the Pope, now led the Church in England (lasts today)",
      "the Crown became richer from the monasteries' land",
      "monasteries' help for the poor and sick and their schools were lost",
      "opened the way to Protestant change (English Bible, Edward VI) and religious conflict for over a century",
      "people who refused were executed (More) / rebellion (Pilgrimage of Grace)"],
    { "2": "one effect explained", "4": "two or more effects explained, with how long they lasted" },
    "Henry's changes were very significant. The monarch replaced the Pope as head of the Church, and English monarchs still lead the Church of England today. Closing over 800 monasteries made the Crown much richer but ended much of their care for the poor and sick. The changes also opened the door to Protestant reforms under Edward VI, which led to over a century of religious conflict.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("el", {
  id: "elizabeth", number: 18, term: "spring",
  title: "Elizabeth I and judging a monarch",
  source: OURS + " Elizabeth's Tilbury speech (1588) is quoted from the traditional version, long out of copyright.",
  summary: "Elizabeth I (1558–1603) settled religion, defeated the Spanish Armada and never married. How do her changes compare with Henry's — and was it harder to rule as a woman?",
  images: [],
  table: {
    title: "Henry VIII and Elizabeth I compared",
    head: ["", "Henry VIII (1509–1547)", "Elizabeth I (1558–1603)"],
    rows: [
      ["Religion", "broke with Rome (1534); Supreme Head; stayed mostly Catholic in belief", "religious settlement (1559): Protestant Church, Supreme Governor, a “middle way”"],
      ["Wealth", "took the monasteries' wealth, then spent heavily on wars", "careful with money; avoided costly wars for years"],
      ["Threats", "Pilgrimage of Grace (1536)", "Catholic plots, Mary Queen of Scots, the Spanish Armada (1588)"],
      ["Marriage and heirs", "six wives in his search for a son", "never married; no heir — James VI of Scotland followed her"],
      ["Gender", "a man: expected to rule and lead armies", "many thought a woman could not rule without a husband"]
    ]
  },
  facts: [
    "**Elizabeth I**, daughter of Henry VIII and Anne Boleyn, became queen in **1558** after her Catholic half-sister **Mary I**, and ruled until **1603**.",
    "**The religious settlement (1559):** the **Act of Supremacy** made Elizabeth **Supreme Governor** of the Church of England, and the **Act of Uniformity** made every church use the **Book of Common Prayer** in English. It was a Protestant Church that kept some Catholic look and feel — a **“middle way”** to keep the peace.",
    "**Mary, Queen of Scots**, Elizabeth's Catholic cousin, fled to England in **1568**. Catholics plotted to put her on the throne, so Elizabeth kept her **prisoner for 19 years**. After the **Babington Plot** she was **executed in 1587**.",
    "**The Spanish Armada (1588):** **Philip II of Spain** sent about 130 ships to invade England. English **fireships** scattered them at **Calais**, they were beaten at **Gravelines**, and **storms** wrecked many as they sailed home round Scotland and Ireland.",
    "At **Tilbury** in 1588 Elizabeth told her troops: “I know I have the body of a weak and feeble woman; but I have the heart and stomach of a king.”",
    "**The Golden Age:** her reign is remembered for **Shakespeare** and the new **theatres**, **exploration** (Francis **Drake** sailed round the world, 1577–1580) and national pride — though there was also **poverty**, harsh punishment of Catholics, and the first English **slave-trading** voyages (John Hawkins, 1560s).",
    "Elizabeth **never married** (“the Virgin Queen”). Parliament begged her to marry and have an heir; she may have feared a husband would take power. When she died in **1603**, **James VI of Scotland** became **James I** of England.",
    "**Was it harder for a female ruler?** Many people then believed women were weaker and should obey men; the Scottish preacher **John Knox** wrote against women rulers in 1558. Marriage could hand power to a husband (Mary I's marriage to Philip II of Spain was unpopular). Elizabeth used **portraits, speeches and progresses** (royal tours) to show her strength.",
    "**Judging a monarch:** pick **criteria** (e.g. keeping the country safe, peace at home, religion, money, how long the changes lasted), weigh **evidence** for each, think about the **times** they lived in (and, for Henry and Elizabeth, **gender**), then reach a **judgement**."
  ],
  keywords: [
    ["religious settlement", "Elizabeth's 1559 laws deciding how the Church of England would work"],
    ["Supreme Governor", "Elizabeth's title as leader of the Church of England"],
    ["Armada", "a fleet of warships — the Spanish Armada attacked in 1588"],
    ["Golden Age", "a time remembered for success, wealth and culture"],
    ["criteria", "the tests you use to make a judgement"],
    ["significance", "how important something was — how much it changed, for how many, for how long"]
  ]
}, () => [
  M("When did Elizabeth I reign?", "1558–1603", ["1509–1547", "1199–1216", "1603–1625"], "45 years."),
  M("Who was Elizabeth's mother?", "Anne Boleyn", ["Catherine of Aragon", "Jane Seymour", "Mary, Queen of Scots"], "Anne Boleyn, Henry VIII's second wife."),
  S("In what year was Elizabeth's religious settlement?", "1559", ["1534", "1588", "1517"], "1559 — the Acts of Supremacy and Uniformity.", { accept: ["1559 AD"] }),
  M("What was Elizabeth's religious settlement often called?", "a “middle way” — a Protestant Church that kept some Catholic look and feel", ["a return to the Pope", "a ban on all religion", "a Catholic crusade"], "She wanted most people to be able to accept it."),
  S("What was Elizabeth's title as leader of the Church of England?", "Supreme Governor", ["Supreme Head", "Pope", "Archbishop"], "Supreme Governor — gentler than Henry's “Supreme Head”.", { accept: ["the Supreme Governor", "Supreme Governor of the Church of England"], reject: ["Supreme Head"] }),
  S("In what year did the Spanish Armada sail against England?", "1588", ["1558", "1603", "1066"], "1588.", { accept: ["1588 AD"] }),
  M("Who sent the Spanish Armada?", "Philip II of Spain", ["Philip II of France", "Charles V", "Pope Clement VII"], "Philip II — once married to Elizabeth's sister Mary I."),
  M("Which helped England defeat the Armada?", "fireships at Calais, the battle of Gravelines and storms", ["a Scottish army", "the Pope's help", "a new castle at Dover"], "Storms wrecked many ships on the long way home."),
  M("Why was Mary, Queen of Scots, a threat to Elizabeth?", "Catholics plotted to make her queen instead", ["she led the Armada", "she was Henry VIII's wife", "she was a Protestant preacher"], "She was kept prisoner 19 years and executed in 1587."),
  T("Elizabeth I never married and had no children.", true, "True — James VI of Scotland followed her as James I."),
  M("Which of these is part of the Elizabethan “Golden Age”?", "Shakespeare's plays and Drake's voyage round the world", ["the Black Death", "Magna Carta", "the Battle of Hastings"], "Theatre, exploration and national pride — though not everyone shared in it."),
  M("Why did many people at the time think a woman would struggle to rule?", "they believed women were weaker and should obey men", ["women weren't allowed to read", "the Pope chose all rulers", "only queens paid taxes"], "John Knox wrote against women rulers in 1558."),
  M("Why might marrying have been risky for Elizabeth?", "a husband might take power — or drag England into his own wars", ["she wasn't allowed to marry", "marriage was illegal for queens", "she would lose her crown at once"], "Mary I's marriage to Philip II of Spain was unpopular for this reason."),
  T("When you judge a monarch, it helps to choose criteria first, such as safety, peace, religion and money.", true, "Criteria turn an opinion into a judgement you can back up."),
  E("Whose changes were more significant: Henry VIII's or Elizabeth I's? Think about the times they lived in.", 6,
    ["Henry: break with Rome / Act of Supremacy 1534 — the monarch leads the Church (still today)",
      "Henry: dissolution of the monasteries — wealth to the Crown, care for the poor lost",
      "Elizabeth: religious settlement 1559 — a lasting Protestant Church of England / ended the swings between Catholic and Protestant",
      "Elizabeth: defeated the Armada (1588) — kept England independent and Protestant",
      "the times: Henry started change in a Catholic country; Elizabeth inherited division and threats from abroad",
      "gender: Elizabeth did this as a woman when many doubted women could rule",
      "criteria used (how many affected, how deeply, how long) and a supported judgement"],
    { "2": "one ruler's changes explained", "4": "both explained with detail", "6": "both compared using criteria and the times (including gender), with a supported judgement" },
    "Henry's changes were the start of everything: the Act of Supremacy in 1534 made the monarch, not the Pope, head of the Church, and closing the monasteries changed who owned land across England. But they left the country divided, and religion swung between Protestant and Catholic under Edward and Mary. Elizabeth's settlement of 1559 created a Church of England that has lasted, and defeating the Armada in 1588 kept England independent and Protestant. She did this as a woman, when many people believed women couldn't rule, and with Catholic plots around Mary Queen of Scots. Overall, I think Henry's changes were bigger, but Elizabeth's were more lasting, because she made them stick in harder times.",
    "Pick criteria (how many people, how deeply, how long it lasted) and use them for both rulers."),
  E("Was it harder to be a female ruler in Tudor times? Explain your answer.", 6,
    ["many believed women were weaker / should obey men (John Knox, 1558)",
      "pressure to marry and have an heir; a husband might take power (Mary I and Philip II)",
      "a ruler was expected to lead armies — Elizabeth couldn't fight in battle",
      "but: Elizabeth used speeches (Tilbury), portraits and progresses to show strength",
      "Elizabeth ruled 45 years, beat the Armada, settled religion — successful",
      "but male rulers had problems too: Henry's search for a son, rebellions",
      "a clear judgement backed with evidence"],
    { "2": "one way it was harder explained", "4": "both sides explained", "6": "both sides explained with Tudor evidence and a supported judgement" },
    "In some ways it was harder. Many people believed women were weaker and should obey men, and John Knox wrote against women rulers in 1558. Elizabeth was under constant pressure to marry and have an heir, but a husband might take power, as people feared when Mary I married Philip II of Spain. A ruler was also expected to lead armies. However, Elizabeth turned this around: at Tilbury in 1588 she said she had “the heart and stomach of a king”, and she ruled for 45 years, beat the Armada and settled religion. Men had problems too — Henry VIII's search for a son caused the break with Rome. Overall, I think it was harder, because Elizabeth had to prove herself in ways a king never did, but she showed a woman could rule successfully."),
  E("Choose one monarch (John, Henry VIII or Elizabeth I). Using criteria, judge how good a ruler they were.", 6,
    ["chooses clear criteria (e.g. keeping the country safe, peace at home, Church/religion, money, lasting changes)",
      "evidence for the chosen monarch on criterion 1 (e.g. John lost Normandy; Elizabeth beat the Armada)",
      "evidence on criterion 2 (e.g. John's Interdict; Henry's break with Rome; Elizabeth's settlement)",
      "evidence on criterion 3 (e.g. barons' rebellion / Pilgrimage of Grace / Catholic plots)",
      "considers the times they lived in / luck / gender",
      "compares with one of the other monarchs",
      "a clear overall judgement"],
    { "2": "one criterion with evidence", "4": "two or three criteria with evidence", "6": "criteria used consistently with evidence, the times considered, and a supported judgement" },
    "I will judge Elizabeth I by three criteria: keeping England safe, keeping peace at home and dealing with religion. On safety, she was successful: the Spanish Armada was defeated in 1588. On peace at home, she faced Catholic plots around Mary Queen of Scots, but she stopped them, executing Mary in 1587. On religion, her settlement of 1559 created a Church of England most people could accept. Compared with John, who lost Normandy and faced a barons' rebellion, she kept far more control. She did this as a woman when many doubted women could rule. Overall, I think she was a very good ruler, although she left no heir.",
    "Say your criteria first, then use them one by one, with dates and events.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("bd", {
  id: "black-death-causes", number: 19, term: "summer",
  title: "The Black Death: what caused it?",
  source: OURS_SUMMER + " How the plague spread and how many died are still argued about by historians and scientists — the notes say where.",
  summary: "In 1348 a terrible plague reached England. Today we know it was caused by bacteria; people at the time blamed God, bad air and the planets.",
  images: [],
  table: {
    title: "Causes: what we know now and what people believed then",
    head: ["What we know now", "What medieval people believed"],
    rows: [
      ["a bacterium (Yersinia pestis) caused the plague", "God was punishing people for their sins"],
      ["it travelled along trade routes, by land and sea", "miasma: bad air from rotting things and dirty places"],
      ["fleas carried it — from rats, and perhaps between people (debated)", "the planets lined up in a bad way (a conjunction in 1345)"],
      ["the pneumonic form spread by coughing", "an imbalance of the four humours in the body"],
      ["crowded, dirty towns helped it spread", "outsiders were to blame — in parts of Europe, Jewish communities were attacked"]
    ]
  },
  facts: [
    "The **Black Death** was a **plague** that spread from **Central Asia** across Europe in the **1340s**. It reached **England** in **1348**, probably at a port in **Dorset** (Melcombe, now part of Weymouth), and London by the autumn.",
    "It travelled along **trade routes** — overland on the **Silk Road** and by **ship** across the Black Sea and the Mediterranean. Ships reached **Sicily** in **1347**.",
    "Scientists have found the bacterium ***Yersinia pestis*** in the teeth of Black Death victims, so we know it was **plague**.",
    "**Bubonic plague** caused painful swellings called **buboes** (in the armpits and groin), fever and black patches. **Pneumonic plague** attacked the lungs and spread by **coughing**; it killed almost everyone who caught it.",
    "**How did it spread so fast?** The old explanation is **fleas from black rats**. Some recent studies suggest **human fleas and body lice** passed it from **person to person** too. Historians and scientists **still debate** how much each mattered.",
    "**Medieval beliefs about the cause:** **God's punishment** for sin; **miasma** (bad, smelly air); the **planets** (doctors in Paris blamed a line-up of Saturn, Jupiter and Mars in 1345); an imbalance of the **four humours**. In parts of Europe people blamed **Jewish communities**, and many were murdered.",
    "**Remedies** followed the beliefs: **praying** and going to church, **flagellants** whipping themselves to show sorrow for sin, carrying **sweet-smelling posies** against bad air, **bleeding** patients to balance the humours, and fleeing towns.",
    "**Sorting causes:** some causes are about how the **disease itself** worked (bacteria, fleas, coughing); others about **people's world** (trade, crowded towns, poor hygiene, no knowledge of germs). Linking them makes a stronger answer: “Trade routes **led to** the plague reaching Europe **because** ships carried infected rats, fleas and people.”"
  ],
  keywords: [
    ["plague", "a deadly infectious disease; the Black Death was bubonic and pneumonic plague"],
    ["bubo", "a painful swelling (in the armpit or groin) caused by bubonic plague"],
    ["miasma", "the old idea that disease came from bad, smelly air"],
    ["four humours", "the old idea that the body has four liquids that must be in balance"],
    ["flagellant", "a person who whipped themselves to show sorrow for sin"],
    ["epidemic", "a disease spreading quickly through many people"]
  ]
}, () => [
  S("In what year did the Black Death reach England?", "1348", ["1381", "1066", "1666"], "1348, probably at a port in Dorset.", { accept: ["1348 AD"] }),
  M("Where did the Black Death come from?", "Central Asia, spreading west along trade routes", ["Scotland", "America", "it started in London"], "It moved along the Silk Road and by ship."),
  M("How did the plague travel to Europe?", "along trade routes, by land and on ships", ["on the wind from France", "in letters", "it began in every town at once"], "Traders, ships, rats, fleas and people carried it."),
  S("What were the painful swellings caused by bubonic plague called?", "buboes", ["humours", "posies", "sores"], "Buboes — which is where “bubonic” comes from.", { accept: ["bubo", "boils"] }),
  M("What causes plague, as we know today?", "a bacterium (Yersinia pestis)", ["bad air", "the planets", "eating too much"], "It has been found in the teeth of Black Death victims."),
  M("How did pneumonic plague spread?", "by coughing and breathing, person to person", ["only by flea bites", "by eating fish", "through the soil"], "It attacked the lungs."),
  T("Historians and scientists all agree the plague was spread only by fleas from black rats.", false, "False — some recent studies suggest human fleas and lice spread it person to person too. It's still debated."),
  S("What was the medieval idea that disease came from bad, smelly air?", "miasma", ["humours", "astrology", "germs"], "Miasma — people carried sweet-smelling posies against it.", { accept: ["bad air", "miasmas"] }),
  M("Many medieval people believed the Black Death was…", "God's punishment for people's sins", ["caused by bacteria", "spread by rats only", "a punishment from the king"], "So many prayed, went to church, or joined the flagellants."),
  M("What did doctors in Paris blame in 1348?", "a line-up of the planets Saturn, Jupiter and Mars", ["the king of France", "dirty water", "the Silk Road"], "Astrology was part of medieval medicine."),
  M("What were flagellants?", "people who whipped themselves to show God they were sorry for sin", ["doctors who bled patients", "sellers of posies", "rat catchers"], "They believed this might stop God's punishment."),
  M("Why did people carry posies of sweet-smelling flowers?", "to protect themselves against bad air (miasma)", ["to give to the sick", "to pay the doctor", "to keep rats away"], "The remedy followed the belief."),
  T("In parts of Europe, Jewish communities were wrongly blamed for the plague and attacked.", true, "True — many were murdered. (Jewish people had been expelled from England in 1290.)"),
  M("Which is a cause linked to the medieval world rather than the disease itself?", "crowded, dirty towns and no knowledge of germs", ["the bacterium Yersinia pestis", "buboes", "coughing"], "Sorting causes into types helps you explain them."),
  E("Explain why the Black Death spread so quickly in 1348–49.", 4,
    ["trade routes (Silk Road, ships) carried it from Asia to Europe and England",
      "fleas on rats / possibly human fleas and lice — debated",
      "pneumonic plague spread by coughing, person to person",
      "crowded, dirty towns with rubbish and no sewers",
      "no one knew about germs — remedies (posies, bleeding, prayer) didn't work",
      "people fleeing towns carried it to new places",
      "links causes: “this led to … because …”"],
    { "2": "one cause explained", "4": "two or more causes explained and linked" },
    "The plague spread quickly first because of trade: ships and traders on routes like the Silk Road carried infected rats, fleas and people from Asia to Europe, which led to it reaching England in 1348. Once it arrived, crowded, dirty towns helped it spread, because fleas — on rats and possibly on people — moved easily, and the pneumonic form passed by coughing. Nobody knew about germs, so remedies like posies and bleeding couldn't stop it, and people fleeing carried it further."),
  E("Medieval people had different ideas about what caused the Black Death. Explain two of them.", 4,
    ["God's punishment for sin — so they prayed / flagellants",
      "miasma (bad air) — posies, cleaning streets, fleeing",
      "the planets (conjunction of 1345) — astrology",
      "the four humours out of balance — bleeding",
      "blaming outsiders / Jewish communities in Europe",
      "explains why they believed it (the Church's teaching, no knowledge of germs)"],
    { "2": "one belief explained", "4": "two beliefs explained with what people did about them" },
    "Many people believed the Black Death was God's punishment for their sins, because the Church taught that God controlled everything; so they prayed, went to church, and some became flagellants who whipped themselves. Others blamed miasma, bad air from rotting rubbish, so they carried sweet-smelling posies or fled the towns. Without any knowledge of germs, these ideas made sense to them.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("be", {
  id: "black-death-effects", number: 20, term: "summer",
  title: "The Black Death: effects and significance",
  source: OURS_SUMMER + " Death-toll figures are estimates; historians give different numbers.",
  summary: "Somewhere between a third and a half of the people of England may have died. With fewer workers, peasants asked for more — and in 1381 they rose up in the Peasants' Revolt.",
  images: [],
  table: {
    title: "Judging significance: some criteria you can use",
    head: ["Criterion", "Question to ask", "The Black Death"],
    rows: [
      ["How many", "How many people did it affect?", "perhaps a third to a half of England died (estimates vary)"],
      ["How deeply", "How much did it change their lives?", "families and villages wiped out; work, wages and beliefs shaken"],
      ["How long", "How long did the changes last?", "plague returned for 300 years; feudal ties weakened for good"],
      ["Still relevant", "Does it matter today?", "we still study it when new diseases spread (e.g. COVID-19)"]
    ]
  },
  facts: [
    "**How many died?** Historians **estimate** that between **a third and a half** of the people of England and Europe died — perhaps **25 million** or more in Europe. Records are patchy, so the numbers are **debated**.",
    "Whole families and some **villages** were wiped out. The plague **came back** many times (1361 and later), until the **Great Plague of London** in **1665**.",
    "With so many dead there was a **labour shortage**: fewer people to farm the land. Peasants could ask for **higher wages** or leave their manor for a better lord.",
    "The government tried to stop this: the **Ordinance of Labourers (1349)** and the **Statute of Labourers (1351)** said wages must stay at the old, pre-plague level. Many peasants were angry.",
    "**The Peasants' Revolt (1381):** a new **poll tax** (a tax on every person) was the trigger. Led by **Wat Tyler** and the preacher **John Ball**, rebels from Kent and Essex marched on **London**. The young king **Richard II** (aged 14) met them; Tyler was **killed** at Smithfield and the revolt was crushed.",
    "**Long-term effects:** although the revolt failed, over the next century **serfdom** (villeins tied to the manor) slowly faded and many peasants became **paid workers** or **rented** land. The old **feudal system** was **weakened**.",
    "Some people **questioned the Church**, since priests died too and prayer didn't stop the plague; others became **more religious**.",
    "**Significance** means **how important** something was. Pick **criteria** (how many affected, how deeply, how long, still relevant today) and use **evidence** for each — then make a **judgement**."
  ],
  keywords: [
    ["labour shortage", "not enough workers"],
    ["Statute of Labourers", "the 1351 law that tried to keep wages at the old level"],
    ["poll tax", "a tax charged on every person"],
    ["serf / villein", "a peasant tied to the lord's land who had to work for him"],
    ["revolt", "a rebellion against those in power"],
    ["significance", "how important an event was"]
  ]
}, () => [
  M("Roughly how many people in England may have died in the Black Death?", "between a third and a half (estimates vary)", ["about one in a hundred", "nearly everyone", "about one in twenty"], "The records are patchy, so historians give different figures."),
  T("Historians know exactly how many people died in the Black Death.", false, "False — the numbers are estimates and are still debated."),
  M("Why did so many deaths lead to higher wages?", "with fewer workers, lords had to pay more to get their land farmed", ["the king raised everyone's pay", "prices fell to nothing", "the Church paid the peasants"], "A labour shortage gave peasants bargaining power."),
  S("What do we call a time when there are not enough workers?", "a labour shortage", ["a famine", "a revolt", "an epidemic"], "A labour shortage.", { accept: ["labour shortage", "labor shortage", "shortage of workers", "shortage of labour"] }),
  M("What did the Statute of Labourers (1351) try to do?", "keep wages at the old, pre-plague level", ["double the peasants' wages", "end the feudal system", "close the monasteries"], "Lords and the government wanted to stop wages rising."),
  S("In what year was the Peasants' Revolt?", "1381", ["1348", "1215", "1351"], "1381.", { accept: ["1381 AD"] }),
  M("What sparked the Peasants' Revolt?", "a new poll tax", ["the Battle of Hastings", "the Interdict", "the Spanish Armada"], "A tax on every person — the third in a few years."),
  S("Who led the Peasants' Revolt and was killed at Smithfield?", "Wat Tyler", ["John Ball", "Richard II", "Thomas Cromwell"], "Wat Tyler, with the preacher John Ball.", { accept: ["Tyler", "Walter Tyler"] }),
  M("Which king faced the Peasants' Revolt, aged just 14?", "Richard II", ["Henry VIII", "John", "William I"], "Richard II met the rebels in London."),
  M("What was a long-term effect of the Black Death?", "serfdom slowly faded and the feudal system weakened", ["the feudal system got much stronger", "towns were banned", "wages fell for ever"], "Over the next century many peasants became paid workers or rented land."),
  T("The plague came back to England many times after 1348.", true, "True — until the Great Plague of London in 1665."),
  M("Which is a criterion for judging significance?", "how many people it affected", ["whether it happened on a Monday", "how long the king's name was", "whether it is in colour"], "Others: how deeply, how long, still relevant today."),
  M("Why did some people question the Church after the Black Death?", "priests died too and prayers didn't stop the plague", ["the Pope banned prayer", "churches were all destroyed", "the king closed the churches"], "Others became more religious — reactions differed."),
  E("How significant was the Black Death? Use criteria to explain your answer.", 6,
    ["chooses criteria (how many affected, how deeply, how long, still relevant)",
      "how many: a third to a half died (estimates vary)",
      "how deeply: families/villages wiped out; work, wages and beliefs changed",
      "how long: plague returned until 1665; serfdom faded over the next century",
      "results: labour shortage → higher wages → Statute of Labourers → Peasants' Revolt 1381",
      "still relevant: studied when new diseases spread",
      "a supported judgement"],
    { "2": "one criterion with evidence", "4": "two or three criteria with evidence", "6": "criteria used with detailed evidence and a supported judgement" },
    "The Black Death was extremely significant. Using the criterion of how many people it affected, perhaps a third to a half of England died, though the numbers are estimates. It affected people deeply: whole families and some villages were wiped out, and the labour shortage meant peasants could demand higher wages, which the Statute of Labourers of 1351 tried to stop. It had long-lasting results: anger over wages and the poll tax led to the Peasants' Revolt in 1381, and over the next century serfdom faded. It is still relevant, because we study it when new diseases spread. Overall, I think it was one of the most significant events of the Middle Ages because it changed how many people lived and worked for centuries.",
    "Name each criterion, then give evidence for it."),
  E("Explain how the Black Death led to the Peasants' Revolt of 1381.", 4,
    ["many died → labour shortage",
      "peasants demanded higher wages / moved to better lords",
      "the Statute of Labourers (1351) tried to keep wages low — anger",
      "the poll tax (1381) was the trigger",
      "links the chain: “this led to … because …”"],
    { "2": "a link explained", "4": "the chain of causes explained, linked step by step" },
    "The Black Death killed so many people that there was a labour shortage. This led to peasants asking for higher wages, because lords needed workers to farm their land. The government passed the Statute of Labourers in 1351 to keep wages at the old level, which made peasants angry. Then, in 1381, a new poll tax was the final trigger, and the peasants rose up under Wat Tyler.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("tg", {
  id: "tang-china", number: 21, term: "summer",
  title: "Tang China (618–907)",
  source: OURS_SUMMER + " Population figures for Chang'an and early medieval London are rough estimates.",
  summary: "While England was a land of Anglo-Saxon kingdoms, Tang China had one of the biggest cities in the world, the Silk Road, printed books and exams for government jobs. How alike were they?",
  images: [],
  table: {
    title: "Tang China and medieval England compared",
    head: ["", "Tang China (618–907)", "England (Anglo-Saxon, then Norman)"],
    rows: [
      ["Cities", "Chang'an: planned grid city, perhaps a million people", "London: a few thousand people around 800; perhaps 70,000–80,000 by 1300"],
      ["Trade", "the Silk Road to Central Asia, Persia and beyond", "trade with Europe and Scandinavia; wool exports later"],
      ["Technology", "woodblock printing, porcelain, gunpowder discovered", "books copied by hand by monks; castles and stone churches"],
      ["Government", "an emperor with officials chosen partly by exams", "a king with barons and the Church; land for loyalty (feudal system after 1066)"],
      ["Religion", "Buddhism, Daoism and Confucian ideas", "Christianity, led by the Pope"]
    ]
  },
  facts: [
    "The **Tang dynasty** ruled China from **618 to 907** — at the same time as the **Anglo-Saxon** kingdoms in England.",
    "The capital, **Chang'an** (today's **Xi'an**), was a **planned city** laid out in a **grid**, with walls, markets and many temples. It may have had about **a million people** — one of the **biggest cities in the world**.",
    "Chang'an was the eastern end of the **Silk Road**, trade routes to Central Asia, Persia and the Mediterranean. Silk, tea and porcelain went west; horses, silver, glass and spices came east — and so did ideas and religions such as **Buddhism**.",
    "**Woodblock printing:** whole pages were carved into wooden blocks. The **Diamond Sutra** (a Buddhist text) printed in **868** is the **oldest dated printed book** in the world; it is now in the British Library.",
    "**Gunpowder** was discovered by Chinese **alchemists** looking for a potion to make people live for ever; the first known recipe is from Tang times. It was only later used widely in weapons.",
    "Tang potters made fine **porcelain** and colourful glazed pottery, traded far along the Silk Road.",
    "**Government:** an **emperor**, said to rule with the **Mandate of Heaven**, and officials chosen partly by **civil service exams** on Confucian learning (the exams began under the earlier Sui dynasty; they grew more important later).",
    "**Empress Wu Zetian** ruled from **690 to 705** — the **only woman** in Chinese history to rule as **emperor in her own name**.",
    "The **An Lushan Rebellion** (755–763) badly weakened the Tang, and the dynasty ended in **907**.",
    "**How alike were they?** Both had a single **ruler** who claimed heaven's approval, a powerful **religion**, farming at the heart of life, and **trade**. But Tang China had far **bigger cities**, **printing**, and **exams** for officials, while England's kings relied on **lords and land** and books were copied by hand."
  ],
  keywords: [
    ["dynasty", "a family that rules a country for a long time"],
    ["Chang'an", "the Tang capital, today Xi'an"],
    ["Silk Road", "trade routes linking China with Central Asia, Persia and Europe"],
    ["civil service exam", "a test to choose government officials"],
    ["Mandate of Heaven", "the belief that heaven gave the emperor the right to rule"],
    ["woodblock printing", "printing a whole page from a carved block of wood"]
  ]
}, () => [
  M("When did the Tang dynasty rule China?", "618–907", ["1066–1154", "1509–1603", "1348–1381"], "About 300 years — the time of the Anglo-Saxon kingdoms in England."),
  S("What was the Tang capital called?", "Chang'an", ["Beijing", "Shanghai", "Nanjing"], "Chang'an, today's Xi'an.", { accept: ["Changan", "Chang an", "Xi'an", "Xian", "Xi an"] }),
  M("Roughly how many people may have lived in Chang'an?", "about a million", ["about 5,000", "about 70,000", "about 100 million"], "One of the biggest cities in the world at the time."),
  S("What were the trade routes from China to Central Asia and beyond called?", "the Silk Road", ["the Spice Island Route", "the Danelaw", "the Great Wall"], "The Silk Road — named after China's famous silk.", { accept: ["Silk Road", "Silk Roads", "the Silk Roads", "Silk Route", "the Silk Route"] }),
  M("Which of these travelled west from China along the Silk Road?", "silk, tea and porcelain", ["potatoes and tobacco", "steam engines", "wool from England"], "Horses, silver, glass and spices came east."),
  M("What is the Diamond Sutra (868)?", "the oldest dated printed book in the world", ["a sword", "a law code", "a map of the Silk Road"], "A Buddhist text printed with woodblocks, now in the British Library."),
  S("How was the Diamond Sutra printed?", "woodblock printing", ["by hand", "movable metal type", "steam press"], "A whole page carved into a block of wood.", { accept: ["woodblock", "wood block printing", "woodblocks", "with woodblocks", "wood blocks"] }),
  M("Who discovered gunpowder?", "Chinese alchemists looking for a potion for long life", ["English monks", "Norman knights", "Roman soldiers"], "The first known recipe is from Tang times."),
  M("How were many Tang government officials chosen?", "partly by exams on Confucian learning", ["by fighting duels", "by the Pope", "by lottery"], "The exams began under the Sui and grew more important later."),
  S("Who was the only woman to rule China as emperor in her own name?", "Wu Zetian", ["Elizabeth", "Cixi", "Matilda"], "Empress Wu ruled from 690 to 705.", { accept: ["Wu", "Empress Wu", "Wu Zhao", "Empress Wu Zetian", "Wu Zetien"] }),
  T("Tang China and Norman England happened at the same time.", false, "False — the Tang ended in 907; the Normans came in 1066. The Tang were at the same time as the Anglo-Saxons."),
  M("Which was true of both Tang China and medieval England?", "a single ruler who claimed heaven's approval", ["printed books for everyone", "cities of a million people", "officials chosen by exams"], "Both rulers claimed God's or heaven's backing."),
  M("Which was a big difference between Tang China and medieval England?", "Tang China had printing and much bigger cities", ["England had the Silk Road", "Tang China had no emperor", "England had gunpowder first"], "English books were copied by hand by monks."),
  T("The An Lushan Rebellion (755–763) badly weakened the Tang dynasty.", true, "True — the Tang never fully recovered, and ended in 907."),
  E("How alike were medieval England and Tang China? Explain your answer.", 6,
    ["alike: a single ruler claiming God's / heaven's approval (Mandate of Heaven)",
      "alike: religion was powerful (Christianity / Buddhism) and most people were farmers",
      "different: cities — Chang'an perhaps a million vs London a few thousand around 800 (tens of thousands by 1300)",
      "different: trade — the Silk Road linked China to many lands",
      "different: technology — woodblock printing (Diamond Sutra 868), porcelain, gunpowder vs hand-copied books",
      "different: government — officials chosen partly by exams vs lords holding land for loyalty",
      "a judgement on how alike, with reasons"],
    { "2": "one similarity or difference explained", "4": "similarities and differences explained", "6": "several compared with detail, and a supported judgement" },
    "In some ways they were alike. Both had a single ruler who claimed heaven's approval — the Tang emperor had the Mandate of Heaven, and English kings were said to be chosen by God — and in both, religion was powerful and most people farmed. But there were big differences. Chang'an may have had a million people, while London had a few thousand around 800. Tang China traded along the Silk Road, printed books like the Diamond Sutra in 868 and chose officials partly by exams, while English books were copied by hand and kings relied on lords who held land for loyalty. Overall, I think they were more different than alike, because Tang China's cities, trade and technology were far ahead.",
    "Compare like with like: cities, trade, technology, government."),
  E("Why was Empress Wu Zetian unusual? Explain.", 2,
    ["she was the only woman to rule China as emperor in her own name (690–705)",
      "women were not normally allowed to rule / Confucian ideas expected women to obey men",
      "compare: like Elizabeth I, she ruled when many believed women should not"],
    { "1": "one point", "2": "explained with why it was unusual" },
    "Wu Zetian was the only woman ever to rule China as emperor in her own name, from 690 to 705. This was unusual because Confucian ideas taught that women should obey men, so women did not normally rule.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("ir", {
  id: "industrial-causes", number: 22, term: "summer",
  title: "The Industrial Revolution: why did it happen?",
  source: OURS_SUMMER,
  summary: "From about 1750, Britain changed from a land of farms and workshops to one of factories, coal and steam. Why did it happen here, and then? Sort, rank and link the causes.",
  images: [],
  table: {
    title: "Key inventions and dates",
    head: ["When", "Who / what", "Why it mattered"],
    rows: [
      ["1709", "Abraham Darby smelts iron with coke (Coalbrookdale)", "cheaper iron in large amounts"],
      ["1712", "Thomas Newcomen's steam engine", "pumped water out of mines, so deeper coal could be dug"],
      ["1769", "James Watt's improved steam engine (separate condenser)", "used far less coal; later drove machines in factories"],
      ["1769–1771", "Richard Arkwright's water frame; Cromford Mill", "spinning by machine in a factory — the factory system"],
      ["1761", "the Bridgewater Canal", "cheap transport of coal"],
      ["1825 / 1830", "Stockton & Darlington and Liverpool & Manchester railways", "fast transport of goods and people"]
    ]
  },
  facts: [
    "The **Industrial Revolution** (about **1750–1850**) was the change from making things **by hand at home** to making them **by machine in factories**, powered by **water**, **coal** and **steam**.",
    "**Coal** and **iron**: Britain had lots of both. **Abraham Darby** (1709) smelted iron using **coke** (made from coal), making iron cheaper.",
    "**Steam power:** **Thomas Newcomen's** engine (1712) pumped water out of **mines**. **James Watt** improved it (1769) so it used much less coal, and with Matthew Boulton made engines that could **turn machines**.",
    "**Textiles:** **Richard Arkwright's water frame** (1769) spun cotton thread by machine. His **Cromford Mill** (1771) brought workers and machines together under one roof with set hours — the **factory system**.",
    "**Transport:** **canals** (the **Bridgewater Canal**, 1761) and later **railways** (Liverpool & Manchester, 1830, with Stephenson's *Rocket*) moved coal and goods cheaply and quickly.",
    "**Population growth:** England and Wales grew from about **6 million** (1750) to about **9 million** (1801) and **18 million** (1851) — more workers and more customers.",
    "**Farming changes** (the Agricultural Revolution) grew more food with fewer workers, so people could move to towns.",
    "**Trade and empire:** Britain's empire and ships brought in raw cotton and sold goods around the world. Much of the cotton was grown by **enslaved people** on plantations in the Americas — part of the story too.",
    "**Capital:** merchants, landowners and **banks** had money to **invest** in new machines, mines and factories.",
    "**Causation skills:** **sort** causes (economic, technological, social, political), **rank** them (which was most important?) and **link** them (“Coal **led to** the steam engine being needed **because** deep mines flooded…”)."
  ],
  keywords: [
    ["Industrial Revolution", "the change to making goods by machine in factories (about 1750–1850)"],
    ["factory system", "workers and machines together in one building with set hours"],
    ["steam engine", "a machine that uses steam from boiling water to make power"],
    ["capital", "money to invest in a business"],
    ["textiles", "cloth and its making"],
    ["cause", "a reason why something happened"]
  ]
}, () => [
  M("Roughly when was the Industrial Revolution in Britain?", "about 1750–1850", ["about 1066–1100", "about 618–907", "about 1950–2000"], "It was a gradual change over about a century."),
  M("What was the Industrial Revolution?", "the change from making goods by hand at home to making them by machine in factories", ["a war between Britain and France", "a new religion", "a peasants' rebellion"], "Powered by water, coal and steam."),
  S("Whose steam engine (1712) pumped water out of mines?", "Newcomen", ["Watt", "Arkwright", "Darby"], "Thomas Newcomen.", { accept: ["Thomas Newcomen"] }),
  S("Who improved the steam engine in 1769 so it used much less coal?", "James Watt", ["Thomas Newcomen", "George Stephenson", "Abraham Darby"], "James Watt — later with Matthew Boulton.", { accept: ["Watt"] }),
  S("Who invented the water frame and built Cromford Mill?", "Arkwright", ["Watt", "Newcomen", "Darby"], "Richard Arkwright — the start of the factory system.", { accept: ["Richard Arkwright"] }),
  M("What was the factory system?", "workers and machines together in one building, working set hours", ["spinning at home by hand", "farming in open fields", "selling goods at markets"], "Arkwright's Cromford Mill (1771) is often called the first."),
  M("Why did Britain's coal matter so much?", "it fuelled steam engines and was used to make iron", ["it was sold to China", "it was used to build ships", "it fed the animals"], "Coal powered the new machines."),
  M("Why were canals and railways a cause of the Industrial Revolution?", "they moved coal, raw materials and goods cheaply and quickly", ["they stopped trade", "they were only for kings", "they replaced factories"], "Cheaper transport meant cheaper goods."),
  M("About how many people lived in England and Wales in 1801?", "about 9 million", ["about 900", "about 90 million", "about 1 million"], "From about 6 million in 1750 to about 18 million in 1851."),
  M("Why did population growth help the Industrial Revolution?", "more workers for factories and more people to buy goods", ["fewer people needed food", "it made land cheaper to farm", "it stopped trade"], "Workers and customers both."),
  S("What word means money to invest in a business?", "capital", ["tithe", "poll tax", "profit"], "Capital — from merchants, landowners and banks.", { accept: ["money to invest"] }),
  T("Much of the raw cotton for British mills was grown by enslaved people in the Americas.", true, "True — the Industrial Revolution was linked to slavery and empire."),
  M("Which is a technological cause?", "Watt's steam engine", ["population growth", "money from trade", "the British Empire"], "Sorting causes by type: technology, economy, society, politics."),
  M("Which sentence links two causes?", "Coal mines flooded as they got deeper, which led to the steam pump being invented, because water had to be removed.", ["There was coal.", "Steam engines were invented.", "Britain had an empire."], "Linking words: “led to”, “because”, “so”."),
  E("Explain why the Industrial Revolution happened in Britain. Sort, rank and link the causes.", 6,
    ["coal and iron (Darby's coke smelting, 1709)",
      "steam power (Newcomen 1712, Watt 1769) for mines and factories",
      "inventions and the factory system (Arkwright's water frame, Cromford Mill 1771)",
      "transport: canals (1761) and railways (1825/1830)",
      "population growth — workers and customers",
      "trade, empire and capital to invest (including cotton from enslaved labour)",
      "ranks causes: says which was most important and why",
      "links causes: “this led to … because …”"],
    { "2": "one cause explained", "4": "several causes explained and linked", "6": "causes explained, linked and ranked with a supported judgement" },
    "The most important cause was coal, because it linked to almost everything else. Deep mines flooded, which led to Newcomen's steam pump in 1712; Watt's improved engine of 1769 then used less coal and could drive machines, so factories no longer had to be by rivers. Coal was also used to make iron, after Darby smelted with coke in 1709. Inventions like Arkwright's water frame led to the factory system at Cromford Mill in 1771. Canals and railways moved coal and goods cheaply. Population growth gave workers and customers, and trade and empire brought raw cotton — much of it grown by enslaved people — and capital to invest. Overall, coal ranks first because without it there would have been no steam power or cheap iron.",
    "Use “this led to … because …” to link, then say which cause was most important and why."),
  E("Choose two causes of the Industrial Revolution and explain how they were linked.", 4,
    ["names two causes (e.g. coal, steam power, iron, the factory system, canals/railways, population, trade/empire, capital)",
      "explains the first cause with a detail (a date, name or number)",
      "explains the second cause with a detail",
      "shows how one led to or helped the other (“this led to … because …”)"],
    { "2": "two causes described", "4": "two causes explained with detail and clearly linked" },
    "Coal and steam power were linked. As coal mines got deeper they flooded, which led to Thomas Newcomen's steam engine of 1712 being used to pump out the water. James Watt's improved engine of 1769 used less coal and could drive machines, and because steam engines burned coal, factories and railways in turn needed even more coal to be mined.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("is", {
  id: "industrial-society", number: 23, term: "summer",
  title: "The Industrial Revolution: how did society change?",
  source: OURS_SUMMER + " Town population figures are rounded estimates.",
  summary: "Towns grew fast, families worked long hours in factories — children too — and dirty water brought cholera. Slowly, laws like the Factory Acts and the Public Health Act changed things.",
  images: [],
  table: {
    title: "Problems and what was done",
    head: ["Problem", "What was done", "When"],
    rows: [
      ["children working long hours in mills", "Factory Act: no children under 9 in textile mills; ages 9–13 at most 9 hours a day; inspectors", "1833"],
      ["women and children in coal mines", "Mines Act: no women, girls or boys under 10 underground", "1842"],
      ["long hours for women and young people", "the Ten Hours Act", "1847"],
      ["dirty water, no sewers, cholera", "Public Health Act (local boards of health could be set up)", "1848 (a stronger one in 1875)"],
      ["cholera spreading through water", "John Snow traces cholera to a water pump in Soho", "1854"]
    ]
  },
  facts: [
    "**Towns grew fast.** Manchester grew from about **25,000 people** in the 1770s to over **300,000** by 1851. In **1851**, for the first time, **more people in Britain lived in towns than in the countryside**.",
    "Workers lived in **crowded back-to-back houses**, often with **no clean water**, shared toilets and **no sewers**. Diseases spread fast: **cholera** struck in 1831–32 and 1848–49.",
    "**Factory work:** long shifts (often **12 hours or more**), set hours, strict rules and fines, dangerous machines. Work moved **out of the home** and was timed by the **clock**.",
    "**Child labour:** children worked in mills (crawling under machines as “scavengers”) and in mines (opening trapdoors). Many were injured; some were beaten.",
    "**Factory Acts:** the **1833 Factory Act** banned children **under 9** from textile mills, limited 9–13-year-olds to **9 hours** a day and appointed **inspectors**. The **Mines Act (1842)** stopped women, girls and boys under 10 working underground.",
    "**Public health:** **Edwin Chadwick's** report (1842) linked dirt to disease; the **Public Health Act (1848)** let towns set up boards of health. **John Snow** showed in **1854** that cholera spread through **dirty water** (the Broad Street pump). After the “**Great Stink**” of 1858, **Joseph Bazalgette** built London's sewers.",
    "**Change and continuity:** much changed (where people lived and worked, transport, the speed of life), but a lot stayed the same for many: **poverty**, **hard work**, and only rich men could **vote** for most of the period.",
    "**Comparing changes:** the **Black Death** changed society by **killing** so many that workers became scarce and **feudal ties weakened**; the **Industrial Revolution** changed it by moving people into **towns and factories**. Ask: how **many** people, how **deeply**, how **quickly**, how **long-lasting**?"
  ],
  keywords: [
    ["urbanisation", "more and more people living in towns and cities"],
    ["child labour", "children doing paid work, often long and dangerous"],
    ["Factory Act", "a law limiting who could work in factories, and for how long"],
    ["public health", "keeping everyone healthy: clean water, sewers, clean streets"],
    ["cholera", "a deadly disease spread by dirty water"],
    ["continuity", "things staying the same over time"]
  ]
}, () => [
  M("What happened to towns like Manchester during the Industrial Revolution?", "they grew very fast as people moved in for factory work", ["they emptied as people went back to farms", "they stayed the same size", "they were banned"], "Manchester grew from about 25,000 to over 300,000 people in under a century."),
  T("By 1851, more people in Britain lived in towns than in the countryside.", true, "True — the first time in history."),
  S("What deadly disease, spread by dirty water, struck in 1831–32 and 1848–49?", "cholera", ["plague", "smallpox", "typhus"], "Cholera.", { accept: ["the cholera"] }),
  M("What were working conditions like in early factories?", "long shifts of 12 hours or more, strict rules and dangerous machines", ["short days and long holidays", "work at home at your own pace", "safe, quiet and well paid"], "Workers were fined for being late or talking."),
  M("What did the 1833 Factory Act do?", "banned children under 9 from textile mills and limited 9–13-year-olds to 9 hours a day", ["banned all factories", "gave everyone the vote", "built sewers in London"], "It also appointed factory inspectors."),
  S("In what year was the first Factory Act with inspectors passed?", "1833", ["1842", "1848", "1851"], "1833.", { accept: ["1833 AD"] }),
  M("What did the Mines Act (1842) do?", "stopped women, girls and boys under 10 working underground", ["closed all coal mines", "let children work at night", "built railways to mines"], "A report with pictures of children in mines shocked the public."),
  S("Who showed in 1854 that cholera spread through dirty water?", "John Snow", ["James Watt", "Edwin Chadwick", "Joseph Bazalgette"], "He traced cases to the Broad Street water pump in Soho.", { accept: ["Snow", "Dr John Snow", "Dr Snow"] }),
  M("Who built London's sewers after the “Great Stink” of 1858?", "Joseph Bazalgette", ["John Snow", "Richard Arkwright", "Wat Tyler"], "His sewers are still used today."),
  M("What did the Public Health Act of 1848 do?", "let towns set up boards of health to improve water and drains", ["made all doctors free", "banned cholera", "closed the factories"], "A stronger act followed in 1875."),
  S("What word means more and more people living in towns?", "urbanisation", ["industrialisation", "migration", "continuity"], "Urbanisation.", { accept: ["urbanization"] }),
  T("Everything changed for ordinary people during the Industrial Revolution — nothing stayed the same.", false, "False — poverty and hard work continued, and most people couldn't vote. That's continuity."),
  M("How did the Black Death and the Industrial Revolution change society differently?", "the Black Death made workers scarce and weakened feudal ties; the Industrial Revolution moved people into towns and factories", ["both made workers scarce", "both were caused by germs", "neither changed anything"], "Different causes, different changes — but both changed how people worked."),
  E("Describe how children's lives were changed by the Industrial Revolution.", 4,
    ["children worked long hours in mills / mines (scavengers, trappers)",
      "dangerous: injuries from machines, beatings",
      "crowded, dirty homes; disease such as cholera",
      "Factory Act 1833: under-9s banned from textile mills, hours limited, inspectors",
      "Mines Act 1842: no boys under 10 underground"],
    { "2": "one change described with detail", "4": "two or more changes described, including how laws changed things" },
    "Many children worked long hours in cotton mills, crawling under moving machines as scavengers, and in coal mines opening trapdoors in the dark, and many were injured. They lived in crowded homes with dirty water, where cholera spread. Slowly laws changed this: the 1833 Factory Act banned children under 9 from textile mills and limited older children's hours, and the 1842 Mines Act stopped boys under 10 working underground."),
  E("How much did the Black Death and the Industrial Revolution change society? Explain your answer.", 6,
    ["Black Death: a third to a half died (estimate) — labour shortage, higher wages",
      "Black Death: Statute of Labourers, Peasants' Revolt 1381, serfdom faded / feudal system weakened",
      "Industrial Revolution: towns grew (urbanisation; 1851 more in towns than countryside)",
      "Industrial Revolution: factory work, child labour, new transport (canals, railways)",
      "Industrial Revolution: new laws — Factory Acts, Public Health Act",
      "continuity: poverty, hard work, few could vote / most still farmed after 1348",
      "compares the two (how many, how deeply, how quickly, how long) and makes a judgement"],
    { "2": "one event's change explained", "4": "both explained with detail", "6": "both compared with criteria (and continuity), with a supported judgement" },
    "Both changed society a lot, but in different ways. The Black Death killed perhaps a third to a half of England's people, so workers became scarce and could demand higher wages; this led to the Statute of Labourers and the Peasants' Revolt of 1381, and over the next century serfdom faded. But most people still lived in villages and farmed. The Industrial Revolution changed where and how people lived: by 1851 more people lived in towns than in the countryside, families worked long hours in factories, and railways changed travel. New laws like the Factory Act of 1833 and the Public Health Act of 1848 followed. Some things continued, like poverty and few people having the vote. Overall, I think the Industrial Revolution changed society more, because it changed everyday life for almost everyone, and those changes still shape how we live today.",
    "Compare using criteria — how many people, how deeply, how long — and remember what stayed the same.")
]));

/* ------------------------------------------------------------------ */
topics.push(topic("hk", {
  id: "history-skills", number: 24, term: "summer",
  title: "History skills: causes, evidence and writing about the past",
  source: OURS_SUMMER,
  summary: "How to explain why things happened (sort, rank and link causes), pick the right facts, back them up with evidence, and write a story about the past with real historical detail.",
  images: [],
  table: {
    title: "Sentence starters",
    head: ["Skill", "Try this"],
    rows: [
      ["Give a cause", "One reason why … was …"],
      ["Back it up", "For example, … / This is shown by …"],
      ["Explain it", "This led to … because …"],
      ["Link causes", "This was made worse by … / This connects to …"],
      ["Rank causes", "The most important cause was … because without it …"],
      ["Judge", "Overall, I think … because …"]
    ]
  },
  facts: [
    "**Causation** means explaining **why** something happened. Most events have **several causes**.",
    "**Sort** causes into types, e.g. **economic** (money, trade), **social** (people's lives), **political** (rulers, laws), **religious**, **technological**; or **long-term** and **short-term**, and the **trigger** (the spark).",
    "**Rank** causes: decide which was **most important** and say **why** — e.g. “without it, the others wouldn't have mattered”.",
    "**Link** causes: show how one led to another — “The Black Death caused a **labour shortage**. This **led to** peasants demanding higher wages **because** lords needed workers.”",
    "**Choose relevant facts:** only use facts that **answer the question**. A true fact that doesn't help your argument wastes time.",
    "**Back it up:** every point needs **detail and evidence** — a **date**, a **name**, a **number** or a **source**. “Many died” is weak; “perhaps a third to a half of England died in 1348–49” is strong.",
    "**PEEL:** **P**oint, **E**vidence, **E**xplain, **L**ink back to the question.",
    "**Writing a story about the past** (e.g. a diary): it must be **accurate** — use **real details** (dates, places, beliefs, what people did and wore) and nothing that didn't exist yet (no potatoes or clocks in a 1349 village!). Show how people **thought at the time** (e.g. that plague was God's punishment)."
  ],
  keywords: [
    ["causation", "explaining why something happened"],
    ["trigger", "the event that sparks something off"],
    ["long-term cause", "a cause that built up over many years"],
    ["evidence", "facts or sources that back up a point"],
    ["relevant", "helping to answer the question"],
    ["anachronism", "something placed in the wrong time (like a phone in 1349)"],
    ["PEEL", "Point, Evidence, Explain, Link"]
  ]
}, () => [
  S("What word means explaining why something happened?", "causation", ["consequence", "chronology", "continuity"], "Causation.", { accept: ["cause", "causes"] }),
  M("What is a trigger?", "the event that sparks something off", ["a long-term cause", "a type of source", "the result of an event"], "e.g. the poll tax was the trigger for the Peasants' Revolt."),
  M("Which is an economic cause?", "money and trade", ["the king's wife", "a new prayer", "a storm"], "Economic = about money, wages, trade."),
  M("What does it mean to rank causes?", "decide which was most important and explain why", ["list them in the order they happened", "pick the longest one", "write them in alphabetical order"], "Ranking needs a reason."),
  M("Which sentence links causes best?", "The Black Death caused a labour shortage, which led to peasants demanding higher wages because lords needed workers.", ["The Black Death happened.", "There was a labour shortage.", "Peasants wanted money."], "“Led to … because …” links one cause to the next."),
  M("Which point is best backed up with evidence?", "Many people died: perhaps a third to a half of England in 1348–49.", ["Lots of people died.", "It was really bad.", "Everyone was sad."], "A date and a number make it strong."),
  T("A true fact always belongs in your answer, even if it doesn't help answer the question.", false, "False — only use relevant facts that support your argument."),
  S("In PEEL, what does the first E stand for?", "evidence", ["explain", "example", "end"], "Point, Evidence, Explain, Link.", { accept: ["the evidence"] }),
  S("What word means something placed in the wrong time, like a phone in 1349?", "anachronism", ["interpretation", "evidence", "chronicle"], "An anachronism — avoid them in historical stories.", { accept: ["an anachronism", "anachronistic"] }),
  M("Which detail would be accurate in a diary of a villager in 1349?", "praying in church because people believed the plague was God's punishment", ["watching the news on television", "taking a train to London", "eating potatoes from America"], "Potatoes didn't reach England until the late 1500s."),
  M("Which is a long-term cause of the Peasants' Revolt?", "anger over wages kept low since the Statute of Labourers (1351)", ["the poll tax of 1381", "Wat Tyler's death", "Richard II meeting the rebels"], "It built up over 30 years; the poll tax was the trigger."),
  M("Why use several causes instead of one?", "most events have more than one cause, and they often work together", ["one cause is always enough", "teachers like long lists", "causes never connect"], "Linking causes shows how they worked together."),
  E("Write a short diary entry by a villager in 1349, during the Black Death. Include at least three accurate historical details.", 4,
    ["the date / year 1349 or 1348 (plague reached England 1348)",
      "symptoms: buboes (swellings), fever, black patches, death within days",
      "beliefs: God's punishment / miasma (bad air) / the planets",
      "remedies: prayer, flagellants, posies of herbs, bleeding, fleeing",
      "many died: whole families, priests too; bodies buried in large pits",
      "work: not enough people to harvest; the lord paying more / wages",
      "written as a villager of the time (feelings, no anachronisms)"],
    { "1": "one accurate detail", "2": "two accurate details", "3": "three accurate details", "4": "three or more accurate details in a believable diary with no anachronisms" },
    "June 1349. The pestilence has reached our village. First the miller fell sick with great swellings under his arms, and within three days he was dead, and now his wife and children too. The priest says God is punishing us for our sins, so we go to church every day and pray. My mother ties a posy of herbs to my belt against the bad air. There are so few of us left that the harvest may rot in the fields — the lord's steward has offered more pay to anyone who will work.",
    "Use real details: the year, the symptoms (buboes), what people believed and what they did. Nothing that didn't exist yet!"),
  E("Explain one cause of an event you have studied, using PEEL.", 4,
    ["Point: names a cause clearly",
      "Evidence: a specific fact (date, name, number or source)",
      "Explain: shows how the cause led to the event (“this led to … because …”)",
      "Link: links back to the question / to another cause"],
    { "2": "a cause with evidence", "4": "a full PEEL paragraph with specific evidence and explanation" },
    "One cause of the Peasants' Revolt was anger about wages. After the Black Death of 1348 there was a labour shortage, but the Statute of Labourers of 1351 tried to keep wages at the old level. This led to peasants feeling cheated, because they knew their work was worth more. So when a new poll tax came in 1381, that anger turned into a revolt.")
]));

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------
   The booklet as a worksheet (#/secondary/history/booklet/<n>): every
   challenge, task, instruction and box in the printed order, each box
   pointing at the question that marks it. Instructions are as printed.
   ------------------------------------------------------------------ */
{
  const bk = topics.find(t => t.id === "booklet");
  const byStem = (stem, type) => {
    const q = bk.questions.find(x => x.stem === stem && (!type || x.type === type));
    if (!q) throw new Error(`worksheet: no booklet question “${stem}” (${type || "any"})`);
    return q.id;
  };
  const starts = (prefix, type) => {
    const q = bk.questions.find(x => x.stem.startsWith(prefix) && (!type || x.type === type));
    if (!q) throw new Error(`worksheet: no booklet question starting “${prefix}”`);
    return q.id;
  };
  const MEMORY = [
    ["Who was King of England at the beginning of 1066?", "short"],
    ["Name three people who wanted to become King of England in 1066.", "explain"],
    ["Who won the Battle of Stamford Bridge?", "short"],
    ["Who won the Battle of Hastings?", "short"],
    ["What was a motte-and-bailey castle?", "explain"],
    ["What was the purpose of the Domesday Book?", "explain"],
    ["What was the Harrying of the North?", "explain"],
    ["Who was the leader of the Catholic Church?", "short"],
    ["What was a monastery?", "explain"],
    ["What was a tithe?", "explain"]
  ];
  const ORGANISER = [
    ["Succession crisis", "Why was there a succession crisis? Who were the main contenders? What were their claims?"],
    ["Battles of 1066", "What happened at Fulford, Stamford Bridge and Hastings?"],
    ["Battle of Hastings", "Why did William win? Why did Harold lose?"],
    ["Norman castles", "What were their main features? How did they help William control England?"],
    ["Feudal system", "Who was at the top and bottom? What did each group give and receive?"],
    ["Harrying of the North", "Why did William do this? What happened? What were the consequences?"],
    ["Domesday Book", "When was it completed? What information was collected? Why was it useful?"],
    ["Norman Church", "Who was Lanfranc? How did William change the Church?"]
  ];
  const FACTORS = [
    ["Religion", "What did medieval people believe about Heaven, Hell and Purgatory?"],
    ["Wealth", "How did the Church become wealthy? What were tithes?"],
    ["Education", "How did the Church help educate people?"],
    ["Healthcare", "How did monasteries care for the sick and poor?"],
    ["Power", "Why were the Pope and other Church leaders powerful?"],
    ["Everyday life", "How did the Church influence people's lives from birth to death?"],
    ["Monasteries", "What did monks do during their daily lives?"]
  ];
  const MISTAKES = ["Medieval people did not believe in life after death.", "The Pope was the least powerful member of the Church.",
    "Monks spent all their time fighting in battles.", "A tithe was a payment made by the Church to peasants.",
    "Monasteries were only used for praying.", "William allowed all Anglo-Saxon bishops to remain in power."];
  const SOURCE_A = [["Observation", "Identify three things you can see in the source."], ["Inference", "What does the source suggest about medieval warfare?"],
    ["Own knowledge", "What do you know about the Battle of Hastings that supports the source?"], ["Provenance", "Who is believed to have commissioned the tapestry?"],
    ["Usefulness", "Why might the tapestry be useful to a historian?"], ["Limitation", "Why might it present events from a Norman perspective?"]];
  const SOURCE_B = [["Observation", "Describe three things you can see in the painting."], ["Inference", "What does the painting suggest about medieval religious beliefs?"],
    ["Own knowledge", "What do you know about medieval beliefs concerning Heaven and Hell?"], ["Purpose", "Why would the Church display a painting like this?"],
    ["Usefulness", "How does the painting help historians understand medieval society?"]];
  const QUIZ = [
    ["1056", "1066", "1086", "1096"], ["William", "Edward the Confessor", "Harold Godwinson", "Bishop Odo"],
    ["A pretend retreat", "A defensive wall", "A type of castle", "A religious ceremony"], ["Bailey", "Keep", "Moat", "Motte"],
    ["Knights", "The King", "Peasants", "Barons"], ["To build monasteries", "To invade Scotland", "To crush resistance", "To collect the Domesday Book"],
    ["1066", "1070", "1086", "1100"], ["Lanfranc", "Harald", "Edward", "Tostig"], ["A monk", "A priest", "A bishop", "The Pope"],
    ["A castle", "A payment to the Church", "A religious painting", "A monastery"],
    ["A monastery", "A place of eternal punishment", "A state of purification before Heaven", "A church tax"],
    ["Monasteries", "Castles", "Manor houses", "Palaces"], ["Organising invasions", "Electing kings", "Building Norman armies", "Caring for the sick"],
    ["To advertise markets", "To teach people about judgement and the afterlife", "To celebrate Norman castles", "To record taxes"],
    ["It only controlled monks", "It had no influence outside churches", "It influenced beliefs, wealth and everyday life", "It was controlled by peasants"]
  ];
  const quizQs = bk.questions.filter(q => /^Quiz \d+\./.test(q.stem));
  if (quizQs.length !== 15) throw new Error("worksheet: the quiz needs 15 questions");
  quizQs.forEach((q, i) => {
    if (!QUIZ[i].includes(q.answer) || QUIZ[i].length !== 4 || !q.choices.every(c => QUIZ[i].includes(c))) throw new Error(`worksheet: quiz ${i + 1} options differ from the bank`);
  });

  /* each line of the final check → which questions measure it (topic id, stem) */
  const inB = (re) => (tid, q) => tid === "booklet" && re.test(q.stem);
  const any = (...tests) => (tid, q) => tests.some(f => f(tid, q));
  const topicIs = (...ids) => tid => ids.includes(tid);
  const mc = re => (tid, q) => tid === "medieval-church" && re.test(q.stem);
  /* the spring/summer topics are not part of this assessment */
  const TERM_LATER = new Set(topics.filter(t => t.term).map(t => t.id));
  const FINAL = [
    ["The succession crisis of 1066", any(topicIs("succession"), inB(/^Succession crisis|King of England at the beginning|^Name three|“(succession|heir)”|definition: (succession|heir)$/))],
    ["The battles of 1066", any(topicIs("battles", "midpoint"), inB(/^Battles of 1066|Stamford Bridge|Harald Hardrada\?|Hastings take place/))],
    ["Why William won at Hastings", any(topicIs("hastings"), inB(/^Battle of Hastings:|Who won the Battle of Hastings|feigned retreat|shield wall|Hastings was important/))],
    ["Norman castles", any(topicIs("castles"), inB(/castle|motte|bailey|Method of control — Castles/i))],
    ["The feudal system", any(topicIs("feudal"), inB(/feudal|patronage/i))],
    ["The Harrying of the North", any(topicIs("harrying"), inB(/Harrying/))],
    ["The Domesday Book", any(topicIs("domesday"), inB(/Domesday/))],
    ["Norman changes to the Church", any(topicIs("norman-church"), inB(/Lanfranc|^Norman Church|Anglo-Saxon bishops|Changes to the Church|changed? the Church|archbishop/i))],
    ["Medieval religious beliefs", any(mc(/Heaven|Hell|Purgatory|Doom|judge|\{L\}/), inB(/Heaven|Hell|Purgatory|Doom|life after death|— Religion/))],
    ["The power of the Church", any(mc(/Pope|tithe|wealth|power|excommunicat|feared|educate|hierarchy|Rome/i), inB(/Pope|tithe|Wealth|Power|power|Everyday life|Education|feared|order, from most|Catholic Church/))],
    ["Life in a monastery", any(mc(/monk|monaster/i), inB(/monk|monaster|Healthcare|caring for the sick/i))],
    ["Analysing historical sources", any(topicIs("sources"), inB(/^Source [AB]/))],
    ["Writing detailed explanations", (tid, q) => !TERM_LATER.has(tid) && q.type === "explain" && q.marks >= 4]
  ];

  bk.worksheet = {
    title: "Year 7 History – Independent Revision Lesson: Norman England and the Medieval Church",
    intro: "Your mission is to demonstrate your knowledge of the Norman Conquest and the Medieval Church before your upcoming assessment. You must complete the revision challenges, testing both your historical knowledge and skills.",
    challenges: [
      { n: 1, title: "Memory master", tasks: [
        { text: "Answer the following questions from memory. Do not worry if you cannot remember every answer.", kind: "list", numbered: true,
          items: MEMORY.map(([stem, type]) => ({ id: byStem(stem, type) })),
          after: "Once you have finished, check your answers using your previous lessons." }] },
      { n: 2, title: "The Norman knowledge organiser", tasks: [
        { text: "Complete the following knowledge organiser. Try to include at least three important facts for each topic. Use your previous lessons or the recommended websites to help you.",
          kind: "table", head: ["Topic", "Questions to help you revise", "Your facts"],
          items: ORGANISER.map(([label, prompt]) => ({ label, prompt, id: byStem(`${label}: ${prompt}`) })) },
        { title: "Key word challenge", text: "Write a definition for each of the following words.", kind: "list",
          items: KEYWORDS.map(([w]) => ({ label: w, id: byStem(`Key word — write a definition: ${w}`) })) },
        { title: "Recommended revision websites", kind: "links", links: [
          { title: "BBC Bitesize – KS3 History", url: "https://www.bbc.co.uk/bitesize/subjects/zk26n39" },
          { title: "English Heritage – 1066 and the Norman Conquest", url: "https://www.english-heritage.org.uk/learn/histories/1066-and-the-norman-conquest/" },
          { title: "The National Archives – Education", url: "https://www.nationalarchives.gov.uk/education/" }] },
        { title: "Stretch and challenge", kind: "list", items: [{ id: byStem("Which method of control do you think was most effective for William? Explain your choice.") }] }] },
      { n: 3, title: "The Medieval Church", tasks: [
        { title: "Task A – The hierarchy of the Church", text: "Copy and complete the hierarchy of the Medieval Church by placing the following people in the correct order, from most powerful to least powerful.",
          kind: "levels", id: "hi-bk-hierarchy", roles: ["Priests", "Pope", "Bishops", "Archbishops"], answer: ["Pope", "Archbishops", "Bishops", "Priests"],
          explain: "The Pope leads the whole Church; archbishops (Canterbury and York in England) are above bishops; priests look after one parish." },
        { title: "Task B – Why was the Church so important?", text: "Complete the table below using your own knowledge and research.",
          images: ["doom", "monk"], kind: "table", head: ["Factor", "What do you need to find out?", "Your answer"],
          items: FACTORS.map(([label, prompt]) => ({ label, prompt, id: byStem(`Why was the Church important — ${label}: ${prompt}`) })) },
        { title: "Task C – Correct the historical mistakes", text: "Each statement contains a historical mistake. Rewrite it correctly.", kind: "list",
          items: MISTAKES.map(m => ({ label: m, id: byStem(`Rewrite this correctly: “${m}”`) })) },
        { title: "Stretch and challenge", kind: "list", items: [{ id: byStem("Why might medieval people have feared disobeying the Church?") }] }] },
      { n: 4, title: "Historical detective", tasks: [
        { text: "Historians use sources to investigate the past. Examine both sources below and answer the questions." },
        { title: "Source A – The Battle of Hastings", images: ["tapestry-battle"],
          text: "The Bayeux Tapestry, created in the years following the Norman Conquest. It is traditionally associated with Bishop Odo, William's half-brother.",
          kind: "table", head: ["Historical skill", "Question", "Your answer"],
          items: SOURCE_A.map(([label, prompt]) => ({ label, prompt, id: starts(`Source A (Bayeux Tapestry) — ${label}:`) })) },
        { title: "Source B – Medieval beliefs", images: ["coventry-doom"],
          text: "A medieval Doom painting depicting the Last Judgement. Paintings like these were displayed inside churches.",
          kind: "table", head: ["Historical skill", "Question", "Your answer"],
          items: SOURCE_B.map(([label, prompt]) => ({ label, prompt, id: starts(`Source B (Coventry Doom) — ${label}:`) })) },
        { title: "Sentence starters", kind: "info", head: ["Skill", "Sentence starter"], rows: [
          ["Observation", "In the source, I can see..."], ["Inference", "This suggests that..."], ["Own knowledge", "From my own knowledge, I know that..."],
          ["Provenance", "The source was created by..."], ["Purpose", "The source may have been created to..."],
          ["Usefulness", "This source is useful to a historian because..."], ["Limitation", "However, the source may be limited because..."]] }] },
      { n: 5, title: "Prepare for extended writing", tasks: [
        { text: "Your assessment will require you to do more than remember historical facts. You must also explain why events happened and why they were important." },
        { title: "Task A – Build an explanation", text: "Complete the following planning grid.", kind: "grid",
          head: ["Method of control", "What did William do?", "How did this help him control England?"],
          items: ["Castles", "Feudal system", "Harrying of the North", "Domesday Book", "Changes to the Church"].map(label => ({ label, id: starts(`Method of control — ${label}:`) })) },
        { title: "Extra practice (ours, not in the booklet): explain why it happened and why it was important", kind: "list", extra: true,
          items: bk.questions.filter(q => /^Explain why/.test(q.stem)).map(q => ({ id: q.id })) }] },
      { n: 6, title: "The final revision quiz", tasks: [
        { text: "Complete the following quiz without using your notes or the internet.", kind: "quiz",
          items: quizQs.map((q, i) => ({ id: q.id, stem: q.stem.replace(/^Quiz /, ""), options: QUIZ[i] })) }] }
    ],
    finalCheck: {
      title: "FINAL CHECK: Am I assessment ready?",
      text: "Rate your confidence in each of the following topics.",
      scale: [["red", "Need to revise"], ["amber", "Some understanding"], ["green", "Confident"]],
      topics: FINAL.map(([title]) => title),
      /* "your results": the questions (any topic) whose answers measure each line */
      measure: Object.fromEntries(FINAL.map(([title, test]) => {
        const ids = topics.flatMap(t => t.questions.filter(q => test(t.id, q)).map(q => q.id));
        /* Task A (the hierarchy levels) isn't a question: its 4 marks are kept under its own id */
        if (title === "The power of the Church") ids.push("hi-bk-hierarchy");
        if (ids.length < 5) throw new Error(`final check “${title}”: only ${ids.length} questions`);
        return [title, ids];
      }))
    }
  };
}

const bank = {
  subject: "history",
  label: "History",
  unit: "Year 7 — Norman England and the Medieval Church",
  source: "For the assessment on Norman England and the Medieval Church on Friday 11 December 2026 — it covers what is in the teacher's revision booklet. Built from the teacher's revision booklet (the core), the Battle of Hastings homework and Finn's history workbook (Sept–Dec 2026). The notes, questions and pictures are ours; the booklet's questions (Memory master, key words, Correct the mistakes, the source questions and the final quiz) are as printed; the artworks are photos of the originals (public domain, Coventry Doom photo CC BY-SA 2.0). Topics the workbook pages don't show yet (Harrying of the North, Domesday Book, William and the Church, the Medieval Church) are written from the booklet's questions.",
  topics
};
/* "Quiz N." only steers the build (sections, worksheet); the questions themselves don't show it —
   the quiz keeps its order through the worksheet and challenge 6 */
for (const t of topics) for (const q of t.questions) q.stem = q.stem.replace(/^Quiz \d+\.\s*/, "");
writeFileSync(OUT, JSON.stringify(bank, null, 1) + "\n");
console.log(`${topics.length} topics, ${topics.reduce((s, t) => s + t.questions.length, 0)} questions → ${OUT}`);
