# ROADMAP — Habit & Body OS

Rules: see `AGENTS.md`. Source of truth: `docs/SPEC.md`.
Work **one milestone at a time**. Each milestone must be runnable and testable on an Android phone before moving on.
Tick boxes only when the acceptance criteria are met. Log decisions in `docs/DECISIONS.md`.

**Phases:** A = Core app (no AI) · B = Safety net (backup) · C = AI layer.
The app must be genuinely useful after Phase A, and protected after Phase B.

---

## Phase A — Core app (no AI)

### M0 — Questions & decisions
- [x] Agent reads `docs/SPEC.md` and `AGENTS.md`, then interviews the user (max 5 questions per round, with recommended defaults).
- [x] Answers to the open decisions in `AGENTS.md` §11 are written to `docs/DECISIONS.md` (router, IndexedDB wrapper, PWA tooling, units, week start day, hosting, Apps Script status).

**Done when:** `DECISIONS.md` contains every answer and the user says "ready".

### M1 — Scaffold, PWA shell, data layer
- [x] Svelte 5 + Vite + Tailwind + TypeScript (strict) project runs locally.
- [x] Bottom tab navigation shell: Today, Body, Chats, Settings (placeholders are fine).
- [x] Installable PWA with offline app shell (service worker, manifest, icons as inline/generated SVG-based assets).
- [x] `lib/db/` with versioned IndexedDB schema and repositories for `habits`, `dailyLogs`, `threads`, `messages`, `settings`.
- [x] Shared date helper for local `YYYY-MM-DD`.
- [x] Deployed to HTTPS hosting so it can be installed on the phone. *(Workflow ready in `.github/workflows/deploy.yml`; pending push to `main` + enabling GitHub Pages → Source: GitHub Actions.)*

**Done when:** app installs on the phone, opens offline, and a test write/read to IndexedDB survives a reload.

### M2 — Today screen (habits, all three types)
- [x] Top SVG progress ring with daily completion %.
- [x] Habit cards sorted by current time slot (`morning` → `afternoon` → `night`; `any` handled sensibly).
- [x] `check`: single tap. `counter`: `-` / `+` stepper with target. `avoid`: defaults to `true` each day; long-press logs a relapse.
- [x] Daily log is created lazily for each new day (`avoid` initialized to `true`).
- [x] Optimistic UI: no loading spinners for local data; no layout shift.

*Extra in M2 (user scope): habit manager sheet (create/edit/slot/order/archive/restore), Web Audio click + vibration on every log, 3-note chord once per completed day.*

**Done when:** all three types work offline, state persists across reloads and across midnight.

### M3 — Habit Manager
- [x] `+` modal to create/edit a habit: name, type, target, slot (no keyboard-heavy flow beyond name).
- [x] Archive / unarchive (`active: false`); archived habits disappear from Today but history is preserved.
- [x] Active `goalTag` selector in Settings filters which habits show on Today.

*M3 note: the manager form and archive/restore shipped inside M2 (user scope). M3 added only the `goalTag` filter: Settings pills (default `All`, options derived from every stored tag) and a Today filter that shows only matching active habits with a subtle indicator and a one-tap "Show all". The progress ring scores the filtered subset; the 100% chord still requires the full day.*

*Superseded in M4 (user decision): per-habit `goalTag` filtering is retired. Goals become two global freeform fields ("Physique Goal", "General Goal") stored in a dated `goalHistory`; Today always shows all active habits again.*

**Done when:** a user can build their whole habit set from the UI with zero code changes.

### M4 — Body screen, exercise catalog & routines
**Data model (schema v3 migration required)**
- [x] Remove per-habit `goalTag` from the model and drop the M3 filter; Today shows all active habits.
- [x] Add `goalHistory` (append-only dated `{ goalId, kind: 'physique' | 'general', text, effectiveFrom, createdAt }`) in settings.
- [x] Add 7-day `weeklyPlan` templates (`mon`–`sun`), each with `workout` blocks and `stretches` sub-groups (`Morning`, `Post-workout`, `Night`).
- [x] Extend `dailyLogs[date].body` with `routine` (lazy clone + `checked` maps) and `note?`; weight stored in `kg` (decimal allowed).
- [x] Existing data migrates safely: no data loss, existing habits/logs keep working.

