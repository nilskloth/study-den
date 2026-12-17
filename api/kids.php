<?php
/*
 * Kids' accounts and the leaderboard (ops in track.php).
 *
 * Accounts (state/kids.json, server-only): every child who isn't Finn or
 * Oskar joins with a first name (unique, any case) + a year + a 4–8 digit
 * passcode (stored as password_hash only). Same name + passcode on another
 * device = the same child (same id, so their activity records add up).
 * Wrong passcodes: 5 in 15 min lock that account for an hour; joins and
 * sign-ins are also limited per address. Only a grown-up (upload password)
 * can reset a passcode or remove an account.
 *
 * Board tokens: a sign-in (or Finn/Oskar's PIN) returns a token =
 * HMAC(secret, id|gen); the leaderboard needs it, so only signed-in kids
 * see first names and points. A passcode reset bumps gen (old tokens stop).
 *
 * The board is worked out from the usage monitor's sessions
 * (state/activity/*.jsonl, see activity.php): per child, subject and day,
 *   points = right answers (at most 100 a day per subject)
 *          + 10 for a day with at least 10 answers in that subject.
 * A session's answers are capped at 2 per active second's worth (30 a
 * minute) so a faked record can't run away. Leagues are by year.
 */

declare(strict_types=1);

require_once __DIR__ . '/names.php';

const KIDS_FILE = STATE_DIR . '/kids.json';
const KIDS_SECRET_FILE = STATE_DIR . '/kids-secret.txt';
const KIDS_RATE_FILE = STATE_DIR . '/kids-rate.json';
const KIDS_YEARS = ['Year 6', 'Year 7'];
const KIDS_FAMILY = ['finn' => ['Finn', 'Year 7'], 'oskar' => ['Oskar', 'Year 1']];
const BOARD_CACHE_FILE = STATE_DIR . '/board-cache.json';
const BOARD_CACHE_SECS = 60;
const BOARD_DAY_CAP = 100;
const BOARD_DAY_BONUS = 10;
const BOARD_DAY_MIN = 10;
const BOARD_LATE_SECS = 7 * 86400;      // a session sent later than this after it started doesn't count
const BOARD_AREAS = ['reading', 'gps', 'maths', 'spelling', 'german', 'french', 'science', 'phonics', 'tricky', 'geography', 'rs', 'history', 'english', 'citizenship', 'computing'];

function kids_fail(int $status, string $code, string $message): array {
  return ['error' => [$status, $code, $message]];
}

/* Read-modify-write kids.json under a lock; $change gets &$data and returns the result. */
function kids_update(callable $change) {
  if (!is_dir(STATE_DIR)) @mkdir(STATE_DIR, 0755, true);
  $fh = @fopen(KIDS_FILE, 'c+');
  if ($fh === false) throw new RuntimeException('Could not open the accounts file');
  try {
    flock($fh, LOCK_EX);
    $d = json_decode(stream_get_contents($fh) ?: 'null', true);
    if (!is_array($d)) $d = ['kids' => []];
    $before = json_encode($d);
    $out = $change($d);
    if (json_encode($d) !== $before) {
      ftruncate($fh, 0);
      rewind($fh);
      fwrite($fh, json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    }
    return $out;
  } finally {
    flock($fh, LOCK_UN);
    fclose($fh);
  }
}

function kids_all(): array {
  $d = json_decode((string) @file_get_contents(KIDS_FILE), true);
  return is_array($d['kids'] ?? null) ? $d['kids'] : [];
}

function kids_secret(): string {
  $s = (string) @file_get_contents(KIDS_SECRET_FILE);
  if (strlen($s) < 32) {
    $s = bin2hex(random_bytes(32));
    if (!is_dir(STATE_DIR)) @mkdir(STATE_DIR, 0755, true);
    if (@file_put_contents(KIDS_SECRET_FILE, $s, LOCK_EX) === false) throw new RuntimeException('Could not save the board key');
  }
  return $s;
}

function kids_token(string $id, int $gen = 0): string {
  return substr(hash_hmac('sha256', "$id|$gen", kids_secret()), 0, 40);
}

/* A token for this child, or null when it doesn't match (unknown child, old token after a reset). */
function kids_check_token(string $id, $token): bool {
  if (!is_string($token) || $token === '') return false;
  if (isset(KIDS_FAMILY[$id])) return hash_equals(kids_token($id, kids_family_gen($id)), $token);
  $k = kids_all()[$id] ?? null;
  return $k !== null && hash_equals(kids_token($id, (int) ($k['gen'] ?? 0)), $token);
}

/* Per-address limit per op (hashed address, per hour). */
function kids_rate_ok(string $op, int $limit): bool {
  if (!is_dir(STATE_DIR)) @mkdir(STATE_DIR, 0755, true);
  $fh = @fopen(KIDS_RATE_FILE, 'c+');
  if ($fh === false) return true;
  try {
    flock($fh, LOCK_EX);
    $d = json_decode(stream_get_contents($fh) ?: 'null', true);
    $hour = intdiv(time(), 3600);
    if (!is_array($d) || ($d['hour'] ?? 0) !== $hour) $d = ['hour' => $hour, 'n' => []];
    $key = $op . ':' . hash('sha256', sec_client_ip());
    $d['n'][$key] = ($d['n'][$key] ?? 0) + 1;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($d));
    return $d['n'][$key] <= $limit;
  } finally {
    flock($fh, LOCK_UN);
    fclose($fh);
  }
}

