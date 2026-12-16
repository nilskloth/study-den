<?php
/*
 * Learning model — the server copy of every child's answer events
 * (state/learning.sqlite). Append-only: an event id is stored once
 * ("insert or ignore"); corrections and voids are events too.
 * Each device pushes its own events and pulls the rest of the same
 * child's by sequence number. Spec: "Sync: local-first, append-only,
 * signed in" (Phase 2a, Dec 2026).
 *
 * Stored per event: id, child, ts, day, q, kind and the cleaned event
 * (marks, evidence, help, flags) — never typed text or names.
 * Backups: one consistent copy a day in state/backups/ (14 daily + 12 monthly).
 */

declare(strict_types=1);

if (!defined('LEARN_DIR')) define('LEARN_DIR', STATE_DIR);
const LEARN_MAX_EVENTS = 500;                  // per push
const LEARN_PULL_PAGE = 2000;
const LEARN_PAST_DAYS = 400;                   // oldest ts accepted (history rebuilt from runs)
const LEARN_KINDS = ['answer', 'correction', 'void', 'view'];
const LEARN_EV = ['typed', 'choice', 'written', 'selfcheck', 'label', 'spoken', 'rebuilt'];
const LEARN_HELP = ['seen', 'retry', 'hint', 'nearly'];

function learn_db(): PDO {
  static $db = null;
  if ($db) return $db;
  if (!is_dir(LEARN_DIR)) @mkdir(LEARN_DIR, 0755, true);
  $db = new PDO('sqlite:' . LEARN_DIR . '/learning.sqlite', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);
  $db->exec('PRAGMA busy_timeout = 5000');
  $db->exec('PRAGMA journal_mode = WAL');
  $db->exec(<<<SQL
    CREATE TABLE IF NOT EXISTS events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      child TEXT NOT NULL,
      ts INTEGER NOT NULL,
      day TEXT NOT NULL,
      q TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL,
      body TEXT NOT NULL,
      rcv INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_child_seq ON events(child, seq);
    CREATE INDEX IF NOT EXISTS events_child_q ON events(child, q);
  SQL);
  learn_backup($db);
  return $db;
}

/* One consistent copy a day: keep 14 daily, and the first of each month for 12 months. */
function learn_backup(PDO $db): void {
  $dir = LEARN_DIR . '/backups';
  $today = gmdate('Y-m-d');
  $file = "$dir/learning-$today.sqlite";
  if (is_file($file)) return;
  if (!is_dir($dir)) @mkdir($dir, 0755, true);
  try {
    $db->exec('VACUUM INTO ' . $db->quote($file));
  } catch (Throwable $e) {
    @copy(LEARN_DIR . '/learning.sqlite', $file);
  }
  $all = glob("$dir/learning-*.sqlite") ?: [];
  rsort($all);
  $keepDaily = array_slice($all, 0, 14);
  $monthly = [];
  foreach ($all as $f) {
    if (preg_match('/learning-(\d{4}-\d{2})-01\.sqlite$/', $f, $m)) $monthly[$m[1]] = $f;
  }
  $keep = array_merge($keepDaily, array_slice(array_values($monthly), 0, 12));
  foreach ($all as $f) if (!in_array($f, $keep, true)) @unlink($f);
}

function learn_str($v, int $max, string $re = ''): ?string {
  if (!is_string($v)) return null;
  if (strlen($v) > $max || $v === '') return null;
  if ($re !== '' && !preg_match($re, $v)) return null;
  return $v;
}

