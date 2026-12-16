<?php
/*
 * Checks the learning-model sync database (api/learningdb.php) on a throwaway copy:
 *   php tools/test-learning.php
 * push (clean, duplicate, bad, another child's), pull pages, corrections, export, delete, backups.
 */

declare(strict_types=1);

$dir = sys_get_temp_dir() . '/studyden-learning-test-' . getmypid();
define('LEARN_DIR', $dir);
require __DIR__ . '/../api/ratelimit.php';
require __DIR__ . '/../api/learningdb.php';

$fails = 0;
function ok(bool $cond, string $what): void {
  global $fails;
  echo ($cond ? '  ✓ ' : '  ✗ ') . $what . "\n";
  if (!$cond) $fails++;
}
$now = time() * 1000;
$day = gmdate('Y-m-d');
function ev(string $id, string $child, array $more = []): array {
  global $now, $day;
  return array_merge(['id' => $id, 'v' => 1, 'kind' => 'answer', 'child' => $child, 'ts' => $now, 'day' => $day, 'q' => 'sci-q1', 'sub' => 'science',
    'act' => 'practise', 'run' => 'a-1', 'ev' => 'typed', 'earned' => 1, 'of' => 1, 'mark' => 'auto', 'ver' => 'verified', 'help' => [], 'src' => 'live', 'conf' => 'firm'], $more);
}

echo "Push\n";
$r = learn_push('finn', [ev('dev1.1', 'finn'), ev('dev1.2', 'finn', ['q' => 'sci-q2', 'earned' => 0, 'help' => ['retry', 'bogus']])]);
ok(count($r['accepted']) === 2 && $r['rejected'] === 0, 'two clean events stored');
$r2 = learn_push('finn', [ev('dev1.1', 'finn')]);
ok($r2['accepted'] === ['dev1.1'] && $r2['seq'] === $r['seq'], 'the same id again: acknowledged, not stored twice');
$r3 = learn_push('finn', [ev('dev1.3', 'oskar'), ev('bad id!', 'finn'), ev('dev1.4', 'finn', ['ts' => $now + 5 * 86400000]), ev('dev1.5', 'finn', ['q' => '<script>']), ev('dev1.6', 'finn', ['day' => 'today'])]);
ok($r3['accepted'] === [] && $r3['rejected'] === 5, "another child's event, a bad id, a future time, markup and a bad day are all refused");
$r4 = learn_push('finn', [ev('dev1.7', 'finn', ['typed' => 'my secret answer', 'name' => 'Finn', 'earned' => 999])]);
$p = learn_pull('finn', $r['seq']);
ok(count($p['events']) === 1 && !isset($p['events'][0]['typed']) && !isset($p['events'][0]['name']), 'unknown fields (typed text, names) are never stored');
ok($p['events'][0]['earned'] === 1, 'earned marks are capped at the marks available');
$all = learn_pull('finn', 0)['events'];
ok(count($all) === 3 && $all[1]['help'] === ['retry'], 'help keeps only known flags');
try { learn_push('finn', array_fill(0, 501, ev('x.1', 'finn'))); ok(false, 'more than 500 refused'); } catch (RuntimeException $e) { ok(true, 'more than 500 in one push refused'); }

echo "Pull\n";
for ($i = 10; $i < 30; $i++) learn_push('oskar', [ev("dev2.$i", 'oskar', ['q' => "s:$i"])]);
$a = learn_pull('oskar', 0, 8);
ok(count($a['events']) === 8 && $a['more'] === true, 'a page of 8, more to come');
$b = learn_pull('oskar', $a['seq'], 50);
ok(count($b['events']) === 12 && $b['more'] === false, 'the rest');
ok(array_reduce(learn_pull('oskar', 0, 100)['events'], fn($c, $e) => $c && $e['child'] === 'oskar', true), "a child's pull never has another child's events");

echo "Corrections\n";
$c = learn_push('finn', [['id' => 'srv.1', 'kind' => 'correction', 'child' => 'finn', 'ts' => $now, 'day' => $day, 'ref' => 'dev1.2', 'earned' => 1, 'reason' => 'overrule-approved', 'ticket' => 7]]);
ok($c['accepted'] === ['srv.1'], 'a correction is stored');
$last = learn_pull('finn', 0)['events'];
$last = end($last);
ok($last['kind'] === 'correction' && $last['ref'] === 'dev1.2' && $last['ver'] === 'verified' && $last['by'] === 'parent', 'as a verified grown-up correction');
ok(learn_push('finn', [['id' => 'srv.2', 'kind' => 'void', 'child' => 'finn', 'ts' => $now, 'day' => $day]])['rejected'] === 1, 'a void without a reference is refused');

