<?php
/*
 * Teachers: invited accounts and the curriculum plans they send in, kept in
 * a SQLite database (state/teach.sqlite) for the parent to turn into
 * practice (Grown-ups → Teachers, Grown-ups → Curriculum plans).
 * Endpoint: api/teach.php.
 *
 *   teachers   one row per invited teacher: display name (also the sign-in
 *              name), subjects, status invited → active (→ off), password
 *              hash, token generation, the open invite (sha256 of the token
 *              only, and when it runs out), sign-in failures and lock
 *   plans      what a teacher sends: subject, year, forms, topic, when it's
 *              taught, the assessment, what pupils should know, key words,
 *              common mistakes, links pupils may use — plus the parent's
 *              status, reply (the teacher sees it) and private note
 *   plan_files worksheets / booklets (photos, PDF) in state/plan-files/<id>/
 *   plan_events history: sent, updated, status, reply, note
 *
 * Teachers never see anything about children: no accounts, activity,
 * League or learning model. They see their own plans and the replies.
 *
 * Invites: the parent makes one (name + subjects); the link carries a
 * random token, kept only as its sha256 here, good for 14 days and once.
 * Opening it lets the teacher choose a password (10+ characters). A new
 * invite for the same teacher resets the password and signs them out.
 * Sessions: token = HMAC(secret, "teacher|id|gen"); off/re-invite bumps gen.
 */

declare(strict_types=1);

if (!defined('TEACH_DIR')) define('TEACH_DIR', STATE_DIR);
const TEACH_SUBJECTS = ['maths' => 'Maths', 'science' => 'Science', 'english' => 'English', 'german' => 'German',
  'french' => 'French', 'spanish' => 'Spanish', 'mandarin' => 'Mandarin', 'geography' => 'Geography',
  'history' => 'History', 'rs' => 'RS', 'computing' => 'Computing', 'other' => 'Other'];
const TEACH_YEARS = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6', 'Year 7', 'Year 8', 'Year 9',
  'Year 10', 'Year 11', 'Sixth form'];
const TEACH_STATUSES = ['new', 'seen', 'preparing', 'needs-info', 'live', 'declined'];
const TEACH_EDITABLE = ['new', 'seen', 'needs-info'];       // a teacher may still change the plan
const TEACH_INVITE_SECS = 14 * 86400;
const TEACH_MIN_PASSWORD = 10;
const TEACH_MAX_FILES = 12;                                  // per plan, all sends together
const TEACH_FILES_CAP = 400 * 1024 * 1024;                   // all plans together
const TEACH_PLANS_PER_DAY = 60;                              // new plans a day, every teacher together

function teach_db(): PDO {
  static $db = null;
  if ($db) return $db;
  if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    throw new RuntimeException('This server has no SQLite (PDO sqlite) — teachers can\'t be saved');
  }
  if (!is_dir(TEACH_DIR)) @mkdir(TEACH_DIR, 0755, true);
  $db = new PDO('sqlite:' . TEACH_DIR . '/teach.sqlite', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);
  $db->exec('PRAGMA busy_timeout = 5000');
  $db->exec('PRAGMA foreign_keys = ON');
  $db->exec(<<<SQL
    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      subjects TEXT NOT NULL DEFAULT '[]',
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'invited',
      hash TEXT NOT NULL DEFAULT '',
      gen INTEGER NOT NULL DEFAULT 0,
      invite_hash TEXT NOT NULL DEFAULT '',
      invite_expires INTEGER NOT NULL DEFAULT 0,
      fails TEXT NOT NULL DEFAULT '[]',
      lock_until INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL,
      last_login TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      subject TEXT NOT NULL,
      year TEXT NOT NULL,
      forms TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      starts TEXT NOT NULL DEFAULT '',
      ends TEXT NOT NULL DEFAULT '',
      assess_date TEXT NOT NULL DEFAULT '',
      assess_name TEXT NOT NULL DEFAULT '',
      objectives TEXT NOT NULL DEFAULT '',
      keywords TEXT NOT NULL DEFAULT '',
      mistakes TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      links TEXT NOT NULL DEFAULT '[]',
      reply TEXT NOT NULL DEFAULT '',
      private_note TEXT NOT NULL DEFAULT '',
      created TEXT NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS plans_teacher ON plans(teacher_id);
    CREATE INDEX IF NOT EXISTS plans_status ON plans(status);
    CREATE TABLE IF NOT EXISTS plan_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      mime TEXT NOT NULL,
      path TEXT NOT NULL,
      size INTEGER NOT NULL,
      created TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS plan_files_plan ON plan_files(plan_id);
    CREATE TABLE IF NOT EXISTS plan_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
      ts TEXT NOT NULL,
      who TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS plan_events_plan ON plan_events(plan_id);
  SQL);
  return $db;
}