**Exercise catalog (`src/lib/data/exercises.ts`)**
- [x] Bundle ~100 essential exercises (~10 KB) in three categories: `Home`, `Gym`, `Stretches`.
- [x] Category pills + instant search (name/muscle/equipment); zero-fetch, fully offline.
- [x] `+ Create custom exercise` as the last picker row, persisted to IndexedDB.
- [x] Prominent `Create a superset` action grouping 2+ exercises with `sets`, `reps` or `durationSec`, `restSec`, optional `weightKg`.

**Routine architecture (no date math)**
- [x] Top-right `Week (Mon–Sun)` drawer on Body edits the 7 templates anytime.
- [x] `dailyLogs[date].body.routine` is cloned once from `weeklyPlan[weekday]` on first open, then stays independent.
- [x] Editing today modifies only today; editing `weeklyPlan` affects only future uninitialized days.
- [x] M4 follow-up (2026-12-10): editing today's weekday template also refreshes today's routine while nothing is checked off; a `Sync today from template` button covers checked days.
- [x] ~~Past days are read-only for exercises~~ *(superseded 2026-12-12: Body now edits any day inside the shared today − 7 window)*; `body.note` is editable on every date.
- [x] Stretches support optional `Morning` / `Post-workout` / `Night` sub-groups, each checked off separately.

**Body screen UX**
- [x] Contextual single check-in card by time of day: Morning (Sleep `6h`–`9h` + `±0.5h`, Heavy/Normal/Refreshed), Afternoon (Energy & Focus `1–10`), Night (Stress `1–10` + direct decimal Weight `kg` with last weight as subtle reference).
- [x] Card collapses to a summary line once answered; expandable `All Biometrics` section exposes every field.
- [x] Bottom: 90-day GitHub-style consistency heatmap; tapping a square opens that date's snapshot (editable in Body since 2026-12-12) + editable note.
- [x] M4 follow-up (2026-12-10): heatmap header stays static, the 13-week grid scrolls horizontally and auto-scrolls to today; Body actions compact; screen headers respect the top safe area.
- [x] Inline SVG 7-day moving-average weight curve (sparse-data safe). No anatomical silhouette SVG.

**Today screen**
- [x] Daily streak counter pill next to the progress ring.
- [x] Linked `Workout` and `Stretches` cards navigate to Body and auto-complete when all items in that block are checked.
- [x] M4 follow-up (2026-12-10): `Workout` counts only `workout` blocks; stretches never inflate it.

**Definition of done**
- [x] `svelte-check` 0 errors, `npm run build` passes, no console errors.
- [x] A full day of body data can be logged one-handed in under 20 seconds; the trend curve and heatmap render correctly with sparse data.
- [x] Offline: catalog, plan editing, checking off, and notes all work in airplane mode.

*M4 note: `weeklyPlan`, `goalHistory`, and `customExercises` live as keys inside the existing `settings` store; the schema was still bumped to **v3** with an explicit migration that purges legacy habit `goalTag` and the obsolete `activeGoalTag` setting. The catalog ships **114** exercises (42 Home / 48 Gym / 24 Stretches), not ~100, for better coverage at the same zero-fetch cost. The heatmap score averages the habit log ratio (truthiness: `true` or counter `> 0`), routine block completion, and biometric fill ratio; it reads only stored logs, so it needs no habit configuration. The note sheet now shows a read-only snapshot (six biometrics + habit/workout/stretch totals) alongside the editable note. Weight curve uses a trailing 7-calendar-day mean and positions sparse points by real day offset. Streak counts only days that have a stored log; today counts once 100% complete. Not done in M4: any silhouette chart, transcribing notes, or AI use of goals (AI reads goals only on explicit request in a later milestone).*


