<?php
/*
 * Checks the messages database (api/ticketdb.php) on a throwaway copy:
 *   php tools/test-tickets.php
 * submit (every kind), joining open flags/overrules, a child reading their
 * own sends, the grown-up's list/get/update/file/delete/export, and the
 * checks that refuse bad input.
 */

declare(strict_types=1);

$dir = sys_get_temp_dir() . '/studyden-tickets-test-' . getmypid();
define('TICKETS_DIR', $dir);
require __DIR__ . '/../api/ratelimit.php';
require __DIR__ . '/../api/kids.php';
require __DIR__ . '/../api/ticketdb.php';

$fails = 0;
function ok(bool $cond, string $what): void {
  global $fails;
  echo ($cond ? '  ✓ ' : '  ✗ ') . $what . "\n";
  if (!$cond) $fails++;
}
function refused(callable $f, string $what): void {
  try { $f(); ok(false, "$what (was accepted)"); } catch (InvalidArgumentException $e) { ok(true, "$what → “{$e->getMessage()}”"); }
}

$snap = ['where' => 'Science revision', 'prompt' => 'Which bone is {L}?', 'correct' => 'Femur', 'accept' => ['thigh bone'], 'svg' => '<svg></svg>', 'bad key!' => 'x'];

echo "Submitting\n";
$a = ticket_submit(['kind' => 'flag', 'child' => 'finn', 'name' => 'Finn', 'year' => 'Year 7', 'bank' => 'science', 'qid' => 'sk-01', 'reason' => 'drawing', 'message' => 'The arrow points at the knee', 'snapshot' => $snap, 'title' => 'Drawing wrong']);
ok($a['id'] > 0 && !$a['joined'] && preg_match('/^[a-f0-9]{24}$/', $a['key']) === 1, 'a flag makes a ticket and returns a key');
$b = ticket_submit(['kind' => 'flag', 'child' => 'gabcdefgh', 'name' => 'Sam', 'year' => 'Year 7', 'bank' => 'science', 'qid' => 'sk-01', 'reason' => 'drawing']);
ok($b['joined'] && $b['id'] === $a['id'], 'the same flag from another child joins it');
$c = ticket_submit(['kind' => 'flag', 'child' => 'finn', 'bank' => 'science', 'qid' => 'sk-01', 'reason' => 'answer']);
ok(!$c['joined'], 'another reason is its own ticket');
$o1 = ticket_submit(['kind' => 'overrule', 'child' => 'finn', 'bank' => 'de', 'qid' => 'de-k1-s1-hallo', 'answer' => 'Hello ']);
$o2 = ticket_submit(['kind' => 'overrule', 'child' => 'finn', 'bank' => 'de', 'qid' => 'de-k1-s1-hallo', 'answer' => 'hello']);
ok($o2['joined'] && $o2['id'] === $o1['id'], '“I was right” with the same answer joins (case and spaces ignored)');
$o3 = ticket_submit(['kind' => 'overrule', 'child' => 'finn', 'bank' => 'de', 'qid' => 'de-k1-s1-hallo', 'answer' => 'hi']);
ok(!$o3['joined'], 'a different answer is its own ticket');
$idea = ticket_submit(['kind' => 'idea', 'child' => 'oskar', 'name' => 'Oskar', 'message' => 'A dinosaur game please']);
$png = base64_encode("\x89PNG\r\n\x1a\n" . str_repeat('x', 100));
$sheet = ticket_submit(['kind' => 'sheet', 'child' => 'finn', 'area' => 'french', 'title' => 'French: Module 2', 'files' => [['media_type' => 'image/png', 'data' => $png, 'name' => 'p1.png']]]);
ok($sheet['id'] > 0, 'a sheet with a photo is saved');