function teach_fail(string $message): void { throw new InvalidArgumentException($message); }

/* ---------- accounts ---------- */

/* A teacher's name as they'd sign a letter: "Ms Smith", "Herr Weber", "Sam Jones" — letters, spaces, . ' -, 2–40. */
function teach_name($v): string {
  $n = is_string($v) ? trim((string) preg_replace('/\s+/u', ' ', $v)) : '';
  if (class_exists('Normalizer')) $n = (string) Normalizer::normalize($n, Normalizer::FORM_C);
  return (mb_strlen($n) >= 2 && mb_strlen($n) <= 40 && preg_match("/^\\p{L}[\\p{L} .'’-]*$/u", $n)) ? $n : '';
}

function teach_subjects($v): array {
  $out = [];
  foreach ((array) $v as $s) if (is_string($s) && isset(TEACH_SUBJECTS[$s]) && !in_array($s, $out, true)) $out[] = $s;
  return $out;
}

function teach_token(string $id, int $gen): string {
  return substr(hash_hmac('sha256', "teacher|$id|$gen", kids_secret()), 0, 40);
}

function teach_row(string $id): ?array {
  $q = teach_db()->prepare('SELECT * FROM teachers WHERE id = ?');
  $q->execute([$id]);
  return $q->fetch() ?: null;
}

/* The signed-in teacher for {teacher, token}, or an error. Only active accounts. */
function teach_auth(array $req): array {
  $id = is_string($req['teacher'] ?? null) ? $req['teacher'] : '';
  $t = preg_match('/^t[a-z]{10}$/', $id) ? teach_row($id) : null;
  $tok = $req['token'] ?? null;
  if (!$t || $t['status'] !== 'active' || !is_string($tok) || !hash_equals(teach_token($t['id'], (int) $t['gen']), $tok)) {
    throw new DomainException('Please sign in again');
  }
  return $t;
}

function teach_public(array $t): array {
  return ['id' => $t['id'], 'name' => $t['name'], 'subjects' => json_decode($t['subjects'], true) ?: []];
}

function teach_new_invite(): array {
  $raw = bin2hex(random_bytes(24));
  return [$raw, hash('sha256', $raw), time() + TEACH_INVITE_SECS];
}