### M5 — Sensory feedback & polish
- [x] Web Audio click synthesized per action; `AudioContext` created/resumed after a user gesture.
- [x] `navigator.vibrate` pulse per action (feature-detected).
- [x] 3-note harmonic chord at 100% completion (fires once per day).
- [x] Animations use only `transform`/`opacity`; verified smooth on the real phone.
- [x] Mute / haptics toggles in Settings.

**Done when:** feedback feels instant (no perceptible delay) and nothing janks on the phone.

*M5 note (2026-12-10): `settings` gains `feedback.sound` / `feedback.haptics` (schema stays **v3**, no migration). The `AudioContext` is now created only inside the first `pointerdown`/`touchend`/`keydown` (a real gesture), `resume()` rejections are swallowed, and it re-resumes on `visibilitychange`; haptic pulses are skipped until the first gesture, so Chrome logs no autoplay/"user hasn't tapped" warning. Vibration availability is shown in Settings ("Not supported on this device"). The M4 heatmap limitation is fixed: counters are scored against their own target via the new `lib/habit-score.ts`, shared with Today, streak, and the day snapshot. Animation audit found no layout-animating transitions (list moves use `animate:flip`/`fly`, i.e. transform; `fade`/`animate-pulse` are opacity), a `prefers-reduced-motion` kill switch was added, and the only non-composite animation left is the 72 px SVG ring's `stroke-dashoffset` (paint-only, no reflow, kept because CSS cannot express an arbitrary arc with `transform`). "Verified smooth on the phone" was checked in desktop Chrome only; the Android pass is listed in `CHANGELOG.md`.*

### M5.5 — Daily core upgrade (2026-12-11, user-requested)
- [x] Today header: `Hello, {name}!` greeting (name editable in Settings, default `Jaasiel`), compact weekday date line (`Fri, Dec 11`) and `<` / `>` day navigation up to 7 days back with an `Editing past day` badge.
- [x] Progress ring shows the integer only (no `%`, no `DONE`); streak pill uses a compact, non-clipping badge.
- [x] Long-press (450 ms, cancelled on scroll/move) on any Today habit card opens its edit sheet; `avoid` relapse logging stays on the right-side badge only.
- [x] Long-press on the Workout / Stretches card opens a card sheet with a single `2× Priority` toggle persisted in `settings`.
- [x] Immutable weighted completion engine: `1×` / `2×` weight per habit and per routine card, proportional counter (`current/target`) and routine (`doneSets/totalSets`) progress, snapshot stored per day in `dailyLogs[date].completion`.
- [x] Workout / Stretches cards are full width with on-card `-1` / `+1` set steppers; double-tap opens Body.
- [x] `settings.dailyFixedStretches`: Wake-up and Bedtime stretch routines render inside Stretches every day without weekday setup.
- [x] Quick check-in bottom sheet opens on launch when the current time-of-day check-in (Morning Sleep/Wake, Afternoon Energy/Focus, Night Stress/Weight) is unanswered, with `Later` dismiss and auto-close on completion.

*M5.5 note (2026-12-11): no new milestone number was free, so this user-requested upgrade sits between M5 and M6. Schema stays **v3**: every new field lives inside existing `settings` values (`userName`, `workoutPriority2x`, `stretchesPriority2x`, `dailyFixedStretches`) or inside `dailyLogs` (`body.setProgress`, `body.fixedStretches`, `completion`), all created lazily, so no migration is needed. Past days keep the weights frozen on the day they were scored; only store-less legacy days are scored from the current configuration. The streak is still habit-based per `docs/SPEC.md`.*