/* A clean copy of one event, or null when anything is off. */
function learn_clean($e, string $child, int $now): ?array {
  if (!is_array($e)) return null;
  $id = learn_str($e['id'] ?? null, 80, '/^[A-Za-z0-9._-]{3,80}$/');
  $kind = in_array($e['kind'] ?? 'answer', LEARN_KINDS, true) ? (string) ($e['kind'] ?? 'answer') : null;
  $day = learn_str($e['day'] ?? null, 10, '/^\d{4}-\d{2}-\d{2}$/');
  $ts = is_int($e['ts'] ?? null) || is_float($e['ts'] ?? null) ? (int) $e['ts'] : 0;
  if (!$id || !$kind || !$day || ($e['child'] ?? '') !== $child) return null;
  if ($ts < ($now - LEARN_PAST_DAYS * 86400) * 1000 || $ts > ($now + 86400) * 1000) return null;
  $out = ['id' => $id, 'v' => (int) ($e['v'] ?? 1), 'kind' => $kind, 'child' => $child, 'ts' => $ts, 'day' => $day];
  if ($kind === 'answer') {
    $q = learn_str($e['q'] ?? null, 160, '/^[^\x00-\x1f<>]+$/u');
    if ($q === null) return null;
    $out += [
      'q' => $q,
      'sub' => (string) (learn_str($e['sub'] ?? '', 24, '/^[a-z0-9-]*$/') ?? ''),
      'act' => (string) (learn_str($e['act'] ?? '', 16, '/^[a-z]+$/') ?? ''),
      'run' => (string) (learn_str($e['run'] ?? '', 60, '/^[A-Za-z0-9._-]*$/') ?? ''),
      'ev' => in_array($e['ev'] ?? '', LEARN_EV, true) ? $e['ev'] : 'typed',
      'of' => $of = max(1, min(100, (int) ($e['of'] ?? 1))),
      'earned' => max(0, min($of, (int) ($e['earned'] ?? 0))),
      'mark' => in_array($e['mark'] ?? '', ['auto', 'ai', 'self', 'parent'], true) ? $e['mark'] : 'auto',
      'ver' => in_array($e['ver'] ?? '', ['verified', 'unverified', 'pending'], true) ? $e['ver'] : 'verified',
      'help' => array_values(array_intersect(is_array($e['help'] ?? null) ? $e['help'] : [], LEARN_HELP)),
      'src' => ($e['src'] ?? '') === 'rebuilt' ? 'rebuilt' : 'live',
      'conf' => ($e['conf'] ?? '') === 'uncertain' ? 'uncertain' : 'firm',
    ];
  } elseif ($kind === 'correction' || $kind === 'void') {
    $ref = learn_str($e['ref'] ?? null, 80, '/^[A-Za-z0-9._-]{3,80}$/');
    if (!$ref) return null;
    $out += ['ref' => $ref, 'by' => 'parent', 'reason' => (string) (learn_str($e['reason'] ?? '', 40, '/^[a-z-]*$/') ?? '')];
    if ($kind === 'correction') {
      $out['earned'] = max(0, min(100, (int) ($e['earned'] ?? 0)));
      $out['ver'] = 'verified';
      if (isset($e['ticket'])) $out['ticket'] = (int) $e['ticket'];
    }
  } else {
    $out['q'] = (string) (learn_str($e['q'] ?? '', 160, '/^[^\x00-\x1f<>]+$/u') ?? '');
  }
  return $out;
}

/* Store a device's events; returns the ids now on the server and the child's latest seq. */
/* $guard (optional): fn(array $clean, array $batch): ?string — a reason to refuse one event (child pushes:
   corrections need an approved ticket, no voids). Refused events come back by id with their reason. */
