<?php
/*
 * Learning model sync endpoint (the database is in learningdb.php). POST JSON:
 *   {op:"push", child, token, events:[…]}        a device's new events (≤ 500)
 *   {op:"pull", child, token, since}             that child's events after seq `since`
 *   {op:"admin-summary", password}               Grown-ups: events per child
 *   {op:"admin-export", password, child}         all of one child's events (JSON)
 *   {op:"admin-delete", password, child}         delete one child's learning history
 *   {op:"admin-correct", password, child, ref, earned, reason}   a grown-up's correction
 *   {op:"admin-void", password, child, ref, reason}              remove an event from all measures
 * A child's board token (kids.php) only ever reads and writes that child's events.
 * Guards: same-site Origin, 256 KB bodies, per-address hourly limits, strict event checks.
 */

declare(strict_types=1);

require __DIR__ . '/ratelimit.php';
require __DIR__ . '/kids.php';
require __DIR__ . '/learningdb.php';

const LEARN_MAX_BODY = 262144;

header('Content-Type: application/json; charset=utf-8');

function learn_error(int $status, string $code, string $message): void {
  http_response_code($status);
  echo json_encode(['ok' => false, 'error' => ['code' => $code, 'message' => $message]]);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') learn_error(405, 'bad_request', 'POST only');
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
  learn_error(403, 'forbidden', 'Wrong site');
}
$body = file_get_contents('php://input', false, null, 0, LEARN_MAX_BODY + 1);
if ($body === false || $body === '') learn_error(400, 'bad_request', 'Empty');
if (strlen($body) > LEARN_MAX_BODY) learn_error(413, 'too_large', 'Request too large');
$req = json_decode($body, true);
if (!is_array($req)) learn_error(400, 'bad_request', 'Invalid JSON');
$op = (string) ($req['op'] ?? '');

$configPath = __DIR__ . '/config.php';
$config = is_file($configPath) ? (require $configPath) : [];

try {
  if ($op === 'push' || $op === 'pull') {
    $child = (string) ($req['child'] ?? '');
    if (!kids_rate_ok("learn-$op", 900)) learn_error(429, 'rate_limited', 'Try again later');
    if (!kids_check_token($child, $req['token'] ?? null)) learn_error(401, 'signed_out', 'Sign in again on this device');
    /* family first: other children sync only once the grown-up allows it (config learning_sync_guests) */
    if (!isset(KIDS_FAMILY[$child]) && empty($config['learning_sync_guests'])) learn_error(403, 'not_yet', 'Kept on this device for now');
    if ($op === 'push') {
      $events = is_array($req['events'] ?? null) ? $req['events'] : [];
      if (count($events) > LEARN_MAX_EVENTS) learn_error(413, 'too_large', 'Too many events');
      $data = learn_push($child, $events, fn($c, $batch) => learn_child_guard($child, $c, $batch));
    } else {
      $data = learn_pull($child, max(0, (int) ($req['since'] ?? 0)));
    }
  } elseif (strncmp($op, 'admin-', 6) === 0) {
    if (!$config) learn_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, $config);
    if ($denied !== null) learn_error($denied[0], $denied[1], $denied[2]);
    $child = (string) ($req['child'] ?? '');
    if ($op !== 'admin-summary' && !preg_match('/^[a-z][a-z0-9]{1,20}$/', $child)) learn_error(400, 'bad_request', 'Which child?');
    if ($op === 'admin-summary') $data = learn_summary();
    elseif ($op === 'admin-export') $data = learn_export($child);
    elseif ($op === 'admin-delete') $data = learn_delete($child);
    elseif ($op === 'admin-correct' || $op === 'admin-void') {
      $ts = (int) round(microtime(true) * 1000);
      $e = ['id' => 'srv.' . bin2hex(random_bytes(8)), 'v' => 1, 'kind' => $op === 'admin-void' ? 'void' : 'correction', 'child' => $child,
        'ts' => $ts, 'day' => (new DateTime('now', new DateTimeZone('Europe/London')))->format('Y-m-d'),
        'ref' => (string) ($req['ref'] ?? ''), 'earned' => (int) ($req['earned'] ?? 0), 'reason' => (string) ($req['reason'] ?? '')];
      $data = learn_push($child, [$e]);
      if (!$data['accepted']) learn_error(400, 'bad_request', 'Not a valid correction');
    } else learn_error(400, 'bad_request', 'Unknown operation');
  } else {
    learn_error(400, 'bad_request', 'Unknown operation');
  }
} catch (RuntimeException $e) {
  learn_error(400, 'bad_request', $e->getMessage());
} catch (Throwable $e) {
  error_log('learning.php: ' . $e->getMessage());
  learn_error(500, 'server', 'Something went wrong on the server');
}

echo json_encode(['ok' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
