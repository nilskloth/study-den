# Study Den — CLAUDE.md
(formerly "KS2 SATs Trainer"; repo folder still `sats-trainer`)

## What this project is
A family web app for school practice that grows with whatever school material is fed in.
The start screen (`#/start`) asks **who is practising** (`core/profiles.js`): Oskar, Finn (PIN once per device) or
**Guest** = a kid's account (name + Year 6 or 7 + passcode, joined with the school code, approved by a grown-up before
they show on the League). Each child has their own saved progress and a stage:
- **Oskar — Year 1** (`year1`): phonics (sounds, read real/alien words, real or alien?, which
  word?) and tricky words, with sound buttons (below)
- **Finn — Year 7** (`secondary`): German and French vocabulary, verb tables, maths, science, geography, RS and history revision;
- **Year 6 pupils only** (`primary`): KS2 SATs papers and practice. Year 7 children, Finn included, never see it (Dec 2026)

Child-first, bright editorial design (see **Design system**): the child drives sessions on their own from four tabs
(Today · Subjects · Progress · League); a parent checks progress afterwards in "Grown-ups" (behind the upload password):
messages, kids' accounts, classes, activity from every device, the learning model.
**Roadmap and where we are:** `docs/history.md` (timeline, decisions, what's next). Read it at the start of a session.
Live at **https://6oclock.net/study-den/** (`/sats-trainer/` forwards there).

History (v1 → v2 rebuild, Phases 1–3, audits): `docs/history.md`. SATs standards and the v2 schema: `docs/REBUILD_PLAN.md`.

---

## Tech stack / hard constraints
- Vanilla JS ES modules, HTML, CSS — **no framework, no build step**
- Content is static JSON in `data/content/`; state in `localStorage`, one key per child:
  Finn `ks2_sats_v2` (everything from before profiles; one-time v1 import from `ks2_sats_runner_v1`),
  Oskar `studyden_oskar`, a guest `studyden_g<8 letters>`; active child per device in `studyden_profile`,
  family let in on this device `studyden_family2`, guests on this device `studyden_guests`
- AI (marking + reading-test generation) goes through a small **PHP proxy** in `api/` —
  the API key lives server-side only. The app must stay fully usable without the proxy
  (free-text answers fall back to self-marking with a mark-scheme checklist).
- Web Speech API (en-GB) for spelling
- Must be served over HTTP(S). Locally: `php -S 127.0.0.1:8765` from the repo root
  (serves the app and `api/proxy.php`; without `api/config.php` the proxy answers
  "Proxy not configured" and the app self-marks)
- `tools/` is offline Node tooling only — never deployed

---

## File structure

```
index.html              # app shell (hash router mounts views into #view)
css/theme.css           # design tokens   css/app.css  # chrome   css/paper.css  # SATs-paper look
js/core/
  app.js                # boot + hash router; per-child stages and nav (year1, primary, secondary, grown-ups)
  loader.js             # fetches data/content/*.json, merges generated banks (additive by id)
  profiles.js           # FAMILY (Finn, Oskar) + this device's guests: id, name, year, stage(s), storage key
  store.js              # per-child state (setProfile, peekStore, setProxyToken → all children), v1 import, recordAttempt()
  schema.js             # browser schema checks (mirror of tools/lib/schema-v2.mjs)
  marking.js            # mark(q, answer) — deterministic markers, DOM-free
  ai.js                 # proxy client: ping, usage, markAI
  activity.js           # usage monitor (child side): active time per screen, answer tallies → proxy
  tickets.js            # messages to the grown-ups: submit (offline queue), ⚑ flag button + form, "I was right" report, My messages
  files.js              # photos → shrunk JPEG / PDF → base64 within post_max_size (Word lists, sheet uploads)
  kids.js               # kids' accounts (join, sign in, board token) + leaderboard fetch → api/track.php
  grownups-lock.js      # the whole Grown-ups area asks for the upload password (track.php op grown-ups), memory only
  speech.js             # speakWord (en-GB spelling) + speak(text, lang) for languages
  adaptive.js           # adaptive picking/mastery engine (spelling + vocab)
  vocab-match.js        # typed-answer matching for vocab (brackets, slashes, …, umlauts)
  maths-match.js        # typed-answer marking for Year 7 maths (numbers, sets, prime factors, brackets)
  algebra.js            # algebra marking: expand / factorise fully / equal expressions (any term order)
  geog-match.js         # typed-answer marking for Year 7 geography (grid references, compass directions)
  utils.js              # randInt, shuffle, pickN, esc, normaliseText, normaliseNumeric
js/render/
  question.js           # paper-style renderer per question type; collectAnswer/showResult
  selfmark.js           # self-mark checklist (AI fallback)
js/views/
  start.js              # "Who's practising?" — Oskar, Finn (PIN once per device), Guest (list + New)
  year1/home.js         # Year 1 hub + phonics: sounds, read words, real or alien?, which word?
  year1/tricky.js       # tricky words: list, find it, build it (sound tiles)
  year1/word.js         # loader, wordHtml (sound buttons), adaptive state, round runner, self-check
  secondary/home.js     # languages hub + routes #/secondary/<lang>[/list/<sectionId>]
  secondary/langs.js    # language registry (voice, special keys, available flag), bank loader
  secondary/vocab.js    # vocab trainer: setup, word lists, practise + test runs
  secondary/verbs.js    # verb tables: setup, look at a table, fill-the-table / one-at-a-time runs
  secondary/revision.js # maths, science, geography, RS, history revision (one trainer, SCIENCE / MATHS / GEOGRAPHY / RS / HISTORY configs): topic picker,
                        # notes pages (inline SVG diagrams), practise/test runs — split into rev/:
  secondary/rev/        # figures.js (diagrams) · judge.js (typed-answer matcher) · run.js (practice/test runs)
                        # label.js (Name the parts) · explain.js (Longer answers) · cards.js (Fix my test,
                        # checkpoints, sources fold) · picker.js (topic picker); revision.js keeps the configs,
                        # loaders, setup page and notes pages
  home.js               # Year 6 SATs page (#/home): Start today's practice, "Practise one area" rows (→ #/practice/at/<area>), full papers
  today.js subjects.js my-progress.js me.js   # the four tabs' pages and the profile (see Structure)
  gu-head.js            # header + page column of every inner Grown-ups page (guHead, guPage)
  paper.js              # paper runner: cover → timed paper → marking → results (+ domain labels)
  practice.js           # practice hub + generic set runner, topics, domains, prefixes, Today
  spelling.js           # adaptive spelling trainer (v1 engine)
  division.js           # short-division walkthrough
  progress.js           # Grown-ups: Activity link, mastery, timeline, AI usage + failed sign-ins, settings,
                        # generation, export (never includes the shared key)
  wordlists.js          # Grown-ups → Word lists (#/grown-ups/word-lists): upload, check, publish
  activity.js           # Grown-ups → Activity (#/grown-ups/activity): usage dashboard, all devices
  kids-admin.js         # Grown-ups → Kids' accounts (#/grown-ups/kids): reset passcode, remove
  board.js              # Leaderboard (#/board)
  feedback.js           # Tell us (#/feedback[/bug|idea|feedback|sheet]): send + My messages (replies)
  tickets-admin.js      # Grown-ups → Messages (#/grown-ups/messages[/<id>]): review, reply, status, Copy for Claude
js/gen/
  arithmetic.js         # random arithmetic paper/drill
  generate.js           # runtime reading-test generation via proxy
  ks3maths.js           # Year 7 maths question generators (fresh numbers each time)
  algebra.js            # Year 7 expanding brackets / factorising generators
  geog.js               # Year 7 geography map generators (a new grid map each time)
data/content/           # reading.json gps.json maths.json spelling.json papers.json manifest.json
data/content/year1/     # phonics.json (sound sets + real/alien words) tricky.json (Y1 common exception words)
data/content/secondary/ # de.json (tools/import-vocab.mjs), fr.json (hand-written), science.json, maths.json, geography.json, rs.json (hand-written), history.json (tools/make-history-bank.mjs)
  verbs/                # de.json fr.json — present-tense verb tables (hand-written)
  science/              # *.svg diagrams, generated by tools/build-science-art.mjs — edit the script, not the SVGs
  geography/            # *.svg maps, generated by tools/build-geog-art.mjs — edit the script, not the SVGs
  rs/                   # *.svg deity pictures, generated by tools/build-rs-art.mjs — edit the script, not the SVGs
  history/              # *.svg castle, pyramids, 1066 map, timeline, Doom painting, Tapestry photo — tools/build-history-art.mjs
data/uploads/           # SERVER-ONLY, written by the proxy: <lang>.json uploaded chapters, science-order.json (gitignored, never deployed)
api/                    # proxy.php prompts.php ratelimit.php vocab.php activity.php kids.php track.php tickets.php ticketdb.php learning.php learningdb.php .htaccess state/ (config.php server-only)
tools/                  # test-all.sh (every check — run before committing), validate2.mjs, test-*.mjs/.php, import-vocab.mjs,
                        # set-upload-password.php, set-family-pin.php (edit local api/config.php),
                        # deploy.sh, lib/schema-v2.mjs (+ legacy v1 tools)
docs/history.md         # timeline, decisions, roadmap status — what happened when and why
docs/REBUILD_PLAN.md    # v2 SATs standards, schema
```

---

## Profiles (`core/profiles.js`, start screen `views/start.js`)
- **Family** (`FAMILY`): Oskar and Finn, `{ id, name, year, stage, key, sub, subject, stages?, family }`,
  always shown on the start screen. A device may use one only after their **PIN** was typed there once
  (`#/start/<id>` → `api/track.php` op `family` → `addFamilyToDevice`, list in `studyden_family`). PINs are
  hashes in `config.php` `family_pin_hashes` (`php tools/set-family-pin.php finn|oskar`, then deploy);
  wrong PINs are logged in `state/security.json` with their **own** lock (5 in 15 min → 1 h, `pinLockUntil`),
  so a child guessing never locks the upload password. **Every** device asks once — also ones that already hold
  their progress (parent's choice, 18 Nov 2026; key `studyden_family2`). `initStore()` doesn't write Finn's key when
  nobody is chosen.
- **Names (Dec 2026, `core/names.js` = `api/names.php`, `node tools/test-names.mjs`):** a first name plus surname/initial, or an
  alias — at most two words, letters only (hyphen/apostrophe inside a word), first word ≥ 2 letters, words ≤ 14, ≤ 24 in all, no
  letter three times in a row, a rude-word list (stems; short ones whole-word only so Shital, Draper, Nazir, Dickens pass),
  capitalised ("sam brown" → "Sam Brown"). Used for joining, claiming and Grown-ups → Kids' accounts → **Rename** (`kid-rename`; id,
  progress and points stay); the list marks older names that break the rules. Signing in still accepts older names (loose `cleanName`).
- **Guests = kids' accounts** (`#/start/guest`, `/guest/new`, `/guest/login`, `/guest/claim/<id>`; Dec 2026): a name
  (the rules above) + Year 6 (`primary`) or Year 7 (`secondary`), no Year 1, + a **passcode** (4–8 digits)
  → an account on the server (`api/kids.php`, `state/kids.json`, password_hash only; `core/kids.js` client). Names are unique
  (any case; Finn/Oskar reserved) — "Sam is taken, add your surname's first letter". Sign-up is open to anyone for now (parent's
  choice; proper sign-up/maintenance to be looked at later). "I've been here before" = name + passcode on another device (same id,
  so activity and points add up; practice history stays per device). Guests from before accounts (no `account` flag in
  `studyden_guests`) claim their name once (`wantId` keeps their id and progress). Wrong passcodes: 5 in 15 min lock that
  account for an hour; joins 20/h and sign-ins 60/h per address. Only Grown-ups → **Kids' accounts** (`#/grown-ups/kids`,
  `views/kids-admin.js`, upload password) resets a passcode (bumps `gen` → old board tokens stop) or removes an account.
  Grown-ups can still remove a guest from a device (deletes their progress there).