/* First name as on the start screen: letters, spaces, - and ', up to 20. */
/* Loose (signing in with a name made before the rules, names on messages); new names use kids_check_name (names.php). */
function kids_name($v): string {
  $n = is_string($v) ? trim((string) preg_replace('/\s+/u', ' ', $v)) : '';
  if (class_exists('Normalizer')) $n = (string) Normalizer::normalize($n, Normalizer::FORM_C);
  return (mb_strlen($n) <= 24 && preg_match("/^\\p{L}[\\p{L} '’-]*$/u", $n)) ? $n : '';
}

function kids_key(string $name): string {
  return mb_strtolower($name);
}

function kids_pin_ok($pin): bool {
  return is_string($pin) && preg_match('/^\d{4,8}$/', $pin) === 1;
}

function kids_public(array $k): array {
  return ['id' => $k['id'], 'name' => $k['name'], 'year' => $k['year'], 'token' => kids_token($k['id'], (int) ($k['gen'] ?? 0)),
    'setup' => !empty($k['setup']), 'approved' => !empty($k['approved'])];
}

/* The school join code (Grown-ups → Kids' accounts): compared without case, spaces or dashes. None set = open. */
function kids_code_key(string $c): string {
  return strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $c));
}

function kids_join_info(): array {
  $d = json_decode((string) @file_get_contents(KIDS_FILE), true);
  return ['codeNeeded' => kids_code_key((string) ($d['joinCode'] ?? '')) !== ''];
}

/* Grown-ups: read, set ('' = no code) or make up a new code. */
function kids_join_code(array $req): array {
  return kids_update(function (array &$d) use ($req) {
    if (($req['action'] ?? '') === 'new') {
      $words = ['FOX', 'OWL', 'OAK', 'ELM', 'BEE', 'ELK', 'YAK', 'EMU', 'COD', 'JAY', 'RAM', 'ASH'];
      $d['joinCode'] = $words[random_int(0, count($words) - 1)] . '-' . random_int(100, 999);
    } elseif (array_key_exists('code', $req)) {
      $c = strtoupper(trim((string) $req['code']));
      if ($c !== '' && !preg_match('/^[A-Z0-9][A-Z0-9 -]{3,19}$/', $c)) return kids_fail(400, 'bad_request', 'A code is 4 to 20 letters and numbers');
      $d['joinCode'] = $c;
    }
    return ['code' => (string) ($d['joinCode'] ?? '')];
  });
}

/* Grown-ups: approve (or take back) a child — only approved children show on other children's League.
   Returns the child so the caller can put them in their form's class. */
