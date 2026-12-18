<?php
/*
 * Server-side operation definitions. The browser only ever sends
 * {token, op, payload}; every prompt, model choice, schema and
 * max_tokens lives here so the proxy can never be used as an
 * open relay. Generation ops are added in Phase 5.
 */

const OPS = ['ping', 'usage', 'mark', 'generate-passage',
  'vocab-unlock', 'import-vocab', 'vocab-publish', 'vocab-remove', 'vocab-history', 'vocab-restore'];

/* Ops that need the upload password as well as the shared token. */
const PASSWORD_OPS = ['vocab-unlock', 'import-vocab', 'vocab-publish', 'vocab-remove', 'vocab-history', 'vocab-restore'];

/* Which daily-cap bucket an op draws from. */
function op_cap_bucket(string $op): string {
  if ($op === 'mark') return 'mark';
  return $op === 'import-vocab' ? 'import' : 'generate';
}

/*
 * Build the Anthropic /v1/messages request body for an op.
 * Throws InvalidArgumentException on bad payloads (→ 400 to client).
 */
function build_request(string $op, array $payload): array {
  switch ($op) {
    case 'mark':
      return build_mark_request($payload);
    case 'generate-passage':
      return build_generate_passage_request($payload);
    case 'import-vocab':
      return build_import_vocab_request($payload);
    default:
      throw new InvalidArgumentException("Unknown op: $op");
  }
}

/* Generation runs long — give it more wall time than marking. */
function op_timeout(string $op): int {
  return $op === 'mark' ? 100 : 280;
}

function require_string(array $p, string $key, int $maxLen): string {
  if (!isset($p[$key]) || !is_string($p[$key]) || trim($p[$key]) === '') {
    throw new InvalidArgumentException("payload.$key missing or empty");
  }
  if (strlen($p[$key]) > $maxLen) {
    throw new InvalidArgumentException("payload.$key too long");
  }
  return $p[$key];
}

function build_generate_passage_request(array $p): array {
  $category = $p['category'] ?? 'fiction';
  if (!in_array($category, ['fiction', 'non-fiction', 'poetry'], true)) {
    throw new InvalidArgumentException('payload.category must be fiction, non-fiction or poetry');
  }
  $theme = isset($p['theme']) && is_string($p['theme']) ? substr($p['theme'], 0, 120) : '';

  $system = <<<SYS
You are an expert author of UK Key Stage 2 SATs English reading tests,
writing to the STA test framework for Year 6 pupils (ages 10-11).

Write ONE reading passage of 600-900 words in UK English, age-appropriate,
engaging, and comparable in difficulty to real KS2 test texts. The "text"
field must be HTML using only <p>, <em> and <strong> tags.

Then write 8 to 10 questions on the passage. Requirements:
- Tag each question with its STA content domain: 2a (word meaning),
  2b (retrieve), 2c (summarise), 2d (inference), 2e (predict),
  2f (structure), 2g (language choice), 2h (compare).
- Weight the set like a real paper: mostly 2b and 2d, at least one 2a.
- Use type "mcq" (4 choices, answer must be one of them), "tick2"
  (5 choices, exactly 2 correct in answers), "short" (1 mark, brief
  written answer) or "open" (2-3 marks, explain/justify with evidence).
- Every question needs acceptablePoints: the mark-scheme points a marker
  would accept, in official mark-scheme style ("her hands were shaking"),
  with 2-4 alternatives phrasings for short answers.
- marks: 1 for mcq/short, 2 for tick2, 2-3 for open. modelAnswer: a
  complete correct answer.
- Questions must be answerable from the passage alone.
SYS;

  $user = "Write a new {$category} passage" . ($theme !== '' ? " about: {$theme}" : '') .
    " with its questions.";

  $questionSchema = [
    'type' => 'object',
    'properties' => [
      'type' => ['type' => 'string', 'enum' => ['mcq', 'tick2', 'short', 'open']],
      'domain' => ['type' => 'string', 'enum' => ['2a', '2b', '2c', '2d', '2e', '2f', '2g', '2h']],
      'marks' => ['type' => 'integer'],
      'stem' => ['type' => 'string'],
      'choices' => ['type' => 'array', 'items' => ['type' => 'string']],
      'answer' => ['type' => 'string'],
      'answers' => ['type' => 'array', 'items' => ['type' => 'string']],
      'acceptablePoints' => ['type' => 'array', 'items' => ['type' => 'string']],
      'modelAnswer' => ['type' => 'string'],
    ],
    'required' => ['type', 'domain', 'marks', 'stem', 'choices', 'answer', 'answers', 'acceptablePoints', 'modelAnswer'],
    'additionalProperties' => false,
  ];

  return [
    'model' => 'claude-sonnet-5-5',
    'max_tokens' => 16000,
    'system' => $system,
    'messages' => [['role' => 'user', 'content' => $user]],
    'output_config' => [
      // Thinking counts toward max_tokens and Strato's time limit — keep it moderate.
      'effort' => 'medium',
      'format' => [
        'type' => 'json_schema',
        'schema' => [
          'type' => 'object',
          'properties' => [
            'title' => ['type' => 'string'],
            'genre' => ['type' => 'string'],
            'category' => ['type' => 'string', 'enum' => ['fiction', 'non-fiction', 'poetry']],
            'text' => ['type' => 'string'],
            'questions' => ['type' => 'array', 'items' => $questionSchema],
          ],
          'required' => ['title', 'genre', 'category', 'text', 'questions'],
          'additionalProperties' => false,
        ],
      ],
    ],
  ];
}