- **Safeguards (Dec 2026):** a **school join code** (Grown-ups → Kids' accounts: make / change / turn off; `kids.json` `joinCode`,
  compared without case, spaces or dashes; `track.php` op `join-code`, `join-info` tells the join form whether to ask) is needed
  to make an account. New accounts are **unapproved**: they practise and score, but other children don't see them on the League
  (`board_for` hides them; the child sees a note) until a grown-up presses Approve (op `kid-approve`, also "Approve all"; the list shows last active = end of their newest session in the activity log, and last sign-in), which
  also puts them in the form they picked (`classes_place` in track.php, making the class if new). Accounts from before have no
  `approved` flag = unapproved. **Profile setup** (`#/me/setup`, op `kid-profile`): every account picks school + form once from
  `setup_options(year)` (the server's school list) — the router sends accounts without `setup` there (`markSetup` on the
  device); locked once approved. School and form show only on the child's own profile (op `my-class`).
- **Leaderboard** (`#/board[/<week|all>/<area>]`, `views/board.js`, the League tab (not for Year 1); not counted as
  learning time): the child's **year league** (Year 1 / 6 / 7), per subject + All subjects, This week (from Monday,
  Europe/London) or All time. **Only sessions sent with the child's own board token count** (`core/activity.js` adds `tok`
  to each session; `api/activity.php` checks it, stores `v` 1/0 + `rcv`, never the token; sessions sent > 7 days after they
  started don't count; old lines without `v` still do) — the log is open, so without this anyone could post points for anyone.
  A device without a token (an old family device) earns no points until the PIN is typed on the board page. Only signed-in children: a **board token** (HMAC of id|gen, `state/kids-secret.txt`) comes
  from joining/signing in, or Finn/Oskar's PIN (devices let in before ask for the PIN once on the board page); kept in
  `studyden_tokens`. Worked out server-side from the usage monitor's sessions (op `board`, cached 60 s in
  `state/board-cache.json`): per child, subject and day **points = marks on questions new that day (≤ 100) + 10 for a day
  with ≥ 10 answers**; a session's answers are capped at 30 a minute of active time. Points are the session tally's third
  value `[answered, right, points]` (`pointsFor()` in `core/activity.js`, tested by `tools/test-points.mjs`): a question
  (qid) earns its marks once a day per child — again only marks beyond today's best (so re-marking a written answer or
  repeating easy questions scores nothing) — and "I was right" answers stay wrong, so they earn none. The server cuts
  points to ≤ right; old lines without a third value count right answers. Rows: first name, points, active time,
  % right. Records with no child count as Finn's; device-only guests aren't on it.
- **School years (`years` on a profile, `yearsOf(p)`):** Finn and Year 7 guests have Year 7 · Year 8 — **never Year 6**: the SATs area is
  for Year 6 pupils only (`tools/test-years.mjs`). Choosing such a child goes to `#/start/year`: the last used year first
  ("Year 7 — carry on"), then the other year. (If a child ever has years in two schools, the page offers the schools, then
  `#/start/year/<stage>`.) Finn's old SATs results stay in his saved progress and in Grown-ups.
  The pick is `settings.year` (+ its stage as `settings.level`) via `setYear`; `currentYear()` reads it (falls back to
  the first year in the stage in use). The profile (`#/me`) shows the year and a "Switch year" link to `#/start/year` (which links "← Not Finn?"); one-year children's button opens `#/start`. Year 8 only changes science for now
  (Year 8 science topics); a link into primary sends a Year 7 child to Today. One-year children (Oskar, Year 6 guests) skip the page.
- The router sends a child only to their own `stages`; another stage's URL goes to their home.
  Grown-ups works without a child chosen.
- The shared key (`settings.proxyToken`) belongs to the device: `setProxyToken` writes it into
  every child's copy on the device; a new child's copy starts with Finn's key (so guests on a family
  device get AI marking; guests elsewhere self-mark).
- **Grown-ups is locked:** every `#/grown-ups…` page first asks for the upload password (`core/grownups-lock.js`,
  checked by `api/track.php` op `grown-ups`, same lockout/alerts as uploads), kept in memory for the visit
  (a reload asks again); Activity and Word lists reuse it instead of asking again.
- Grown-ups shows one child of this device at a time (`#/grown-ups/<id>`, tabs): mastery, export, reset.
- The site is public: Finn's and Oskar's first names are on the start screen (agreed); guest names
  never are — they stay on their device, in the activity log (behind the upload password) and on the
  leaderboard (signed-in children only, first names only).

## Structure: tabs and profile (Phase 3, Dec 2026)
- **Four tabs** for primary and secondary (`TABS` in `core/app.js`; a bottom bar on phones, `body.has-tabs`): **Today** (`#/today`,
  `views/today.js`: coming-up checkpoints/tests, carry on from the latest runs, the subjects — the recommended session comes in
  Phase 4), **Subjects** (`#/subjects`, `views/subjects.js`: every subject, last practised first; subject pages keep their routes),
  **Progress** (`#/progress`, `views/my-progress.js`: days/answers/minutes this week, topics per subject — learning-model states
  later), **League** (`#/board`). Year 1 keeps its own home and no League tab (decision Dec 2026). `HOME` = `#/today`.
- **Subject pages open on one big Continue/Start** (`.go-card`: mode · topics · answer style, the first topics) with any test cards
  below it; the topic picker, Name the parts and the practise settings sit in a fold "Choose topics and how to practise"
  (`.setup-more`, open state `prefs.moreOpen`; opens by itself when nothing is chosen) — revision.js and vocab.js `renderSetup`.
- **Practice runs** (revision + vocab) use `render/round.js`: a slim top bar (✕ = Finish / Stop test, progress track, count), a
  "🔥 N in a row" streak, and **practise in rounds of 10** (`ROUND`) — after ten, a round-end screen (score, how many more became
  known, best streak, the missed ones with answers; Another round / Done). Tests keep their length. One `recordAttempt` per run.
  After a round with 9+ of 10 right: "Too easy? Make it harder" — Type the answers instead (when picking) and Longer answers
  (up to 6 marks each; revision subjects with explain questions) — `harder` in `roundEndHtml`.
- **Coming-term topics (`term: "spring"|"summer"`, Dec 2026):** built ahead from the school's report criteria; tagged "Spring term" /
  "Summer term" in the topic picker, never given `added` (so they aren't ticked into Continue before they're taught); reached from the
  criteria card's term tabs. History, geography, RS (Buddhism, Christianity, Islam, Sikhism) and maths all have them.
- **New topics (`added: "YYYY-MM-DD"` on a topic, non-science banks):** ticked once for a child who already chose topics, so Continue includes new homework (by topic id, `prefs.addedIds`). Give new homework topics an `added` date.
- **Wide screens (≥ 1100 px):** the header is a left sidebar with the tabs and every subject (`nav.side-subjects`, built in `buildChrome`).
- **Each page renders into its own `div.page`** inside `#view` (`route()`); async work checks it's still showing. AI marking that may
  finish after another child is picked uses `childLock()` (`store.js`): `lock.apply(st => …)` changes the answering child's **latest**
  copy (never one taken before the wait), `recordAttempt(…, lock)`. Tested by `tools/test-childlock.mjs`.
- **SATs banks load lazily** (`ensureContent()` in `loader.js`): only routes with level `primary` wait for them; `getData()` throws before.
- **Subject list** `core/subjects.js` (`subjectList`, `recentWork`, `carryOnHref`, `comingUp`, `lastPractised`): add a new subject there.
- **The avatar → `#/me`** (`views/me.js`): picture (`#/me/avatar`, initials (two letters) or an animal + colour from `core/avatar.js` — never class or school on the badge — saved in
  `settings.avatar` on the device — never photos); under the name the child's own form and school (`track.php` op `my-class`, their board token; only they see it), switch year, My messages / Tell us, **Change my passcode** (`#/me/passcode`,
  accounts only: old passcode first, same lockout as signing in, `track.php` op `kid-passcode` bumps `gen` so other devices sign in
  again), League, switch child, Grown-ups. Names are changed by a grown-up only.