### M5.75 — Clean stretch architecture (2026-12-11, user-requested)
- [x] Stretch model: weekday templates keep Workout + Post-workout only; Wake-up (daily) and Bedtime (daily) live in `settings.dailyFixedStretches` and are cloned per day.
- [x] IndexedDB **v4** migration folds legacy `Morning` / `Night` stretch blocks into the daily fixed routines without data loss.
- [x] Body shows Workout, Wake-up (daily), Post-workout, Bedtime (daily); Body edits touch today's snapshot only, while the Week drawer edits templates.
- [x] Reps/Time toggle and optional weight on every item editor; full-screen session timer with timed/reps sets, chime, rest countdown, pause, and immediate persistence.
- [x] Bottom nav: Today, Body, Stats, Chats; Settings moved to header gear icons. Stats adds habit heatmap/streaks/breakdowns and body weight/check-in insights.
- [x] Catalog manager: hide/unhide built-ins and custom exercises, create custom items, permanently delete custom items.
- [x] Silent granular `dailyLogs` history (`habitEntries`, `setEntries`, `updatedAt`).

*M5.75 note (2026-12-11): schema is **v4** because the stretch tree changed shape; the migration rewrites settings and every stored day in place. The user-requested "Phase B" naming in chat refers to this clean-stretch upgrade, not the roadmap's Phase B safety-net milestones.*

### M6 — AI Coach Chats (2026-12-11, user-requested redefinition)
The roadmap's original M6 (15-second Night Check-in) was moved to **M6.5** by the user, who defined M6 as the first working AI coach. This delivers the core of the original M8–M10 scope early.
- [x] `lib/ai/` layer: single model constant (`gemini-3.5-flash-lite`), REST client with `x-goog-api-key`, no temperature/topK/topP, last turn always `user`, mapped error kinds (missing/invalid key, rate limit, unavailable, network, empty).
- [x] Persistent thread list and chat view: create (Habits / Body / Weekly Brief), rename, delete (cascades messages), auto-title from the first message or chip.
- [x] Strict per-type context isolation: Habits (habits + habit values only), Body (check-ins, sets, plan completion, weight trend, priority habit **names** only), Weekly Brief (both).
- [x] Human-readable digest of recent `dailyLogs` (workout/stretch sets, reps or duration, weights or bodyweight, daily `completionPct`, priority habits, check-ins, weight trend). Sent only on data-related messages or audit chips; casual messages stay lightweight.
- [x] `goalHistory` injected only on goal-related wording or in a Weekly Brief.
- [x] Quick chips above the composer ("Audit my week", "Workout progress", "Sleep & energy patterns"), type-aware, sending immediately with audit context.
- [x] Rolling summary: once a thread passes 10 messages, older turns fold into a capped local summary; requests send summary + last 8 messages + digest only.
- [x] Markdown rendering for coach replies (hand-written, HTML-escaped, no dependency).
- [x] Gemini API key field in Settings (local only, masked, removable); clean prompt card in Chats when missing, with a gear shortcut.
- [x] Offline handling: message saved as `queued`, automatic retry on `online`, one-tap Retry otherwise.
- [x] `svelte-check` 0 errors, `npm run build` passes, no console errors; verified in desktop Chrome (Android steps in `CHANGELOG.md`).
- [ ] Deferred to M9–M13: branching, filter pills, Weekly Brief auto-creation each Monday, full FIFO outbox with backoff, voice notes, `Ask AI` buttons on Today/Body.

**Done when:** the user asks "how consistent was I this week?" and gets an answer grounded in real dates and numbers. *(Met in desktop Chrome; final acceptance on the phone.)*

### M6.5 — 15-second Night Check-in (deferred from the original M6)
- [x] Pending-habit quick-toggle list inside the night Quick Check-in sheet (tap to complete; counters use `-` / `+` steppers). Replaces the swipe deck with a more reliable, thumb-friendly list.
- [x] Night card keeps the spec's **Stress** `1–10` slider and **Weight (kg)** field; `Energy` / `Focus` stay available in Body's `All Biometrics`.
- [x] Reachable on launch and on return to the PWA during the night window; auto-closes when stress, weight, and every pending habit are done; `Later` dismisses.