/* Year 7 teachers for the subjects added in Dec 2026 (English, citizenship, computing): the same marking
   rules as the others, with what each subject accepts and refuses. null = not one of these levels. */
function ks3_teacher_prompt(string $level): ?string {
  $subject = [
    'ks3-english' => ['English', 'a reading question (inference, language, structure — with evidence or a quotation), a grammar or punctuation task, or a short piece of writing',
      'Where the scheme asks for evidence or a quotation, a point without one does not earn that mark; a quotation alone without saying what it shows does not earn an explanation mark. Spelling, punctuation and grammar count only when the question is about them or the scheme says so.'],
    'ks3-citizenship' => ['citizenship', 'a question about democracy, Parliament, rights and responsibilities, the law, identity and communities, or money',
      'Where the scheme asks the pupil to give a view, any reasonable view earns the mark when it is backed by a reason; never mark a pupil down for which side they take. A wrong fact (e.g. the House of Lords being elected, the wrong voting age) does not earn the point.'],
    'ks3-geography' => ['geography', 'a question about places, physical or human processes (glaciers, weather, deserts), how people live in an environment, maps, data or fieldwork',
      'Where the scheme asks for a process, the steps must be in a sensible order and named correctly (e.g. plucking, condensation); a named place or example earns a mark only where the scheme asks for one. A wrong fact (e.g. rain caused by air sinking) does not earn the point.'],
    'ks3-computing' => ['computing', 'a question about computer systems, binary, algorithms, programming, networks or staying safe online',
      'Accept the pupil\'s own wording and informal notation (e.g. pseudocode, "if…then") when the meaning is clear, but a wrong technical fact (e.g. RAM keeping data when the power is off, a wrong binary value) does not earn the point.'],
  ][$level] ?? null;
  if ($subject === null) return null;
  [$name, $what, $rules] = $subject;
  return "You are an experienced Key Stage 3 {$name} teacher marking a Year 7 pupil's\n"
    . "written answer to {$what}, using the mark scheme given. Award one mark for each\n"
    . "different acceptable point the answer clearly makes, up to the question's marks,\n"
    . "and follow the award rules; never award marks for effort, length, or points the\n"
    . "scheme does not list. Accept the pupil's own wording. {$rules}\n"
    . "The pupil is 11 or 12 years old: \"feedback\" must be one or two encouraging,\n"
    . "specific sentences addressed to the pupil, in simple warm British English — what\n"
    . "they did well and, if marks were lost, exactly which point, reason or evidence to\n"
    . "add next time. List in \"matchedPoints\" the acceptable points the answer actually\n"
    . "made, quoting the scheme's own wording.";
}

