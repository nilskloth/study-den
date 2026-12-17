<?php
/*
 * Usage monitor storage. Every device sends small activity records to
 * track.php (op log, no key); the parent reads them back in Grown-ups →
 * Activity (op report, upload password).
 *
 * Records, one JSON object per line in state/activity/<YYYY-MM>.jsonl:
 *   session  {kind, id, dev, child, start, end, active, open, parts:{key: seconds}, tally:{area: [answered, right, points?]}}
 *            (active = learning seconds, open = seconds on screen; see js/core/activity.js)
 *   result   {kind, id, ts, area, child, mode, label, earned, marks}
 *   both may carry name: a guest's first name (Finn and Oskar have none)
 * child: profile id ("oskar", "finn", or a guest's "g" + 8 letters); records
 * from before profiles have none (shown as Finn's).
 * Sessions arrive with the child's board token (tok); it is checked here and
 * never stored: v = 1 when it matched, 0 when not, rcv = when it arrived.
 * Only v = 1 sessions (and old lines from before this check, which have no v)
 * count on the leaderboard — anyone can post to the open log, so a session
 * claiming to be someone without their token earns no points.
 * A session is sent again as it grows; the newest line per id wins.
 * Nothing typed by the child (answers, words) is ever sent.
 */

declare(strict_types=1);

const ACTIVITY_DIR = __DIR__ . '/state/activity';
const ACTIVITY_MAX_RECORDS = 200;               // per request
const ACTIVITY_MAX_FILE = 20 * 1024 * 1024;     // per month — refuses beyond this
const ACTIVITY_MAX_DAYS = 400;

function act_str($v, int $max): string {
  return is_string($v) ? mb_substr(trim($v), 0, $max) : '';
}

function act_int($v, int $min, int $max): int {
  return is_numeric($v) ? max($min, min($max, (int) $v)) : $min;
}

/* Milliseconds since the epoch, sane range only (2026 … tomorrow). */
function act_ts($v): ?int {
  if (!is_numeric($v)) return null;
  $ts = (int) $v;
  return ($ts < 1767225600000 || $ts > (time() + 86400) * 1000) ? null : $ts;
}

/* Profile id: lowercase letters only, or '' (none). */
function act_child($v): string {
  $c = act_str($v, 20);
  return preg_match('/^[a-z]{1,20}$/', $c) ? $c : '';
}

/* A guest's first name as typed on their device: letters, spaces, - and '. */
function act_name($v): string {
  $n = act_str($v, 24);
  return preg_match("/^\\p{L}[\\p{L} '’-]*$/u", $n) ? $n : '';
}

/* 1 when the board token belongs to this child (checked once per child per request). */
function act_verified(string $child, $tok): int {
  static $seen = [];
  if ($child === '' || !is_string($tok) || $tok === '' || !function_exists('kids_check_token')) return 0;
  $k = $child . '|' . $tok;
  if (!isset($seen[$k])) $seen[$k] = kids_check_token($child, $tok) ? 1 : 0;
  return $seen[$k];
}