function kids_approve(array $req): array {
  $ids = array_values(array_filter((array) ($req['ids'] ?? [$req['id'] ?? '']), 'is_string'));
  $on = ($req['approved'] ?? true) !== false;
  return kids_update(function (array &$d) use ($ids, $on) {
    $done = [];
    foreach ($ids as $id) {
      if (!isset($d['kids'][$id])) continue;
      $d['kids'][$id]['approved'] = $on;
      $done[] = ['id' => $id, 'school' => $d['kids'][$id]['school'] ?? '', 'form' => $d['kids'][$id]['form'] ?? ''];
    }
    if (!$done) return kids_fail(404, 'no_name', 'No such account');
    @unlink(BOARD_CACHE_FILE);
    return ['approved' => $on, 'kids' => $done];
  });
}

/* A child's own setup: school + form (checked by the caller against the school list). Once a grown-up
   has approved them, only a grown-up changes it. */
function kids_set_profile(string $id, string $school, string $form): array {
  return kids_update(function (array &$d) use ($id, $school, $form) {
    if (!isset($d['kids'][$id])) return kids_fail(404, 'no_name', 'No such account');
    $k = &$d['kids'][$id];
    if (!empty($k['approved']) && !empty($k['setup']) && (($k['school'] ?? '') !== $school || ($k['form'] ?? '') !== $form)) {
      return kids_fail(409, 'approved', 'A grown-up has checked your class already — ask them to change it');
    }
    $k['school'] = $school;
    $k['form'] = $form;
    $k['setup'] = true;
    return kids_public($k);
  });
}

/* New child (or an old device-only guest claiming their name: wantId keeps their progress id). */
function kids_join(array $req): array {
  if (!kids_rate_ok('join', 20)) return kids_fail(429, 'rate_limited', 'Too many new names from here — try again later');
  $checked = kids_check_name($req['name'] ?? null);
  $name = $checked['name'] ?? '';
  $year = (string) ($req['year'] ?? '');
  $pin = $req['pin'] ?? null;
  if ($name === '') return kids_fail(400, 'bad_name', $checked['error'] ?? 'Just letters, please');
  if (!in_array($year, KIDS_YEARS, true)) return kids_fail(400, 'bad_year', 'Which year are you in?');
  if (!kids_pin_ok($pin)) return kids_fail(400, 'bad_pin', 'The passcode is 4 to 8 numbers');
  foreach (KIDS_FAMILY as [$fam]) {
    if (kids_key($fam) === kids_key($name)) return kids_fail(409, 'name_taken', "$name is taken");
  }
  $want = (string) ($req['wantId'] ?? '');
  $code = kids_code_key((string) ($req['code'] ?? ''));
  return kids_update(function (array &$d) use ($name, $year, $pin, $want, $code) {
    $need = kids_code_key((string) ($d['joinCode'] ?? ''));
    if ($need !== '' && !hash_equals($need, $code)) return kids_fail(403, 'bad_code', 'That school code is wrong — ask a grown-up or your teacher for it');
    foreach ($d['kids'] as $k) {
      if (kids_key($k['name']) === kids_key($name)) return kids_fail(409, 'name_taken', "$name is taken");
    }
    $id = (preg_match('/^g[a-z]{8}$/', $want) && !isset($d['kids'][$want])) ? $want : '';
    while ($id === '' || isset($d['kids'][$id])) {
      $id = 'g' . implode('', array_map(fn() => chr(97 + random_int(0, 25)), range(1, 8)));
    }
    $d['kids'][$id] = ['id' => $id, 'name' => $name, 'year' => $year, 'hash' => password_hash($pin, PASSWORD_DEFAULT),
      'created' => gmdate('c'), 'gen' => 0, 'fails' => [], 'lockUntil' => 0, 'approved' => false, 'setup' => false];
    @unlink(BOARD_CACHE_FILE);
    return kids_public($d['kids'][$id]);
  });
}

