<?php
/*
 * Teachers endpoint — the database is in teachdb.php. POST JSON:
 *   {op:"invite-info", invite}                     the invite page: whose link is it?
 *   {op:"accept", invite, password}                choose a password → signed in
 *   {op:"login", name, password}                   sign in on another device
 *   {op:"me"|"plans", teacher, token}              the teacher's own account and plans
 *   {op:"plan-get", teacher, token, id}            one of their plans (with the reply)
 *   {op:"plan-save", teacher, token, id?, plan, files?}   send a new plan / change one not yet being prepared
 *   {op:"plan-file", teacher, token, id, file}     a file of one of their plans
 *   {op:"password", teacher, token, old, password} change their password (other devices sign in again)
 *   {op:"admin-teachers"|"admin-invite"|"admin-reinvite"|"admin-off"|"admin-remove", password, …}
 *                                                  Grown-ups → Teachers (upload password)
 *   {op:"admin-plans"|"admin-plan"|"admin-update"|"admin-file"|"admin-delete", password, …}
 *                                                  Grown-ups → Curriculum plans (upload password)
 * Teachers never get anything about children from here. Guards: same-site
 * Origin, per-address hourly limits on the open ops, a lock after wrong
 * passwords (per account), small bodies except plan-save (files).
 */

declare(strict_types=1);

require __DIR__ . '/ratelimit.php';
require __DIR__ . '/kids.php';
require __DIR__ . '/ticketdb.php';                    // t_text, t_files, ticket_site_url (no messages are touched)
require __DIR__ . '/teachdb.php';

const TEACH_MAX_BODY = 16 * 1024 * 1024;
const TEACH_MAX_SMALL = 131072;

header('Content-Type: application/json; charset=utf-8');

function teach_error(int $status, string $code, string $message): void {
  http_response_code($status);
  echo json_encode(['ok' => false, 'error' => ['code' => $code, 'message' => $message]]);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') teach_error(405, 'bad_request', 'POST only');

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
  teach_error(403, 'forbidden', 'Wrong site');
}

$body = file_get_contents('php://input', false, null, 0, TEACH_MAX_BODY + 1);
if ($body === false || $body === '') teach_error(413, 'too_large', 'Nothing arrived — the files may be too large for the server');
if (strlen($body) > TEACH_MAX_BODY) teach_error(413, 'too_large', 'Too large — send fewer files at a time');
$req = json_decode($body, true);
if (!is_array($req)) teach_error(400, 'bad_request', 'Invalid JSON');
$op = (string) ($req['op'] ?? '');
if ($op !== 'plan-save' && strlen($body) > TEACH_MAX_SMALL) teach_error(413, 'too_large', 'Request too large');

$configPath = __DIR__ . '/config.php';
$config = is_file($configPath) ? (require $configPath) : [];

$OPEN = ['invite-info' => 60, 'accept' => 20, 'login' => 30];
$TEACHER = ['me', 'plans', 'plan-get', 'plan-save', 'plan-file', 'password'];
$ADMIN = ['admin-teachers' => fn($r) => teach_list(), 'admin-invite' => 'teach_invite', 'admin-reinvite' => 'teach_reinvite',
  'admin-off' => 'teach_set_off', 'admin-remove' => 'teach_remove', 'admin-plans' => 'teach_admin_plans',
  'admin-plan' => 'teach_admin_plan', 'admin-update' => 'teach_admin_update', 'admin-delete' => 'teach_admin_delete',
  'admin-file' => fn($r) => teach_file((int) ($r['id'] ?? 0), (int) ($r['file'] ?? 0))];

try {
  if (isset($OPEN[$op])) {
    if (!kids_rate_ok("teach-$op", $OPEN[$op])) teach_error(429, 'rate_limited', 'Too many tries from here — try again later');
    $data = $op === 'invite-info' ? teach_invite_info($req) : ($op === 'accept' ? teach_accept($req) : teach_login($req));
  } elseif (in_array($op, $TEACHER, true)) {
    if (!kids_rate_ok('teach-use', 600)) teach_error(429, 'rate_limited', 'Lots of requests from here — try again later');
    $t = teach_auth($req);
    if ($op === 'me') $data = teach_public($t) + ['subjectNames' => TEACH_SUBJECTS, 'years' => TEACH_YEARS];
    elseif ($op === 'plans') $data = teach_my_plans($t);
    elseif ($op === 'plan-get') $data = teach_plan_out(teach_own_plan($t, (int) ($req['id'] ?? 0)), false);
    elseif ($op === 'plan-file') $data = teach_file((int) teach_own_plan($t, (int) ($req['id'] ?? 0))['id'], (int) ($req['file'] ?? 0));
    elseif ($op === 'password') {
      if (!kids_rate_ok('teach-password', 10)) teach_error(429, 'rate_limited', 'Too many tries from here — try again later');
      $data = teach_change_password($t, $req);
    }
    else {
      if (!kids_rate_ok('teach-save', 40)) teach_error(429, 'rate_limited', 'Lots of plans from here this hour — try again later');
      $data = teach_plan_save($t, $req);
      teach_alert($config, "{$t['name']}: " . $data['title'], $data['id']);
    }
  } elseif (isset($ADMIN[$op])) {
    if (!$config) teach_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, $config);
    if ($denied !== null) teach_error($denied[0], $denied[1], $denied[2]);
    $data = $ADMIN[$op]($req);
  } else {
    teach_error(400, 'bad_request', 'Unknown operation');
  }
} catch (InvalidArgumentException $e) {
  teach_error(400, 'bad_request', $e->getMessage());
} catch (DomainException $e) {
  teach_error(401, 'signed_out', $e->getMessage());
} catch (LengthException $e) {
  teach_error(429, 'locked', $e->getMessage());
} catch (Throwable $e) {
  error_log('teach.php: ' . $e->getMessage());
  teach_error(500, 'server', $e instanceof RuntimeException ? $e->getMessage() : 'The server could not do that');
}
echo json_encode(['ok' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
