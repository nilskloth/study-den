# Study Den — history, decisions and roadmap

How the project got here and what's next. CLAUDE.md says how things work **now**; this file says **when and why**.
Add a line to the timeline and the decisions list whenever something big ships or the parent decides something.

## Timeline

| When | What |
|---|---|
| Apr–Jul 2026 | v1 "KS2 SATs Trainer" (first commit 25 Apr) for Finn's Year 6 SATs (archived: tag `v1-final`, branch `v1-archive`, server `/sats-trainer-old/`). v2 rebuild starts (Phase 0: shell, router, store). |
| Oct 2026 | v2 switchover (spelling paper, `docs/REBUILD_PLAN.md`). Secondary begins: German vocabulary from the school's chapter sheets, French half-term worksheet, usage monitor (Grown-ups → Activity). |
| Nov 2026 | Year 7 revision trainers: science (labelled diagrams, Name the parts, whole AQA KS3 syllabus for Years 7–8), maths, geography, RS. Profiles: Oskar (Year 1 phonics), Finn, guests; family PINs; Grown-ups locked. Renamed **Study Den**, moved to `/study-den/`. |
| early Dec 2026 | Fix my test (maths, science), German Kapitel 2, history booklet for the 11 Dec assessment; kids' accounts + per-year leaderboard (other families' children join). |
| 14 Dec 2026 | **Phase 1 — stabilise:** Messages (tickets database; Tell us, ⚑ flags, sheets), "I was right" goes to review and never counts by itself, history readiness fixes, leaderboard counts only signed-in sessions, points once a question per day. |
| 15 Dec 2026 | **Phase 2b — learning model** built and deployed in shadow (answer events in IndexedDB, rebuild from old attempts, server sync for Finn and Oskar, Grown-ups → Learning model). Names rules, schools and classes. |
| 16 Dec 2026 | **Phase 3 — structure:** four tabs, profile (avatar, passcode change, own form and school), school join code + approval, one-button subject pages, rounds of 10, notes pages, laptop sidebar. Audit fixes (sync guard, page lifecycle, lazy SATs banks, `revision.js` split), release gate + rollback + staging copy. Expanding brackets and factorising (MathsWatch homework). Inner Grown-ups pages restyled. |

## Decisions (the parent's, unless marked)

- **Product:** a personal learning companion that connects what's taught at school (sheets, homework, coming tests) with what a
  child needs to understand, practise and remember. Learn → Practise → Test → Remember are stages of each topic, not sections.
- **Navigation (approved Dec 2026):** Today · Subjects · Progress · League; feedback contextual (⚑ on every answer); Grown-ups,
  switching child and Tell us live behind the avatar. Year 1 keeps its own home, no League (off by default for Year 1).
- **Look (Dec 2026):** the *Editorial* direction — bright and airy. "The Den" direction rejected: too dark, pin-board/post-it feel not right.
- **"I was right" (Dec 2026):** never counts by itself; a grown-up approves it in Messages, and even then only that child's stat
  changes. Nothing goes into a question bank except by fixing the bank (Copy for Claude). Manual approval is fine for now; an AI
  second opinion can come when the list grows.
- **Accounts and safety (Dec 2026):** names = first name + surname/initial or an alias, two words at most, rude-word list; a school
  join code to make an account; new accounts hidden from the League until approved; one-time profile setup (school + form).
  No children's emails, no emailing passcodes (UK under-13 consent; school email belongs to the school); a parent's email for
  resets is the step if it grows beyond the circle of families. Badges show initials or an animal — never class or school.
- **Schools:** Anglo European School (forms 7 + A C E M N P S T; L6/U6), Willow Brook Primary (Year N + a London landmark, e.g. Year 1
  Globe = Oskar). Finn is 7P. School names never on public pages.