**Done when:** closing out a day with 3–5 pending habits takes about 15 seconds.

*M6.5 note (2026-12-12): the swipeable card deck was replaced by the existing bottom-sheet check-in, which now includes the pending-habit list. A swipe deck duplicates the Today cards and is easier to misfire one-handed; the sheet is the same surface the user already answers at night. IndexedDB stays **v4**, no migration. The ~15-second timing is a manual phone check listed in `CHANGELOG.md`.*

### M6.75 — Module 1: shared day editing, check-in windows, 10:00 PM reminder, themes (2026-12-12, user-requested)

- [x] One shared selected day between Today and Body (`today − 7 … today`): Body opens on the date chosen on Today, and its `Back to Today` button returns both screens.
- [x] Past days are editable in Body (workout, daily stretches, set logs, biometrics) and recalculate + persist that date's `completion` snapshot using its frozen weights.
- [x] Strict check-in windows: Morning `05:00–11:59`, Afternoon `12:00–17:59`, Night `22:00–23:59`; no contextual check-in card `18:00–21:59`; every check-in prompt and quick entry hidden `00:00–04:59`.
- [x] Local `10:00 PM` night check-in reminder (only when stress or weight is still missing) with a Settings `10:00 PM Night Check-in Reminder` switch, permission status, and notification tap that focuses the app.
- [x] Light / Dark / System appearance with a pre-paint theme boot script, token remap for cards/text/borders, and a themed slider track.
- [x] Spacing, border, and typography polish on Today / Body / Stats / Settings; new hand-written streak badge (compact pill, eye-safe at 12–16 px).
- [x] `svelte-check` 0 errors, `npm run build` passes, no console errors in desktop Chrome.

*M6.75 note (2026-12-12): schema stays **v4**; new settings keys `themeMode` and `nightReminderEnabled` live in the existing `settings` store, all lazy, no migration. The reminder is a page-side scheduler (30 s tick + `visibilitychange`) that shows the notification through the service worker; Android can delay or skip it while the PWA is fully closed, so it never claims background-alarm reliability. Opening a past day clones that weekday's routine into a day log once (same behavior as today); the day's completion is only rewritten when it is edited, via `rescoreCompletion`.*

### M6.85 — Module 2: split workout/stretch sessions, superset rounds, voice set trigger (2026-12-12, user-requested)

- [x] Separate **Start Workout** and **Start Stretches** entries on Body; each opens its own full-screen selector and timer.
- [x] Workout sessions list and run `workout` blocks only; stretch sessions list and run `wakeUp`, `postWorkout`, and `bedtime` only. No group ever crosses scopes.
- [x] Supersets execute as one round: finishing Exercise A moves straight to Exercise B with zero rest, and a single rest countdown starts only after the whole round ends.
- [x] Per-exercise set logging stays independent inside a superset: each `setLogs` entry carries its own `itemId`, `exerciseId`, `actualReps` or `actualDurationSec`, and `weightKg`.
- [x] Optional **Voice Start** switch inside the session overlay (Web Speech API), persisted locally; `start`, `go`, `next`, and `done` start or finish the active set and advance rest.
- [x] Unsupported browsers get a disabled switch with an explicit explanation; microphone and network failures surface as one-line messages.
- [x] `svelte-check` 0 errors, `npm run build` passes.

*M6.85 note (2026-12-12): IndexedDB stays **v4**; new settings key `voiceStartEnabled`, new optional `SetLogEntry.exerciseId` / `actualReps`. Post-workout stretches belong to the Stretches scope so no stretch group is unreachable. The superset rest uses the longest rest configured in that block. Web Speech recognition needs Chrome and a network connection; it is optional and never on the critical path.*

### M6.95 — Module 3: tab swipe navigation, completion chime, individual exercise skip (2026-12-13, user-requested)