/* Grown-ups: invite a teacher. Returns the teacher and the invite token (shown once — only its hash is kept). */
function teach_invite(array $req): array {
  $name = teach_name($req['name'] ?? null);
  if ($name === '') teach_fail('A name of 2 to 40 letters, e.g. Ms Smith');
  $subjects = teach_subjects($req['subjects'] ?? []);
  if (!$subjects) teach_fail('Choose at least one subject');
  $note = t_text($req['note'] ?? '', 200);
  $key = mb_strtolower($name);
  $db = teach_db();
  $q = $db->prepare('SELECT 1 FROM teachers WHERE name_key = ?');
  $q->execute([$key]);
  if ($q->fetch()) teach_fail("$name is already on the list — make a new link for them instead");
  do { $id = 't' . implode('', array_map(fn() => chr(97 + random_int(0, 25)), range(1, 10))); } while (teach_row($id));
  [$raw, $hash, $exp] = teach_new_invite();
  $db->prepare('INSERT INTO teachers (id, name, name_key, subjects, note, invite_hash, invite_expires, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute([$id, $name, $key, json_encode($subjects), $note, $hash, $exp, gmdate('c')]);
  return ['teacher' => teach_admin_row(teach_row($id)), 'invite' => $raw, 'expires' => gmdate('c', $exp)];
}

/* Grown-ups: a fresh link for a teacher — the old link and password stop, they choose a new password. */
function teach_reinvite(array $req): array {
  $t = teach_row((string) ($req['id'] ?? ''));
  if (!$t) teach_fail('No such teacher');
  [$raw, $hash, $exp] = teach_new_invite();
  teach_db()->prepare("UPDATE teachers SET status = 'invited', hash = '', gen = gen + 1, invite_hash = ?, invite_expires = ?, fails = '[]', lock_until = 0 WHERE id = ?")
    ->execute([$hash, $exp, $t['id']]);
  return ['teacher' => teach_admin_row(teach_row($t['id'])), 'invite' => $raw, 'expires' => gmdate('c', $exp)];
}

/* Grown-ups: turn an account off (signs them out, the invite stops) or back on (only one that had a password). */
function teach_set_off(array $req): array {
  $t = teach_row((string) ($req['id'] ?? ''));
  if (!$t) teach_fail('No such teacher');
  if (($req['off'] ?? true) !== false) {
    teach_db()->prepare("UPDATE teachers SET status = 'off', gen = gen + 1, invite_hash = '', invite_expires = 0 WHERE id = ?")->execute([$t['id']]);
  } else {
    if ($t['hash'] === '') teach_fail('They never chose a password — make a new link instead');
    teach_db()->prepare("UPDATE teachers SET status = 'active', fails = '[]', lock_until = 0 WHERE id = ?")->execute([$t['id']]);
  }
  return ['teacher' => teach_admin_row(teach_row($t['id']))];
}

/* Grown-ups: remove the account. Their plans stay (with their name on them). */
function teach_remove(array $req): array {
  $t = teach_row((string) ($req['id'] ?? ''));
  if (!$t) teach_fail('No such teacher');
  teach_db()->prepare('DELETE FROM teachers WHERE id = ?')->execute([$t['id']]);
  return ['removed' => $t['id']];
}

function teach_admin_row(array $t): array {
  $q = teach_db()->prepare('SELECT COUNT(*) FROM plans WHERE teacher_id = ?');
  $q->execute([$t['id']]);
  $invite = $t['invite_hash'] !== '' ? ($t['invite_expires'] > time() ? 'open' : 'expired') : '';
  return teach_public($t) + ['status' => $t['status'], 'note' => $t['note'], 'created' => $t['created'],
    'lastLogin' => $t['last_login'], 'invite' => $invite, 'inviteExpires' => $t['invite_expires'] ? gmdate('c', (int) $t['invite_expires']) : '',
    'locked' => $t['lock_until'] > time(), 'plans' => (int) $q->fetchColumn()];
}

function teach_list(): array {
  $rows = teach_db()->query('SELECT * FROM teachers ORDER BY name_key')->fetchAll();
  return ['teachers' => array_map('teach_admin_row', $rows), 'subjects' => TEACH_SUBJECTS];
}

/* The open invite for this token, or an error. */
function teach_by_invite($raw): array {
  if (!is_string($raw) || !preg_match('/^[a-f0-9]{48}$/', $raw)) teach_fail('This invite link isn\'t complete — copy the whole link');
  $q = teach_db()->prepare('SELECT * FROM teachers WHERE invite_hash = ?');
  $q->execute([hash('sha256', $raw)]);
  $t = $q->fetch();
  if (!$t) teach_fail('This invite link has been used or replaced — ask for a new one');
  if ($t['invite_expires'] < time()) teach_fail('This invite link has run out — ask for a new one');
  return $t;
}

function teach_invite_info(array $req): array {
  $t = teach_by_invite($req['invite'] ?? null);
  return ['name' => $t['name'], 'subjects' => json_decode($t['subjects'], true) ?: []];
}

/* The teacher opens their link and chooses a password: the account is active and signed in. */
function teach_accept(array $req): array {
  $t = teach_by_invite($req['invite'] ?? null);
  $pw = $req['password'] ?? null;
  if (!is_string($pw) || mb_strlen($pw) < TEACH_MIN_PASSWORD || strlen($pw) > 200) teach_fail('Choose a password of at least ' . TEACH_MIN_PASSWORD . ' characters');
  if (mb_strtolower(trim($pw)) === $t['name_key']) teach_fail('Choose a password that isn\'t your name');
  $gen = (int) $t['gen'] + 1;
  teach_db()->prepare("UPDATE teachers SET status = 'active', hash = ?, gen = ?, invite_hash = '', invite_expires = 0, fails = '[]', lock_until = 0, last_login = ? WHERE id = ?")
    ->execute([password_hash($pw, PASSWORD_DEFAULT), $gen, gmdate('c'), $t['id']]);
  return teach_public($t) + ['token' => teach_token($t['id'], $gen)];
}

/* Sign in on another device: name + password. Five wrong in 15 min lock that account for an hour. */
function teach_login(array $req): array {
  $name = teach_name($req['name'] ?? null);
  $pw = $req['password'] ?? null;
  $q = teach_db()->prepare('SELECT * FROM teachers WHERE name_key = ?');
  $q->execute([mb_strtolower($name)]);
  $t = $name !== '' ? $q->fetch() : null;
  /* the same answer for an unknown name and a wrong password: names aren't confirmed to strangers */
  if (!$t || $t['status'] !== 'active' || $t['hash'] === '') {
    if ($t && $t['status'] === 'invited') teach_fail('Open your invite link first to choose a password');
    throw new DomainException('That name and password don\'t match');
  }
  $now = time();
  if ($t['lock_until'] > $now) throw new LengthException('Too many wrong passwords — try again in ' . ceil(($t['lock_until'] - $now) / 60) . ' minutes');
  if (!is_string($pw) || !password_verify($pw, $t['hash'])) {
    $fails = array_values(array_filter(json_decode($t['fails'], true) ?: [], fn($x) => $now - $x < SEC_WINDOW));
    $fails[] = $now;
    $lock = count($fails) >= SEC_MAX_FAILS ? $now + SEC_LOCK : 0;
    teach_db()->prepare('UPDATE teachers SET fails = ?, lock_until = ? WHERE id = ?')->execute([json_encode($lock ? [] : $fails), $lock, $t['id']]);
    throw new DomainException('That name and password don\'t match');
  }
  teach_db()->prepare("UPDATE teachers SET fails = '[]', last_login = ? WHERE id = ?")->execute([gmdate('c'), $t['id']]);
  return teach_public($t) + ['token' => teach_token($t['id'], (int) $t['gen'])];
}

/* A teacher changes their own password (the old one first); other devices sign in again. */
function teach_change_password(array $t, array $req): array {
  $old = $req['old'] ?? null;
  $pw = $req['password'] ?? null;
  if (!is_string($old) || !password_verify($old, $t['hash'])) teach_fail('Your current password isn\'t right');
  if (!is_string($pw) || mb_strlen($pw) < TEACH_MIN_PASSWORD || strlen($pw) > 200) teach_fail('Choose a password of at least ' . TEACH_MIN_PASSWORD . ' characters');
  $gen = (int) $t['gen'] + 1;
  teach_db()->prepare('UPDATE teachers SET hash = ?, gen = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $gen, $t['id']]);
  return ['token' => teach_token($t['id'], $gen)];
}

/* ---------- plans ---------- */

function teach_date($v): string {
  $s = is_string($v) ? trim($v) : '';
  if ($s === '') return '';
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) || !checkdate((int) substr($s, 5, 2), (int) substr($s, 8, 2), (int) substr($s, 0, 4))) teach_fail('A date isn\'t a real date');
  return $s;
}

