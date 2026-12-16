<?php
/*
 * Tickets: feedback, ideas, problems, school sheets and flagged or
 * overruled questions, kept in a SQLite database for the parent to
 * review (Grown-ups → Messages). Endpoint: api/tickets.php.
 *
 *   tickets  one row per thing to review (kind, status, title, the question
 *            it is about, the grown-up's reply and private note)
 *   reports  who sent it — one row per child per send. Flags of the same
 *            question for the same reason, and "I was right" on the same
 *            question with the same answer, join the open ticket instead of
 *            making a new one (reporters counts them)
 *   files    photos / PDFs of uploaded sheets (state/ticket-files/<id>/)
 *   events   history: created, joined, status changes, replies, notes
 *
 * Kinds: flag (a question looks wrong), overrule ("I was right" pressed),
 * bug (something's not working), idea (a feature wish), feedback (anything),
 * sheet (a school sheet to add — nothing is added before the parent approves).
 * Statuses: new → seen → planned / approved → done | declined.
 *
 * A child sees their own sends (and the reply) with the id + key that
 * submit returned, kept on their device; nothing else is readable without
 * the upload password.
 */

declare(strict_types=1);

if (!defined('TICKETS_DIR')) define('TICKETS_DIR', STATE_DIR);
const TICKET_KINDS = ['flag', 'overrule', 'bug', 'idea', 'feedback', 'sheet'];
const TICKET_STATUSES = ['new', 'seen', 'planned', 'approved', 'done', 'declined'];
const TICKET_OPEN = ['new', 'seen'];                     // a new report may still join these
const TICKET_REASONS = ['drawing', 'question', 'answer', 'marking', 'spelling', 'fact', 'other'];
const TICKET_FILE_TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'application/pdf' => 'pdf'];
const TICKET_MAX_FILES = 8;
const TICKET_MAX_FILE = 8 * 1024 * 1024;
const TICKET_FILES_CAP = 400 * 1024 * 1024;              // all uploaded sheets together
const TICKET_PER_DAY = 600;                              // new tickets a day, everyone together

function tdb(): PDO {
  static $db = null;
  if ($db) return $db;
  if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    throw new RuntimeException('This server has no SQLite (PDO sqlite) — messages can\'t be saved');
  }
  if (!is_dir(TICKETS_DIR)) @mkdir(TICKETS_DIR, 0755, true);
  $db = new PDO('sqlite:' . TICKETS_DIR . '/tickets.sqlite', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);
  $db->exec('PRAGMA busy_timeout = 5000');
  $db->exec('PRAGMA foreign_keys = ON');
  $db->exec(<<<SQL
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      title TEXT NOT NULL,
      area TEXT NOT NULL DEFAULT '',
      route TEXT NOT NULL DEFAULT '',
      bank TEXT NOT NULL DEFAULT '',
      qid TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      snapshot TEXT NOT NULL DEFAULT '{}',
      merge_key TEXT NOT NULL DEFAULT '',
      reporters INTEGER NOT NULL DEFAULT 1,
      reply TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created TEXT NOT NULL,
      updated TEXT NOT NULL,
      closed TEXT
    );
    CREATE INDEX IF NOT EXISTS tickets_status ON tickets(status);
    CREATE INDEX IF NOT EXISTS tickets_merge ON tickets(merge_key);
    CREATE INDEX IF NOT EXISTS tickets_qid ON tickets(bank, qid);
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
      child TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      message TEXT NOT NULL DEFAULT '',
      answer TEXT NOT NULL DEFAULT '',
      snapshot TEXT NOT NULL DEFAULT '{}',
      key_hash TEXT NOT NULL,
      created TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reports_ticket ON reports(ticket_id);
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL,
      path TEXT NOT NULL,
      created TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS files_ticket ON files(ticket_id);
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
      ts TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS events_ticket ON events(ticket_id);
  SQL);
  return $db;
}

function t_now(): string { return gmdate('c'); }