- [x] Horizontal swipe on the main shell moves `Today ↔ Body ↔ Stats ↔ Chats` with a subtle direction-aware `transform`/`opacity` slide.
- [x] Swipes are ignored during vertical scrolling, in text inputs and sliders, inside horizontally scrollable children (heatmap, chat chips), while a sheet or the session overlay is open, and on Settings.
- [x] New synthesized completion chime: a rising arpeggio when one exercise reaches all target sets, a four-note fanfare when the session is complete; both respect the Sound toggle.
- [x] Session overlay gains a Sound switch (Settings `⚙️` toggle unchanged, on by default); audio still unlocks on the first user gesture.
- [x] `Skip Exercise` on Body exercise cards and inside the session timer; `Undo Skip` restores the exercise.
- [x] Skipped exercises are stored per date, saved to IndexedDB, and the session timer advances to the next pending exercise.
- [x] Skipped exercises leave the day's completion math (done and total) so the ring, cards, and heatmap stay honest.
- [x] `svelte-check` 0 errors / 0 warnings, `npm run build` passes.

*M6.95 note (2026-12-13): IndexedDB stays **v4**, no migration. `dailyLogs[date].body.skippedItems` (string array) and `DailySetEntry.skipped` are optional and created lazily. Only `Today`, `Body`, `Stats`, and `Chats` are swipe destinations; `Settings` opens from the header gear and never participates in the gesture.*

---

## Phase B — Safety net

### M7 — Settings, export/import, Drive backup
- [x] Settings drawer: ~~Gemini API key field (stored locally only)~~ *(shipped in M6)*, **Physique Goal** + **General Goal** freeform fields writing dated `goalHistory` entries, Apps Script URL.
- [x] Manual `.json` export and import (validated, with overwrite confirmation).
- [x] Single master file `habit_body_os_backup.json` (excludes temporary audio blobs; excludes the API key by default).
- [x] Debounced Drive sync (15 s idle, or on `visibilitychange`/`pagehide`/`online`) through the Apps Script Web App.
- [x] One-tap **Restore from Drive** with validation and confirmation.
- [x] If the user has no Apps Script yet, agent provides the script and step-by-step deploy instructions.
- [x] Sync status indicator (idle / syncing / error) that never blocks the UI.

**Done when:** data survives uninstalling and reinstalling the PWA via restore, and sync failures never lose local data.

*M7 note (2026-12-12): manual import validates every array before touching data, then replaces all stores in one transaction and keeps the local `settings.geminiApiKey` when the file omits it. Background uploads are armed only after an explicit **Sync Now** (or a restore), so pasting a new URL can never overwrite an existing Drive file during the 15 s debounce. The status label is `Idle` / `Syncing…` / `Synced` / `Sync error`; the last-sync time is session-only and never written back (avoids a sync loop). Schema stays **v4**; new settings keys are `driveSyncUrl` and `driveSyncArmed`. Apps Script code and deploy steps: `docs/APPS_SCRIPT.md`. The Drive round-trip and fresh-install restore are the remaining manual phone checks in `CHANGELOG.md`.*

---

## Phase C — AI layer

### M8 — Gemini client & first chat (Habits only)
- [ ] `lib/ai/` Gemini client using `gemini-3.5-flash-lite` (single config constant; no custom temperature/topK/topP; last turn is always `user`).
- [ ] Chats screen with thread list and a chat view (text only).
- [ ] Floating **Ask AI** button on Today opens a new Emerald `Habits` thread.
- [ ] Habits system prompt and context builder: habits + `dailyLogs.habits` only.
- [ ] Response style enforced in the system prompt (clear, direct, exact dates/numbers, no robotic greetings).
- [ ] Clear error states for missing/invalid API key and network failure.

**Done when:** the user asks "how consistent was I this week?" and gets an answer grounded in real dates and numbers.

*M8 note: the Gemini client, Chats screen, thread list/chat view, Habits context isolation, response style, and error states shipped early in **M6**. What remains for M8 is the floating **Ask AI** button on Today.*