- **Schools** are a fixed list in `api/track.php` `SCHOOLS` (server-only): Anglo European School (forms year 7–11 + A C E M N P S T — A C E M the X side, N P S T the Y side — and L6 / U6; `SCHOOL_LANGUAGES` keeps the Year 7 language links, unused so far)
  and Willow Brook Primary ("Year 1"–"Year 6" + a London landmark name, e.g. Year 1 Globe — Oskar's; known names in `names` are offered, new ones typed). Grown-ups → Classes picks from it.

## Design system (editorial, Dec 2026)
- **Look:** bright and airy — `--desk` page background, white cards with hairline borders (`--line-soft`), one blue for actions
  (`--accent`), serif headings (`--font-passage` / `--font-head`), subject colours (`--c-<subject>`) only as bars, dots and the card's
  top edge — never big fills. Tokens in `css/theme.css`; everything else in `css/app.css`. No dark themes, no pin-board/post-it look.
- **Components** (reuse, don't restyle per page): `sd-page` (centred column) · `sd-title` / `sd-h2` / `sd-eyebrow` · `sd-list` + `sd-row`
  (rows with `sd-row-main` strong/small, `sd-chev`) · `sd-chips` / `sd-chip` (also as filter buttons, `.active`) · `sd-kpis` · `sd-fold` ·
  `go-card` (the one big Continue) · `notes-head` + `notes-back` (‹ back link, never a "Back" box) · `round.js` run bar and round end ·
  `status-pill`. Inner Grown-ups pages: `guHead(title, { intro })` + `guPage(el, { wide })`.
- **Rules:** phones first (check 390 px, then 820 and 1280); no tables that squash on phones (rows or cards instead); one primary
  button per screen; text links not underlined in lists. **Year 1** keeps its own big friendly buttons; **SATs papers** keep the
  exam-booklet look (`css/paper.css`) on purpose.
- **Badges:** initials or an animal; never class or school on anything other children see.

## Year 1 (`views/year1/`, `#/year1[/sounds|read|alien|listen|tricky[/find|build]]`)
- **Words are stored as their sounds:** `"g": ["sh","i","p"]`; a split friend is `"a-" … "-e"`
  (`m|a-|k|-e`). `wordHtml()` draws **sound buttons** as taught in class: a dot under a one-letter
  sound, a line under a special friend, a joined line under a split friend; `tricky` indices in red.
- **phonics.json:** `sets` (Letters, First / More / Even more special friends — usual Year 1 order;
  `oo`/`oo2`, `ow`/`ow2` are the two sounds of one spelling) and `words` `{ id, word, g, real, set }`;
  alien words (`a-…`) are made up, like the Year 1 phonics screening check — make sure new ones
  aren't real or rude words.
- **tricky.json:** the 45 Year 1 common exception words: `{ id, word, g, tricky[], why, sentence }`.
- **hfw.json (Words to know, `views/year1/hfw.js`, `#/year1/words[/read|find/<listId|all>]`):** the school's word cards, words exactly
  as printed: `first100` (red card "Words I need to know" = Letters and Sounds first 100 high-frequency words) and `next200`
  (purple card, king … yes = the k–y half of the next 200 common words; the a–j half not sent yet). `{ lists, words: [{ id, word, list }] }`,
  shown whole (no sound buttons). Read it (self-check, 🔊 to check) and Find it (hear → pick from 4, look-alikes first);
  stats `hr:` / `hf:`, recorded as subject `tricky`, modes `y1-words-read` / `y1-words-find`.
- **Speech:** the en-GB voice reads real words and sentences only — never single sounds or alien
  words (it says them wrongly); those are self-checked ("✓ I got it" / "Not yet", or a grown-up listens).
- **Rounds:** 10 per go, a star per right answer, adaptive per item in `store.year1.stats`
  (`s:` sound, `w:` read, `ra:` real-or-alien, `l:` listen, `t:` find, `tb:` build); recorded as
  subject `phonics` / `tricky`, mode `y1-…`.
- All content is ours (no school sheets yet) — when Oskar's school sends sheets or its scheme's
  order (e.g. Read Write Inc.), follow it and mark additions as extra.

## Papers (`data/content/papers.json`, runner in `views/paper.js`)
- **reading** — one passage + its questions picked at random (the shipped bank has one
  passage per test; the real paper has 3 texts / 50 marks)
- **gps1** — GPS Paper 1, questions sampled by `domainQuotas`
- **gps2** — Spelling Paper 2: 20 words, each shown as an example sentence with a gap,
  read aloud (word → sentence → word); results also feed the adaptive spelling history
- **maths1** — arithmetic, generated by `gen/arithmetic.js`
- **maths2/3** — reasoning, ~80 % number/ratio/algebra strands

## Practice (`views/practice.js`)
Routes: `#/practice` hub · `/today` · `/gps/<topicId>` · `/<subject>/d/<domain>` ·
`/maths/arithmetic` · `/prefixes` · `/spelling` · `/division`.
Most trainers are "filter bank → render → mark" via the generic `runSet()`.

### Adding a new practice section — checklist
1. Content: add questions to the right `data/content/*.json` bank in the v2 schema (below),
   or a new bank file + fetch in `core/loader.js`
2. If it needs a new question type: a builder in `render/question.js` (`BUILDERS`), a
   `collectAnswer` case if the default (first input) isn't right, a marker in
   `core/marking.js`, and the type in both `core/schema.js` and `tools/lib/schema-v2.mjs`
3. A route branch in `renderPractice()` and a link/card in `renderHub()`
4. A bespoke view (if needed) in `js/views/<name>.js`
5. New domain codes → `DOMAIN_LABELS` in `views/paper.js` (used by results + progress)
6. Run `node tools/validate2.mjs` and `node tools/test-marking.mjs` (Year 7 maths: `node tools/test-maths.mjs`, geography: `node tools/test-geog.mjs`, science: `node tools/test-science.mjs`, RS: `node tools/test-science.mjs --bank rs`, history: `--bank history`)

---

## Secondary: vocabulary trainer (`views/secondary/`)
- **Source:** the school's chapter sheets ("ChN Vocabulary.doc", one per chapter; matching
  scanned PDFs have no text layer). Import with
  `node tools/import-vocab.mjs de "German" <folder>` (macOS `textutil`). The importer handles
  section headings (first line after a blank line; question headings also become entries),
  wrapped English, rows whose target wraps mid-bracket or mid-sentence, repeated rows, footer
  junk (gives the chapter title) and a small per-language `CORRECTIONS` list for typos.
  Every entry is from the sheets — nothing added (verified both ways against the .doc files).
- **Extra sections (`tools/vocab-extras/<lang>.json`):** practice beyond the vocab sheets — workbook (Übungsheft) pages,
  lesson slides, the speaking exam — appended to their chapter with `extra: true` by `node tools/add-vocab-extras.mjs <lang>`
  (and by the importer, so a re-import keeps them). Item ids `<lang>-k<N>x-<slug>`. German Kapitel 2 (Dec 2026):
  `k2-x1…x7` — ordinals 1st–31st, birthdays/dates (workbook p. 18, Geburtstagsparty slides), the snake adjectives and pet
  plurals (Wiederholung 1, p. 20), describing someone, and the **speaking exam**: 11 questions (the teacher asks 5) + answer
  frames with "…". Edit the extras file, never these sections in de.json.
- **Openers (`CONTEXT` in the importer):** entries whose form depends on the sheet's opener
  get `context: { <lang>: "Ich habe …", en: "I have …" }` — chosen by hand, only where case
  or endings change (einen iPod, in der Schweiz, schwarze Haare). Never infer these
  automatically: a rule attached "Es gibt …" to dictionary nouns like "der Tisch(-e)".
  The trainer shows the opener in the prompt and at the start of the answer line; the
  piece or the whole sentence both count; a wrong article only gives "Nearly!" + tip.
- **Strategies (`STRATEGIES` in the importer):** each chapter's "Strategie" box exists only
  in the scanned PDFs, so it is typed into the importer — retold in our own words (the site
  is public), keeping the sheet's example words (tappable, read aloud). Shown per chapter in
  the setup and under each word list.
- **Data:** `{ language, label, chapters: [{ id:"k1", number, title, pages, strategy?,
  sections: [{ id:"k1-s1", title, en, items: [{ id, <lang>, en, context? }] }] }] }`
- **Modes:** Practise (adaptive via `core/adaptive.js`, feedback each word, "I was right"
  sends it to a grown-up — stays wrong until approved) and Test 10/20/30 (no feedback until a review screen, same button).
  Directions `to-en`, `to-target` (read it) and `listen-en` (hear target → write English),
  `listen-target` (hear English → write target), `listen` (dictation) — heard directions
  only use items whose spoken side has no "/" or "…"; answer by typing
  or picking from 4 (distractors from the same topic first).
- **Marking** (`core/vocab-match.js`, tested by `tools/test-vocab.mjs` against every entry):
  brackets optional — except after a number, where the bracket is the number in words and
  either form counts ("am 1. (ersten) Januar": am 1. Januar / am ersten Januar); typing the
  printed text verbatim always counts; slashes = alternatives, "…" = any words; a phrase may
  start with a capital (single words keep their case); English lenient (case, 1st = 1,
  contractions, articles, UK/US, one typo); German needs capitals and umlauts ("Nearly!"),
  ae/oe/ue/ss accepted with a tip; a sentence's first word may be lowercase.
- **State:** `store.vocab[lang] = { stats: { "<itemId>|<dir>": stat }, prefs }` (stats only
  for answered words); each run is also a `recordAttempt` (subject `german`, domain
  "Kapitel N", mode `vocab-practise` / `vocab-test`) so Grown-ups shows it.
- **Uploaded chapters:** Grown-ups → Word lists. Photos/PDF (or pasted text) → proxy op
  `import-vocab` (Claude, fixed prompt in `api/vocab.php`: copy words exactly, openers only
  where case/endings depend, strategy retold) → editable draft (localStorage
  `ks2_vocab_draft`) → `vocab-publish` writes `data/uploads/<lang>.json`. `loadBank()` merges
  it with the built-in file; an uploaded chapter replaces a built-in one with the same number
  (same id scheme as the importer, so progress on unchanged words is kept). A language shows
  in the hub/nav once it has any chapter. Photos are shrunk in the browser to fit the
  server's `post_max_size` (reported by `ping`). Uploads never change `data/content/`; before
  every publish/remove/restore the proxy copies the uploads file to `api/state/backups/`
  (newest 50 per language) — Word lists → History restores any of them (`vocab-history`,
  `vocab-restore`; a restore is itself backed up, so it can be undone).
- **French (`fr.json`, hand-written — edit it directly):** built from the "Y7 French Half-Term 1
  Revision Worksheet" (.docx, not the importer's sheet format). `chapterWord` is "Half-term".
  Sections `k1-s1…s7` follow the worksheet's numbered parts word for word (it prints no answers
  for the translation parts, so those are ours); sections with `extra: true` (`k1-x…`) are
  added practice and show under "Extra practice — not on the sheet"; "Just the sheet" selects
  only the printed ones (also the default). An item `note` is shown in the list and feedback —
  used where the sheet is wrong ("too = un peu" → stored as "a bit"). Openers only where endings
  change (Elle est … grande). French marking: capitals don't count, accents give "Nearly!";
  a wrong or missing article (le/la/les/un/une/des…) gives "Nearly!" + tip. Extra sections `k1-x6…x9`
  (family and siblings, pets, birthdays + numbers 21–31, hobbies with jouer/faire + how often) follow the other units of
  the class course's first module (most likely Pearson *Dynamo 1*, Module 1 "La rentrée" — not confirmed with the school);
  the words are ours. Further French
  sheets: add as chapter 2, 3… (or upload via Word lists), keep `extra` for anything not printed.

