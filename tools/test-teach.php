<?php
/*
 * Checks the teachers database (api/teachdb.php) on a throwaway copy:
 *   php tools/test-teach.php
 * invites (once, run out, replaced), choosing a password, signing in and
 * the lock, tokens after a new link / turning off, plans (checks, files,
 * who may read and change them), and the parent's inbox.
 */

declare(strict_types=1);

$dir = sys_get_temp_dir() . '/studyden-teach-test-' . getmypid();
@mkdir($dir, 0755, true);
define('TEACH_DIR', $dir);
define('TICKETS_DIR', $dir);
require __DIR__ . '/../api/ratelimit.php';
require __DIR__ . '/../api/kids.php';
require __DIR__ . '/../api/ticketdb.php';
require __DIR__ . '/../api/teachdb.php';

$fails = 0;
function ok(bool $cond, string $what): void {
  global $fails;
  echo ($cond ? '  ✓ ' : '  ✗ ') . $what . "\n";
  if (!$cond) $fails++;
}
function refused(callable $f, string $what, string $class = InvalidArgumentException::class): void {
  try { $f(); ok(false, "$what (was accepted)"); } catch (Throwable $e) { ok($e instanceof $class, "$what → “{$e->getMessage()}”"); }
}

$plan = ['subject' => 'science', 'year' => 'Year 7', 'forms' => '7A, 7C', 'title' => 'Particles', 'starts' => '2027-01-05',
  'ends' => '2027-02-10', 'assessDate' => '2027-02-11', 'assessName' => 'Checkpoint 3', 'objectives' => "States of matter\nDiffusion",
  'keywords' => 'solid, liquid, gas', 'links' => "https://www.bbc.co.uk/bitesize/topics/z9r4jxs\n", 'permission' => true, 'noPupilData' => true];

echo "Invites\n";
$inv = teach_invite(['name' => '  Ms   Smith ', 'subjects' => ['science', 'nonsense', 'science'], 'note' => 'Year 7 science']);
$id = $inv['teacher']['id'];
ok(preg_match('/^t[a-z]{10}$/', $id) === 1 && $inv['teacher']['name'] === 'Ms Smith', 'an invite makes an account with a tidy name');
ok($inv['teacher']['subjects'] === ['science'], 'unknown and repeated subjects are dropped');
ok(preg_match('/^[a-f0-9]{48}$/', $inv['invite']) === 1 && $inv['teacher']['status'] === 'invited' && $inv['teacher']['invite'] === 'open', 'the link token is returned once, the account waits');
ok(!str_contains(json_encode(teach_list()), $inv['invite']), 'the list never shows the link token');
refused(fn() => teach_invite(['name' => 'ms smith', 'subjects' => ['maths']]), 'the same name twice (any case)');
refused(fn() => teach_invite(['name' => '<b>x</b>', 'subjects' => ['maths']]), 'a name with markup');
refused(fn() => teach_invite(['name' => 'Mr Jones', 'subjects' => []]), 'no subject');
ok(teach_invite_info(['invite' => $inv['invite']])['name'] === 'Ms Smith', 'the invite page knows whose link it is');
refused(fn() => teach_invite_info(['invite' => str_repeat('0', 48)]), 'a made-up link');
refused(fn() => teach_invite_info(['invite' => 'abc']), 'half a link');
refused(fn() => teach_login(['name' => 'Ms Smith', 'password' => 'whatever12']), 'signing in before choosing a password');

echo "Choosing a password\n";
refused(fn() => teach_accept(['invite' => $inv['invite'], 'password' => 'short']), 'a short password');
refused(fn() => teach_accept(['invite' => $inv['invite'], 'password' => 'ms smith  ']), 'the name as the password');
$acc = teach_accept(['invite' => $inv['invite'], 'password' => 'correct horse 1']);
ok($acc['id'] === $id && strlen($acc['token']) === 40, 'the link signs them in');
refused(fn() => teach_accept(['invite' => $inv['invite'], 'password' => 'another one 22']), 'the link works only once');
$me = teach_auth(['teacher' => $id, 'token' => $acc['token']]);
ok($me['id'] === $id, 'their token works');
refused(fn() => teach_auth(['teacher' => $id, 'token' => str_repeat('a', 40)]), 'a made-up token', DomainException::class);
refused(fn() => teach_auth(['teacher' => 'gabcdefgh', 'token' => $acc['token']]), 'a child\'s id', DomainException::class);