function act_clean($r): ?array {
  if (!is_array($r)) return null;
  $id = act_str($r['id'] ?? '', 80);
  if (!preg_match('/^[A-Za-z0-9-]{6,80}$/', $id)) return null;

  if (($r['kind'] ?? '') === 'session') {
    $start = act_ts($r['start'] ?? null);
    $end = act_ts($r['end'] ?? null);
    if ($start === null || $end === null || $end < $start) return null;
    $parts = [];
    foreach (array_slice(is_array($r['parts'] ?? null) ? $r['parts'] : [], 0, 40, true) as $k => $s) {
      $key = act_str((string) $k, 80);
      if ($key !== '') $parts[$key] = act_int($s, 0, 86400);
    }
    $tally = [];
    foreach (array_slice(is_array($r['tally'] ?? null) ? $r['tally'] : [], 0, 12, true) as $k => $t) {
      $area = act_str((string) $k, 20);
      if ($area === '' || !is_array($t)) continue;
      $tally[$area] = [act_int($t[0] ?? 0, 0, 100000), act_int($t[1] ?? 0, 0, 100000)];
      /* third value (Dec 2026): leaderboard points — right answers on questions not already
         credited that day, none for "I was right"; never more than right */
      if (isset($t[2])) $tally[$area][] = min($tally[$area][1], act_int($t[2], 0, 100000));
    }
    return ['kind' => 'session', 'id' => $id, 'dev' => act_str($r['dev'] ?? '', 40), 'child' => act_child($r['child'] ?? ''),
      'name' => act_name($r['name'] ?? ''),
      'start' => $start, 'end' => $end, 'active' => act_int($r['active'] ?? 0, 0, 86400),
      'open' => act_int($r['open'] ?? 0, 0, 86400),
      'parts' => (object) $parts, 'tally' => (object) $tally,
      'v' => act_verified(act_child($r['child'] ?? ''), $r['tok'] ?? null), 'rcv' => time()];
  }

  if (($r['kind'] ?? '') === 'result') {
    $ts = act_ts($r['ts'] ?? null);
    if ($ts === null) return null;
    return ['kind' => 'result', 'id' => $id, 'ts' => $ts,
      'area' => act_str($r['area'] ?? '', 20), 'child' => act_child($r['child'] ?? ''),
      'name' => act_name($r['name'] ?? ''), 'mode' => act_str($r['mode'] ?? '', 30),
      'label' => act_str($r['label'] ?? '', 80),
      'earned' => act_int($r['earned'] ?? 0, 0, 100000), 'marks' => act_int($r['marks'] ?? 0, 0, 100000),
      'style' => in_array($r['style'] ?? '', ['type', 'choose'], true) ? $r['style'] : '',
      'secs' => act_int($r['secs'] ?? 0, 0, 36000)];
  }
  return null;
}

function activity_log(array $p): array {
  $records = is_array($p['records'] ?? null) ? array_slice($p['records'], 0, ACTIVITY_MAX_RECORDS) : [];
  $byMonth = [];
  foreach ($records as $r) {
    $c = act_clean($r);
    if ($c === null) continue;
    $month = gmdate('Y-m', intdiv($c['kind'] === 'session' ? $c['start'] : $c['ts'], 1000));
    $byMonth[$month][] = json_encode($c, JSON_UNESCAPED_UNICODE);
  }
  if (!is_dir(ACTIVITY_DIR) && !@mkdir(ACTIVITY_DIR, 0755, true)) throw new RuntimeException('Could not create the activity folder');
  $saved = 0;
  foreach ($byMonth as $month => $lines) {
    $file = ACTIVITY_DIR . "/$month.jsonl";
    if (is_file($file) && filesize($file) > ACTIVITY_MAX_FILE) throw new RuntimeException('Activity log is full for this month');
    if (file_put_contents($file, implode("\n", $lines) . "\n", FILE_APPEND | LOCK_EX) === false) {
      throw new RuntimeException('Could not save activity');
    }
    $saved += count($lines);
  }
  return ['saved' => $saved];
}

function activity_report(array $p): array {
  $days = act_int($p['days'] ?? 30, 1, ACTIVITY_MAX_DAYS);
  $from = (time() - $days * 86400) * 1000;
  $latest = [];
  $months = [];
  for ($t = intdiv($from, 1000) - 31 * 86400; $t <= time() + 31 * 86400; $t += 28 * 86400) {
    $months[gmdate('Y-m', $t)] = true;
  }
  foreach (array_keys($months) as $month) {
    $file = ACTIVITY_DIR . "/$month.jsonl";
    if (!is_file($file)) continue;
    $fh = fopen($file, 'r');
    if ($fh === false) continue;
    flock($fh, LOCK_SH);
    while (($line = fgets($fh)) !== false) {
      $r = json_decode($line, true);
      if (is_array($r) && isset($r['id'])) $latest[$r['id']] = $r;     // newest line wins
    }
    flock($fh, LOCK_UN);
    fclose($fh);
  }
  $sessions = [];
  $results = [];
  foreach ($latest as $r) {
    if ($r['kind'] === 'session' && $r['end'] >= $from) $sessions[] = $r;
    elseif ($r['kind'] === 'result' && $r['ts'] >= $from) $results[] = $r;
  }
  return ['days' => $days, 'now' => time() * 1000, 'sessions' => $sessions, 'results' => $results];
}