- **Verb tables (`verbs/<lang>.json`, `views/secondary/verbs.js`, `#/secondary/<lang>/verbs[/<id>]`):**
  present tense, linked from the top of the vocab setup. `{ language, tense, tenseEn, persons[6],
  personsEn[6], verbs: [{ id, inf, en, from? | extra?, elide? (je → j'), note?, forms[6], formsEn[6] }] }`.
  German: verbs used on the Kapitel 1–5 sheets (`from` names the chapter); French: être, avoir,
  aimer from the worksheet, the rest `extra`. Forms with the reflexive pronoun are stored whole
  ("m'appelle", "nous appelons"). Formats: fill the whole table, or one person at a time; adaptive
  per `"<verbId>|<0–5>"` in `store.vocab[lang].verbs`; runs recorded as mode `verbs`, domain
  "Verbs". Marking `checkVerbForm` (vocab-match.js): the form alone or with its pronoun, capitals
  never count, accents/umlauts "Nearly!". Tested in `tools/test-vocab.mjs` (every form, both ways).

---

## School report criteria (`data/content/secondary/criteria.json`, `views/secondary/criteria.js`, Dec 2026)
- **Source:** the learning criteria the school publishes for each Year 7 report (autumn, spring, summer; links from Finn's first report,
  Dec 2026, and the school's "reporting and interim reviews" page). Lines are **our wording** ("I can …"), never the school's name; the
  school's BBC / National Archives links are kept per term. Finn's grades and the report itself never go on the site or in the repo.
- **Data:** `{ year, source, subjects: { english7|citizenship|computing|history|geography|rs|science|maths7|de|fr: { autumn|spring|summer: { units: [{ title, items:
  [{ id, text, topics?|qs?|sections?|verbs?|href?, home?, practical? }] }], links } } } }` — `home` = for families to talk about,
  `practical` = done in lessons (neither counts as a gap) — `topics` (revision topic ids) / `qs` (question ids), `sections`
  and `verbs` for languages (`href` = verb-only lines open the verb page). A line with none of these = "not in Study Den yet".
- **Child side:** a fold "What your teachers look for · <term>" on each subject page (revision.js and vocab.js `renderSetup`), only for
  the criteria's year (`forYear`, science's Year 7 view) and children who see the class's material (`seesClassSheets()`). Each line is
  measured like the booklet's final check (`measureLine`; languages `measureVocab`): green ≥ 80 % · amber · red < 50 · grey not enough
  answers; Practise runs just that line's questions (languages: chooses its sections and starts). Term by date (`termNow`: Sept–Dec
  autumn, Jan–14 Apr spring, then summer); a tab per term (Past / Now / Coming up), the current one open, every term measured and practisable.
- **Grown-ups → School criteria** (`#/grown-ups/criteria`, `views/criteria-admin.js`): each term's lines with how many questions practise
  them and what's still to build — the plan for content before each term. When a new unit is built, map its lines in criteria.json.