/* Sign in on a device: name (or id) + passcode. */
function kids_login(array $req): array {
  if (!kids_rate_ok('login', 60)) return kids_fail(429, 'rate_limited', 'Too many tries from here — try again later');
  $name = kids_name($req['name'] ?? null);
  $id = (string) ($req['id'] ?? '');
  $pin = $req['pin'] ?? null;
  return kids_update(function (array &$d) use ($name, $id, $pin) {
    $found = null;
    foreach ($d['kids'] as $k) {
      if (($id !== '' && $k['id'] === $id) || ($id === '' && $name !== '' && kids_key($k['name']) === kids_key($name))) $found = $k['id'];
    }
    if ($found === null) return kids_fail(404, 'no_name', 'Nobody with that name here yet');
    $k = &$d['kids'][$found];
    $now = time();
    if (($k['lockUntil'] ?? 0) > $now) {
      return kids_fail(429, 'locked', 'Too many wrong passcodes — try again in ' . ceil(($k['lockUntil'] - $now) / 60) . ' minutes, or ask a grown-up');
    }
    if (!kids_pin_ok($pin) || !password_verify($pin, $k['hash'])) {
      $k['fails'] = array_values(array_filter($k['fails'] ?? [], fn($t) => $now - $t < SEC_WINDOW));
      $k['fails'][] = $now;
      if (count($k['fails']) >= SEC_MAX_FAILS) { $k['lockUntil'] = $now + SEC_LOCK; $k['fails'] = []; }
      return kids_fail(401, 'bad_pin', 'Wrong passcode');
    }
    $k['fails'] = [];
    $k['lastLogin'] = gmdate('c');
    return kids_public($k);
  });
}

/* Last time each child used the site: the end of their newest session in the activity log (ms → ISO). */
function kids_last_active(): array {
  $last = [];
  foreach (glob(ACTIVITY_DIR . '/*.jsonl') ?: [] as $file) {
    $fh = fopen($file, 'r');
    if ($fh === false) continue;
    flock($fh, LOCK_SH);
    while (($line = fgets($fh)) !== false) {
      if (strpos($line, '"kind":"session"') === false) continue;
      $r = json_decode($line, true);
      $child = (string) ($r['child'] ?? '');
      $end = (int) ($r['end'] ?? 0);
      if ($child !== '' && $end > ($last[$child] ?? 0)) $last[$child] = $end;
    }
    flock($fh, LOCK_UN);
    fclose($fh);
  }
  return array_map(fn($ms) => gmdate('c', intdiv($ms, 1000)), $last);
}

/* Grown-ups: everyone with an account. */
function kids_list(): array {
  $out = [];
  $active = kids_last_active();
  foreach (kids_all() as $k) {
    $chk = kids_check_name($k['name']);
    $out[] = ['id' => $k['id'], 'name' => $k['name'], 'year' => $k['year'], 'created' => $k['created'] ?? '',
      'lastActive' => $active[$k['id']] ?? '', 'lastLogin' => $k['lastLogin'] ?? '',
      'approved' => !empty($k['approved']), 'setup' => !empty($k['setup']), 'school' => $k['school'] ?? '', 'form' => $k['form'] ?? '',
      'locked' => ($k['lockUntil'] ?? 0) > time(), 'nameProblem' => isset($chk['error']) || $chk['name'] !== $k['name'] ? ($chk['error'] ?? 'capitals') : ''];
  }
  usort($out, fn($a, $b) => [$a['approved'], mb_strtolower($a['name'])] <=> [$b['approved'], mb_strtolower($b['name'])]);
  $d = json_decode((string) @file_get_contents(KIDS_FILE), true);
  return ['kids' => $out, 'joinCode' => (string) ($d['joinCode'] ?? '')];
}

/* Grown-ups: a new passcode (signs the child out of the board on their other devices). */
/* Finn and Oskar: a generation in kids.json `family`, so "sign out everywhere" can end old tokens.
   Gen 0 = the tokens handed out before this existed, which keep working until the first sign-out. */