echo "Signing in\n";
$log = teach_login(['name' => 'ms smith', 'password' => 'correct horse 1']);
ok($log['token'] === $acc['token'], 'name (any case) + password on another device');
for ($i = 0; $i < SEC_MAX_FAILS; $i++) { try { teach_login(['name' => 'Ms Smith', 'password' => 'wrong wrong']); } catch (Throwable $e) {} }
refused(fn() => teach_login(['name' => 'Ms Smith', 'password' => 'correct horse 1']), 'five wrong passwords lock the account', LengthException::class);
refused(fn() => teach_login(['name' => 'Nobody Here', 'password' => 'correct horse 1']), 'an unknown name gives the same answer as a wrong password', DomainException::class);
teach_set_off(['id' => $id, 'off' => false]);                         // turning on again clears the lock
ok(teach_login(['name' => 'Ms Smith', 'password' => 'correct horse 1'])['id'] === $id, 'turning the account on again clears the lock');

echo "Plans\n";
$t = teach_auth(['teacher' => $id, 'token' => $acc['token']]);
$png = base64_encode("\x89PNG\r\n\x1a\n" . str_repeat('x', 100));
$p = teach_plan_save($t, ['plan' => $plan, 'files' => [['media_type' => 'image/png', 'data' => $png, 'name' => 'booklet p1.png']]]);
ok($p['id'] > 0 && $p['status'] === 'new' && count($p['files']) === 1 && $p['links'] === ['https://www.bbc.co.uk/bitesize/topics/z9r4jxs'], 'a plan with a file and a link is saved');
ok(!isset($p['note']) && !isset($p['events']), 'the teacher\'s copy has no private note or history');
refused(fn() => teach_plan_save($t, ['plan' => ['permission' => false] + $plan]), 'without permission to use the materials');
refused(fn() => teach_plan_save($t, ['plan' => ['noPupilData' => false] + $plan]), 'without confirming there are no pupil details');
refused(fn() => teach_plan_save($t, ['plan' => ['links' => 'http://example.com'] + $plan]), 'a link without https');
refused(fn() => teach_plan_save($t, ['plan' => ['links' => 'javascript:alert(1)'] + $plan]), 'a javascript: link');
refused(fn() => teach_plan_save($t, ['plan' => ['starts' => '2027-02-30'] + $plan]), 'a date that doesn\'t exist');
refused(fn() => teach_plan_save($t, ['plan' => ['ends' => '2026-01-01'] + $plan]), 'an end before the start');
refused(fn() => teach_plan_save($t, ['plan' => ['subject' => 'astrology'] + $plan]), 'an unknown subject');
refused(fn() => teach_plan_save($t, ['plan' => ['objectives' => '  '] + $plan]), 'no learning objectives');
refused(fn() => teach_plan_save($t, ['plan' => $plan, 'files' => [['media_type' => 'image/png', 'data' => base64_encode('<?php evil')]]]), 'a file that isn\'t a PNG');
$q = teach_db()->query('SELECT COUNT(*) FROM plans');
ok((int) $q->fetchColumn() === 1, 'refused plans leave nothing behind');

$p2 = teach_plan_save($t, ['id' => $p['id'], 'plan' => ['title' => 'Particles and diffusion'] + $plan,
  'files' => [['media_type' => 'image/png', 'data' => $png, 'name' => 'p2.png']]]);
ok($p2['id'] === $p['id'] && $p2['title'] === 'Particles and diffusion' && count($p2['files']) === 2, 'changing a plan keeps its files and adds new ones');
ok(teach_my_plans($t)['plans'][0]['title'] === 'Particles and diffusion', 'their list shows it');
ok(base64_decode(teach_file($p['id'], $p['files'][0]['id'])['data']) === base64_decode($png), 'a file comes back as sent');