- **Check:** `node tools/test-criteria.mjs` (ids, every topic/section/verb exists, https links; `--gaps` lists what's unbuilt).

## Secondary: English, citizenship and computing (Dec 2026, `revision.js` with `ENGLISH`, `CITIZENSHIP`, `COMPUTING`)
- **Why:** Finn's first report; built from the school's published Year 7 criteria for all three terms (criteria.json), no class
  material yet — notes and questions are ours (`source` lines say so). Same trainer and topic format as RS/history, with explain
  questions marked by AI levels `ks3-english`, `ks3-citizenship`, `ks3-computing` (`ks3_teacher_prompt()` in `api/prompts.php`).
- **English** (`english.json`, code/subject `english7` — apart from SATs `reading`/`gps`; area `english`, `--c-english`): 16 topics —
  autumn culture and identity (poetry terms, our own poem "Two Kitchens" and prose extract in the topic tables, the writers as
  facts only, register, speaking, paragraphs, sentences, punctuation/spelling), spring (word classes, analysis/PEE, dialogue, war and
  displacement context), summer (Shakespeare, persuasive DAFOREST, creative writing + "list four things"). **Copyright:** never quote
  in-copyright poems or the diary (Angelou, Hughes, Anne Frank); our own texts or out-of-copyright ones (Owen, Shakespeare) only.
- **Citizenship** (`citizenship.json`, 12 topics): human and children's rights, peers, digital footprint and privacy, online safety,
  rights and responsibilities, prejudice and the Equality Act, rights by age ("in 2026" — check when laws change, e.g. voting at 16),
  case studies, enterprise and profit/loss. Puberty, bereavement, body image, relationships: **not quizzed** (the school asks families
  to talk about them) — criteria lines `home: true` ("one to talk about at home").
- **Computing** (`computing.json`): computer systems, storage, binary (generated: `gen/computing.js` `COMPUTING_GENERATORS`, marked by
  `core/computing-match.js` `checkComputing`, `match` binary/denary), the web, searching, algorithms, network and e-safety, websites,
  spreadsheets, programming. `node tools/test-computing.mjs`.
- Edit the three banks directly (the one-off builder scripts weren't kept); add questions at the end of a topic, never renumber.

## Secondary: maths revision (`views/secondary/revision.js` with `MATHS`, `#/secondary/maths[/learn/<topicId>]`)
- **Source:** the test reminder on Arbor (7y/Ma1c, test Mon 16 Nov 2026): place value, factors and multiples,
  order of operations, positive and negative numbers. No school sheet yet — notes and questions are ours
  (bank `source` says so). When the school sends sheets, add them as `sheet: true` topics, as in science.
- **Same trainer and topic format as science** (below; `images: []`, a `table` per topic). Extra question fields:
  `match` (`set` any order · `list` in order · `product` prime factors in any form · `expr` brackets), `exact`
  (digits must match: "8.0" to 1 d.p.), and `gen` — the question gets fresh numbers every ask from
  `gen/ks3maths.js` (`GENERATORS[gen]()` → stem, answer, 3 choices, explain; adaptive stats stay per question id).
- **Marking** `core/maths-match.js`: numbers by value ("-5"/"−5", "12,000", units "°C"/"m"/"£" ignored), sign
  slips and missing d.p. zeros get a tip. `node tools/test-maths.mjs` checks every bank question and 400 runs of
  every generator (own answer right, typed form right, every choice wrong) — run it after any edit.
- **Fix my test (`test1`, `fix: true`, `sheet: true`):** Test 1 (16 Nov 2026, number, marked) → a card at the top of the
  setup aimed at the lost marks: factor vs multiple, indices before +, steps in words / function machines ↔ brackets,
  ascending with negatives, sign rules (never "±" — `checkMaths` gives a tip), splitting a multiplication, area models,
  a × b + a × c shortcut, place value grids with more than 9 in a column, magic squares. Mostly generated (`fx-*` in
  `gen/ks3maths.js`, `TEST1`; `fx-machine`/`fx-area`/`fx-magic` draw `q.svg`), plus exam-habit questions and 5 `explain`
  questions (AI level `ks3-maths` → a maths-teacher prompt in `api/prompts.php`, else self-mark). Ids `mt1-NN`.
  The test is the school's — never copy its questions or numbers; no name or score on the site.
- **Angles (homework HW 7.1, Dec 2026):** `hw71` (sheet topic: every homework question, same numbers, diagrams redrawn, answers ours)
  and `angles` (notes + generated questions). Diagrams: `drawAngles({ start, parts })` in `gen/angles.js` (parts anticlockwise,
  adding to 360; `{ v, label?, right? }`) — used at runtime by `ANGLE_GENERATORS` (merged into `GENERATORS`: `ang-line`, `ang-point`,
  `ang-right`, `ang-vert`, `ang-alg`, `ang-type`) and by `tools/build-maths-art.mjs` → `maths/hw71-*.svg` (edit the script, not the SVGs).
  Answers are written "49°" (49 / 49° / 49 degrees all count).
- **Expanding brackets and factorising (`brackets`, Dec 2026):** for the MathsWatch assignment "Y7 Expanding Brackets and Factorising"
  (MathsWatch needs the pupil's login — the assignment wasn't seen; notes and questions are ours). Generated by `gen/algebra.js`
  (`ALGEBRA_GENERATORS`: `alg-exp1/-exp2/-exp-neg/-exp-var/-exp-simp/-area`, `alg-fact1/-fact2/-fact-var/-fact-full`, `alg-hcf`) and
  marked by `core/algebra.js` (`match` `expand` = multiplied out and collected · `factor` = factorised fully · `alg` = equal): any term
  order, x^2 / x2 / x², × or *; a right value in the wrong form (brackets left, terms not collected, not fully factorised) gets one more
  go with a hint (`again`). `node tools/test-algebra.mjs`.
- **Spring/summer topics (Dec 2026):** `bar-models`, `parallel`, `polygons`, `constructions`, `circles`, `congruence`, `midpoints`, `xy-lines`,
  `perimeter-area`, `transformations`, `fdp`, `fraction-calc` — generated by `gen/geometry.js` (`GEOMETRY_GENERATORS`), `gen/coords.js`
  (`COORD_GENERATORS`, `gridSvg()`), `gen/fractions.js` (`FRACTION_GENERATORS`), all spread into `GENERATORS`. `match: "frac"` (maths-match.js):
  fractions by value ("5/4" = "1 1/4", ½ ¼ ¾, a mixed number needs its space), not simplified / decimal → one more go with a tip.
- **Maths homework from now on:** each sheet becomes a `sheet: true` topic (title "Homework N.N: …", its questions with the sheet's
  numbers, drawings redrawn in `build-maths-art.mjs`, answers ours and said so in `source`) plus a notes topic with generated questions
  for the same skill.
- **State/records:** `store.vocab.maths7`; attempts subject `maths7` (Grown-ups "Maths revision (Year 7)", kept
  apart from SATs maths), modes `maths-practise` / `maths-test`; usage area `maths`.

## Secondary: geography revision (`views/secondary/revision.js` with `GEOGRAPHY`, `#/secondary/geography[/learn/<id>|/label/<map>]`)
- **Source:** Finn's class workbook and homework (photos, Nov 2026), topics in the order taught: continents, countries and
  oceans (class map splits North/South Atlantic) · the seven natural wonders (16 Sept: Grand Canyon, Great Barrier Reef,
  Harbour of Rio, Everest, Northern Lights, Parícutin, Victoria Falls) · the Great Barrier Reef (22 Sept) · Antarctica
  (30 Sept) · Easter Island / Rapa Nui sketch map (6 Oct) · compass directions (14 Oct) · grid references and OS maps
  (homework sheets, letter–number squares, 4 Nov OS symbols/roads) · scale and distance · contour lines (20 Oct) ·
  mental maps and sense of place (10 Nov). The workbook has answers but not the questions, so all questions and notes
  are ours (bank and topic `source` lines say so); worksheets (New Key Geography) are redrawn, not copied; nothing
  personal from the workbook (family, home, classmates) goes on the public site. More pages: add to the same topics.
- **Same trainer and topic format as science.** Maps in `geography/` from `tools/build-geog-art.mjs <geojson>` (Natural
  Earth 110m countries, public domain — URL in the script; Equal Earth, coloured by continent, Russia split at 60°E):
  `world` (continents + oceans), `places` (the 7 natural wonders), `antarctica` (polar view), `easter-island` (sketch),
  `compass` — all `.lbl` maps, also "Name the …" sets (`LABEL_NAMES`) — and `grid4`, `grid6`, `contours` (fixed letters
  A–D, questions with `image` but no `part`).
- **Generated questions** (`gen` → `GEO_GENERATORS` in `gen/geog.js`): a fresh 6 × 6 map (random grid numbers, 6 of 16
  OS-style symbols + key, one per square, never neighbours, at tenths 2–8) in `q.svg`: `grid4-what/-where`,
  `grid6-what/-where`, `dir-map` (within 12° of a compass point), `gridAN-what/-where` (letter–number squares, C4);
  no map: `scale-real`, `scale-map` (1:50,000 / 1:25,000), `scale-squares` (OS square = 1 km).
- **Marking** (`core/geog-match.js`): `match` `grid` · `grid6` (±1 tenth) · `dir` (NE / north east / north-east) ·
  `gridAN` (letter first) · `dist` (number in `q.unit` km/cm/m, other units converted), with tips; everything else uses
  the science word matcher. `reject: []` lists wrong answers a spelling slip from the right one (South/North America,
  South Pole/North Pole); the matcher never counts a choice or a reject as a slip (science too).
  `node tools/test-geog.mjs` checks the bank, map parts, that "map of …" questions have an image, 400 runs of every
  generator, and that no wrong answer is a slip away from a right one — run it after any edit.
- **Spring/summer topics (Dec 2026):** corries, tundra-taiga, inuit, ice-man, deserts, desertification, weather-climate, synoptic,
  depressions, rain, weather-data (generators `wx-mean/-median/-mode/-range`), fieldwork; pictures `arctic`, `corrie`, `synoptic`,
  `depression`, `relief-rain` (`.lbl`, in build-geog-art.mjs). Geography now has `explain` questions (AI level `ks3-geography`).
- **State/records:** `store.vocab.geography`; attempts subject `geography`, modes `geography-practise` / `-test` /
  `-label`; usage area `geography` (`--viz-10`); colour `--c-geography`.

## Secondary: RS revision (`views/secondary/revision.js` with `RS`, `#/secondary/rs[/learn/<id>|/label/<god>|/explain[/<id>]]`)
- **Source:** Year 7 Religious Studies, Hinduism unit; end-of-unit assessment Fri 27 Nov 2026 (Arbor). Finn's RS workbook
  (photos, Sept–Nov 2026) and notes: beliefs about God (one or many?), karma and rebirth (class definitions of karma, atman,
  samsara, reincarnation, moksha), his labelled Brahma / Vishnu / Shiva homework (the symbol meanings he wrote are used),
  Shruti and Smriti, Holika and Prahlad (questions a–d), the four stages of life (ashramas), different groups of Hindus.
  Topics are in class order (`ORDER` in the generator); questions and notes are ours (`source` lines say which page each
  topic comes from); Ganesha, Lakshmi and Worship are marked "(extra)". Explain questions may carry a `tip` aimed at what
  the workbook got wrong (one God or many, samsara/moksha, Shruti). The Arbor brief links a BBC Bitesize quiz (bbc.co.uk
  can't be fetched from here). Nothing personal from the workbook (the baseline assessment's Islam/Christianity answers,
  teacher comments) goes on the site.
- **Question ids stay stable:** rs.json was built by a one-off generator (ids `rs-<prefix>-NN` counted per topic); when
  editing rs.json by hand, add new questions at the end of a topic and never renumber, or Finn's progress is lost.
- **Same trainer and format as science**, incl. `explain` questions (Longer answers; AI level `ks3-rs` → an RS-teacher
  prompt in `api/prompts.php`, else self-mark). Pictures from `tools/build-rs-art.mjs` (our own simple drawings, no
  input): `brahma`, `vishnu`, `shiva`, `ganesha`, `lakshmi` — symbols are `.lbl` parts, so each is a "Name the symbols"
  set (`labelTitle`/`labelText` in the config) — and `trimurti` (plain). Brahma/Brahman are a slip apart: keep the `reject`s.
- **Spring and summer (Dec 2026):** Buddhism (`b-*`, ids `rs-b?-`), Christianity (`c-*`, `rs-c?-`), Islam (`i-*`, `rs-i?-`; never describe or
  picture the Prophet Muhammad), Sikhism (`s-*`, `rs-s?-`; stories are sakhis — the Guru Granth Sahib is hymns). Many short words are a
  slip apart across religions (murti/mukti, sangha/kangha/sangat, karma/kara, Shiva/Shi'a, Sarah/Salah): keep the `reject`s.
- **Jewish beliefs (Dec 2026):** topics `j-keywords`, `j-beliefs`, `j-stories`, `j-fathers`, `j-types` (ids `rs-jk-` … `rs-jt-`), built for the
  school's report criteria; no class material yet, so notes and questions are ours.
- **Tests:** `node tools/test-science.mjs --bank rs` (same checks as science, plus: no answer or choice elsewhere in the bank
  is marked right as a spelling slip). State `store.vocab.rs`; attempts subject `rs`, modes `rs-practise` / `-test` /
  `-label` / `-explain`; usage area `rs` (`--viz-11`); colour `--c-rs`.

## Secondary: history revision (`views/secondary/revision.js` with `HISTORY`, `#/secondary/history[/learn/<id>|/label/<pic>|/explain[/<id>]]`)
- **Source:** the teacher's revision booklet "Year 7 History – Independent Revision Lesson: Norman England and the Medieval
  Church" (Dec 2026) = what the assessment on Fri 11 Dec 2026 covers, the Battle of Hastings homework (story sheet + Source A, the
  Tapestry scene) and Finn's history workbook (Sept–Dec 2026), plus the Mid-Point Knowledge assessment (27 Nov). Topics in the
  booklet's order: succession crisis, battles of 1066, Hastings (SMART, PEEL), castles, feudal system, Harrying of the North,
  Domesday Book, William and the Church (Lanfranc), the Medieval Church (hierarchy, Purgatory, tithe, monasteries, Doom
  paintings), using sources (7 skills + the booklet's sentence starters), methods of control; "Before 1066" (Romans,
  Anglo-Saxons, Vikings from the workbook) is a normal topic since the report criteria (Dec 2026) list migration before 1066; `interpretations`
  (Harold's death, views of William) was added for the same criteria. Notes and questions are ours; the booklet's "Memory master" questions and
  "Correct the mistakes" statements are as printed (topic `booklet`, `prep: true` card covering every topic). `midpoint` is a
  Fix my test card (Humber, 185 miles, Fulford winner, Tapestry shows Harold crowned, provenance). Facts were checked against
  English Heritage's 1066 pages and the Seeing the Past article on the Coventry Doom (BBC Bitesize and The National Archives
  can't be fetched from here); where sources disagree (length of Harold's march) the class figure is kept and flagged.
  Nothing personal from the workbook or the assessment (scores, teacher names/comments) goes on the site.
- **Spring/summer topics (Dec 2026):** king-john, john-sources, reformation, henry8, elizabeth, black-death-causes, black-death-effects,
  tang-china, industrial-causes, industrial-society, history-skills (`term` set; `TERM_LATER` keeps them out of the booklet's Final check).
  **Edit `tools/make-history-bank.mjs`, not history.json** (ids `hi-<prefix>-NN` per topic: add at the end, `skip()` to retire).
  **The whole booklet is in the `booklet` topic (9 Dec):** Memory master, key word challenge (12 mcq), knowledge organiser
  (8 explain), Task A hierarchy, Task B (7 explain), Task C as true/false + "Rewrite this correctly" (1-mark explain), Challenge 4
  Source A / Source B questions (explain with `image` — the explain page shows the picture), the planning grid (5 explain) and
  the 15-question final quiz (written "Quiz N." in the generator to steer the build; the numbers are stripped before writing, choices as printed). Every booklet question carries `challenge` (1–6) and
  `group` (section), set by `SECTIONS` in the generator (an unmatched booklet question stops the build); the topic's
  `challenges: [{ n, title, text, also? }]` drive the card's challenge list; one **Practise | Test** switch on the card (`prefs.prepMode`, also on science
  checkpoints) decides how every set below it runs (practise = green/red + why after each answer; test = review at the end).
  Per challenge: Quick questions (its quick questions +
  the quick questions of its `also` topics; challenge 6 = the printed quiz, in order, pick-from-4) and Written answers
  (`#/…/explain/t-booklet/c<N>`). The card's "Longer answers" (`/explain/t-booklet`) = all booklet written questions by section,
  then the explain questions of every covered topic. Bottom buttons: "The whole booklet" (its quick questions) and "Booklet + every
  topic" (= Practise all of it). Key words are both pick (mcq) and write-a-definition (1-mark explain);
  Challenge 5 adds "Explain why … was important" questions.
  **The booklet as a worksheet (`views/secondary/booklet.js`, `#/secondary/history/booklet/<1-6>|check`):** `topic.worksheet`
  (built at the end of the generator; every box points at a question id, instructions as printed, the build stops if a box
  has no question) = the doc, challenge by challenge: Memory master typed (short auto / written 1-mark), knowledge organiser and
  Task B and Sources A/B as tables (row label + prompt + box), key words and Task C as written lists, Task A hierarchy as four
  "Level N – Choose a role" selects (4 marks), the planning grid with two boxes per row (marked together), the quiz as radio
  buttons in the printed option order ("N/15"), the recommended websites, the sentence starters, and the red/amber/green Final
  check. "Mark Challenge N" marks the page (AI or self-mark for written), score per challenge in `store.vocab.history.booklet`
  (`drafts` keep every box, `results`, `check`, `marked` = the answer each box was last marked with); mode `history-booklet`.
  **Marking rules** (Dec 2026 review): an empty box scores 0 in the challenge total but is never an attempt (no stats, no final
  check, no leaderboard); marking again records only boxes whose answer changed (`settle()`), unchanged written answers keep
  their mark with no new AI call; a marking run keeps saving if the child leaves (DOM only touched while still showing; Clear
  locked meanwhile). The hierarchy task's 4 marks go to `explain["hi-bk-hierarchy"]` (`of: 4`) and count for "The power of
  the Church". Tested by `node tools/test-booklet.mjs`. Extra practice beyond the doc is marked `extra`.
  Final check: the child's own red/amber/green per line **and "your results"** measured from every answer on the site — the
  question ids per line are `finalCheck.measure` (built from `FINAL` in the generator: topic ids + stem tests); `measureLine()`
  uses the latest answers — quick questions the last 3 tries (`stat.recent`, kept by `applyResult`; older stats: lifetime %),
  written ones the last mark; ≥ 80 % green, 50–79 amber, < 50 red; a colour needs max(5, 30 %) of the line answered and green
  also 60 % coverage (else amber "going well"); accuracy and coverage are shown separately;
  a mismatch with the child's rating is pointed out, and "Revise next" lists the weaker of the two.
  Pictures: `tools/build-history-art.mjs` — our drawings (castle, feudal, church, map1066 = `.lbl` sets; timeline) and **photos
  of the real artworks** in `tools/history-art/` (credits + licences in `CREDITS.md`; embedded via `photo()`, labels scoped per
  picture): Bayeux Tapestry scenes (`tapestry` = homework Source A, `tapestry-battle` = booklet Source A, `-odo`, `-oath`,
  `-funeral`, `-crowned`, `-motte`), `doom` = the Bedford Hours Last Judgement (labelled), `coventry-doom` = booklet Source B
  (labelled; photo CC BY-SA 2.0 Philip Halling — keep the credit in captions), `domesday`, `monk`. Harold/Harald
  are a slip apart: keep the `reject`s.
- The card's Practise | Test switch covers quick questions only (said on the card); written answers are always marked at once.
- **Longer answers** AI level `ks3-history` (history-teacher prompt in `api/prompts.php`), else self-mark.
- **Tests:** `node tools/test-science.mjs --bank history`. State `store.vocab.history`; attempts subject `history`, modes
  `history-practise` / `-test` / `-label` / `-explain`; usage area `history` (`--viz-12`); colour `--c-history`.

## Secondary: science revision (`views/secondary/revision.js` with `SCIENCE`, `#/secondary/science[/learn/<topicId>|/label/<diagram>|/explain[/<id>]]`)
- **Whole AQA KS3 syllabus (Activate for AQA in class):** `science.json` `ideas` = the 10 big ideas + "Working
  scientifically"; every non-sheet topic has `idea`, `part` (1 = Year 7, 2 = Year 8) and `sub` (the syllabus topic,
  e.g. "Speed"). Each idea has `science` (biology | chemistry | physics; Working scientifically has none = every filter).
  The picker has a **Year 7 | Year 8** switch (= the start screen's year, `setYear`) and **All | Biology | Chemistry | Physics**
  (`prefs.sci`); only what's showing is practised — ticks elsewhere stay saved. Below: Biology / Chemistry / Physics headings,
  one fold per big idea (Now ones open, "Now in class" badge) → syllabus topic ("All of …" boxes). A year with nothing
  ticked gets its Now ideas ticked. Inside each fold: its
  Fix my test card, "Name the parts" chips, then "From class" (sheet/test topics with that `idea`), then the years.
- **Teaching order (Grown-ups → "Science: what's taught when"):** the parent orders the big ideas and marks each
  Now / Coming up / Done; saved by `api/track.php` op `science-order` (upload password) to
  `data/uploads/science-order.json` (server-only, read by every device; `loadIdeaOrder()`). The Science page shows
  Now (open) → Coming up (in that order) → Already done; a new save resets the child's topic choice to the Now ideas.
  No file yet → Organisms is Now, the rest in syllabus order. **Years 7 and 8 (Parts 1 and 2) are complete**
  (Nov 2026: 122 topics, ~2,300 questions). The default topic choice is the Now ideas in the child's own year (`year` "Year 8"
  → part 2, otherwise part 1); Year 8 shows under each big idea, unticked. Syllabus PDF: `_res/aqa/AQA-SCIENCE-KS3-SYLLABUS.pdf` (PDF page = printed
  page − 1; one page per syllabus topic: Know / Apply / Extend). Written per big idea into `_res/sci-gen/<idea>.json`
  and `y8-<idea>.json` (ids prefixed f-, em-, en-, wv-, mt-, rx-, ea-, or-, ec-, gn-) and merged into science.json; edit science.json directly now.
- **Diagrams per big idea:** `tools/science-art/<idea>.mjs` (`export default h => ({ name: svg })`, helpers `h.svg`,
  `h.label`, colours), loaded by `tools/build-science-art.mjs`. Card titles in `LABEL_NAMES` (or an image's `title`).
- **Check:** `node tools/test-science.mjs [extra.json…]` — ids, every answer/accept marked right by the real matcher and
  no choice/reject/everyday marked right, explain schemes, diagram files and parts. Run after any edit.
- **Source:** the revision list the school sets on Arbor (Year 7, Nov 2026: organisation, skeleton, joints,
  muscles, microscope, cells, specialised cells, unicellular organisms, diffusion). Facts are written to KS3
  level in our own words — the site is public.
- **Class sheets** come first, as topics with `sheet: true` (no `number`; shown by title, grouped
  "From your class sheets", button "Just the class sheets") and a `source` line on the notes page:
  `sheet-rev` = the revision sheet (Q1/Q2, past-paper style; stems as printed without the sheet's numbering (no "Q1 (a)(i)" — it means nothing on the site),
  diagrams redrawn as `sheet-skeleton` (Q1: six labels + a lone J), `sheet-arm-ab`, `sheet-arm`, `sheet-leg` with the sheet's fixed letters — plain
  text, not `.lbl`, so never shuffled); `sheet-skel` = the blank "Skeletal System" handout (bones,
  functions table Function / Explanation / Benefit to performance as `table`, connective tissue).
  Neither sheet prints answers — ours, flagged in `source`. The numbered topics are "our notes".
- **Data (`science.json`):** `{ subject, label, unit, topics: [{ id, number, sheet?, source?, title, summary,
  images: [{ file, caption }], table?: { title, head[], rows[][] }, facts: ["**bold** allowed"],
  keywords: [[term, meaning]], questions }] }`.
  Question types: `short` (typed: `answer` + `accept[]`; in pick mode `answer` + 3 `choices`), `mcq`
  (pick only, `answer` + 3 `choices`), `tf` (`answer: true|false`). Every question has `explain`.
  A `short` question may ask about a diagram: `image` (file under `science/`) + `part` (the label key)
  and `{L}` in the stem, replaced by the letter shown on the quiz version of the diagram.
- **Diagrams** are SVG files inlined into the page (so they use the page font). Each labelled part is
  `<g class="lbl" data-part="…">` with a leader, a dot, the name and an empty letter badge; the view fills
  letters A, B, C… (shuffled in quizzes, so letters can't be memorised), toggles root class `quiz`
  (letters instead of names) and `ask` (highlight the asked part). On the notes page "Hide the names"
  turns a diagram into a self-test (tap a letter to reveal). Quiz diagrams are cropped to the drawing
  (`fitView`, hidden names don't count) so they fill a phone. Phones (host < 520 px): the notes diagram
  shows letters with a key list underneath (names there; "Hide the names" hides the key). The test
  review shows question + both answers in one cell (the vocab review hides column 2 on phones).
  All drawings live in `tools/build-science-art.mjs`; re-run it after editing.
- **Everyday names:** the assessment wants scientific names, so a question can list `everyday: []`
  (shin bone, calf muscle, abs…) — never in `accept`. Typing one gets "Nearly — use the scientific name,
  have another go" (practise and test); a second everyday answer is wrong with the scientific name shown
  and no "I was right". In Name the parts the row says "✗ everyday name". Add `everyday` to every new
  bone/muscle question that has a common name.
- **Marking:** typed answers normalised (`the`/`a` dropped, punctuation/× stripped); exact match to
  `answer`/`accept` is right (either side of a bracket counts: "Tibia (shin bone)", "shin bone (tibia)"); a spelling slip (edit distance 1, or 2 for long words) counts as right
  with the correct spelling shown; numbers must be exact. "I was right" goes to a grown-up as in vocab (Messages).
- **Modes/state:** Practise (adaptive, `store.vocab.science.stats` keyed by question id, 80 % = mastered)
  and Test 10/20/30 with a review. Runs are `recordAttempt` (subject `science`, domain = topic title,
  mode `science-practise` / `science-test`); area `science` in the usage monitor (`--viz-7`).
- **Name the parts (`#/secondary/science/label/<diagram>`):** a card at the top of the setup lists every
  diagram with at least 4 "which part is {L}?" questions (skeleton, muscles, microscope, cells; titles in
  `LABEL_NAMES`). One letter-shuffled diagram, a box per letter (or a list to choose from when the setup's
  Answer is "Pick from 4"), Check marks all; red ones can be retried, or "Show the answers" puts the names
  back on the drawing. Only the first check counts (stats per question, `recordAttempt` mode `science-label`).
  Typed answers may carry the notes' bracket ("Skull (cranium)").
- **Tests (`fix: true` topics, also `sheet: true`):** a marked class test becomes a "Fix my test" topic aimed at the
  lost marks — our own questions (the test is the publisher's, e.g. Activate for AQA — never copy it; no name or score
  on the site). It gets its own card at the top of the setup (Practise the mix-ups · What to remember · Longer answers).
  `test1` = Part 1 test (Organisms: movement + cells, Nov 2026).
- **Checkpoints (`prep: true`, also `sheet: true`):** a coming class assessment. Its card sits at the **top** of the setup
  (not inside the fold, so it shows whatever the teaching order says): "Practise all of it" mixes its own questions with
  every topic in its `covers: [topicId…]`; "What to remember" = its notes (one table row per lesson). `check-matter` =
  chemistry checkpoint Tue 24 Nov 2026 (Arbor list: particle model … solutions, Activate lessons 1–8 + Solutions); covers
  mt-particles, mt-changes, mt-diffusion, mt-inside (Inside particles, added for it), mt-solutions. Remove `prep` (or the
  topic) once the checkpoint is past, or turn it into a Fix my test when it comes back marked.
- **Class material is per class (Dec 2026):** `sheet: true` topics (class sheets, homework, Fix my test, checkpoints) belong to
  a class (`topic.class`, default the first class = Finn's form, 7P). **Grown-ups → Classes** (`views/classes-admin.js`, track.php op
  `classes`, upload password → `data/uploads/classes.json`: class + member child ids — the school names only in `state/classes.json` (Grown-ups), never public; `core/classes.js`) says who is in which class — a child
  may be in several; no file = Finn alone. Members see the class's material; others don't (cards, topic list, longer answers)
  unless they tick "Show the class sheets … from <class>" under **Where these notes come from** at the bottom of the subject
  page (`settings.classSheets`, wins either way) — `seesClassSheets(topic)` / `classOK()` in revision.js. The bank's `source`
  paragraph lives in that fold too.
- **Past tests fold away:** fix/prep topics carry `date` ("YYYY-MM-DD" or "YYYY-MM"); a checkpoint (`prep`) is past the day
  after, a Fix my test six weeks after (`pastTest()`), and moves into a "Past tests" fold. Give every new one a `date`.
- **Teacher links (`links: [{ title, url, note? }]` on a fix/prep/sheet topic):** the BBC Bitesize / BBC Teach pages the
  teacher set for that milestone, shown as "Watch and read" on its card and notes page (https only, new tab). Only links
  the school gave, kept with their milestone (not on the syllabus topics), so each test has its own list.
- **Longer answers (`type: "explain"`, `#/secondary/science/explain[/<id>]`):** `marks` 1–6, `markScheme`
  `{ acceptablePoints: [{point}], award, modelAnswer }`, optional `tip`. Marked by the proxy op `mark` with
  `level: "ks3"` (Year 7 science prompt, up to 6 marks) or, without the shared key / offline, by the self-mark
  checklist. Kept out of quick-fire practise/tests; best mark per question in `store.vocab.science.explain`;
  recorded as mode `science-explain` with real marks. Write one point per mark (plus spares) in the scheme.
- **Adding a topic:** a new entry in `science.json` (and a drawing in the script if it needs one) — nothing
  else to register. To add another unit later, give topics a `unit` field and group the picker by it.

## v2 question schema (unified)

```json
{
  "id": "rd-2d-0031", "subject": "reading|gps|maths|spelling",
  "domain": "2d | G5 | 6C7a | S", "strand": "number|ratio|algebra|measure|geometry|stats",
  "type": "…", "marks": 2, "stem": "HTML", "passageId": "p-003",
  "…type-specific answer fields": "accept[], answer, answers[], order[], statements[], tokenIndices[], validator",
  "markScheme": {
    "acceptablePoints": [{ "point": "…", "evidence": ["'…'"] }],
    "award": { "1": "one acceptable point", "2": "two points, or one point plus evidence" },
    "doNotAccept": ["…"], "modelAnswer": "…"
  }
}
```
- **Auto-marked types:** `mcq tick2 truefalse factopin match order circle2 short-closed
  numeric multi pairs tokens roles spelling prefix`
- **AI-marked types** (self-mark fallback): `short multishort open` — need `markScheme`
  with `acceptablePoints` or `modelAnswer`, plus `award`
- Domains: reading `2a`–`2h`, GPS `G1`–`G7`, spelling `S`, maths by content-domain code /
  strand
- `tokens`: indices are zero-based positions in `sentence.split(" ")`; punctuation stays
  attached to its token — always recount after editing a sentence
- Prefix distractors: no distractor + root may form a real English word

---

## AI proxy (`api/`)
- Browser sends only `{token, op, payload}`; prompts, models, schemas, caps are server-side.
  **Never add a freeform-prompt op.**
- Ops: `ping`, `usage`, `mark` (claude-sonnet-5-5, thinking `between_tools`, structured {marks, feedback, matchedPoints}),
  `generate-passage` (claude-sonnet-5-5, effort medium, ~1–3 min; Sonnet chosen to fit Strato time limits),
  `import-vocab` (claude-sonnet-5-5, effort low, ~20 s per 2-page sheet, ~$0.07; cap bucket `import`, default 15/day),
  `vocab-unlock`, `vocab-publish`, `vocab-remove`, `vocab-history`, `vocab-restore` (no AI)
- **Upload password:** the vocab ops also need `upload_password_hash` (set with
  `php tools/set-upload-password.php`, run by the parent in their own Terminal — never in chat).
  Every wrong shared key or upload password is logged (`state/security.json`), shown in
  Grown-ups, and emailed to `alert_email` (PHP `mail()`, at most once an hour); 5 wrong
  passwords in 15 min lock uploads for an hour (the right password is refused while locked).
- `config.php` (copy of `config.example.php`: API key, shared token, daily caps) exists
  **only on the server** — never commit it. `.htaccess` denies config/prompts/ratelimit and `state/`.
- The parent enters the shared token once in Grown-ups → Settings.

---

## Messages / tickets (Tell us, ⚑, "I was right" → Grown-ups → Messages)
- **Database:** SQLite `api/state/tickets.sqlite` (PDO sqlite; server-only, never deployed or committed), schema in
  `api/ticketdb.php` (denied by .htaccess), endpoint `api/tickets.php`. Tables `tickets` (kind, status, title, area, route,
  bank, qid, reason, snapshot JSON, reporters, reply, note), `reports` (one per child per send: child, name, year,
  verified = board token matched, message, answer, key_hash), `files` (sheet photos in `state/ticket-files/<id>/`),
  `events` (history). Kinds `flag` · `overrule` · `bug` · `idea` · `feedback` · `sheet`; statuses new → seen →
  planned/approved → done | declined. An open (new/seen) ticket is **joined** by the same flag (bank+qid+reason) or the same
  overrule (bank+qid+answer, case/spaces ignored) — `reporters` counts them.
- **Child side:** Tell us (`#/feedback`, from the profile; not learning time) — problem, idea, feedback, **school sheet** (subject, name,
  up to 8 photos/PDF, shrunk by `core/files.js`; nothing is added before the parent approves) — and My messages (status +
  reply; the device keeps `{id, key}` per send in `studyden_tickets`; a red dot on Tell us when a reply arrives).
  **⚑ Something wrong?** after every answer in the revision trainer (+ test review rows + notes pages, qid `notes:<topic>`),
  vocab (+ review), verb tables and SATs results (`showResult`): reason + optional text, with a snapshot of the question
  (stem, expected answer, accept, choices, picture path or generated SVG, child's answer). **"I was right" never counts by
  itself** (parent's rule, Dec 2026 — kids mustn't bypass marking): it files an `overrule` ticket
  (`reportOverrule(info, { store, key })`, queued in `studyden_ticket_queue` when offline) and the answer stays wrong in
  the score, stats, attempt and leaderboard (`result.asked`, item `asked: true`). The device keeps which stat it was
  (`credit` on its entry in `studyden_tickets`, never sent); when the grown-up sets the ticket **Approved** or **Done**,
  `applyCredits()` (run by `refreshMine`, at most every 5 min from the router) turns that stat right once, for that child
  only; **Declined** = stays wrong. Score and leaderboard aren't changed afterwards. Nothing ever goes into a question
  bank from here — only by fixing the bank (Copy for Claude). Tested by `node tools/test-overrule.mjs`.
  When adding a new trainer: give its feedback a `flagHtml()` + `wireFlags()` and call `reportOverrule` in its "I was right".
- **Grown-ups → Messages** (`#/grown-ups/messages`, upload password): filters (To do / New / Done / All × kind), the question
  as the child saw it, every sender, photos, status, reply to the child, private note, history, related tickets on the same
  question, delete. **Copy open question reports for Claude** = plain-text list (bank, qid, question, expected, answers,
  messages) to paste into Claude Code and fix in the banks (then mark Done; for an overrule: Approved = the child was right, Done = and the bank is fixed, Declined = wrong).
  German/French sheets: **Read it in Word lists →** hands the photos to the Word lists import. Other sheets: approve,
  download, ask Claude Code to build the topic, mark Done. Export = JSON of everything. New messages (not overrules) email
  `alert_email` at most once an hour.
- **Guards:** same-site Origin; per-address hourly limits (overrule 200, sheet 15, others 60, mine 240); 600 new tickets a day;
  128 KB bodies except sheets (16 MB, files checked by magic bytes, ≤ 8 MB each, 400 MB in all). Test: `php tools/test-tickets.php`.

## Learning model (Phase 2, Dec 2026 — `js/core/learning/`, spec: claude.ai artifact "Phase 2a specification")
- **What it is:** per child, every answer becomes an **answer event**; question and topic states are worked out from the
  events (never stored). Five measures kept apart: activity, completion, independent recall, knowledge, retention.
  Topic states: Not started → Learning → Understood → Secure → **Needs revisiting** (never "slipping"); "check due" is a badge.
- **Files:** `rules.js` (pure: thresholds `RULES`, `classify`, question fold with the spaced ladder 1·3·7·21·60·120 days,
  `evalObjective`, `foldChild(events, objectives, today, { canon })`) · `objectives.js` (layer 1 from the banks: revision
  topic, vocab section, verb, SATs domain, spelling list, Year 1 set; evidence policy per objective; `canonQ` maps every
  trainer's key to one question key — vocab "item|dir" → item, Year 1 w/ra/l → w) · `events.js` (`eventsFromAttempt` for live
  runs and the rebuild) · `store.js` (IndexedDB `studyden-learning`: events, outbox, meta; device id + counter in
  `studyden_learn_dev`; switch `studyden_learning` off | shadow (default) | parent | on) · `rebuild.js` (once per child and device
  from `store.attempts`, ids `rb.<attemptId>.<i>`, practise runs `conf: "uncertain"` = recognition; "I was right" decisions →
  correction events) · `sync.js` (push outbox / pull by server seq, only with the child's board token) · `boot.js` (rebuild +
  sync timers) · `catalog.js` (objectives from the loaded banks, browser).
- **Writing events:** `recordAttempt()` calls `learnFromAttempt` (pass `style: "choose"|"type"` and, where a run mixes kinds,
  item `ev`: typed / choice / written / selfcheck / label); the spelling trainer calls `learnSpelling`. Help flags: `retry`
  (asked again in the run after a miss), `seen` (answered wrong earlier today). "I was right" items are `ver: "pending"`.
  New trainers: call `recordAttempt` with `style` — nothing else to register; new banks → a builder in `objectives.js` and
  `catalog.js`, then `node tools/check-objectives.mjs`.
- **Server:** `api/learning.php` + `api/learningdb.php` → `state/learning.sqlite` (append-only, `INSERT OR IGNORE` by event id;
  only ids, marks, evidence and flags — never typed text; **family only** until config `learning_sync_guests` (and `SYNC_GUESTS` in sync.js) — guests stay on their device; daily backup in `state/backups/`, 14 daily + 12 monthly). Ops push/pull
  (board token, that child only), admin-summary/-export/-delete/-correct/-void (upload password). Removing a kid's account deletes
  their learning history. Finn/Oskar tokens now have a generation (`kids.json` `family`): Grown-ups → Learning model → "Sign out
  everywhere" (track.php op `family-signout`) ends every old token.
- **Grown-ups → Learning model** (`#/grown-ups/learning[/<child>]`, `views/learning-admin.js`): the parent's check (Phase 2c) —
  device answers, rebuild, sync, the switch, every started topic's state with tried / recalled / kept / right, server copy,
  export, delete. **Children see nothing of the model until the parent turns it on after the check.**
- **Tests:** `node tools/test-learning.mjs` (rules, worked examples), `test-learning-events.mjs`, `test-learning-rebuild.mjs`,
  `node tools/check-objectives.mjs`, `php tools/test-learning.php` (server).

## Usage monitor (Grown-ups → Activity)
- `core/activity.js` (started in `app.js` boot) records three times per session: **length** (first to
  last activity, breaks under 15 min included), **open** (page visible, until 15 min without input) and
  **active** = learning time (visible and touched/typed/scrolled in the last 90 s), the last per screen, mapped by `activityFor(hash)` to an area (reading, gps, maths,
  spelling, german, french, science, phonics, tricky, menus) + label. Every record carries `child`
  (profile id; none = from before profiles, shown as Finn's) and, for a guest, `name` (first name, checked
  server-side by `act_name`); the dashboard filters Everyone / Oskar / Finn / Guests,
  the CSV has a child column, and a session ends when another child takes over the device. Start screen and Grown-ups don't count; a 15-min gap starts a
  new session. `recordAttempt()` calls `noteAttempt()` (answer tally + a named result); the spelling
  trainer calls `noteAnswer()`. Records queue in localStorage `ks2_activity` and go to `api/track.php`
  (op `log`, **no key** — every device counts without setup) about once a minute and when the page is
  hidden; nothing typed is sent. A result record also carries `style` (type | choose) and `secs`; the Day by day view shows per
  child "How: runs · typed / picked from 4 · tests · longer answers · % right" and flags "finds it easy" (≥ 90 % right, mostly picked). Guards: same-site Origin, 64 KB bodies, 300 posts/hour per address
  (hashed, `state/track-rate.json`), strict record checks, 20 MB per month. Op `report` needs the upload
  password (same lockout/alerts as uploads).
- Storage `api/activity.php`: `state/activity/<YYYY-MM>.jsonl`, append-only, newest line per id wins.
  Dashboard: tiles, daily chart, "What was practised" (subjects, tap to fold out activities),
  **Day by day** (newest 14 days: per child one line per subject — time, answers, % right — folding out to
  activities and scores; the raw sessions under a toggle), When.
  The dashboard downloads sessions as CSV (one row per session) or everything as JSON (last 400 days);
  for deeper analysis, download `state/activity/*.jsonl` over SFTP.
- When adding a route or trainer: extend `activityFor()`; new subjects need an `AREAS` entry (fixed
  colour order, `--viz-N` in app.css — validated dataviz palette, not the subject colours).

## Version control
- GitHub: `git@github.com:nilskloth/study-den.git`, branch `main`
- SSH key: `~/.ssh/id_ed25519`

## Deployment
SFTP to Strato (`5186167.ssh.w1.strato.hosting`, user `stu698771234`, remote root `/`
contains `study-den/`; `sats-trainer/` holds only a forward to it — `tools/redirect-old/`, set up once
by `tools/move-to-study-den.sh`, which also moved `api/state/` and `data/uploads/` over).
Run `tools/deploy.sh study-den` (lftp, password from `~/.netrc`). Deploy set:
`index.html css/{theme,app,paper}.css js/{core,render,views,gen}/ data/content/
api/{proxy,prompts,ratelimit,vocab,activity,kids,track,tickets,ticketdb,learning,learningdb}.php api/.htaccess api/state/.htaccess` + local `api/config.php`
— never `tools/`, `docs/`, `_res/`, and never touch the server's `data/uploads/` or `api/state/`
(activity logs, AI usage, security log, upload backups live there).

**Release workflow:** commit → `tools/test-all.sh` → (bigger changes) `tools/deploy.sh study-den-staging` and try it there →
`tools/deploy.sh study-den` — only when the parent says "deploy". Then a quick check of the live site without a password.
**Release gate and rollback:** `tools/deploy.sh` first runs `tools/test-all.sh` (every suite, ~5 s; a failure stops the deploy),
tags the commit `deploy/<dir>/<time>` after uploading, then checks the live site without a password (page, version, app code,
`api/state/` and `ticketdb.php` refused, `join-info` answers). `tools/deploy.sh study-den --rollback` redeploys the previous tag.
**Staging (test copy):** `tools/deploy.sh study-den-staging` → 6oclock.net/study-den-staging/: a red "Test copy" banner, noindex,
and its own browser storage (`build-index.mjs staging` prefixes every localStorage key and the learning database with
`staging:`), so trying a release never touches the children's real progress on that device; its server state (`api/state/`:
accounts, activity, messages, learning) is its own folder's. Same `config.php` (AI key, family PINs). A subdomain
(staging.6oclock.net) would separate it fully — that needs setting up in Strato.

**Change the SFTP password after each session where it was shared in chat.**