/* Plain text, trimmed, control characters out, at most $max characters. */
function t_text($v, int $max): string {
  if (!is_string($v) && !is_int($v) && !is_float($v)) return '';
  $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', trim((string) $v)) ?? '';
  return mb_substr($s, 0, $max);
}

/* A token-like id: letters, digits, - _ . : | / */
function t_id($v, int $max = 80): string {
  $s = is_string($v) ? trim($v) : '';
  return preg_match('/^[A-Za-z0-9_.:|\/-]{1,' . $max . '}$/', $s) ? $s : '';
}

function t_event(int $id, string $action, string $detail = ''): void {
  tdb()->prepare('INSERT INTO events (ticket_id, ts, action, detail) VALUES (?, ?, ?, ?)')
    ->execute([$id, t_now(), $action, mb_substr($detail, 0, 2000)]);
}

/* The question snapshot the app sends (stem, answers, picture…): a small JSON object, kept as given. */
function t_snapshot($v): string {
  if (!is_array($v)) return '{}';
  $clean = [];
  foreach ($v as $k => $val) {
    if (!is_string($k) || !preg_match('/^[a-zA-Z]{1,20}$/', $k)) continue;
    if (is_string($val)) $clean[$k] = mb_substr($val, 0, $k === 'svg' ? 60000 : 2000);
    elseif (is_bool($val) || is_int($val) || is_float($val)) $clean[$k] = $val;
    elseif (is_array($val)) $clean[$k] = array_slice(array_map(fn($x) => is_scalar($x) ? mb_substr((string) $x, 0, 300) : '', array_values($val)), 0, 20);
  }
  $json = json_encode($clean, JSON_UNESCAPED_UNICODE);
  return ($json !== false && strlen($json) <= 70000) ? $json : '{}';
}

/* Who sent it: child id (finn, oskar, g + 8 letters), first name, year; verified when the board token matches. */
function t_child(array $req): array {
  $id = is_string($req['child'] ?? null) && preg_match('/^(finn|oskar|g[a-z]{8})$/', $req['child']) ? $req['child'] : '';
  $name = kids_name($req['name'] ?? '');
  $year = in_array($req['year'] ?? '', ['Year 1', 'Year 6', 'Year 7', 'Year 8'], true) ? $req['year'] : '';
  $verified = $id !== '' && kids_check_token($id, $req['token'] ?? null) ? 1 : 0;
  return [$id, $name, $year, $verified];
}

/* Decoded, type-checked uploads: [[name, mime, bytes], …] */
function t_files($files): array {
  if ($files === null || $files === []) return [];
  if (!is_array($files) || count($files) > TICKET_MAX_FILES) throw new InvalidArgumentException('Up to ' . TICKET_MAX_FILES . ' files at a time');
  $out = [];
  foreach ($files as $f) {
    $mime = (string) ($f['media_type'] ?? '');
    if (!isset(TICKET_FILE_TYPES[$mime])) throw new InvalidArgumentException('Photos (JPEG, PNG) or PDF only');
    $bytes = base64_decode((string) ($f['data'] ?? ''), true);
    if ($bytes === false || $bytes === '' || strlen($bytes) > TICKET_MAX_FILE) throw new InvalidArgumentException('A file is empty or too large');
    $magic = ['image/jpeg' => "\xFF\xD8\xFF", 'image/png' => "\x89PNG", 'application/pdf' => '%PDF'][$mime];
    if (strncmp($bytes, $magic, strlen($magic)) !== 0) throw new InvalidArgumentException('A file isn\'t what it says it is');
    $name = t_text($f['name'] ?? '', 80);
    $out[] = [$name !== '' ? $name : 'page', $mime, $bytes];
  }
  return $out;
}

/*
 * A child's send. Returns ['id', 'key', 'joined'] — the key lets this
 * device read the ticket's status and reply later (ticket_mine).
 */