function kids_family_gen(string $id): int {
  $d = json_decode((string) @file_get_contents(KIDS_FILE), true);
  return (int) ($d['family'][$id]['gen'] ?? 0);
}
function kids_family_token(string $id): string {
  return kids_token($id, kids_family_gen($id));
}
function kids_family_signout(array $req): array {
  $id = (string) ($req['id'] ?? '');
  if (!isset(KIDS_FAMILY[$id])) return kids_fail(404, 'no_name', 'No such child');
  return kids_update(function (array &$d) use ($id) {
    $d['family'][$id]['gen'] = (int) ($d['family'][$id]['gen'] ?? 0) + 1;
    @unlink(BOARD_CACHE_FILE);
    return ['id' => $id, 'gen' => $d['family'][$id]['gen']];
  });
}

function kids_reset(array $req): array {
  $id = (string) ($req['id'] ?? '');
  $pin = $req['pin'] ?? null;
  if (!kids_pin_ok($pin)) return kids_fail(400, 'bad_pin', 'The passcode is 4 to 8 numbers');
  return kids_update(function (array &$d) use ($id, $pin) {
    if (!isset($d['kids'][$id])) return kids_fail(404, 'no_name', 'No such account');
    $k = &$d['kids'][$id];
    $k['hash'] = password_hash($pin, PASSWORD_DEFAULT);
    $k['gen'] = (int) ($k['gen'] ?? 0) + 1;
    $k['fails'] = [];
    $k['lockUntil'] = 0;
    return ['id' => $id];
  });
}

/* Grown-ups: a better name (the rules apply; must stay unique). The id, progress and points stay. */
function kids_rename(array $req): array {
  $id = (string) ($req['id'] ?? '');
  $checked = kids_check_name($req['name'] ?? null);
  $name = $checked['name'] ?? '';
  if ($name === '') return kids_fail(400, 'bad_name', $checked['error'] ?? 'Not a name');
  foreach (KIDS_FAMILY as [$fam]) if (kids_key($fam) === kids_key($name)) return kids_fail(409, 'name_taken', "$name is taken");
  return kids_update(function (array &$d) use ($id, $name) {
    if (!isset($d['kids'][$id])) return kids_fail(404, 'no_name', 'No such account');
    foreach ($d['kids'] as $k) if ($k['id'] !== $id && kids_key($k['name']) === kids_key($name)) return kids_fail(409, 'name_taken', "$name is taken");
    $d['kids'][$id]['name'] = $name;
    @unlink(BOARD_CACHE_FILE);
    return ['id' => $id, 'name' => $name];
  });
}

function kids_remove(array $req): array {
  $id = (string) ($req['id'] ?? '');
  return kids_update(function (array &$d) use ($id) {
    if (!isset($d['kids'][$id])) return kids_fail(404, 'no_name', 'No such account');
    unset($d['kids'][$id]);
    @unlink(BOARD_CACHE_FILE);
    return ['id' => $id];
  });
}

/* A child changes their own passcode: the old one first (same lockout as signing in). Bumps gen, so other
   devices are signed out of the board and sync; this device gets the new token. */
function kids_change_pin(array $req): array {
  if (!kids_rate_ok('login', 60)) return kids_fail(429, 'rate_limited', 'Too many tries from here — try again later');
  $id = (string) ($req['id'] ?? '');
  $pin = $req['pin'] ?? null;
  $new = $req['newPin'] ?? null;
  if (!kids_pin_ok($new)) return kids_fail(400, 'bad_new_pin', 'The new passcode is 4 to 8 numbers');
  return kids_update(function (array &$d) use ($id, $pin, $new) {
    if (!isset($d['kids'][$id])) return kids_fail(404, 'no_name', 'No such account');
    $k = &$d['kids'][$id];
    $now = time();
    if (($k['lockUntil'] ?? 0) > $now) {
      return kids_fail(429, 'locked', 'Too many wrong passcodes — try again in ' . ceil(($k['lockUntil'] - $now) / 60) . ' minutes, or ask a grown-up');
    }
    if (!kids_pin_ok($pin) || !password_verify($pin, $k['hash'])) {
      $k['fails'] = array_values(array_filter($k['fails'] ?? [], fn($t) => $now - $t < SEC_WINDOW));
      $k['fails'][] = $now;
      if (count($k['fails']) >= SEC_MAX_FAILS) { $k['lockUntil'] = $now + SEC_LOCK; $k['fails'] = []; }
      return kids_fail(401, 'bad_pin', 'That old passcode is wrong');
    }
    $k['hash'] = password_hash($new, PASSWORD_DEFAULT);
    $k['gen'] = (int) ($k['gen'] ?? 0) + 1;
    $k['fails'] = [];
    return kids_public($k);
  });
}

