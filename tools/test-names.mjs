/* Children's names: js/core/names.js and api/names.php give the same answer. node tools/test-names.mjs */
import { execFileSync } from "node:child_process";
import { checkName } from "../js/core/names.js";
const cases = [
  ["Sam", "Sam"], ["sam brown", "Sam Brown"], ["SAM B", "Sam B"], ["  Zoë   Smith ", "Zoë Smith"], ["o'neil", "O'Neil"],
  ["Mary-Jane O'Brien", "Mary-Jane O'Brien"], ["Shital", "Shital"], ["Hugo Draper", "Hugo Draper"], ["Nazir Butt", "Nazir Butt"],
  ["Dickens", "Dickens"], ["Isis", "Isis"], ["Willy", "Willy"], ["Phoenix", "Phoenix"], ["Sussex", "Sussex"], ["Diego", "Diego"],
  ["Sam the best", null], ["Sam B the third", null], ["Sam123", null], ["", null], ["Saaam", null], ["B", null], ["B Smith", null],
  ["Fluffy McFluffington Junior", null], ["Abcdefghijklmnop", null], ["Bullshit", null], ["Poo Head", null], ["Mr Poop", null],
  ["Fartface", null], ["Big Dick", null], ["Shitty", null], ["Killer", "Killer"], ["Kill Bill", null], ["Sam_", null], ["Sam ;)", null],
  ["Hitlerfan", null], ["Ana-Lú", "Ana-Lú"]
];
const php = JSON.parse(execFileSync("php", ["-r", `require "api/names.php"; $o = []; foreach (json_decode(stream_get_contents(STDIN), true) as $n) $o[] = kids_check_name($n); echo json_encode($o);`],
  { input: JSON.stringify(cases.map(c => c[0])), cwd: new URL("..", import.meta.url).pathname }).toString());
let fail = 0;
cases.forEach(([inp, want], i) => {
  const js = checkName(inp), p = php[i];
  const got = js.name || null;
  if (got !== want) { fail++; console.log(`✗ "${inp}": got ${got ?? js.error}, want ${want}`); }
  if ((p.name || null) !== got || (p.error || null) !== (js.error || null)) { fail++; console.log(`✗ "${inp}": PHP ${JSON.stringify(p)} vs JS ${JSON.stringify(js)}`); }
});
console.log(fail ? `${fail} failed` : `All ${cases.length} names agree.`);
process.exit(fail ? 1 : 0);
