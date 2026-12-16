<?php
/*
 * Usage monitor endpoint — no shared key, so every device that opens
 * the site is counted without setup. POST JSON:
 *   {op:"log", records:[…]}             from the app (core/activity.js)
 *   {op:"report", password, days}       Grown-ups → Activity (upload password)
 *   {op:"grown-ups", password}          the Grown-ups area (upload password)
 *   {op:"science-order", password, order:[{idea, status}]}
 *                                       Grown-ups → Science order → data/uploads/science-order.json
 *   {op:"classes", password, classes?:[{id, school, name, members}]}   save, or (no classes) read with schools
 *                                       Grown-ups → Classes → data/uploads/classes.json
 *   {op:"family", child, pin}           start screen: Finn/Oskar on a new device (→ board token)
 *   {op:"kid-join", name, year, pin, wantId?}   a new child's account (kids.php)
 *   {op:"kid-login", name|id, pin}      the same child on another device
 *   {op:"kid-passcode", id, pin, newPin} a child changes their own passcode (signs out their other devices)
 *   {op:"my-class", child, token}        that child's own form(s) and school, for their profile (+ setup options)
 *   {op:"kid-profile", child, token, school, form}   a child's own setup (from the list; locked once approved)
 *   {op:"join-info"}                     is a school code needed to join?
 *   {op:"kid-approve", password, ids[], approved}    show on the League (+ into their form's class)
 *   {op:"join-code", password, code?|action:"new"}   the school join code
 *   {op:"board", child, token}          the leaderboard of that child's year
 *   {op:"kid-list"|"kid-reset"|"kid-remove"|"kid-rename", password, id?, pin?, name?}
 *   {op:"kid-remove-all", password, confirm:"remove all"}   every kids' account (backup in state/backups/ first)   Grown-ups → Kids' accounts
 *   {op:"family-signout", password, id}  Finn/Oskar: old tokens stop working (PIN again on every device)
 * Guards for the open "log": same-site Origin only, small bodies, a
 * per-address hourly limit, strict record checks (activity.php) and a
 * monthly size cap. Addresses are used for the limit only, never stored
 * with the activity. Wrong report passwords count towards the same
 * lockout and alerts as the word-list uploads.
 */

declare(strict_types=1);

require __DIR__ . '/ratelimit.php';
require __DIR__ . '/activity.php';
require __DIR__ . '/kids.php';

const TRACK_MAX_BODY = 65536;
const TRACK_PER_HOUR = 300;                       // log posts per address
const TRACK_RATE_FILE = STATE_DIR . '/track-rate.json';

header('Content-Type: application/json; charset=utf-8');

function track_error(int $status, string $code, string $message): void {
  http_response_code($status);
  echo json_encode(['ok' => false, 'error' => ['code' => $code, 'message' => $message]]);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') track_error(405, 'bad_request', 'POST only');

/* Only pages from this site may post (browsers always send Origin on POST). */
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
  track_error(403, 'forbidden', 'Wrong site');
}

$body = file_get_contents('php://input', false, null, 0, TRACK_MAX_BODY + 1);
if ($body === false || strlen($body) > TRACK_MAX_BODY) track_error(413, 'bad_request', 'Request too large');
$req = json_decode($body, true);
if (!is_array($req)) track_error(400, 'bad_request', 'Invalid JSON');

/* true while this address is under the hourly limit (and counts the request). */
function track_allow(): bool {
  if (!is_dir(STATE_DIR)) @mkdir(STATE_DIR, 0755, true);
  $fh = @fopen(TRACK_RATE_FILE, 'c+');
  if ($fh === false) return true;
  try {
    flock($fh, LOCK_EX);
    $d = json_decode(stream_get_contents($fh) ?: 'null', true);
    if (!is_array($d)) $d = [];
    $hour = intdiv(time(), 3600);
    if (($d['hour'] ?? 0) !== $hour) $d = ['hour' => $hour, 'n' => []];
    $key = hash('sha256', sec_client_ip());
    $d['n'][$key] = ($d['n'][$key] ?? 0) + 1;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($d));
    return $d['n'][$key] <= TRACK_PER_HOUR;
  } finally {
    flock($fh, LOCK_UN);
    fclose($fh);
  }
}

/* The schools (server-side only: a school next to a child's id would say where they go). A plain list = the only
   class names allowed; ['years', 'names'] = "Year N <name>" with any name (the known ones are offered). */