$other = teach_invite(['name' => 'Herr Weber', 'subjects' => ['german']]);
$o = teach_accept(['invite' => $other['invite'], 'password' => 'guten tag 123']);
$ot = teach_auth(['teacher' => $o['id'], 'token' => $o['token']]);
refused(fn() => teach_own_plan($ot, $p['id']), 'another teacher can\'t read it');
refused(fn() => teach_plan_save($ot, ['id' => $p['id'], 'plan' => $plan]), 'another teacher can\'t change it');
ok(teach_my_plans($ot)['plans'] === [], 'another teacher\'s list is empty');

echo "The parent's inbox\n";
$list = teach_admin_plans([]);
ok(count($list['plans']) === 1 && $list['counts']['new'] === 1, 'the new plan is in the To do list');
$a = teach_admin_plan(['id' => $p['id']]);
ok($a['status'] === 'seen' && isset($a['events']) && $a['teacherId'] === $id, 'opening it marks it seen, with history');
$u = teach_admin_update(['id' => $p['id'], 'status' => 'preparing', 'reply' => 'Thank you — questions next week', 'note' => 'use science.json']);
ok($u['status'] === 'preparing' && $u['reply'] !== '' && $u['note'] === 'use science.json', 'status, reply and note are saved');
$seen = teach_own_plan($t, $p['id']);
ok($seen['reply'] === 'Thank you — questions next week' && !isset(teach_plan_out($seen, false)['note']), 'the teacher sees the reply, not the note');
refused(fn() => teach_plan_save($t, ['id' => $p['id'], 'plan' => $plan]), 'a plan being prepared can\'t be changed');
teach_admin_update(['id' => $p['id'], 'status' => 'needs-info']);
ok(teach_plan_save($t, ['id' => $p['id'], 'plan' => $plan])['status'] === 'new', 'after "needs info" the teacher can change it, and it is new again');
refused(fn() => teach_admin_update(['id' => $p['id'], 'status' => 'gone']), 'an unknown status');

echo "New links and turning off\n";
$re = teach_reinvite(['id' => $id]);
refused(fn() => teach_auth(['teacher' => $id, 'token' => $acc['token']]), 'a new link signs the teacher out', DomainException::class);
refused(fn() => teach_login(['name' => 'Ms Smith', 'password' => 'correct horse 1']), 'and the old password stops');
$acc2 = teach_accept(['invite' => $re['invite'], 'password' => 'battery staple 9']);
ok(teach_auth(['teacher' => $id, 'token' => $acc2['token']])['id'] === $id, 'the new link works');
teach_set_off(['id' => $id]);
refused(fn() => teach_auth(['teacher' => $id, 'token' => $acc2['token']]), 'turned off: signed out', DomainException::class);
refused(fn() => teach_login(['name' => 'Ms Smith', 'password' => 'battery staple 9']), 'turned off: can\'t sign in', DomainException::class);
teach_db()->prepare('UPDATE teachers SET invite_expires = 1 WHERE id = ?')->execute([$other['teacher']['id']]);
$late = teach_reinvite(['id' => $other['teacher']['id']]);
teach_db()->prepare('UPDATE teachers SET invite_expires = ? WHERE id = ?')->execute([time() - 1, $other['teacher']['id']]);
refused(fn() => teach_invite_info(['invite' => $late['invite']]), 'a link past 14 days');
teach_remove(['id' => $id]);
ok(teach_admin_plans(['status' => 'all'])['plans'][0]['teacher'] === 'Ms Smith', 'removing a teacher keeps their plans');
teach_admin_delete(['id' => $p['id']]);
ok(teach_admin_plans(['status' => 'all'])['plans'] === [] && !is_dir("$dir/plan-files/{$p['id']}"), 'deleting a plan removes its files');

exec('rm -rf ' . escapeshellarg($dir));
echo $fails ? "$fails FAILED\n" : "All teacher checks passed.\n";
exit($fails ? 1 : 0);
