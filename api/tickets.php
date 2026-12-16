<?php
/*
 * Messages endpoint (feedback, ideas, problems, school sheets, flagged
 * and overruled questions) — the database is in ticketdb.php. POST JSON:
 *   {op:"submit", kind, child, name, year, token?, title, message, area, route,
 *    bank?, qid?, reason?, answer?, snapshot?, files?}      a child, no key
 *   {op:"mine", tickets:[{id, key}]}                        a device's own sends
 *   {op:"limits"}                                           upload size limits
 *   {op:"admin-list", password, status?, kind?}             Grown-ups → Messages
 *   {op:"admin-get"|"admin-delete", password, id}
 *   {op:"admin-file", password, id, file}
 *   {op:"admin-update", password, id, status?, reply?, note?}
 *   {op:"admin-export", password}
 * Guards for the open ops: same-site Origin, per-address hourly limits
 * (overrules have a higher one, sheets a lower one), a daily cap on new
 * tickets and a size cap on stored sheets. Admin ops use the upload
 * password (same lockout and alerts as uploads).
 */

declare(strict_types=1);

require __DIR__ . '/ratelimit.php';
require __DIR__ . '/kids.php';
require __DIR__ . '/ticketdb.php';

const TICKETS_MAX_BODY = 16 * 1024 * 1024;               // sheets: up to 8 shrunk photos
const TICKETS_MAX_SMALL = 131072;                        // everything else

header('Content-Type: application/json; charset=utf-8');

function tickets_error(int $status, string $code, string $message): void {
  http_response_code($status);
  echo json_encode(['ok' => false, 'error' => ['code' => $code, 'message' => $message]]);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') tickets_error(405, 'bad_request', 'POST only');

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
  tickets_error(403, 'forbidden', 'Wrong site');
}

$body = file_get_contents('php://input', false, null, 0, TICKETS_MAX_BODY + 1);
if ($body === false || $body === '') tickets_error(413, 'too_large', 'Nothing arrived — the files may be too large for the server');
if (strlen($body) > TICKETS_MAX_BODY) tickets_error(413, 'too_large', 'Too large — send fewer photos at a time');
$req = json_decode($body, true);
if (!is_array($req)) tickets_error(400, 'bad_request', 'Invalid JSON');
$op = (string) ($req['op'] ?? '');
if ($op !== 'submit' && strlen($body) > TICKETS_MAX_SMALL) tickets_error(413, 'too_large', 'Request too large');
if ($op === 'submit' && ($req['kind'] ?? '') !== 'sheet' && strlen($body) > TICKETS_MAX_SMALL) tickets_error(413, 'too_large', 'Request too large');

$configPath = __DIR__ . '/config.php';
$config = is_file($configPath) ? (require $configPath) : [];

try {
  if ($op === 'submit') {
    $kind = (string) ($req['kind'] ?? '');
    if (!in_array($kind, TICKET_KINDS, true)) tickets_error(400, 'bad_request', 'Unknown kind');
    $limit = $kind === 'overrule' ? 200 : ($kind === 'sheet' ? 15 : 60);
    if (!kids_rate_ok("ticket-$kind", $limit)) tickets_error(429, 'rate_limited', 'Lots of messages from here this hour — try again later');
    $data = ticket_submit($req);
    if (!$data['joined'] && $kind !== 'overrule') ticket_alert($config, $kind, t_text($req['title'] ?? '', 160), (int) $data['id']);
  } elseif ($op === 'limits') {
    /* how much one upload may be (the browser shrinks photos to fit) */
    $data = ['postMax' => (string) ini_get('post_max_size'), 'maxBody' => TICKETS_MAX_BODY, 'maxFiles' => TICKET_MAX_FILES];
  } elseif ($op === 'mine') {
    if (!kids_rate_ok('ticket-mine', 240)) tickets_error(429, 'rate_limited', 'Try again later');
    $data = ticket_mine($req);
  } elseif (strncmp($op, 'admin-', 6) === 0) {
    if (!$config) tickets_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, $config);
    if ($denied !== null) tickets_error($denied[0], $denied[1], $denied[2]);
    $admin = ['admin-list' => 'ticket_list', 'admin-get' => 'ticket_get', 'admin-file' => 'ticket_file',
      'admin-update' => 'ticket_update', 'admin-delete' => 'ticket_delete', 'admin-export' => 'ticket_export'];
    if (!isset($admin[$op])) tickets_error(400, 'bad_request', 'Unknown operation');
    $data = $admin[$op]($req);
  } else {
    tickets_error(400, 'bad_request', 'Unknown operation');
  }
} catch (InvalidArgumentException $e) {
  tickets_error(400, 'bad_request', $e->getMessage());
} catch (Throwable $e) {
  tickets_error(500, 'server', $e instanceof RuntimeException ? $e->getMessage() : 'The server could not save that');
}
echo json_encode(['ok' => true, 'data' => $data], JSON_UNESCAPED_UNICODE);