- **Learning model:** five measures kept apart (activity, completion, independent recall, knowledge, retention); Secure = two
  independent recalls at least 3 days apart, with coverage safeguards; "Needs revisiting", never "slipping"; multiple-choice
  evidence depends on the objective; cross-device sync yes (family first, guests later); parent-only validation before children see it.
- **Gamification:** deferred — no ranks, acorns or avatar shop until the core experience is settled; effort, understanding and
  retention never collapsed into one number.
- **Releases:** live changes are fine while the user base is small; a staging copy exists for bigger changes; deploy only when the
  parent says so.
- **Every report criterion built (18 Dec 2026):** spring and summer for history (11 topics), geography (12, with explain questions and 5 new pictures), RS (Buddhism, Christianity, Islam, Sikhism: 20 topics) and maths (12, fractions marked by value) — all 303 criteria lines now practise something. Coming-term topics carry `term` and aren't ticked into Continue.
- **"Too easy" (18 Dec 2026, a Year 7 guest's message):** round end offers typing instead of picking and Longer answers after 9+/10; Activity shows how each child practises (typed / picked, tests, longer answers) and flags who finds it easy.
- **English, citizenship and computing (17–18 Dec 2026):** three new subjects from the school's criteria (16 + 12 + 12 topics, AI-marked longer answers); German and French gaps for all three terms filled as extra sections (alphabet, sounds, spring/summer modules), science topped up (puberty, germination, signs of reaction, habitats, moments). Art, drama, PE, music, DT and food left out: practical subjects.
- **School report criteria (17 Dec 2026):** Finn's first Year 7 report linked the school's criteria per subject; all three terms are in `criteria.json` (our wording), shown per subject page with a dot per line, and in Grown-ups → School criteria as the build plan. Autumn gaps filled the same day: RS Judaism (5 topics), maths written methods / related facts / laws, geography human–physical and atlas, history interpretations (and Before 1066 no longer extra). Spring/summer gaps (King John, Tudors, Buddhism, Christianity, Islam, Sikhism, cold/hot environments, weather, maths geometry, French spring/summer) are listed there.
- **Year 6 SATs (17 Dec 2026):** only Year 6 pupils see it; Year 7 children (Finn too) no longer have Year 6 as a year to pick.
- **Year 1 and Year 6:** redesign on hold (Dec 2026) — secondary first.

## Roadmap — where we are (16 Dec 2026)

| Phase | State |
|---|---|
| 1 Stabilise | ✅ live |
| 2 Learning model | 🟡 live in shadow — **waiting for the parent's check** (Grown-ups → Learning model, a week or two) |
| 3 Structure | ✅ secondary live; ⏸ Year 1 / Year 6 |
| 4 Today | 🟡 carry-on screen; the recommended session needs Phase 2 signed off |
| 5 Visual identity | 🟡 editorial look on secondary, Year 6 (SATs page, practice hub), start screen and Grown-ups; CSS tidied (no visible change). Still: Year 1, SATs runs (exam look kept on purpose) |
| 6 Progress | 🟡 days/answers/minutes; topic states after Phase 2 sign-off |
| 7 Game elements | ⏸ form league, achievements, "you vs last week" — after real use |

**Next for the developer:** Year 1 in the lighter look when the parent says; after the parent's check of the learning model: Progress topic states, Today's 5/10/20-minute
session (mixed or focused), finer objectives where tests need them.

## Audits and reviews

- 10 Dec 2026 — history regression review (external): 8 findings, all fixed 14 Dec.
- Dec 2026 — product direction review (external): roadmap reordered (learning model before Today), Progress tab added.
- 16 Dec 2026 — repository consolidation brief (external): sync guard, page lifecycle, lazy loading, sidebar, module split,
  release gate, staging — done; three new visual directions declined (Editorial already chosen).
- 16 Dec 2026 — self-review of the night's work: a late AI mark could overwrite newer progress, SATs objectives missing from the
  learning model, one approval unlocking several corrections, rollback skipping the good deploy — all fixed.