function learn_push(string $child, array $events, ?callable $guard = null): array {
  if (count($events) > LEARN_MAX_EVENTS) throw new RuntimeException('too_many');
  $db = learn_db();
  $now = time();
  $ins = $db->prepare('INSERT OR IGNORE INTO events (id, child, ts, day, q, kind, body, rcv) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  $ok = [];
  $refused = [];
  $batch = [];
  foreach ($events as $e) { $c = learn_clean($e, $child, $now); if ($c) $batch[$c['id']] = $c; }
  $db->beginTransaction();
  foreach ($events as $e) {
    $c = learn_clean($e, $child, $now);
    $id = is_array($e) ? (string) ($e['id'] ?? '') : '';
    if (!$c) { $refused[] = ['id' => substr($id, 0, 80), 'why' => 'invalid']; continue; }
    $why = $guard ? $guard($c, $batch) : null;
    if ($why !== null) { $refused[] = ['id' => $c['id'], 'why' => $why]; continue; }
    $ins->execute([$c['id'], $child, $c['ts'], $c['day'], $c['q'] ?? '', $c['kind'], json_encode($c, JSON_UNESCAPED_UNICODE), $now]);
    $ok[] = $c['id'];
  }
  $db->commit();
  return ['accepted' => $ok, 'rejected' => count($refused), 'refused' => $refused, 'seq' => learn_latest($child)];
}

/* One stored event of a child (or null). */
function learn_event(string $child, string $id): ?array {
  $s = learn_db()->prepare('SELECT body FROM events WHERE child = ? AND id = ?');
  $s->execute([$child, $id]);
  $b = $s->fetchColumn();
  return $b ? json_decode((string) $b, true) : null;
}

function learn_latest(string $child): int {
  $s = learn_db()->prepare('SELECT MAX(seq) FROM events WHERE child = ?');
  $s->execute([$child]);
  return (int) ($s->fetchColumn() ?: 0);
}

/* The child's events after a sequence number, a page at a time. */
function learn_pull(string $child, int $since, int $limit = LEARN_PULL_PAGE): array {
  $s = learn_db()->prepare('SELECT seq, body FROM events WHERE child = ? AND seq > ? ORDER BY seq LIMIT ?');
  $s->execute([$child, $since, $limit + 1]);
  $rows = $s->fetchAll();
  $more = count($rows) > $limit;
  if ($more) array_pop($rows);
  return [
    'events' => array_map(fn($r) => json_decode($r['body'], true), $rows),
    'seq' => $rows ? (int) end($rows)['seq'] : $since,
    'more' => $more,
  ];
}

/* Grown-ups: per child, how many events and when they last arrived. */
function learn_summary(): array {
  $rows = learn_db()->query('SELECT child, COUNT(*) AS n, MAX(rcv) AS last, MIN(day) AS first_day, MAX(day) AS last_day FROM events GROUP BY child ORDER BY child')->fetchAll();
  return ['children' => array_map(fn($r) => ['child' => $r['child'], 'events' => (int) $r['n'], 'last' => (int) $r['last'], 'from' => $r['first_day'], 'to' => $r['last_day']], $rows)];
}

function learn_export(string $child): array {
  $s = learn_db()->prepare('SELECT body FROM events WHERE child = ? ORDER BY seq');
  $s->execute([$child]);
  return ['child' => $child, 'events' => array_map(fn($b) => json_decode($b, true), $s->fetchAll(PDO::FETCH_COLUMN))];
}

/* Delete a child's learning history (account removed, or "delete learning history"). */
function learn_delete(string $child): array {
  $s = learn_db()->prepare('DELETE FROM events WHERE child = ?');
  $s->execute([$child]);
  return ['child' => $child, 'deleted' => $s->rowCount()];
}

/* What a child's own device may send: answers and views. A correction only for an "I was right" of this child that a
   grown-up decided in Messages (approved/done = the marks, declined = 0), pointing at that child's pending or
   self-marked answer and never above its marks. Voids only from Grown-ups (admin-void). */
function learn_child_guard(string $child, array $c, array $batch): ?string {
  if ($c['kind'] === 'void') return 'grown-ups only';
  if ($c['kind'] !== 'correction') return null;
  $ticket = (int) ($c['ticket'] ?? 0);
  if ($ticket <= 0 || !is_file(__DIR__ . '/ticketdb.php')) return 'no ticket';
  require_once __DIR__ . '/ticketdb.php';
  try {
    $s = tdb()->prepare("SELECT t.status, t.qid FROM tickets t JOIN reports r ON r.ticket_id = t.id
      WHERE t.id = ? AND t.kind = 'overrule' AND r.child = ? LIMIT 1");
    $s->execute([$ticket, $child]);
    $row = $s->fetch();
  } catch (Throwable $e) { return 'no ticket'; }
  if (!$row) return 'no ticket';
  $status = (string) $row['status'];
  $earned = (int) ($c['earned'] ?? 0);
  if ($earned > 0 && !in_array($status, ['approved', 'done'], true)) return 'not approved';
  if ($earned === 0 && $status !== 'declined') return 'not declined';
  $ref = $batch[$c['ref']] ?? learn_event($child, (string) $c['ref']);
  if (!$ref || ($ref['kind'] ?? 'answer') !== 'answer') return 'no answer';
  if (!in_array($ref['ver'] ?? '', ['pending', 'unverified'], true) && ($ref['mark'] ?? '') !== 'self') return 'not pending';
  if ($earned > (int) ($ref['of'] ?? 1)) return 'too many marks';
  /* the answer must be the question the message was about (a vocab key "item|direction" = its item) */
  $base = fn($k) => explode('|', (string) $k)[0];
  if ($base($ref['q'] ?? '') === '' || $base($ref['q'] ?? '') !== $base($row['qid'] ?? '')) return 'other question';
  /* one correction per message: never a second one, in this push or stored earlier */
  static $used = [];
  if (isset($used["$child#$ticket"])) return 'already used';
  try {
    $u = learn_db()->prepare("SELECT 1 FROM events WHERE child = ? AND kind = 'correction' AND json_extract(body, '$.ticket') = ? LIMIT 1");
    $u->execute([$child, $ticket]);
    if ($u->fetchColumn()) return 'already used';
  } catch (Throwable $e) { return 'already used'; }
  $used["$child#$ticket"] = true;
  return null;
}