/* Links pupils may use: https only, up to 10, each up to 300 characters. */
function teach_links($v): array {
  $lines = is_array($v) ? $v : preg_split('/\s+/', (string) $v);
  $out = [];
  foreach ($lines as $l) {
    $l = is_string($l) ? trim($l) : '';
    if ($l === '') continue;
    if (strlen($l) > 300 || !filter_var($l, FILTER_VALIDATE_URL) || strtolower((string) parse_url($l, PHP_URL_SCHEME)) !== 'https') {
      teach_fail('Links start with https:// — one per line');
    }
    if (!in_array($l, $out, true)) $out[] = $l;
  }
  if (count($out) > 10) teach_fail('Up to 10 links');
  return $out;
}

/* The fields of a plan from the teacher's form, checked. */
function teach_plan_fields(array $p): array {
  $subject = (string) ($p['subject'] ?? '');
  if (!isset(TEACH_SUBJECTS[$subject])) teach_fail('Choose the subject');
  $year = (string) ($p['year'] ?? '');
  if (!in_array($year, TEACH_YEARS, true)) teach_fail('Choose the year group');
  $title = t_text($p['title'] ?? '', 120);
  if ($title === '') teach_fail('Give the topic a name');
  $objectives = t_text($p['objectives'] ?? '', 4000);
  if ($objectives === '') teach_fail('Say what pupils should know or be able to do by the end');
  $forms = t_text($p['forms'] ?? '', 80);
  if ($forms !== '' && !preg_match('/^[\p{L}\p{N} ,\/&+-]+$/u', $forms)) teach_fail('Forms: letters and numbers, e.g. 7A, 7C');
  $f = [
    'subject' => $subject, 'year' => $year, 'forms' => $forms, 'title' => $title,
    'starts' => teach_date($p['starts'] ?? ''), 'ends' => teach_date($p['ends'] ?? ''),
    'assess_date' => teach_date($p['assessDate'] ?? ''), 'assess_name' => t_text($p['assessName'] ?? '', 120),
    'objectives' => $objectives, 'keywords' => t_text($p['keywords'] ?? '', 2000),
    'mistakes' => t_text($p['mistakes'] ?? '', 2000), 'notes' => t_text($p['notes'] ?? '', 2000),
    'links' => json_encode(teach_links($p['links'] ?? [])),
  ];
  if ($f['starts'] !== '' && $f['ends'] !== '' && $f['ends'] < $f['starts']) teach_fail('The end date is before the start date');
  if (($p['permission'] ?? false) !== true) teach_fail('Please confirm the materials may be used to make practice for pupils');
  if (($p['noPupilData'] ?? false) !== true) teach_fail('Please confirm there are no pupil names or personal details in it');
  return $f;
}