/* Grown-ups: remove every kids' account at once (Finn and Oskar aren't accounts). Needs confirm "remove all";
   the file is copied to state/backups/ first, so it can be put back by hand. Returns the removed ids. */
function kids_remove_all(array $req): array {
  if (($req['confirm'] ?? '') !== 'remove all') return kids_fail(400, 'bad_request', 'Type "remove all" to confirm');
  return kids_update(function (array &$d) {
    $dir = STATE_DIR . '/backups';
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    if (@file_put_contents("$dir/kids-" . gmdate('Ymd-His') . '.json', json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)) === false) {
      return kids_fail(500, 'server', 'Could not save a backup first — nothing removed');
    }
    $ids = array_keys($d['kids']);
    $d['kids'] = [];
    @unlink(BOARD_CACHE_FILE);
    return ['ids' => $ids, 'removed' => count($ids)];
  });
}

/* ---------- leaderboard ---------- */

/* Everyone on a board: id => [name, year]. Records from before profiles (child '') are Finn's. */
function board_members(): array {
  $m = [];
  foreach (KIDS_FAMILY as $id => [$name, $year]) $m[$id] = [$name, $year];
  foreach (kids_all() as $k) $m[$k['id']] = [$k['name'], $k['year']];
  return $m;
}

/* Per child, subject and London day: [right, answered, seconds]. */
function board_days(array $members): array {
  $latest = [];
  foreach (glob(ACTIVITY_DIR . '/*.jsonl') ?: [] as $file) {
    $fh = fopen($file, 'r');
    if ($fh === false) continue;
    flock($fh, LOCK_SH);
    while (($line = fgets($fh)) !== false) {
      if (strpos($line, '"kind":"session"') === false) continue;
      $r = json_decode($line, true);
      if (is_array($r) && isset($r['id'])) $latest[$r['id']] = $r;
    }
    flock($fh, LOCK_UN);
    fclose($fh);
  }
  $tz = new DateTimeZone('Europe/London');
  $days = [];
  foreach ($latest as $r) {
    $child = ($r['child'] ?? '') === '' ? 'finn' : $r['child'];
    if (!isset($members[$child])) continue;
    /* only sessions sent with the child's own token count (old lines have no v);
       and none sent in more than a week after they happened (no back-dating) */
    if (array_key_exists('v', $r) && ((int) $r['v'] !== 1 || (int) ($r['rcv'] ?? 0) - intdiv((int) $r['start'], 1000) > BOARD_LATE_SECS)) continue;
    $day = (new DateTime('@' . intdiv((int) $r['start'], 1000)))->setTimezone($tz)->format('Y-m-d');
    $tally = is_array($r['tally'] ?? null) ? $r['tally'] : [];
    $answered = array_sum(array_map(fn($t) => (int) ($t[0] ?? 0), $tally));
    $limit = max(30, intdiv((int) ($r['active'] ?? 0), 2));
    $scale = $answered > $limit ? $limit / $answered : 1;
    foreach ($tally as $area => $t) {
      if (!in_array($area, BOARD_AREAS, true)) continue;
      $cell = &$days[$child][$area][$day];
      $cell = $cell ?? [0, 0, 0];
      /* points: the third value when the device sent one (new questions only, no overrules), else right answers */
      $pts = isset($t[2]) ? min((int) $t[2], (int) ($t[1] ?? 0)) : (int) ($t[1] ?? 0);
      $cell[0] += (int) floor(min($pts, (int) ($t[0] ?? 0)) * $scale);
      $cell[1] += (int) floor((int) ($t[0] ?? 0) * $scale);
      unset($cell);
    }
    foreach ((is_array($r['parts'] ?? null) ? $r['parts'] : []) as $key => $secs) {
      $area = explode('|', (string) $key)[0];
      if (!in_array($area, BOARD_AREAS, true)) continue;
      $cell = &$days[$child][$area][$day];
      $cell = $cell ?? [0, 0, 0];
      $cell[2] += (int) $secs;
      unset($cell);
    }
  }
  return $days;
}