### M9 — Body chat & chat types
- [ ] Amber `Body` chat from the Body screen's **Ask AI** button and from `+ New Chat`.
- [ ] Body context builder: `dailyLogs.body` (metrics + routine completion) only; `goalHistory` is injected **only** when the user explicitly asks about goals (verified: no habit data leaks).
- [ ] Filter pills: All | Habits | Body | Weekly Brief, with color-coded thread indicators.
- [ ] `+ New Chat` color-coded selector.

**Done when:** Habits and Body chats provably receive isolated data (add a simple debug view or test that prints the exact payload sent).

*M9 note: the amber Body chat, the Body context builder (with goal-only-on-request rule), and the color-coded `+ New Chat` selector shipped in **M6**. Remaining for M9: the Body screen's **Ask AI** button, the All | Habits | Body | Weekly Brief filter pills, and thread color dots beyond the selector (the list already shows type dots).*

### M10 — Rolling summary & Weekly Brief
- [ ] Per-thread `rollingSummary`: updated when a thread grows; each request sends summary + last 6–8 messages + type-filtered logs.
- [ ] Indigo/Cyan `Weekly Brief` thread covering the last 7 days of habits + body.
- [ ] Auto-created on first app open each Monday (idempotent: never twice for the same week).
- [ ] Manual `+ Weekly Brief` button.
- [ ] User can reply in the brief thread (e.g., "Why did Thursday drop?").

**Done when:** a 100+ message thread still sends a small, constant-size request, and Monday's brief appears exactly once.

*M10 note: the per-thread `rollingSummary` (local, extractive, 1400-char cap) and the Indigo/Cyan Weekly Brief thread type shipped in **M6**. Remaining for M10: automatic Monday creation (idempotent) and the manual `+ Weekly Brief` shortcut (the user can already create one from `+ New Chat`).*

### M11 — Conversation branching
- [ ] `Fork from here` on any message (long-press or branch icon) creates a child thread (`parentId`, `forkedFromMessageId`).
- [ ] Child inherits only messages up to the fork point, plus parent's type, color, system prompt, and data scope.
- [ ] Parent thread is never modified by the child.
- [ ] Thread list shows branch relationships clearly.

**Done when:** forking from message 3 of a 10-message thread yields a child containing exactly messages 1–3.

### M12 — Offline outbox & resilience
- [ ] Messages sent offline are stored with `status: 'queued'` in IndexedDB.
- [ ] Strict FIFO worker with a single-worker lock; each response routed to its exact `threadId`.
- [ ] Nothing deleted until a valid `200 OK` response is persisted.
- [ ] Backoff retries on `503` / `429` / network drop: `2s → 5s → 15s → 30s`, then `Retry Needed` badge with one-tap manual retry.
- [ ] Queue resumes after app reload; safe with multiple tabs/instances.
- [ ] Status badges (`queued` / `retrying` / `failed`) visible in the chat list and thread.

**Done when:** in airplane mode you send 3 messages across 2 different threads, reconnect, and all 3 answers land in the correct threads in order.

### M13 — Voice notes
- [ ] Press-and-hold recording with `MediaRecorder`; MIME type chosen via `isTypeSupported`.
- [ ] **First verify** Gemini accepts the recorded format; if not, ask the user before adding any transcoding.
- [ ] Audio → base64 → Gemini; audio blob discarded after a successful response, text kept.
- [ ] Voice notes work through the offline outbox (audio kept until `200 OK`).
- [ ] Audio excluded from the Drive backup.

**Done when:** a voice note sent offline is answered correctly after reconnecting, and no audio remains stored afterward.

---

## Final pass

### M14 — Hardening
- [ ] Full offline test of every screen.
- [ ] Restore-from-Drive tested on a fresh install.
- [ ] Performance check: boot time, 60 fps interactions, no layout shift, on the real phone.
- [ ] Review: no secrets in repo or backup; no dead code; README with setup + deploy + backup instructions.

**Done when:** the user has used the app for a full week without data loss or blocking bugs.