function teach_event(int $plan, string $who, string $action, string $detail = ''): void {
  teach_db()->prepare('INSERT INTO plan_events (plan_id, ts, who, action, detail) VALUES (?, ?, ?, ?, ?)')
    ->execute([$plan, gmdate('c'), $who, $action, mb_substr($detail, 0, 2000)]);
}

/* Store uploaded files for a plan (checked by t_files: JPEG, PNG or PDF by their first bytes, ≤ 8 MB each). */
function teach_store_files(int $plan, array $files): int {
  if (!$files) return 0;
  $db = teach_db();
  $q = $db->prepare('SELECT COUNT(*) FROM plan_files WHERE plan_id = ?');
  $q->execute([$plan]);
  if ((int) $q->fetchColumn() + count($files) > TEACH_MAX_FILES) teach_fail('Up to ' . TEACH_MAX_FILES . ' files on one plan');
  $used = (int) $db->query('SELECT COALESCE(SUM(size), 0) FROM plan_files')->fetchColumn();
  if ($used + array_sum(array_map(fn($f) => strlen($f[2]), $files)) > TEACH_FILES_CAP) {
    throw new RuntimeException('The server is full of files — ask the parent to clear old ones');
  }
  $dir = TEACH_DIR . "/plan-files/$plan";
  if (!is_dir($dir) && !@mkdir($dir, 0755, true)) throw new RuntimeException('The server could not save the files');
  $ins = $db->prepare('INSERT INTO plan_files (plan_id, name, mime, path, size, created) VALUES (?, ?, ?, ?, ?, ?)');
  foreach ($files as [$name, $mime, $bytes]) {
    $file = bin2hex(random_bytes(8)) . '.' . TICKET_FILE_TYPES[$mime];
    if (@file_put_contents("$dir/$file", $bytes, LOCK_EX) === false) throw new RuntimeException('The server could not save the files');
    $ins->execute([$plan, $name, $mime, "plan-files/$plan/$file", strlen($bytes), gmdate('c')]);
  }
  return count($files);
}