/* All leagues, both periods: [year][period][area][] = row (cached for a minute). */
function board_build(): array {
  $cached = json_decode((string) @file_get_contents(BOARD_CACHE_FILE), true);
  if (is_array($cached) && ($cached['at'] ?? 0) > time() - BOARD_CACHE_SECS) return $cached;

  $members = board_members();
  $days = board_days($members);
  $tz = new DateTimeZone('Europe/London');
  $weekStart = (new DateTime('monday this week', $tz))->format('Y-m-d');
  $boards = [];
  foreach ($members as $id => [$name, $year]) {
    foreach (['week', 'all'] as $period) {
      $total = ['points' => 0, 'right' => 0, 'answered' => 0, 'secs' => 0, 'days' => 0];
      $allDays = [];
      foreach ($days[$id] ?? [] as $area => $byDay) {
        $row = ['points' => 0, 'right' => 0, 'answered' => 0, 'secs' => 0, 'days' => 0];
        foreach ($byDay as $day => [$right, $answered, $secs]) {
          if ($period === 'week' && $day < $weekStart) continue;
          $row['points'] += min($right, BOARD_DAY_CAP) + ($answered >= BOARD_DAY_MIN ? BOARD_DAY_BONUS : 0);
          $row['right'] += $right;
          $row['answered'] += $answered;
          $row['secs'] += $secs;
          if ($answered > 0 || $secs > 0) { $row['days']++; $allDays[$day] = true; }
        }
        if ($row['points'] === 0 && $row['secs'] < 60) continue;
        $boards[$year][$period][$area][] = ['id' => $id, 'name' => $name] + $row;
        foreach (['points', 'right', 'answered', 'secs'] as $f) $total[$f] += $row[$f];
      }
      $total['days'] = count($allDays);
      if ($total['points'] > 0 || $total['secs'] >= 60) $boards[$year][$period]['all'][] = ['id' => $id, 'name' => $name] + $total;
    }
  }
  foreach ($boards as &$periods) foreach ($periods as &$areas) foreach ($areas as &$rows) {
    usort($rows, fn($a, $b) => [$b['points'], $b['right'], $a['name']] <=> [$a['points'], $a['right'], $b['name']]);
  }
  unset($periods, $areas, $rows);
  $out = ['at' => time(), 'weekStart' => $weekStart, 'boards' => $boards];
  @file_put_contents(BOARD_CACHE_FILE, json_encode($out, JSON_UNESCAPED_UNICODE), LOCK_EX);
  return $out;
}

/* The asking child's league: first names and numbers only (no ids of others). */
function board_for(array $req): array {
  $id = (string) ($req['child'] ?? '');
  if (!kids_check_token($id, $req['token'] ?? null)) return kids_fail(401, 'signed_out', 'Sign in to see the leaderboard');
  $members = board_members();
  $year = $members[$id][1];
  $all = board_build();
  $league = $all['boards'][$year] ?? [];
  /* a kid's account shows to others only once a grown-up approved it (Finn and Oskar always) */
  $kids = kids_all();
  $hidden = fn($rid) => isset($kids[$rid]) && empty($kids[$rid]['approved']);
  foreach ($league as &$areas) foreach ($areas as &$rows) {
    $rows = array_values(array_map(function ($r) use ($id) {
      $you = $r['id'] === $id;
      unset($r['id']);
      return $r + ['you' => $you];
    }, array_filter($rows, fn($r) => $r['id'] === $id || !$hidden($r['id']))));
  }
  unset($areas, $rows);
  return ['year' => $year, 'waiting' => $hidden($id), 'weekStart' => $all['weekStart'], 'league' => (object) $league,
    'rules' => ['dayCap' => BOARD_DAY_CAP, 'dayBonus' => BOARD_DAY_BONUS, 'dayMin' => BOARD_DAY_MIN]];
}