echo "Child pushes (guard)\n";
define('TICKETS_DIR', $dir);
require __DIR__ . '/../api/ticketdb.php';
$db = tdb();
$mk = function (string $status, string $child, string $qid = 'sci-q9') use ($db) {
  $db->prepare("INSERT INTO tickets (kind, status, title, qid, created, updated) VALUES ('overrule', ?, 't', ?, '', '')")->execute([$status, $qid]);
  $id = (int) $db->lastInsertId();
  $db->prepare("INSERT INTO reports (ticket_id, child, created, key_hash) VALUES (?, ?, '', '')")->execute([$id, $child]);
  return $id;
};
$g = fn($c) => learn_child_guard('finn', $c, []);
$pend = ev('p.1', 'finn', ['q' => 'sci-q9', 'earned' => 0, 'ver' => 'pending']);
learn_push('finn', [$pend]);
$corr = fn($id, $ticket, $earned, $ref = 'p.1') => ['id' => $id, 'kind' => 'correction', 'child' => 'finn', 'ts' => $now, 'day' => $day, 'ref' => $ref, 'earned' => $earned, 'reason' => 'overrule-approved', 'ticket' => $ticket];
$tNew = $mk('new', 'finn'); $tOk = $mk('approved', 'finn'); $tNo = $mk('declined', 'finn'); $tOther = $mk('approved', 'oskar');
$tOk2 = $mk('approved', 'finn', 'sci-q8'); $tOk3 = $mk('approved', 'finn', 'sci-q7');
$r = learn_push('finn', [$corr('g.1', 0, 1)], $g);
ok($r['accepted'] === [] && $r['refused'][0]['why'] === 'no ticket', 'a correction without a ticket is refused');
ok(learn_push('finn', [$corr('g.2', $tNew, 1)], $g)['refused'][0]['why'] === 'not approved', 'a correction for a ticket not yet decided is refused');
ok(learn_push('finn', [$corr('g.3', $tOther, 1)], $g)['refused'][0]['why'] === 'no ticket', "another child's approved ticket is refused");
ok(learn_push('finn', [$corr('g.4', $tOk, 1, 'dev1.1')], $g)['refused'][0]['why'] === 'not pending', 'a correction of an answer that was not pending is refused');
ok(learn_push('finn', [$corr('g.5', $tOk, 5)], $g)['refused'][0]['why'] === 'too many marks', 'more marks than the answer had is refused');
ok(learn_push('finn', [$corr('g.6', $tOk, 1)], $g)['accepted'] === ['g.6'], 'an approved ticket: the correction is stored');
ok(learn_push('finn', [$corr('g.6b', $tOk, 1)], $g)['refused'][0]['why'] === 'already used', 'a ticket gives one correction only');
ok(learn_push('finn', [$corr('g.7', $tNo, 1)], $g)['refused'][0]['why'] === 'not approved', 'a declined ticket cannot give marks');
ok(learn_push('finn', [$corr('g.8', $tNo, 0)], $g)['accepted'] === ['g.8'], 'a declined ticket: the zero correction is stored');
$pendQ = ev('p.4', 'finn', ['q' => 'sci-q7', 'earned' => 0, 'ver' => 'pending']);
learn_push('finn', [$pendQ]);
ok(learn_push('finn', [$corr('g.7b', $tOk2, 1, 'p.4')], $g)['refused'][0]['why'] === 'other question', "a ticket about another question can't correct this answer");
$void = ['id' => 'g.9', 'kind' => 'void', 'child' => 'finn', 'ts' => $now, 'day' => $day, 'ref' => 'dev1.1'];
ok(learn_push('finn', [$void], $g)['refused'][0]['why'] === 'grown-ups only', 'a void from a child is refused');
$pend2 = ev('p.2', 'finn', ['q' => 'sci-q8', 'earned' => 0, 'ver' => 'pending']);
ok(count(learn_push('finn', [$pend2, $corr('g.10', $tOk2, 1, 'p.2')], $g)['accepted']) === 2, 'an answer and its correction in the same push');
ok(learn_push('finn', [ev('p.3', 'finn')], $g)['accepted'] === ['p.3'], 'answers still go through');
foreach (['g.6', 'g.8', 'p.1', 'p.2', 'p.3', 'p.4', 'g.10'] as $x) learn_db()->prepare('DELETE FROM events WHERE id = ?')->execute([$x]);

echo "Grown-ups\n";
$s = learn_summary()['children'];
ok(count($s) === 2 && $s[0]['child'] === 'finn' && $s[0]['events'] === 4, 'summary per child');
ok(count(learn_export('oskar')['events']) === 20, 'export one child');
ok(learn_delete('oskar')['deleted'] === 20 && learn_pull('oskar', 0)['events'] === [], 'delete one child');
ok(count(learn_pull('finn', 0)['events']) === 4, "the other child's history is untouched");
ok(count(glob("$dir/backups/learning-*.sqlite")) === 1, 'a daily backup was made');

foreach (glob("$dir/backups/*") as $f) unlink($f);
@rmdir("$dir/backups");
foreach (glob("$dir/*") as $f) unlink($f);
@rmdir($dir);
echo $fails ? "\n$fails failed\n" : "\nAll passed.\n";
exit($fails ? 1 : 0);