const SCHOOLS = [
  /* forms: year + letter (A C E M N P S T; A C E M = X side, N P S T = Y side), sixth form L6 / U6 */
  'Anglo European School' => ['7A', '7C', '7E', '7M', '7N', '7P', '7S', '7T', '8A', '8C', '8E', '8M', '8N', '8P', '8S', '8T',
    '9A', '9C', '9E', '9M', '9N', '9P', '9S', '9T', '10A', '10C', '10E', '10M', '10N', '10P', '10S', '10T',
    '11A', '11C', '11E', '11M', '11N', '11P', '11S', '11T', 'L6', 'U6'],
  /* classes named after London landmarks and institutions, "Year N Name" (Years 1–6; Reception isn't on the site).
     Known so far: Year 1 Globe. Other names are typed in (and offered next time once added here). */
  'Willow Brook Primary' => ['years' => [1, 2, 3, 4, 5, 6], 'names' => ['Globe']],
];
/* Year 7 language links at Anglo European (for showing a form its own languages later; Spanish and Mandarin
   aren't on the site yet): 7A French/German, 7C Mandarin Excellence Programme, 7E French/Spanish, 7M German/Spanish. */
const SCHOOL_LANGUAGES = ['Anglo European School' => ['7A' => ['fr', 'de'], '7C' => ['zh'], '7E' => ['fr', 'es'], '7M' => ['de', 'es']]];