/* A teacher sends a new plan, or changes one of theirs that isn't being prepared yet. */
function teach_plan_save(array $t, array $req): array {
  $f = teach_plan_fields(is_array($req['plan'] ?? null) ? $req['plan'] : []);
  $files = t_files($req['files'] ?? null);
  $db = teach_db();
  $id = (int) ($req['id'] ?? 0);
  $db->beginTransaction();
  try {
    if ($id > 0) {
      $p = teach_own_plan($t, $id);
      if (!in_array($p['status'], TEACH_EDITABLE, true)) teach_fail('This plan is being prepared already — send a new plan with the changes');
      $sets = implode(', ', array_map(fn($k) => "$k = ?", array_keys($f)));
      $db->prepare("UPDATE plans SET $sets, status = 'new', updated = ? WHERE id = ?")->execute([...array_values($f), gmdate('c'), $id]);
      teach_event($id, $t['name'], 'updated', $files ? count($files) . ' more file(s)' : '');
    } else {
      $today = gmdate('Y-m-d') . 'T00:00:00+00:00';
      $q = $db->prepare('SELECT COUNT(*) FROM plans WHERE created >= ?');
      $q->execute([$today]);
      if ((int) $q->fetchColumn() >= TEACH_PLANS_PER_DAY) throw new LengthException('Lots of plans today — try again tomorrow');
      $now = gmdate('c');
      $cols = implode(', ', array_keys($f));
      $marks = implode(', ', array_fill(0, count($f), '?'));
      $db->prepare("INSERT INTO plans (teacher_id, teacher_name, $cols, created, updated) VALUES (?, ?, $marks, ?, ?)")
        ->execute([$t['id'], $t['name'], ...array_values($f), $now, $now]);
      $id = (int) $db->lastInsertId();
      teach_event($id, $t['name'], 'sent', $files ? count($files) . ' file(s)' : '');
    }
    teach_store_files($id, $files);
    $db->commit();
  } catch (Throwable $e) {
    $db->rollBack();
    throw $e;
  }
  return teach_plan_out(teach_plan_row($id), false);
}

function teach_plan_row(int $id): ?array {
  $q = teach_db()->prepare('SELECT * FROM plans WHERE id = ?');
  $q->execute([$id]);
  return $q->fetch() ?: null;
}

function teach_own_plan(array $t, int $id): array {
  $p = teach_plan_row($id);
  if (!$p || $p['teacher_id'] !== $t['id']) teach_fail('No such plan');
  return $p;
}