echo "Refusing bad input\n";
refused(fn() => ticket_submit(['kind' => 'spam']), 'unknown kind');
refused(fn() => ticket_submit(['kind' => 'idea', 'message' => '  ']), 'empty idea');
refused(fn() => ticket_submit(['kind' => 'flag', 'reason' => 'drawing']), 'flag without a question');
refused(fn() => ticket_submit(['kind' => 'sheet', 'files' => [['media_type' => 'image/png', 'data' => base64_encode('<?php evil')]]]), 'a file that isn\'t a PNG');
refused(fn() => ticket_submit(['kind' => 'sheet', 'files' => [['media_type' => 'text/html', 'data' => base64_encode('<b>')]]]), 'a file type that isn\'t allowed');
$bad = ticket_submit(['kind' => 'feedback', 'child' => '../../etc', 'name' => '<script>', 'message' => "hi\x07", 'bank' => 'a b', 'qid' => '<x>']);
$t = ticket_get(['id' => $bad['id']]);
ok($t['reports'][0]['child'] === '' && $t['reports'][0]['name'] === '' && $t['reports'][0]['message'] === 'hi' && $t['bank'] === '' && $t['qid'] === '', 'odd ids, names and control characters are dropped');

echo "A child's own messages\n";
$mine = ticket_mine(['tickets' => [['id' => $a['id'], 'key' => $a['key']], ['id' => $a['id'], 'key' => str_repeat('0', 24)], ['id' => $idea['id'], 'key' => $idea['key']]]]);
ok(count($mine['tickets']) === 2, 'only sends with the right key are shown');
ok($mine['tickets'][0]['status'] === 'new' && $mine['tickets'][0]['reporters'] === 2, 'status and how many sent it');

echo "The grown-up's side\n";
$list = ticket_list(['status' => 'open']);
ok(count($list['tickets']) === 7, 'To do lists every open ticket (' . count($list['tickets']) . ')');
ok(count(ticket_list(['status' => 'open', 'kind' => 'overrule'])['tickets']) === 2, 'filter by kind');
$first = array_values(array_filter($list['tickets'], fn($x) => (int) $x['id'] === $a['id']))[0];
ok($first['names'] === 'Finn,Sam' || $first['names'] === 'Sam,Finn', 'names of everyone who sent it');
$t = ticket_get(['id' => $a['id']]);
ok(count($t['reports']) === 2 && $t['snapshot']['correct'] === 'Femur' && !isset($t['snapshot']['bad key!']), 'details: reports + cleaned snapshot');
ok(count($t['related']) === 1 && (int) $t['related'][0]['id'] === $c['id'], 'other tickets about the same question');
$u = ticket_update(['id' => $a['id'], 'status' => 'done', 'reply' => 'Fixed — thanks!', 'note' => 'redrew knee']);
ok($u['status'] === 'done' && $u['closed'] !== null && $u['reply'] === 'Fixed — thanks!', 'status, reply and note saved');
ok(count($u['events']) === 5, 'history: created, joined, status, reply, note');
refused(fn() => ticket_update(['id' => $a['id'], 'status' => 'gone']), 'unknown status');
$mine = ticket_mine(['tickets' => [['id' => $a['id'], 'key' => $a['key']]]]);
ok($mine['tickets'][0]['reply'] === 'Fixed — thanks!', 'the child sees the reply');
$again = ticket_submit(['kind' => 'flag', 'child' => 'finn', 'bank' => 'science', 'qid' => 'sk-01', 'reason' => 'drawing']);
ok(!$again['joined'], 'a closed ticket isn\'t joined — a new flag starts a new one');
$st = ticket_get(['id' => $sheet['id']]);
$f = ticket_file(['id' => $sheet['id'], 'file' => $st['files'][0]['id']]);
ok($f['media_type'] === 'image/png' && $f['data'] === $png, 'the sheet\'s photo comes back as sent');
refused(fn() => ticket_file(['id' => $a['id'], 'file' => $st['files'][0]['id']]), 'a file asked for under another ticket');
$path = TICKETS_DIR . '/' . tdb()->query('SELECT path FROM files')->fetchColumn();
ticket_delete(['id' => $sheet['id']]);
ok(!is_file($path) && count(tdb()->query('SELECT * FROM files')->fetchAll()) === 0, 'deleting removes the files too');
$ex = ticket_export();
ok(count($ex['tickets']) === 7 && isset($ex['tickets'][0]['reports']), 'export has every ticket with its reports');

exec('rm -rf ' . escapeshellarg($dir));
echo $fails ? "\n$fails FAILED\n" : "\nAll passed.\n";
exit($fails ? 1 : 0);