function build_mark_request(array $p): array {
  $stem = require_string($p, 'stem', 4000);
  $answer = require_string($p, 'answer', 4000);
  /* level "ks3": Year 7 science (Secondary → Science → Longer answers), up to 6 marks;
     "ks3-rs": Year 7 Religious Studies (Secondary → RS → Longer answers), same rules;
     "ks3-maths": Year 7 maths (Secondary → Maths → Fix my test → Longer answers), same rules;
     "ks3-history": Year 7 history (Secondary → History → Longer answers), same rules;
     "ks3-english" / "ks3-citizenship" / "ks3-computing" / "ks3-geography": Year 7 English, citizenship, computing, geography, same rules */
  $level = $p['level'] ?? '';
  $rs = $level === 'ks3-rs';
  $maths = $level === 'ks3-maths';
  $history = $level === 'ks3-history';
  $other = ks3_teacher_prompt($level);
  $ks3 = $level === 'ks3' || $rs || $maths || $history || $other !== null;
  $marks = $p['marks'] ?? null;
  $maxMarks = $ks3 ? 6 : 5;
  if (!is_int($marks) || $marks < 1 || $marks > $maxMarks) {
    throw new InvalidArgumentException("payload.marks must be an integer 1-{$maxMarks}");
  }
  $scheme = $p['markScheme'] ?? null;
  if (!is_array($scheme)) {
    throw new InvalidArgumentException('payload.markScheme missing');
  }
  $schemeJson = json_encode($scheme, JSON_UNESCAPED_UNICODE);
  if ($schemeJson === false || strlen($schemeJson) > 8000) {
    throw new InvalidArgumentException('payload.markScheme too large');
  }
  $excerpt = isset($p['passageExcerpt']) && is_string($p['passageExcerpt'])
    ? substr($p['passageExcerpt'], 0, 6000) : '';

  $system = $other !== null ? $other : ($history ? <<<SYS
You are an experienced Key Stage 3 history teacher marking a Year 7 pupil's
written answer to a test question about the Norman Conquest or the Medieval
Church (explain, judge, or use a source), using the mark scheme given. Award one
mark for each different acceptable point the answer clearly makes, up to the
question's marks, and follow the award rules; never award marks for effort,
length, or points the scheme does not list. Accept the pupil's own wording and
spelling slips in names (e.g. "Harrold", "Hardrara", "Lanfrank") when the
meaning is clear, but a wrong fact (e.g. the wrong winner of a battle, a wrong
date, mixing up Harold Godwinson and Harald Hardrada) does not earn the point.
Where the scheme asks for an explanation or judgement, a bare statement without
a reason ("because…") does not earn it. The pupil is 11 or 12 years old:
"feedback" must be one or two encouraging, specific sentences addressed to the
pupil, in simple warm British English — what they did well and, if marks were
lost, exactly which fact, reason or link to add next time. List in
"matchedPoints" the acceptable points the answer actually made, quoting the
scheme's own wording.
SYS
  : ($maths ? <<<SYS
You are an experienced Key Stage 3 maths teacher marking a Year 7 pupil's
written answer to a test question (explain, reason or show-your-method), using
the mark scheme given. Award one mark for each different acceptable point the
answer clearly makes, up to the question's marks, and follow the award rules;
never award marks for effort, length, or points the scheme does not list.
Accept the pupil's own wording, informal notation (x for ×, / for ÷, "times")
and working laid out in any order, as long as the maths is right; a wrong
number, a wrong sign or a hedged answer such as "±10" does not earn the point.
The pupil is 11 or 12 years old: "feedback" must be one or two encouraging,
specific sentences addressed to the pupil, in simple warm British English — what
they did well and, if marks were lost, exactly which step or reason to add next
time. List in "matchedPoints" the acceptable points the answer actually made,
quoting the scheme's own wording.
SYS
  : ($rs ? <<<SYS
You are an experienced Key Stage 3 Religious Studies teacher marking a Year 7
pupil's written answer to a test question about a world religion (Hinduism,
Judaism or another faith studied in Year 7), using the mark scheme
given. Award one mark for each different acceptable point the answer clearly
makes, up to the question's marks, and follow the award rules; never award marks
for effort, length, or points the scheme does not list. Accept the pupil's own
wording and spelling slips in names and key words (e.g. "Vishnoo", "Prahlad" /
"Prahlada") when the meaning is clear, but a wrong fact (e.g. Shiva as the
creator in the Trimurti, or a symbol given the wrong meaning) does not earn the
point. Write respectfully about the religion. The pupil is 11 or 12 years old:
"feedback" must be one or two encouraging, specific sentences addressed to the
pupil, in simple warm British English — what they did well and, if marks were
lost, exactly which point to add next time. List in "matchedPoints" the
acceptable points the answer actually made, quoting the scheme's own wording.
SYS
  : ($ks3 ? <<<SYS
You are an experienced Key Stage 3 science teacher marking a Year 7 pupil's
written answer to a test question, using the mark scheme given. Award one mark
for each different acceptable point the answer clearly makes, up to the
question's marks, and follow the award rules; never award marks for effort,
length, or points the scheme does not list. Accept the pupil's own wording and
everyday spelling slips when the scientific meaning is clear, but a wrong key
word (e.g. "hinge" for a ball and socket joint, "relaxes" for "contracts") does
not earn the point. The pupil is 11 or 12 years old: "feedback" must be one or
two encouraging, specific sentences addressed to the pupil, in simple warm
British English — what they did well and, if marks were lost, exactly which
point to add next time. List in "matchedPoints" the acceptable points the answer
actually made, quoting the scheme's own wording.
SYS
  : <<<SYS
You are an experienced KS2 SATs marker applying an official mark scheme to a
Year 6 pupil's written answer. Award marks strictly according to the mark
scheme's acceptable points and award rules — never for effort, length, or
near-misses the scheme does not allow. Spelling and grammar are not penalised
unless the scheme says so. The pupil is 10 or 11 years old: "feedback" must be
one or two encouraging, specific sentences addressed to the pupil, in simple
warm British English, noting what they did well and (if marks were lost) what
the mark scheme wanted. List in "matchedPoints" the acceptable points the
answer actually made, quoting the scheme's own wording.
SYS))));

    $user = "QUESTION ({$marks} mark" . ($marks > 1 ? 's' : '') . "):\n{$stem}\n\n"
      . ($excerpt !== '' ? "TEXT EXTRACT THE QUESTION REFERS TO:\n{$excerpt}\n\n" : '')
      . "OFFICIAL MARK SCHEME (JSON):\n{$schemeJson}\n\n"
      . "PUPIL'S ANSWER:\n{$answer}";

  return [
    'model' => 'claude-sonnet-5-5',
    'max_tokens' => 1024,
    // Constrained judgment task: lowest thinking setting so max_tokens is all output.
    'thinking' => ['type' => 'between_tools'],
    'system' => $system,
    'messages' => [['role' => 'user', 'content' => $user]],
    'output_config' => [
      'format' => [
        'type' => 'json_schema',
        'schema' => [
          'type' => 'object',
          'properties' => [
            'marks' => ['type' => 'integer'],
            'feedback' => ['type' => 'string'],
            'matchedPoints' => ['type' => 'array', 'items' => ['type' => 'string']],
          ],
          'required' => ['marks', 'feedback', 'matchedPoints'],
          'additionalProperties' => false,
        ],
      ],
    ],
  ];
}