/* A plan for the page: the teacher's view leaves out the private note and the history's details. */
function teach_plan_out(array $p, bool $admin): array {
  $files = teach_db()->prepare('SELECT id, name, mime, size, created FROM plan_files WHERE plan_id = ? ORDER BY id');
  $files->execute([$p['id']]);
  $out = [
    'id' => (int) $p['id'], 'teacher' => $p['teacher_name'], 'status' => $p['status'], 'subject' => $p['subject'],
    'year' => $p['year'], 'forms' => $p['forms'], 'title' => $p['title'], 'starts' => $p['starts'], 'ends' => $p['ends'],
    'assessDate' => $p['assess_date'], 'assessName' => $p['assess_name'], 'objectives' => $p['objectives'],
    'keywords' => $p['keywords'], 'mistakes' => $p['mistakes'], 'notes' => $p['notes'],
    'links' => json_decode($p['links'], true) ?: [], 'reply' => $p['reply'], 'created' => $p['created'], 'updated' => $p['updated'],
    'files' => array_map(fn($f) => ['id' => (int) $f['id'], 'name' => $f['name'], 'mime' => $f['mime'], 'size' => (int) $f['size']], $files->fetchAll()),
    'editable' => in_array($p['status'], TEACH_EDITABLE, true),
  ];
  if ($admin) {
    $ev = teach_db()->prepare('SELECT ts, who, action, detail FROM plan_events WHERE plan_id = ? ORDER BY id');
    $ev->execute([$p['id']]);
    $out += ['teacherId' => $p['teacher_id'], 'note' => $p['private_note'], 'events' => $ev->fetchAll()];
  }
  return $out;
}

/* A row in a list: no long texts. */
function teach_plan_brief(array $p): array {
  return ['id' => (int) $p['id'], 'teacher' => $p['teacher_name'], 'status' => $p['status'], 'subject' => $p['subject'],
    'year' => $p['year'], 'forms' => $p['forms'], 'title' => $p['title'], 'starts' => $p['starts'], 'assessDate' => $p['assess_date'],
    'reply' => $p['reply'] !== '', 'updated' => $p['updated']];
}

function teach_my_plans(array $t): array {
  $q = teach_db()->prepare('SELECT * FROM plans WHERE teacher_id = ? ORDER BY updated DESC');
  $q->execute([$t['id']]);
  return ['plans' => array_map('teach_plan_brief', $q->fetchAll())];
}

function teach_file(int $plan, int $file): array {
  $q = teach_db()->prepare('SELECT name, mime, path FROM plan_files WHERE id = ? AND plan_id = ?');
  $q->execute([$file, $plan]);
  $f = $q->fetch();
  if (!$f) teach_fail('No such file');
  $bytes = @file_get_contents(TEACH_DIR . '/' . $f['path']);
  if ($bytes === false) throw new RuntimeException('The file is missing on the server');
  return ['name' => $f['name'], 'media_type' => $f['mime'], 'data' => base64_encode($bytes)];
}

/* ---------- Grown-ups: the plans inbox ---------- */

function teach_admin_plans(array $req): array {
  $status = (string) ($req['status'] ?? 'open');
  $where = $status === 'open' ? "WHERE status IN ('new', 'seen', 'preparing')" : (in_array($status, TEACH_STATUSES, true) ? 'WHERE status = ?' : '');
  $q = teach_db()->prepare("SELECT * FROM plans $where ORDER BY CASE status WHEN 'new' THEN 0 ELSE 1 END, updated DESC LIMIT 500");
  $q->execute($where !== '' && $status !== 'open' ? [$status] : []);
  $counts = [];
  foreach (teach_db()->query('SELECT status, COUNT(*) n FROM plans GROUP BY status') as $r) $counts[$r['status']] = (int) $r['n'];
  return ['plans' => array_map('teach_plan_brief', $q->fetchAll()), 'counts' => $counts, 'subjects' => TEACH_SUBJECTS];
}