function ticket_submit(array $req): array {
  $kind = (string) ($req['kind'] ?? '');
  if (!in_array($kind, TICKET_KINDS, true)) throw new InvalidArgumentException('Unknown kind');
  [$child, $name, $year, $verified] = t_child($req);
  $reason = in_array($req['reason'] ?? '', TICKET_REASONS, true) ? $req['reason'] : '';
  $message = t_text($req['message'] ?? '', 3000);
  $answer = t_text($req['answer'] ?? '', 300);
  $title = t_text($req['title'] ?? '', 160);
  $area = t_id($req['area'] ?? '', 30);
  $route = t_text($req['route'] ?? '', 200);
  $bank = t_id($req['bank'] ?? '', 40);
  $qid = t_id($req['qid'] ?? '', 120);
  $snapshot = t_snapshot($req['snapshot'] ?? null);
  $files = $kind === 'sheet' ? t_files($req['files'] ?? null) : [];

  if (in_array($kind, ['flag', 'overrule'], true) && $qid === '') throw new InvalidArgumentException('Which question?');
  if (in_array($kind, ['bug', 'idea', 'feedback'], true) && $message === '') throw new InvalidArgumentException('Write a few words first');
  if ($kind === 'sheet' && !$files && $message === '') throw new InvalidArgumentException('Add a photo of the sheet');
  if ($title === '') $title = $message !== '' ? mb_substr($message, 0, 80) : ucfirst($kind);

  $mergeKey = '';
  if ($kind === 'overrule') $mergeKey = 'o|' . $bank . '|' . $qid . '|' . mb_strtolower(preg_replace('/\s+/u', ' ', $answer) ?? '');
  if ($kind === 'flag') $mergeKey = 'f|' . $bank . '|' . $qid . '|' . $reason;

  $db = tdb();
  if ($files) {
    $used = (int) $db->query('SELECT COALESCE(SUM(size), 0) FROM files')->fetchColumn();
    if ($used + array_sum(array_map(fn($f) => strlen($f[2]), $files)) > TICKET_FILES_CAP) {
      throw new RuntimeException('The server\'s space for sheets is full — tell a grown-up');
    }
  }
  $key = bin2hex(random_bytes(12));
  $now = t_now();
  $db->beginTransaction();
  try {
    $joined = false;
    $id = 0;
    if ($mergeKey !== '') {
      $q = $db->prepare('SELECT id FROM tickets WHERE merge_key = ? AND status IN (' . implode(',', array_fill(0, count(TICKET_OPEN), '?')) . ') ORDER BY id DESC LIMIT 1');
      $q->execute([$mergeKey, ...TICKET_OPEN]);
      $id = (int) ($q->fetchColumn() ?: 0);
      $joined = $id > 0;
    }
    if ($joined) {
      $db->prepare('UPDATE tickets SET reporters = reporters + 1, updated = ? WHERE id = ?')->execute([$now, $id]);
    } else {
      $today = (int) $db->query("SELECT COUNT(*) FROM tickets WHERE created >= '" . gmdate('Y-m-d') . "'")->fetchColumn();
      if ($today >= TICKET_PER_DAY) throw new RuntimeException('Lots of messages today already — try again tomorrow');
      $db->prepare('INSERT INTO tickets (kind, title, area, route, bank, qid, reason, snapshot, merge_key, created, updated)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        ->execute([$kind, $title, $area, $route, $bank, $qid, $reason, $snapshot, $mergeKey, $now, $now]);
      $id = (int) $db->lastInsertId();
    }
    $db->prepare('INSERT INTO reports (ticket_id, child, name, year, verified, message, answer, snapshot, key_hash, created)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute([$id, $child, $name, $year, $verified, $message, $answer, $joined ? $snapshot : '{}', hash('sha256', $key), $now]);
    t_event($id, $joined ? 'joined' : 'created', $name !== '' ? $name : ($child !== '' ? $child : 'someone'));

    if ($files) {
      $dir = TICKETS_DIR . "/ticket-files/$id";
      if (!is_dir($dir) && !@mkdir($dir, 0755, true)) throw new RuntimeException('The server could not save the files');
      foreach ($files as $n => [$fname, $mime, $bytes]) {
        $path = "ticket-files/$id/" . ($n + 1) . '-' . bin2hex(random_bytes(4)) . '.' . TICKET_FILE_TYPES[$mime];
        if (@file_put_contents(TICKETS_DIR . "/$path", $bytes, LOCK_EX) === false) throw new RuntimeException('The server could not save the files');
        $db->prepare('INSERT INTO files (ticket_id, name, mime, size, path, created) VALUES (?, ?, ?, ?, ?, ?)')
          ->execute([$id, $fname, $mime, strlen($bytes), $path, $now]);
      }
    }
    $db->commit();
  } catch (Throwable $e) {
    $db->rollBack();
    throw $e;
  }
  return ['id' => $id, 'key' => $key, 'joined' => $joined];
}

/* A device's own sends: [{id, key}] → status, reply, updated (unknown or wrong keys are left out). */
function ticket_mine(array $req): array {
  $list = is_array($req['tickets'] ?? null) ? array_slice($req['tickets'], 0, 200) : [];
  $q = tdb()->prepare('SELECT t.id, t.kind, t.status, t.title, t.reply, t.updated, t.reporters
                       FROM tickets t JOIN reports r ON r.ticket_id = t.id WHERE t.id = ? AND r.key_hash = ? LIMIT 1');
  $out = [];
  foreach ($list as $t) {
    $id = (int) ($t['id'] ?? 0);
    $key = is_string($t['key'] ?? null) ? $t['key'] : '';
    if ($id <= 0 || !preg_match('/^[a-f0-9]{24}$/', $key)) continue;
    $q->execute([$id, hash('sha256', $key)]);
    if ($row = $q->fetch()) $out[] = $row + ['id' => $id];
  }
  return ['tickets' => $out];
}

/* ---------- the parent's side (upload password, checked by the endpoint) ---------- */

function ticket_counts(): array {
  $rows = tdb()->query('SELECT kind, status, COUNT(*) AS n FROM tickets GROUP BY kind, status')->fetchAll();
  return array_map(fn($r) => ['kind' => $r['kind'], 'status' => $r['status'], 'n' => (int) $r['n']], $rows);
}

function ticket_list(array $req): array {
  $where = [];
  $args = [];
  $status = $req['status'] ?? '';
  if ($status === 'open') { $where[] = "t.status IN ('new','seen','planned','approved')"; }
  elseif ($status === 'closed') { $where[] = "t.status IN ('done','declined')"; }
  elseif (in_array($status, TICKET_STATUSES, true)) { $where[] = 't.status = ?'; $args[] = $status; }
  if (in_array($req['kind'] ?? '', TICKET_KINDS, true)) { $where[] = 't.kind = ?'; $args[] = $req['kind']; }
  $sql = "SELECT t.id, t.kind, t.status, t.title, t.area, t.bank, t.qid, t.reason, t.reporters, t.created, t.updated,
                 (SELECT GROUP_CONCAT(DISTINCT CASE WHEN r.name <> '' THEN r.name ELSE r.child END) FROM reports r WHERE r.ticket_id = t.id) AS names,
                 (SELECT COUNT(*) FROM files f WHERE f.ticket_id = t.id) AS files
          FROM tickets t" . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . '
          ORDER BY CASE t.status WHEN \'new\' THEN 0 ELSE 1 END, t.updated DESC LIMIT 500';
  $q = tdb()->prepare($sql);
  $q->execute($args);
  return ['tickets' => $q->fetchAll(), 'counts' => ticket_counts()];
}

function ticket_get(array $req): array {
  $id = (int) ($req['id'] ?? 0);
  $db = tdb();
  $q = $db->prepare('SELECT * FROM tickets WHERE id = ?');
  $q->execute([$id]);
  $t = $q->fetch();
  if (!$t) throw new InvalidArgumentException('No such message');
  $t['snapshot'] = json_decode($t['snapshot'], true) ?: new stdClass();
  unset($t['merge_key']);
  $r = $db->prepare('SELECT id, child, name, year, verified, message, answer, snapshot, created FROM reports WHERE ticket_id = ? ORDER BY id');
  $r->execute([$id]);
  $t['reports'] = array_map(function ($x) {
    $x['snapshot'] = json_decode($x['snapshot'], true) ?: null;
    return $x;
  }, $r->fetchAll());
  $f = $db->prepare('SELECT id, name, mime, size, created FROM files WHERE ticket_id = ? ORDER BY id');
  $f->execute([$id]);
  $t['files'] = $f->fetchAll();
  $e = $db->prepare('SELECT ts, action, detail FROM events WHERE ticket_id = ? ORDER BY id');
  $e->execute([$id]);
  $t['events'] = $e->fetchAll();
  /* other tickets about the same question */
  if ($t['qid'] !== '') {
    $o = $db->prepare('SELECT id, kind, status, title, reporters FROM tickets WHERE bank = ? AND qid = ? AND id <> ? ORDER BY id DESC LIMIT 20');
    $o->execute([$t['bank'], $t['qid'], $id]);
    $t['related'] = $o->fetchAll();
  } else {
    $t['related'] = [];
  }
  return $t;
}

function ticket_file(array $req): array {
  $q = tdb()->prepare('SELECT name, mime, path FROM files WHERE id = ? AND ticket_id = ?');
  $q->execute([(int) ($req['file'] ?? 0), (int) ($req['id'] ?? 0)]);
  $f = $q->fetch();
  if (!$f) throw new InvalidArgumentException('No such file');
  $bytes = @file_get_contents(TICKETS_DIR . '/' . $f['path']);
  if ($bytes === false) throw new RuntimeException('The file is missing on the server');
  return ['name' => $f['name'], 'media_type' => $f['mime'], 'data' => base64_encode($bytes)];
}

/* Status, reply to the child, private note — each change goes in the history. */
function ticket_update(array $req): array {
  $id = (int) ($req['id'] ?? 0);
  $db = tdb();
  $q = $db->prepare('SELECT status, reply, note FROM tickets WHERE id = ?');
  $q->execute([$id]);
  $t = $q->fetch();
  if (!$t) throw new InvalidArgumentException('No such message');
  $set = [];
  $args = [];
  $now = t_now();
  if (array_key_exists('status', $req) && $req['status'] !== $t['status']) {
    if (!in_array($req['status'], TICKET_STATUSES, true)) throw new InvalidArgumentException('Unknown status');
    $set[] = 'status = ?'; $args[] = $req['status'];
    $set[] = 'closed = ?'; $args[] = in_array($req['status'], ['done', 'declined'], true) ? $now : null;
    t_event($id, 'status', "{$t['status']} → {$req['status']}");
  }
  if (array_key_exists('reply', $req)) {
    $reply = t_text($req['reply'], 2000);
    if ($reply !== $t['reply']) { $set[] = 'reply = ?'; $args[] = $reply; t_event($id, 'reply', $reply); }
  }
  if (array_key_exists('note', $req)) {
    $note = t_text($req['note'], 4000);
    if ($note !== $t['note']) { $set[] = 'note = ?'; $args[] = $note; t_event($id, 'note', $note); }
  }
  if ($set) {
    $set[] = 'updated = ?'; $args[] = $now;
    $args[] = $id;
    $db->prepare('UPDATE tickets SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($args);
  }
  return ticket_get(['id' => $id]);
}

/* Gone for good, with its files (spam, or a sheet that's been added and isn't needed any more). */
function ticket_delete(array $req): array {
  $id = (int) ($req['id'] ?? 0);
  $db = tdb();
  $f = $db->prepare('SELECT path FROM files WHERE ticket_id = ?');
  $f->execute([$id]);
  foreach ($f->fetchAll() as $row) @unlink(TICKETS_DIR . '/' . $row['path']);
  @rmdir(TICKETS_DIR . "/ticket-files/$id");
  $db->prepare('DELETE FROM tickets WHERE id = ?')->execute([$id]);
  return ['deleted' => $id];
}

/* Everything (no file contents), for keeping or for working through with Claude. */
function ticket_export(array $req = []): array {
  $db = tdb();
  $tickets = $db->query('SELECT * FROM tickets ORDER BY id')->fetchAll();
  $reports = $db->query('SELECT id, ticket_id, child, name, year, verified, message, answer, snapshot, created FROM reports ORDER BY id')->fetchAll();
  $files = $db->query('SELECT id, ticket_id, name, mime, size, created FROM files ORDER BY id')->fetchAll();
  $events = $db->query('SELECT ticket_id, ts, action, detail FROM events ORDER BY id')->fetchAll();
  $by = [];
  foreach ($tickets as $t) {
    unset($t['merge_key']);
    $t['snapshot'] = json_decode($t['snapshot'], true) ?: new stdClass();
    $by[$t['id']] = $t + ['reports' => [], 'files' => [], 'events' => []];
  }
  foreach ($reports as $r) { $r['snapshot'] = json_decode($r['snapshot'], true) ?: null; $by[$r['ticket_id']]['reports'][] = $r; }
  foreach ($files as $f) $by[$f['ticket_id']]['files'][] = $f;
  foreach ($events as $e) $by[$e['ticket_id']]['events'][] = $e;
  return ['exported' => t_now(), 'tickets' => array_values($by)];
}

/* At most one email an hour about new messages (config alert_email). */
/* The site's address, for links in emails: config site_url, else worked out from this request
   (https://<host>/<folder>/ — the folder the api/ directory sits in, so the staging copy links to itself). */
function ticket_site_url(array $config): string {
  $u = (string) ($config['site_url'] ?? '');
  if ($u !== '' && preg_match('~^https://[a-z0-9.-]+(/[A-Za-z0-9._/-]*)?$~', $u)) return rtrim($u, '/') . '/';
  $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
  if (!preg_match('/^[a-z0-9.-]+(:\d+)?$/', $host)) return '';
  $dir = rtrim(str_replace('\\', '/', dirname(dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/api/x.php')))), '/');
  if (!preg_match('~^[A-Za-z0-9._/-]*$~', $dir)) $dir = '';
  $local = preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $host);
  return ($local ? 'http' : 'https') . "://{$host}{$dir}/";
}

function ticket_alert(array $config, string $kind, string $title, int $id = 0): void {
  $to = (string) ($config['alert_email'] ?? '');
  if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) return;
  $file = TICKETS_DIR . '/tickets-alert.json';
  $d = json_decode((string) @file_get_contents($file), true);
  if (!is_array($d)) $d = ['last' => 0, 'pending' => 0];
  $d['pending']++;
  if (time() - (int) $d['last'] < 3600) { @file_put_contents($file, json_encode($d), LOCK_EX); return; }
  $n = $d['pending'];
  @file_put_contents($file, json_encode(['last' => time(), 'pending' => 0]), LOCK_EX);
  $from = (string) ($config['alert_from'] ?? '');
  $headers = $from !== '' && filter_var($from, FILTER_VALIDATE_EMAIL) ? "From: {$from}\r\n" : '';
  $site = ticket_site_url($config);
  $body = "Study Den has {$n} new message" . ($n === 1 ? '' : 's') . " since the last email.\n"
    . "Latest: [{$kind}] {$title}\n"
    . ($site !== '' && $id > 0 ? "Open it: {$site}#/grown-ups/messages/{$id}\n" : '')
    . "\nRead and answer them in Grown-ups → Messages" . ($site !== '' ? ": {$site}#/grown-ups/messages" : '') . "\n"
    . "(The page asks for your Grown-ups password.)\n";
  @mail($to, 'Study Den: new messages from the children', $body, $headers . "Content-Type: text/plain; charset=utf-8\r\n");
}