/* Classes (Grown-ups → Classes): id, name, member child ids. data/uploads/classes.json, read by every device. */
function classes_save($list): array {
  if (!is_array($list) || !$list || count($list) > 20) track_error(400, 'bad_request', 'Between 1 and 20 classes');
  $clean = [];
  foreach ($list as $c) {
    $id = (string) ($c['id'] ?? '');
    $name = trim(preg_replace('/\s+/', ' ', (string) ($c['name'] ?? '')));
    if (!preg_match('/^[a-z0-9-]{2,32}$/', $id) || isset($clean[$id])) track_error(400, 'bad_request', 'A class id is missing or used twice');
    if ($name === '' || mb_strlen($name) > 60 || preg_match('/[<>]/', $name)) track_error(400, 'bad_request', 'Give each class a name (up to 60 letters)');
    $members = [];
    foreach ((array) ($c['members'] ?? []) as $m) {
      if (is_string($m) && preg_match('/^[a-z][a-z0-9_-]{1,30}$/', $m) && !in_array($m, $members, true)) $members[] = $m;
    }
    $school = trim(preg_replace('/\s+/', ' ', (string) ($c['school'] ?? '')));
    if ($school !== '' && !array_key_exists($school, SCHOOLS)) track_error(400, 'bad_request', 'Choose the school from the list');
    $rule = $school !== '' ? SCHOOLS[$school] : null;
    if (is_array($rule) && array_is_list($rule) && !in_array($name, $rule, true)) track_error(400, 'bad_request', "$school classes are " . implode(', ', $rule));
    if (is_array($rule) && isset($rule['years'])) {
      if (!preg_match('/^Year (\d) (\p{Lu}[\p{L}\' -]{1,30})$/u', $name, $m) || !in_array((int) $m[1], $rule['years'], true)) {
        track_error(400, 'bad_request', "$school classes are \"Year 1\" to \"Year 6\" and the class name, e.g. Year 1 Globe");
      }
    }
    $clean[$id] = ['id' => $id, 'school' => $school, 'name' => $name, 'members' => array_slice($members, 0, 60)];
  }
  $out = ['updated' => gmdate('c'), 'classes' => array_values($clean)];
  /* every device reads the public file — without school names (a school next to a child's id would say where they go) */
  $public = ['updated' => $out['updated'], 'classes' => array_map(fn($c) => ['id' => $c['id'], 'name' => $c['name'], 'members' => $c['members']], $out['classes'])];
  $dir = __DIR__ . '/../data/uploads';
  if (!is_dir($dir) && !@mkdir($dir, 0755, true)) track_error(500, 'server', 'The server could not create data/uploads');
  if (@file_put_contents("$dir/classes.json", json_encode($public, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX) === false
    || @file_put_contents(STATE_DIR . '/classes.json', json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX) === false) {
    track_error(500, 'server', 'The server could not save the classes');
  }
  return $out + ['schools' => SCHOOLS];
}

/* What a child may pick at setup: school => forms of their year (empty = no form list; "not sure" is always allowed). */
function setup_options(string $year): array {
  $n = (int) preg_replace('/\D/', '', $year);
  $out = [];
  foreach (SCHOOLS as $school => $rule) {
    if (is_array($rule) && array_is_list($rule)) {
      $forms = array_values(array_filter($rule, fn($f) => preg_match('/^' . $n . '[A-Z]$/', $f)));
      if ($forms) $out[$school] = $forms;
    } elseif (is_array($rule) && isset($rule['years']) && in_array($n, $rule['years'], true)) {
      $out[$school] = array_map(fn($x) => "Year $n $x", $rule['names'] ?? []);
    }
  }
  return $out;
}

/* Approved children go into their form's class (made if it's new); returns where each went. */
function classes_place(array $kids): array {
  $list = classes_get()['classes'] ?? [];
  if (!$list) $list = [['id' => 'finn-y7', 'school' => '', 'name' => '7P', 'members' => ['finn']]];
  $placed = [];
  foreach ($kids as $k) {
    if ($k['form'] === '' || $k['school'] === '') continue;
    $i = null;
    foreach ($list as $j => $c) {
      if ($c['name'] === $k['form'] && (($c['school'] ?? '') === $k['school'] || ($c['school'] ?? '') === '')) { $i = $j; break; }
    }
    if ($i === null) {
      $slug = strtolower(preg_replace('/[^A-Za-z0-9]+/', '-', implode('', array_map(fn($w) => $w[0], explode(' ', $k['school']))) . '-' . $k['form']));
      $list[] = ['id' => trim($slug, '-'), 'school' => $k['school'], 'name' => $k['form'], 'members' => []];
      $i = count($list) - 1;
    }
    if ($list[$i]['school'] === '') $list[$i]['school'] = $k['school'];
    if (!in_array($k['id'], $list[$i]['members'], true)) $list[$i]['members'][] = $k['id'];
    $placed[$k['id']] = $k['form'];
  }
  if ($placed) classes_save($list);
  return $placed;
}

/* Grown-ups: the full list, schools included (state/, never public). */
function classes_get(): array {
  $d = json_decode((string) @file_get_contents(STATE_DIR . '/classes.json'), true);
  return ['classes' => is_array($d['classes'] ?? null) ? $d['classes'] : null, 'schools' => SCHOOLS];
}

/* The science big ideas in teaching order, each now / next / done; every device reads the file. */
function science_order_save($order): array {
  $bank = json_decode((string) @file_get_contents(__DIR__ . '/../data/content/secondary/science.json'), true);
  $known = array_column(is_array($bank['ideas'] ?? null) ? $bank['ideas'] : [], 'id');
  if (!is_array($order) || !$known) track_error(400, 'bad_request', 'No order');
  $clean = [];
  foreach ($order as $o) {
    $id = (string) ($o['idea'] ?? '');
    $status = (string) ($o['status'] ?? '');
    if (!in_array($id, $known, true) || isset($clean[$id]) || !in_array($status, ['now', 'next', 'done'], true)) {
      track_error(400, 'bad_request', 'Unknown big idea or status');
    }
    $clean[$id] = $status;
  }
  foreach ($known as $id) if (!isset($clean[$id])) $clean[$id] = 'next';     // new ideas join at the end
  $out = ['updated' => gmdate('c'), 'order' => array_map(fn($id) => ['idea' => $id, 'status' => $clean[$id]], array_keys($clean))];
  $dir = __DIR__ . '/../data/uploads';
  if (!is_dir($dir) && !@mkdir($dir, 0755, true)) track_error(500, 'server', 'The server could not create data/uploads');
  if (@file_put_contents("$dir/science-order.json", json_encode($out, JSON_PRETTY_PRINT), LOCK_EX) === false) {
    track_error(500, 'server', 'The server could not save the order');
  }
  return $out;
}

try {
  if (($req['op'] ?? '') === 'log') {
    if (!track_allow()) track_error(429, 'rate_limited', 'Too many requests — try later');
    $data = activity_log($req);
  } elseif (($req['op'] ?? '') === 'report') {
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $data = activity_report($req);
  } elseif (($req['op'] ?? '') === 'grown-ups') {
    /* the Grown-ups area: just check the upload password */
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $data = ['unlocked' => true];
  } elseif (($req['op'] ?? '') === 'science-order') {
    /* Grown-ups → Science order: which big idea is taught now, next, already done */
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $data = science_order_save($req['order'] ?? null);
  } elseif (($req['op'] ?? '') === 'classes') {
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $data = isset($req['classes']) ? classes_save($req['classes']) : classes_get();
  } elseif (($req['op'] ?? '') === 'family') {
    /* start screen: let Finn or Oskar in on a new device */
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $child = (string) ($req['child'] ?? '');
    if (!in_array($child, ['finn', 'oskar'], true)) track_error(400, 'bad_request', 'Unknown child');
    $denied = sec_check_pin($child, $req['pin'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $data = ['child' => $child, 'token' => kids_family_token($child)];
  } elseif (($req['op'] ?? '') === 'my-class') {
    /* a child's own form and school (their profile only): with their board token, nothing about anyone else */
    $child = (string) ($req['child'] ?? '');
    if (!kids_rate_ok('my-class', 240)) track_error(429, 'rate_limited', 'Try again later');
    if (!kids_check_token($child, $req['token'] ?? null)) track_error(401, 'signed_out', 'Sign in again on this device');
    $all = classes_get()['classes'] ?? [];
    $me = kids_all()[$child] ?? null;
    $data = ['classes' => array_values(array_map(fn($c) => ['name' => $c['name'], 'school' => $c['school'] ?? ''],
      array_filter($all ?: [], fn($c) => in_array($child, $c['members'] ?? [], true)))),
      'account' => $me ? ['school' => $me['school'] ?? '', 'form' => $me['form'] ?? '', 'setup' => !empty($me['setup']),
        'approved' => !empty($me['approved']), 'options' => setup_options($me['year'])] : null];
  } elseif (($req['op'] ?? '') === 'kid-profile') {
    /* a child's own setup: school + form from the list (or none), with their board token */
    $child = (string) ($req['child'] ?? '');
    if (!kids_rate_ok('my-class', 240)) track_error(429, 'rate_limited', 'Try again later');
    if (!kids_check_token($child, $req['token'] ?? null)) track_error(401, 'signed_out', 'Sign in again on this device');
    $me = kids_all()[$child] ?? null;
    if (!$me) track_error(400, 'bad_request', 'Only kids\' accounts set this up');
    $school = (string) ($req['school'] ?? '');
    $form = (string) ($req['form'] ?? '');
    $opts = setup_options($me['year']);
    if ($school !== '' && !isset($opts[$school])) track_error(400, 'bad_request', 'Choose your school from the list');
    if ($form !== '' && !in_array($form, $opts[$school] ?? [], true)) track_error(400, 'bad_request', 'Choose your form from the list');
    $data = kids_set_profile($child, $school, $form);
    if (isset($data['error'])) track_error(...$data['error']);
  } elseif (($req['op'] ?? '') === 'join-info') {
    $data = kids_join_info();
  } elseif (($req['op'] ?? '') === 'kid-passcode') {
    /* a child changes their own passcode (old one needed; kids.php) */
    $data = kids_change_pin($req);
    if (isset($data['error'])) track_error(...$data['error']);
  } elseif (in_array($req['op'] ?? '', ['kid-join', 'kid-login', 'board'], true)) {
    /* kids' accounts and the leaderboard (no key; own limits and lockouts in kids.php) */
    $op = $req['op'];
    $data = $op === 'kid-join' ? kids_join($req) : ($op === 'kid-login' ? kids_login($req) : board_for($req));
    if (isset($data['error'])) track_error(...$data['error']);
  } elseif (in_array($req['op'] ?? '', ['kid-approve', 'join-code'], true)) {
    /* Grown-ups → Kids' accounts: approve children (and put them in their form's class), the school join code */
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $data = $req['op'] === 'join-code' ? kids_join_code($req) : kids_approve($req);
    if (isset($data['error'])) track_error(...$data['error']);
    if ($req['op'] === 'kid-approve' && $data['approved']) $data['classes'] = classes_place($data['kids']);
  } elseif (in_array($req['op'] ?? '', ['kid-list', 'kid-reset', 'kid-remove', 'kid-remove-all', 'kid-rename', 'family-signout'], true)) {
    /* Grown-ups → Kids' accounts (upload password) */
    $configPath = __DIR__ . '/config.php';
    if (!is_file($configPath)) track_error(500, 'server', 'Not configured');
    $denied = sec_check_password($req['password'] ?? null, require $configPath);
    if ($denied !== null) track_error($denied[0], $denied[1], $denied[2]);
    $op = $req['op'];
    $data = $op === 'kid-list' ? kids_list() : ($op === 'kid-reset' ? kids_reset($req) : ($op === 'family-signout' ? kids_family_signout($req) : ($op === 'kid-rename' ? kids_rename($req) : ($op === 'kid-remove-all' ? kids_remove_all($req) : kids_remove($req)))));
    /* a removed account takes its learning history with it */
    if ($op === 'kid-remove' && !isset($data['error']) && is_file(__DIR__ . '/learningdb.php')) {
      require_once __DIR__ . '/learningdb.php';
      try { $data['learning'] = learn_delete((string) $data['id'])['deleted']; } catch (Throwable $e) { error_log('learning delete: ' . $e->getMessage()); }
    }
    if ($op === 'kid-remove-all' && !isset($data['error']) && is_file(__DIR__ . '/learningdb.php')) {
      require_once __DIR__ . '/learningdb.php';
      $n = 0;
      foreach ($data['ids'] as $kid) { try { $n += learn_delete((string) $kid)['deleted']; } catch (Throwable $e) { error_log('learning delete: ' . $e->getMessage()); } }
      $data['learning'] = $n;
    }
    if (isset($data['error'])) track_error(...$data['error']);
  } else {
    track_error(400, 'bad_request', 'Unknown operation');
  }
} catch (RuntimeException $e) {
  track_error(500, 'server', $e->getMessage());
}
echo json_encode(['ok' => true, 'data' => $data]);