/* Opening a new plan marks it seen. */
function teach_admin_plan(array $req): array {
  $p = teach_plan_row((int) ($req['id'] ?? 0));
  if (!$p) teach_fail('No such plan');
  if ($p['status'] === 'new') {
    teach_db()->prepare("UPDATE plans SET status = 'seen' WHERE id = ?")->execute([$p['id']]);
    teach_event((int) $p['id'], 'grown-up', 'status', 'seen');
    $p['status'] = 'seen';
  }
  return teach_plan_out($p, true) + ['subjects' => TEACH_SUBJECTS];
}

/* Status, reply to the teacher, private note — each change goes in the history. */
function teach_admin_update(array $req): array {
  $p = teach_plan_row((int) ($req['id'] ?? 0));
  if (!$p) teach_fail('No such plan');
  $id = (int) $p['id'];
  if (isset($req['status'])) {
    if (!in_array($req['status'], TEACH_STATUSES, true)) teach_fail('Unknown status');
    if ($req['status'] !== $p['status']) {
      teach_db()->prepare('UPDATE plans SET status = ? WHERE id = ?')->execute([$req['status'], $id]);
      teach_event($id, 'grown-up', 'status', $req['status']);
    }
  }
  if (array_key_exists('reply', $req)) {
    $r = t_text($req['reply'], 2000);
    if ($r !== $p['reply']) {
      teach_db()->prepare('UPDATE plans SET reply = ? WHERE id = ?')->execute([$r, $id]);
      teach_event($id, 'grown-up', 'reply', $r);
    }
  }
  if (array_key_exists('note', $req)) {
    $n = t_text($req['note'], 4000);
    if ($n !== $p['private_note']) {
      teach_db()->prepare('UPDATE plans SET private_note = ? WHERE id = ?')->execute([$n, $id]);
      teach_event($id, 'grown-up', 'note');
    }
  }
  return teach_plan_out(teach_plan_row($id), true);
}

function teach_admin_delete(array $req): array {
  $p = teach_plan_row((int) ($req['id'] ?? 0));
  if (!$p) teach_fail('No such plan');
  $q = teach_db()->prepare('SELECT path FROM plan_files WHERE plan_id = ?');
  $q->execute([$p['id']]);
  foreach ($q->fetchAll() as $f) @unlink(TEACH_DIR . '/' . $f['path']);
  @rmdir(TEACH_DIR . '/plan-files/' . $p['id']);
  teach_db()->prepare('DELETE FROM plans WHERE id = ?')->execute([$p['id']]);
  return ['deleted' => (int) $p['id']];
}

/* An email to the parent about new or changed plans, at most once an hour. */
function teach_alert(array $config, string $title, int $id): void {
  $to = (string) ($config['alert_email'] ?? '');
  if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) return;
  $file = TEACH_DIR . '/teach-alert.json';
  $d = json_decode((string) @file_get_contents($file), true);
  if (!is_array($d)) $d = ['last' => 0, 'pending' => 0];
  $d['pending']++;
  if (time() - (int) $d['last'] < 3600) { @file_put_contents($file, json_encode($d), LOCK_EX); return; }
  $n = $d['pending'];
  @file_put_contents($file, json_encode(['last' => time(), 'pending' => 0]), LOCK_EX);
  $from = (string) ($config['alert_from'] ?? '');
  $headers = $from !== '' && filter_var($from, FILTER_VALIDATE_EMAIL) ? "From: {$from}\r\n" : '';
  $site = ticket_site_url($config);
  $body = "Teachers sent {$n} curriculum plan" . ($n === 1 ? '' : 's') . " (new or changed) since the last email.\n"
    . "Latest: {$title}\n"
    . ($site !== '' ? "Open it: {$site}#/grown-ups/plans/{$id}\n" : '')
    . "\n(The page asks for your Grown-ups password.)\n";
  @mail($to, 'Study Den: a curriculum plan from a teacher', $body, $headers . "Content-Type: text/plain; charset=utf-8\r\n");
}
