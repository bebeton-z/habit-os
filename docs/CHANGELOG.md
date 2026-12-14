# CHANGELOG — Habit & Body OS

Concise per-milestone history so a fresh session can pick up without re-reading the codebase.
Schema version refers to IndexedDB (`src/lib/db/schema.ts`).

---

## Prior milestones (summary)

- **M0** — Open decisions resolved (see `DECISIONS.md`).
- **M1** — Svelte 5 + Vite + Tailwind + TypeScript scaffold, bottom tabs, installable offline PWA, versioned IndexedDB (`habits`, `dailyLogs`, `threads`, `messages`, `settings`), shared date helpers. Schema **v1**.
- **M2** — Today screen (progress ring, slot sorting, check/counter/avoid cards, optimistic logging, day rollover) plus the full Habit Manager sheet (create/edit/order/archive/restore). Schema **v2** (`Habit.order`).

---

## M3 — Goal tag filter (2026-12-09)

**Scope:** the Habit Manager UI already shipped in M2; this milestone adds only the active
`goalTag` filter requested by the user.

### New files

| File | Purpose |
|---|---|
| `src/lib/state/filter.svelte.ts` | Shared rune state for the active goal tag, available tags, load/persist helpers. |
| `docs/CHANGELOG.md` | This file. |

### Modified files

| File | Change |
|---|---|
| `src/lib/state/today.svelte.ts` | Syncs the tag list after habit load/create/edit/archive; `completion()` now accepts an optional habit list (defaults to all active). |
| `src/screens/Settings.svelte` | New "Goal filter" card: `All` + dynamic tag pills (44 px targets), persisted selection, loading skeleton, error state. |
| `src/screens/Today.svelte` | Filters active habits by the selected tag; filtered stats/ring; subtle "Showing {tag} / Show all" indicator; filtered-empty state. |
| `src/lib/components/Icon.svelte` | Added the hand-written `filter` (funnel) icon. |
| `docs/ROADMAP.md` | M3 acceptance criteria ticked with scope note. |
| `docs/DECISIONS.md` | M3 decision log appended. |

### Data / schema

- IndexedDB **stays at v2**. No migration.
- New setting key: `activeGoalTag` (`string | null`; `null` = All) in the existing `settings` store.
- Tag options are derived from every habit record (archived included); nothing hardcoded.

### Known limitations

- A tag that exists only on archived habits remains selectable; Today then shows the filtered-empty state. Active tag is auto-reset to `All` only when the tag disappears from every habit record.
- The progress ring reflects the filtered subset, but the 3-note 100% chord still requires the full day (all active habits) to be complete.
- Filtering is exact-match and case-sensitive (`cut` ≠ `Cut`); tags are trimmed when saved.

### Manual verification on Android (Chrome, installed PWA)

1. Open **Today → pencil** and create/edit habits with two different goal tags (e.g. `cut`, `study`).
2. Open **Settings** → **Goal filter**. Confirm `All` plus both tag pills appear.
3. Tap `cut`, go back to Today via the tab bar: only `cut` habits show, the ring/count reflects them, and the slim "Showing cut" bar appears.
4. Tap **Show all** on Today → every active habit returns; the Settings selection back to `All`.
5. Select `study`, reload the PWA (or close/reopen): the filter persists.
6. Archive every habit with the selected tag → open Today: the "No habits tagged" state appears; choosing another tag or `All` recovers.
7. Airplane mode: repeat steps 1–4; filtering is local and must work fully offline.

---

## M4 — Body screen, exercise catalog & routines (2026-12-10)

**Scope:** Body screen (contextual check-in, routines, heatmap, weight curve), bundled
exercise catalog, weekly templates, Today↔Body bridge, and the two dated goals in Settings.
Per-habit `goalTag` and the M3 filter are retired.

### New files

| File | Purpose |
|---|---|
| `src/lib/data/exercises.ts` | Bundled, offline catalog: 114 exercises across Home / Gym / Stretches + instant search. |
| `src/lib/routine.ts` | Template/day cloning, block helpers, completion, validation (`normalizeWeeklyPlan`), stretch labels. |
| `src/lib/db/plan.ts` | `getWeeklyPlan` / `saveWeeklyPlan` against `settings.weeklyPlan`, with normalization. |
| `src/lib/db/goals.ts` | Append-only `goalHistory` read/append + `currentGoal` per kind. |
| `src/lib/db/customExercises.ts` | Persists user exercises in `settings.customExercises`. |
| `src/lib/state/body.svelte.ts` | Body rune state: load, biometric writes, day/template block edits, check-off, notes, last weight, custom exercises. |
| `src/lib/state/goals.svelte.ts` | Goals rune state: load history, current text/date, append-only save. |
| `src/lib/components/CheckinCard.svelte` | Contextual Morning/Afternoon/Night card that collapses to a summary when answered. |
| `src/lib/components/BiometricsPanel.svelte` | Expandable "All Biometrics" panel (6 fields). |
| `src/lib/components/SleepField.svelte` | 6–9 h quick picks + 30 min stepper. |
| `src/lib/components/SliderField.svelte` | 1–10 tap slider used for Energy/Focus/Stress. |
| `src/lib/components/WakeField.svelte` | Heavy / Normal / Refreshed segmented control. |
| `src/lib/components/WeightField.svelte` | Decimal kg input with last-weight reference. |
| `src/lib/components/RoutineSection.svelte` | Shared block list + editor (sets/reps/time/rest/weight, remove, add, superset). |
| `src/lib/components/ExercisePicker.svelte` | Bottom-sheet catalog with category pills, search, custom exercise form, multi-select superset mode. |
| `src/lib/components/WeekDrawer.svelte` | Mon–Sun template editor with per-day block counts. |
| `src/lib/components/ConsistencyHeatmap.svelte` | 90-day GitHub-style heatmap; each cell opens the day note sheet. |
| `src/lib/components/WeightCurve.svelte` | Inline SVG trailing 7-day mean + sparse points by real day offset. |

### Modified files

| File | Change |
|---|---|
| `src/lib/db/types.ts` | Added `Weekday`, `StretchGroup`, `ExerciseItem`, `RoutineBlock`, `DayTemplate`, `WeeklyPlan`, `GoalKind`, `GoalEntry`; `DailyLogBody.routine`/`note`; removed `Habit.goalTag`. |
| `src/lib/db/schema.ts` | `DB_VERSION` **3**. |
| `src/lib/db/index.ts` | v3 migration: purge habit `goalTag`, delete `settings.activeGoalTag`. |
| `src/lib/db/dailyLogs.ts` | `ensureDailyRoutine` (one-time weekday clone), `listDailyLogs`, `getDailyLogRange`. |
| `src/lib/state/today.svelte.ts` | Streak computation + in-memory `logs`, routine on daily load, no filter; streak recomputes on every write. |
| `src/screens/Body.svelte` | Full M4 Body screen wiring (check-in, biometrics, workout + 3 stretch sections, heatmap, weight curve, note sheet with snapshot). |
| `src/screens/Today.svelte` | Streak pill next to the ring; linked Workout/Stretches cards; filter removed. |
| `src/screens/Settings.svelte` | Physique Goal + General Goal cards (dated, append-only); storage v3 label; units/coming-soon. |
| `src/lib/components/Icon.svelte` | Added calendar, search, flame, trash, chevrons, note, weight, dumbbell, stretch, timer icons. |
| `src/lib/components/HabitManager.svelte`, `HabitCard.svelte` | Removed `goalTag` input/display. |
| `src/lib/state/filter.svelte.ts` | **Deleted** (M3 filter retired). |
| `docs/ROADMAP.md`, `docs/DECISIONS.md` | M4 ticked + implementation decisions logged. |

### Data / schema

- IndexedDB **v3**. No new object stores.
- `settings` keys: `weeklyPlan` (7 normalized templates), `goalHistory` (append-only entries), `customExercises` (array of `Exercise` with `isCustom: true`).
- `dailyLogs[date].body` gains `routine` (`DayTemplate` clone with `checked` maps) and `note?`; weight stays a decimal in **kg**.
- Legacy habit `goalTag` values and `activeGoalTag` are removed on upgrade; existing habits/logs otherwise untouched.

### Known limitations

- Heatmap cells are 24 px, below the 44 px touch-target rule: 13 weeks × 44 px does not fit a 390 px screen. Tapping still opens the correct note sheet; a future milestone could make the grid horizontally scrollable with larger cells.
- Heatmap counter habits count as done when `value > 0`; per-habit targets are not considered, so a counter at 1/10 looks as complete as 10/10.
- Past days have no exercise editing UI (by design); their note is editable from the heatmap sheet. The sheet also shows the stored snapshot, but routines for days never opened are still cloned from the template at open time.
- The weight chart needs at least 2 weigh-ins in the last 7 days to draw a line; below that it shows a short hint with the current weight.
- Streak requires a stored log for a day; a day the app was never opened does not count, even for `avoid` habits.
- Chrome logs a `navigator.vibrate` "user hasn't tapped" warning when clicks are scripted (automation only); real taps are unaffected.

### Manual verification on Android (Chrome, installed PWA)

1. Open **Body**. Confirm the card matches the time of day (Morning sleep/wake, Afternoon energy/focus, Night stress/weight), answer it, and confirm it collapses to a one-line summary. Reopen it with **Edit**.
2. Tap **All Biometrics**, log every field once, then close and reopen the app: values persist.
3. Tap **Weekly plan** (top right), pick **Fri**, add an exercise and a 2-item superset. Confirm the Fri count badge increases and other days stay unchanged; reload and confirm it persists.
4. On today's Body, add an exercise with **+**, expand it, adjust sets/reps/rest/optional kg, then delete a block. Confirm changes survive a reload.
5. Use **Create custom exercise**, name it, and confirm it appears in the picker and can be added to today.
6. Check off one workout block; open **Today** and confirm the **Workout** card shows the same done/total and says **Done** only when every block is checked. Tap the card to return to Body.
7. Tap a heatmap square: confirm the read-only snapshot (six metrics, habit/workout/stretch totals) and write a note; save, reload, and confirm both persist.
8. Log weight on the current day; confirm the curve appears after a second weigh-in (or shows the hint with one), and the heatmap cell darkens.
9. Open **Settings**, set a Physique Goal and a General Goal; confirm each shows "(since YYYY-MM-DD)", is disabled until changed, and survives a reload. Check the database shows **IndexedDB v3 ready**.
10. Airplane mode: repeat steps 1–8. Catalog, templates, check-off, notes, heatmap, and the curve must work fully offline.

---

## M5 — Sensory feedback & polish (2026-12-10)

**Scope:** persistent sound/haptics toggles, warning-free audio unlock, a full animation
audit, and the M4 counter-target scoring fix.

### New files

| File | Purpose |
|---|---|
| `src/lib/state/feedback.svelte.ts` | Rune state + IndexedDB persistence for the `sound` / `haptics` toggles. |
| `src/lib/habit-score.ts` | Shared target-aware habit scoring (`habitTargetValue`, `isHabitValueComplete`, `habitLogStats`). |

### Modified files

| File | Change |
|---|---|
| `src/lib/feedback/audio.ts` | Mute-aware; `installAudioUnlock()` creates/resumes the `AudioContext` inside the first gesture, catches `resume()` rejections, re-resumes on `visibilitychange`. |
| `src/lib/feedback/haptics.ts` | Haptics toggle + feature detection + first-gesture gate; new `isHapticsSupported()`. |
| `src/main.ts` | Installs the audio/haptics unlock listeners and hydrates prefs after mount (shell still paints first). |
| `src/screens/Settings.svelte` | New **Feedback** card with two `role="switch"` rows (Sound, Haptics), inline save error, "Not supported on this device" hint. |
| `src/lib/state/today.svelte.ts` | `isHabitComplete` / `habitDoneOnDay` now delegate to `lib/habit-score.ts`. |
| `src/lib/state/body.svelte.ts` | `bodyState.habits` retains the habit list (with targets) for heatmap/snapshot scoring. |
| `src/lib/components/ConsistencyHeatmap.svelte` | New `habits` prop; habit ratio is scored per habit against its own target instead of `value > 0`. |
| `src/screens/Body.svelte` | Passes `habits` to the heatmap; the day-note habit totals use the same target-aware scoring. |
| `src/app.css` | `prefers-reduced-motion` block that collapses animations/transitions. |

### Data / schema

- IndexedDB **v3** unchanged; no migration.
- New `settings` keys: `feedback.sound`, `feedback.haptics` (`boolean`, missing = `true`).

### Known limitations

- The counter fix is binary per habit: a counter counts once `value >= target`, so a day
  with only partial counters scores 0 on the habit ratio (same rule as the Today ring and
  streak). Values are still not scored fractionally against the target.
- Heatmap cells with a stored log but a 0 score still read "No data" in the cell tooltip;
  partial-counter days therefore look like empty days at that level.
- `ProgressRing` still animates `stroke-dashoffset` (paint-only on a 72 px SVG path, no
  reflow, disabled under reduced motion); everything else animates `transform`/`opacity`.
- Smoothness was verified in desktop Chrome; the 60 fps check on the Android phone is the
  manual step below.
- Nothing plays before the first tap of a session (the `AudioContext` is created inside
  that gesture by design); Chrome logs no autoplay or `navigator.vibrate` warnings.

### Manual verification on Android (Chrome, installed PWA)

1. Open **Settings → Feedback**. Toggle **Sound** off, tap a habit on Today: silent, no
   vibration change, console clean. Reopen the PWA: the toggle is still off.
2. Toggle **Sound** back on and tap a habit: the click plays immediately on the first tap
   (no second tap needed) and a short vibration is felt. Check `chrome://remote`/DevTools
   console for zero AudioContext warnings.
3. Toggle **Haptics** off, tap a habit: click only. Turn it back on: vibration returns.
4. Complete every habit for the day: the 3-note chord and the longer vibration fire once;
   reload and confirm they do not repeat.
5. Create a counter habit with target `10`, log `1`, then open **Body**: today's heatmap
   cell is not "Complete". Log up to `10` and confirm the cell turns complete and the
   Today ring only credits the habit at `10/10`.
6. Scroll Today/Body quickly, open and close the habit manager and the Week drawer, and
   toggle biometric values: no layout jump, no stutter (transform/opacity only).
7. Airplane mode: repeat steps 1–3 — feedback is fully local.

---

## Fix — Svelte proxy IndexedDB writes (2026-12-10)

| File | Change |
|---|---|
| `src/lib/db/plain.ts` | **New.** `toPlain()` deep-copies values into plain objects/arrays so Svelte 5 `$state` proxies can be structured-cloned. Passes class instances (Blob/Date) through. |
| `src/lib/db/dailyLogs.ts`, `habits.ts`, `settings.ts`, `messages.ts`, `threads.ts` | All `put()`/`add()` calls now serialize through `toPlain()`; `settings` covers `weeklyPlan`, `goalHistory`, and `customExercises`. |

Verified: toggling a habit in Chrome writes successfully with a clean console, survives reload, and `svelte-check`/`npm run build` pass. Callers may keep passing rune state directly; no schema change.


## Fix - M4 Android test fixes (2026-12-10)

| File | Change |
|---|---|
| `src/lib/routine.ts` | Added `workoutCompletion`, `sectionHasChecked`, `routineHasChecked`, `routinesDiffer`; exported `cloneBlocks`. |
| `src/screens/Today.svelte` | `Workout` card now counts only `workout` blocks; top safe-area padding. |
| `src/lib/state/body.svelte.ts` | `updatePlanBlocks` re-syncs today's edited section while unchecked; new `syncTodayFromTemplate`. |
| `src/lib/components/WeekDrawer.svelte` | `todayRoutine` / `onSyncToday` props plus a `Sync today from template` banner when today drifted. |
| `src/lib/components/ConsistencyHeatmap.svelte` | Static header; horizontally scrollable 13-week grid auto-scrolled to today on mount. |
| `src/lib/components/RoutineSection.svelte` | Compact `h-9 text-xs` add/superset actions. |
| `src/screens/Body.svelte`, `Chats.svelte`, `Settings.svelte`, `src/App.svelte` | Header ownership of `env(safe-area-inset-top)`; main no longer adds it. |

### Data / schema

- IndexedDB **v3** unchanged; no migration, no new settings keys.

### Known limitations

- Auto-sync applies per edited section only; other sections keep today's edits until `Sync today from template` is used.
- The sync banner appears whenever structure differs from the template, including weight/sets edits made on today.

### Manual verification on Android (Chrome, installed PWA)

1. Check stretches only; confirm Today's `Workout` card stays `0/N` and `Stretches` reflects them.
2. Open Body -> Weekly plan on today's weekday, add an exercise to the workout template with nothing checked today; close and confirm Today/Body show it immediately. Check a block, edit the template again, and confirm the `Sync today from template` button appears and copying resets checks.
3. Heatmap: the title/date range stay fixed and the grid scrolls sideways, starting at today.
4. Body: add/superset buttons fit one compact row; no title collides with the Android status bar on any tab.

---

## Feature — Daily core upgrade (2026-12-11)

| File | Change |
|---|---|
| `src/lib/completion.ts` | **New.** Weighted completion engine: `habitProgress`, `computeCompletion`, `rescoreCompletion` (frozen weights), `workoutSetCounts`, `stretchSetCounts`. |
| `src/lib/db/types.ts` | `Habit.priority`, `DailyFixedStretches`, `RoutineSetProgress`, `CompletionWeights`, `CompletionSnapshot`; `DailyLogBody.fixedStretches` / `.setProgress`; `DailyLog.completion`. |
| `src/lib/routine.ts` | `emptyFixedStretches`, `templateBlocks`, `cloneFixedStretches`, `totalSets`, `completedSets`, `collectStretchBlocks`, `normalizeFixedStretches`; `stretchCompletion` now includes the fixed groups. |
| `src/lib/db/fixedStretches.ts` | **New.** `getDailyFixedStretches` / `saveDailyFixedStretches` (settings key `dailyFixedStretches`). |
| `src/lib/db/dailyLogs.ts` | `ensureDailyRoutine` also lazily adds `body.fixedStretches` and a set-progress counter seeded from checked blocks. |
| `src/lib/state/priorities.svelte.ts` | **New.** `priorityState` + `loadPriorities` / setters for the two card weights. |
| `src/lib/state/profile.svelte.ts` | **New.** `profileState.name` (default `Jaasiel`), `loadProfile`, `setUserName`. |
| `src/lib/state/today.svelte.ts` | Rewritten around `viewDate`: day navigation, past-day editing, weighted completion persistence, routine set stepping, `priority` in `HabitDraft`, `priority`-aware habit CRUD. |
| `src/lib/state/body.svelte.ts` | Fixed stretch sections (`wakeUp` / `bedtime`), delta-based `setProgress` on block toggle, completion snapshot on every write, set totals reconciled when the routine shrinks. |
| `src/lib/actions/longPress.ts` | **New.** 450 ms hold action with move/scroll cancel, nested-button guard, and post-hold click suppression. |
| `src/lib/components/HabitCard.svelte` | Long-press opens the editor; `avoid` relapse stays on the right-side badge; `2×` marker. |
| `src/lib/components/HabitManager.svelte` | `editHabit` prop (opens straight into the form) and a `1×` / `2×` weight control. |
| `src/lib/components/TodayRoutineCard.svelte` | **New.** Full-width Workout / Stretches card with `doneSets/totalSets`, `-1`/`+1` steppers, double-tap to Body, long-press for settings. |
| `src/lib/components/CardSettingsSheet.svelte` | **New.** Minimal card sheet with the single `2× Priority` toggle. |
| `src/lib/components/QuickCheckin.svelte` | **New.** Launch-time bottom sheet for the unanswered time-of-day check-in (`Later` dismiss, auto-close). |
| `src/lib/components/ProgressRing.svelte` | Integer-only center; accessibility label now says "of the day's plan". |
| `src/lib/components/Icon.svelte` | `chevronLeft` / `chevronRight`. |
| `src/lib/date.ts` | `formatWeekdayDateKey` (`Fri, Dec 11`). |
| `src/screens/Today.svelte` | Greeting header, weekday date line, day navigation + past-day badge, routine cards, long-press editing; routine cards now show even with zero habits. |
| `src/screens/Body.svelte` | Wake-up / Bedtime fixed stretch sections with set-based totals. |
| `src/screens/Settings.svelte` | "Your name" card bound to `profileState`. |
| `src/App.svelte`, `src/main.ts` | Mount `QuickCheckin`; hydrate profile and priorities on boot. |

### Data / schema

- IndexedDB stays **v3** — no migration. Everything new is an optional field inside existing `settings` / `dailyLogs` values and is created lazily.
- New settings keys: `userName`, `workoutPriority2x`, `stretchesPriority2x`, `dailyFixedStretches`.

### Behavior notes

- Completion is weighted (`1×` / `2×`) across active habits plus scheduled Workout/Stretches; counters contribute `current/target` and routines `doneSets/totalSets`, so the ring moves proportionally.
- Each day stores its own `completion` snapshot (pct + weights). Editing habits, weights, or templates later changes today only, never a scored past day. Legacy days without a snapshot are scored once from the current configuration.
- Today can browse and edit up to 7 days back; the streak stays habit-based per `docs/SPEC.md`.

### Known limitations

- A past day that was never logged is created with today's habit set on first edit (archived habits are not retro-added).
- Changing the routine structure today can shrink `setProgress`; progress is clamped, never inflated.
- `QuickCheckin` reads the time slot once per page load; leaving the app open across a slot boundary needs a reload (or a visibility change) to prompt the next check-in.

### Manual verification on Android (Chrome, installed PWA)

1. Open Today: greeting, weekday date, ring integer, streak badge (no clipped digits).
2. Hold a habit card ~0.5 s → editor opens; for an `avoid` habit, hold the right badge instead → relapse toggles and the ring drops.
3. Hold the Workout card → `2× Priority` sheet; enable it, close, add a workout block on Body, then use `+1` / `-1` on the card and watch the ring change.
4. Double-tap the Workout card → Body opens (single tap does nothing).
5. Tap `<` on Today → yesterday with `Editing past day`; tick a habit, return with `>`, and confirm today's percentage did not change. Change a habit's weight afterwards and confirm yesterday still shows its old percentage.
6. Add a Wake-up stretch on Body → it appears on Today inside Stretches and counts toward the set total.
7. Settings → change "Your name" → Today greeting updates immediately.
8. Next time-of-day window: reopen the app before answering and confirm the quick check-in sheet appears, `Later` dismisses it, and answering both fields closes it.


---

## Feature — Clean stretch architecture (2026-12-11)

| File | Change |
|---|---|
| `src/lib/db/types.ts` | `ExerciseMode`; `DayTemplate.stretches` = post-workout only; `DailyFixedStretches`; `DailySetEntry` / `DailyHabitEntry`; `DailyLog.habitEntries` / `.setEntries` / `.updatedAt`; `ExerciseItem.mode` / `.weightKg`. |
| `src/lib/routine.ts` | Rewritten section helpers (`collectStretchBlocks`, `itemMode`, `templateBlocks`), lenient `normalizeTemplate` / `normalizeFixedStretches`, and legacy Morning/Night folding. |
| `src/lib/db/migrations.ts` | **New.** Raw v4 settings and daily-log migration that folds Morning/Night blocks into the daily fixed routines, signature-deduped with checked state merged. |
| `src/lib/db/schema.ts`, `src/lib/db/index.ts` | Schema **v4** and the upgrade branch described above. |
| `src/lib/db/entries.ts` | **New.** Silent granular set/habit entry builder, timestamp preservation, and `syncDailyEntries`. |
| `src/lib/db/dailyLogs.ts` | `ensureDailyRoutine` accepts the daily fixed template and seeds granular entries once per day. |
| `src/lib/db/customExercises.ts`, `src/lib/db/exercisePrefs.ts`, `src/lib/state/catalog.svelte.ts` | Custom exercise `hidden` flag, hidden-id settings key, and catalog rune state. |
| `src/lib/state/body.svelte.ts` | New section model, fixed-template updates, catalog actions, session items / `completeSessionSet`, and completion-aware persistence. |
| `src/lib/state/session.svelte.ts` | **New.** Full-screen session overlay state. |
| `src/lib/components/SessionTimer.svelte` | **New.** Exercise selector, timed/reps sets, rest countdown, pause/resume, auto-advance, and immediate set persistence. |
| `src/lib/components/RoutineSection.svelte` | Reps/Time segmented toggle above Sets, optional weight field, play shortcut, mode-aware labels. |
| `src/lib/components/WeekDrawer.svelte` | Weekday editor reduced to Workout + Post-workout, plus the daily Wake-up/Bedtime template editor. |
| `src/lib/components/CatalogManager.svelte` | **New.** Hide/unhide catalog entries, create custom exercises, delete custom entries. |
| `src/lib/components/ExercisePicker.svelte` | Hidden entries filtered out; custom exercises accept mode and optional weight. |
| `src/lib/components/ConsistencyHeatmap.svelte` | Prefers the persisted `completion.pct` over a recomputed score. |
| `src/lib/feedback/audio.ts` | `playChime()` for timer completion. |
| `src/lib/components/Icon.svelte` | `stats`, `gear`, `play`, `pause`, `eye`, `eyeOff`. |
| `src/screens/Body.svelte` | Logging-only Body with Workout, Wake-up (daily), Post-workout, Bedtime (daily), Start Session, catalog and Week entry points. |
| `src/screens/Stats.svelte` | **New.** Habits/Body pills, heatmap, streaks, habit breakdown, weight curve, check-in trends, insights, day notes. |
| `src/screens/Today.svelte`, `src/screens/Settings.svelte` | Gear entries; Settings back button and debug storage card removed. |
| `src/App.svelte`, `src/lib/state/app.svelte.ts` | Four tabs (`Today`, `Body`, `Stats`, `Chats`), Settings route, mounted `SessionTimer`. |

### Data / schema

- IndexedDB **v4**. No new object stores or indexes; the upgrade rewrites `settings.weeklyPlan`, `settings.dailyFixedStretches`, and every `dailyLogs` record.
- New settings key: `hiddenExercises` (string array).
- Granular history is additive: `setEntries` and `habitEntries` are rebuilt from the day's stored values, so existing data stays valid.

### Behavior notes

- "Stretches" now means the weekly post-workout block plus the two daily routines; the aggregate set total still feeds the Today Stretches card and completion ring.
- Every timer set is written immediately; closing the overlay or reloading keeps completed sets and resumes at the next incomplete set.
- Editing on Body changes today only. The Week drawer changes weekday templates; Wake-up/Bedtime changes there apply to future days.

### Known limitations

- Custom exercise deletion has no confirmation dialog yet; it removes the catalog record but leaves past logs untouched.
- Timed-set countdown is not resumed after a reload (sets are), because the overlay is intentionally ephemeral.
- The Stats note sheet reports weekly routine completion without the daily fixed stretches.

### Manual verification on Android (Chrome, installed PWA)

1. Open Body: Workout, Wake-up (daily), Post-workout, and Bedtime (daily) appear in that order; no "Stretches · Morning" or "Stretches · Night" remains.
2. Expand any item and switch `Reps | Time`; confirm the volume control changes and an empty weight saves as bodyweight.
3. Tap `Start Session`; verify it opens on the next incomplete exercise and shows `Name · Set X of Y`.
4. Time mode: start a set, watch it reach `0:00`, hear the chime, and confirm the set count increments and rest countdown starts. Pause/resume and confirm the remaining time freezes.
5. Reps mode: tap `Complete Set (+1)`, confirm the set is logged and rest starts; Minimize, reopen, and confirm the set count persisted.
6. Open the Week drawer: only Workout and Stretches · Post-workout appear per weekday; edit Wake-up/Bedtime in Daily routines and confirm only future days change.
7. Open the catalog: hide a built-in exercise, confirm it disappears from the picker, unhide it, create a custom exercise, then delete it.
8. Check the bottom nav is `Today · Body · Stats · Chats`; open Stats and switch Habits/Body; tap a heatmap day to view its note.

---

## M6 — AI Coach Chats (2026-12-11)

**Scope:** persistent coach threads and messages, Gemini integration with the user's own key,
strict per-type context isolation, relevance-gated log digests, quick audit chips, local rolling
summary, Markdown replies, and the Settings API-key card. The roadmap's original M6 (Night
Check-in) is now **M6.5**.

### New files

| File | Purpose |
|---|---|
| `src/lib/ai/config.ts` | Single model/thinking/window/summary config; settings key name. |
| `src/lib/ai/client.ts` | Gemini REST client, error kinds, status classification from the response body. |
| `src/lib/ai/context.ts` | Human-readable digest builder with per-type isolation and relevance gating. |
| `src/lib/ai/summary.ts` | Local extractive rolling summary (no extra API call). |
| `src/lib/ai/prompts.ts` | Per-type system prompt with scope, response style, summary and digest. |
| `src/lib/ai/markdown.ts` | HTML-escaped Markdown renderer (headings, lists, code, quotes, rules). |
| `src/lib/ai/chips.ts` | Type-aware quick audit chips. |
| `src/lib/state/ai.svelte.ts` | `aiState`, `loadAiKey`, `saveAiKey`, `clearAiKey`, `hasApiKey`. |
| `src/lib/state/chats.svelte.ts` | Threads/messages state: load, open/close, create, rename, delete, send, retry, queued resume, auto-title, rolling summary. |
| `src/lib/components/ChatMessage.svelte` | User/model bubble, status badge, Retry action, Markdown body. |
| `src/lib/components/ChatComposer.svelte` | Fixed composer above the nav: chips, auto-growing textarea, send, missing-key prompt. |

### Modified files

| File | Change |
|---|---|
| `src/lib/db/threads.ts` | `deleteThread` now removes the thread and all its messages in one transaction. |
| `src/lib/db/messages.ts` | `getLastMessage` (newest by `by-thread-time`) for list previews. |
| `src/screens/Chats.svelte` | Full screen rewrite: list, thread view, new-chat sheet, rename/delete dialogs, key prompt, error banner, auto-scroll, `online` resume. |
| `src/screens/Settings.svelte` | New **AI coach key** card (masked input, show/hide, save, remove, status); key removed from "Coming soon"; back button uses `goBack()`. |
| `src/lib/state/app.svelte.ts` | Tracks the previous screen; `goBack()` returns to it. |
| `src/lib/components/Icon.svelte` | `send` icon. |
| `src/app.css` | `.chat-md` typography for coach replies. |
| `docs/ROADMAP.md`, `docs/DECISIONS.md` | M6 redefinition, ticked criteria, deferred items, decision log. |

### Data / schema

- IndexedDB stays **v4**. No migration, no new stores or indexes.
- New `settings` key: `geminiApiKey` (string, empty when unset; local only).
- Existing `Thread.rollingSummary` is now written once a thread passes 10 sent messages; `Message.status` now uses `queued` / `retrying` / `failed` in the UI (outbox behavior beyond retry is M12).

### Behavior notes

- Requests send `rollingSummary` + the last 8 turns + a digest only; older turns never enter the request.
- Consecutive same-role turns are merged and the request is trimmed to end on a `user` turn, as the model requires.
- Body chats receive priority habit **names** (not values) so the completion score is explainable; habit values never leak into Body.
- `goalHistory` appears only on goal wording or in a Weekly Brief.
- Offline messages are saved as `queued`, never deleted; reconnecting or tapping Retry sends them in the active thread.
- Deleting a chat removes its messages only; habits, logs, and goals are untouched.

### Known limitations

- Offline is a single-message retry, not a FIFO queue: multiple queued messages in different threads are not drained automatically (M12).
- The rolling summary is extractive (quotes the earlier turns) rather than an AI-written recap; it is capped at 1400 chars, so very long threads lose the oldest detail.
- No branching, thread filters, Monday auto-brief, `Ask AI` shortcuts on Today/Body, or voice notes yet (M8-M13).
- A 400 that is not key-related is reported as a generic "could not answer" message; the detailed API reason is intentionally not shown in the UI.
- Chip labels are UI constants (like button text), not user data; prompts and habits remain fully dynamic.

### Manual verification on Android (Chrome, installed PWA)

1. **Settings → AI coach key**: paste a real Gemini key, tap **Save**, confirm "Key saved on this device" and that the field is masked. Reload the PWA and confirm the key persists.
2. Open **Chats**: the connect card is gone. Tap **New → Habits**, then tap the **Audit my week** chip. Confirm the user bubble appears immediately and the coach reply renders with bullets/bold.
3. Repeat with **Body** and **Weekly Brief**. Ask "How consistent was I this week?" in Habits: the answer must cite real dates and habit names and must not mention sleep, weight, or workouts.
4. Rename a chat from the list pencil, reload, and confirm the title persists. Delete a chat and confirm its messages disappear while Today/Body data is unchanged.
5. Turn on airplane mode, send a message: it shows **Queued** with a Retry button. Re-enable data; the message sends automatically (or tap Retry) and the reply lands in the same thread.
6. Remove the key in Settings and return to Chats: chips are disabled and the composer shows **Add your Gemini API key in Settings to chat** with a working Settings shortcut.
7. Use an invalid key: confirm the error says Gemini rejected the key and offers Retry + Settings, then restore the real key.
8. Open and close the keyboard repeatedly in a thread: the composer stays above the bottom nav, the latest message stays visible, and nothing overlaps.

---

## Workout set logging, session timer, duration estimates, CSV export (2026-12-11)

**Scope:** step-by-step set completion, per-set timing history, session Undo, real-data routine
estimates, and manual exports. No AI behavior changed.

### New files

| File | Purpose |
|---|---|
| `src/lib/set-progress.ts` | Single `+1` / `-1` engine for block cards, Today steppers, session Finish, and Undo; keeps checks, `setEntries`, `setProgress`, and `setLogs` in sync. |
| `src/lib/estimate.ts` | Time/reps duration estimate, 45 s block transition buffer, `~X min` / `~Xm` formatters. |
| `src/lib/sync/export.ts` | Granular CSV builder/download and full JSON backup (API key excluded). |

### Modified files

| File | Change |
|---|---|
| `src/lib/db/types.ts` | `RoutineBlock.setLogs?: SetLogEntry[]` with per-set timing, reps, target/actual duration, rest, load, and timestamp. |
| `src/lib/routine.ts` | `routineSources(log)`, `RoutineSource`, and `groupLabel()` for the four day groups. |
| `src/lib/db/entries.ts` | Reuses `routineSources()` instead of duplicating the group list. |
| `src/lib/state/body.svelte.ts` | `stepDayBlock`, `blockSetCountsFor`, `completeSessionSet(itemId, actual)`, `undoSessionSet`, `historicalSetSeconds`; block toggle replaced by stepped sets. |
| `src/lib/state/today.svelte.ts` | Today `±1` routine steppers go through the shared set engine (null actual duration). |
| `src/lib/components/RoutineSection.svelte` | Main button shows `done/total` and steps +1; expanded controls gain Undo set / Add set. |
| `src/lib/components/SessionTimer.svelte` | Reps count-up stopwatch, Finish Set (+1), auto-start after rest, Undo Set (-1), `00:00` formatting, pause across both timers. |
| `src/screens/Body.svelte` | Workout `~X min` badge and stepped block cards. |
| `src/lib/components/WeekDrawer.svelte` | Per-weekday `~Xm` estimate and selected-day estimate in the header. |
| `src/screens/Settings.svelte` | **Data & export** card: Export Granular CSV + Export Full Backup (JSON). |
| `src/lib/db/messages.ts` | `listAllMessages()` for the JSON backup. |
| `docs/DECISIONS.md` | Decision log for the set engine, set logs, timer, estimates, and exports. |

### Data / schema

- IndexedDB stays **v4**. No migration, no new stores or indexes.
- New optional `dailyLogs[date].body.routine.*.setLogs[]` / fixed-stretch `setLogs[]` entries.
- CSV columns: `date,day_of_week,completion_pct,body_weight_kg,record_type,category,name,mode,set_number,target_sets,reps,target_duration_sec,actual_duration_sec,rest_sec,load_kg,value,completed_at`.
- File names: `habit-os-granular-export-YYYY-MM-DD.csv` and `habit-os-backup-YYYY-MM-DD.json`.

### Behavior notes

- A full block tapped again wraps to `0/N` and clears that block's `setLogs`; Undo Set removes only the last set.
- Quick `+1` (Body expanded controls, Today cards) records `actualDurationSec: null`; only session sets carry measured seconds.
- Rep estimates ignore null actuals and fall back to `max(15, reps × 3)` per set.
- The JSON backup excludes `settings.geminiApiKey`; restore/import is not part of this update.

### Known limitations

- Sets logged before this update have aggregate `setEntries` but no `setLogs`, so the CSV starts with per-set rows from the first stepped set onward.
- Duration estimates are plans, not timers; the 45 s transition buffer is a fixed heuristic.
- No CSV import and no Drive sync yet; downloads use Android Chrome's standard file download.

### Manual verification on Android (Chrome, installed PWA)

1. **Body → Workout**: tap the left button on a 3-set block; confirm `0/3 → 1/3 → 2/3 → 3/3`, the card highlights at 3/3, and one more tap wraps to `0/3`. Expand the block and confirm **Undo set** decreases it.
2. Confirm the Workout header shows a `~X min` badge and the Week drawer shows `~Xm` under each weekday.
3. **Start Session** on a reps exercise: tap **Start Set**, watch `00:00` count up, tap **Finish Set (+1)**: the rest countdown starts, Pause/Resume freezes and resumes it. After rest ends the next set auto-starts.
4. Tap **Undo Set (-1)** during rest: the rest cancels, the set count drops by one, and the view returns to `Set X of N`.
5. Complete a timed stretch: it records the planned duration. Complete a set with a quick `+1` on Body: no measured time is stored.
6. **Settings → Data & export**: export the CSV, open it in a spreadsheet/Python, and confirm the 17 headers and one row per set. Export the JSON and confirm the API key is absent while habits, logs, and chats are present.

---

## M6.5 + M7 — Night check-in completion, import & Drive sync (2026-12-12)

**Scope:** the night `QuickCheckin` sheet now closes pending habits, and Settings gains a
validated JSON import plus a silent Google Drive backup/restore path. No AI behavior changed.

### New files

| File | Purpose |
|---|---|
| `src/lib/sync/write-beacon.ts` | Dependency-free write signal (`onLocalDataChange` / `notifyLocalDataChange`) used by repositories and the Drive worker. |
| `src/lib/sync/drive.ts` | Debounced Drive upload (15 s), lifecycle flush, single in-flight request, revision tracking, status updates, and `fetchDriveBackup()`. |
| `src/lib/sync/import.ts` | Backup validation, overwrite apply in one transaction, API-key preservation, and summary text. |
| `src/lib/state/drive.svelte.ts` | Drive URL/status rune state, persisted `driveSyncUrl` / `driveSyncArmed`, and arming helpers. |
| `docs/APPS_SCRIPT.md` | Complete Apps Script (`doPost` / `doGet`, `habit_body_os_backup.json`) plus 4-step deploy instructions. |

### Modified files

| File | Change |
|---|---|
| `src/lib/components/QuickCheckin.svelte` | Slot is re-evaluated on launch and `visibilitychange`; night sheet lists pending habits (check / counter / avoid) and auto-closes when stress + weight + all habits are done. |
| `src/lib/db/settings.ts`, `habits.ts`, `dailyLogs.ts`, `threads.ts`, `messages.ts` | Every write calls the beacon. |
| `src/screens/Settings.svelte` | `Import Backup (JSON)` picker, **Google Drive Sync** card (URL, status, Sync Now, Restore from Drive), full state re-hydration after apply; "Coming soon" card removed. |
| `src/main.ts` | Loads Drive settings and installs the background worker after mount. |
| `docs/ROADMAP.md`, `docs/DECISIONS.md` | M6.5 and M7 ticked; decisions logged. |

### Data / schema

- IndexedDB **v4** unchanged; no migration, no stores or indexes.
- New settings keys: `driveSyncUrl` (string), `driveSyncArmed` (boolean). Both are additive and optional.
- The backup stays `habit_body_os_backup.json` in the Drive root; it contains habits, daily logs, threads, messages, and settings, with `geminiApiKey` excluded.

### Behavior notes

- Local writes schedule an upload 15 s later; `visibilitychange`, `pagehide`, and `online` flush pending changes. Offline or failed uploads only change the status label — local data is untouched.
- Background sync starts only after an explicit **Sync Now** (or a restore). Changing the URL or importing a JSON file disarms it, so an existing Drive file cannot be overwritten by accident.
- Manual import and Drive restore share one validator: wrong app marker, missing arrays, invalid records, or a newer schema are rejected before anything is written. The overwrite prompt lists counts and warns that it cannot be undone.
- The local Gemini API key is kept when the backup omits it (the default export always omits it).

### Known limitations

- True background sync while the PWA is closed is not guaranteed on Android; sync runs while the app is open or on lifecycle events.
- The Apps Script URL is the only access control; anyone with it can read or replace the file, and the JSON is not encrypted.
- The night sheet lists pending habits but keeps the existing Stress + Weight fields; Energy/Focus are not duplicated there (they live in Body's `All Biometrics`).
- Restore replaces everything; there is no per-store merge.
- Editing the Apps Script requires redeploying a new version (the URL stays the same).

### Manual verification on Android (Chrome, installed PWA)

1. Open the PWA during the night window with 3–5 unfinished habits: the quick check-in appears with **Pending habits**, Stress, and Weight. Complete the list and both fields; the sheet closes by itself. Repeat and tap **Later**; it stays dismissed for the session.
2. Keep the app open, change the device time into a different slot (or leave and return after the boundary): the sheet offers the new slot without a reload.
3. **Settings → Data & export → Import Backup (JSON)**: pick a JSON backup, confirm the overwrite prompt, and verify habits, logs, and chats return and Today refreshes. Re-import a file exported without a key and confirm the key in Settings survives.
4. Try an unrelated `.json` file: a clear validation error appears and nothing changes.
5. **Settings → Google Drive Sync**: paste the `/exec` URL from `docs/APPS_SCRIPT.md`, Save, then **Sync Now**. The status goes `Syncing…` → `Synced`, and `habit_body_os_backup.json` appears in Drive.
6. Airplane mode: change a habit; the status shows **Sync error** / offline while the habit change persists locally. Reconnect and tap **Sync Now**; it turns **Synced**.
7. On a fresh install (or after clearing site data), restore the key, paste the URL, tap **Restore from Drive**, confirm, and verify the data and dates come back.

---

## Module 1 — shared day editing, check-in windows, 10 PM reminder, themes (2026-12-12)

**Scope:** user-requested upgrade between M7 and M8. Today and Body now share one selected
day (today − 7 … today); Body edits past days; check-ins follow strict time windows; a local
10:00 PM night reminder has a Settings switch; light/dark/system themes and a UI polish pass
ship together.

### New files

| File | Purpose |
|---|---|
| `src/lib/state/selectedDate.svelte.ts` | One shared selected day, clamped to today − 7 … today. |
| `src/lib/checkin-window.ts` | Morning/afternoon/night windows, quiet evening, midnight lockout. |
| `src/lib/notifications/night-reminder.ts` | One-per-day 10:00 PM notification through the service worker, with readable outcomes. |
| `src/lib/state/reminder.svelte.ts` | Rune state, 30 s scheduler, permission handling, and the persisted switch. |
| `src/lib/state/theme.svelte.ts` | System/light/dark preference, `<html data-theme>`, theme-color, localStorage mirror. |
| `src/lib/components/StreakBadge.svelte` | Compact hand-written flame badge used on Today and Stats. |
| `public/notification-click.js` | Workbox-imported `notificationclick` handler that focuses or opens the app. |

### Modified files

| File | Change |
|---|---|
| `src/lib/state/today.svelte.ts` | `loadToday` / `selectViewDate` now read and write the shared selected day. |
| `src/lib/state/body.svelte.ts` | Date-aware `loadBody`, editable past days, `rescoreCompletion` for non-today edits. |
| `src/screens/Body.svelte` | Past-day banner with `Back to Today`, window-gated check-in card, always-editable routines. |
| `src/screens/Today.svelte` | Header/typography polish, `StreakBadge`, shared date driving the arrows. |
| `src/screens/Stats.svelte` | `StreakBadge` card, spacing/border polish. |
| `src/screens/Settings.svelte` | Appearance card (System/Light/Dark) and `10:00 PM Night Check-in Reminder` switch. |
| `src/lib/components/CheckinCard.svelte` | Strict window slot, hides itself outside morning/afternoon/night. |
| `src/lib/components/QuickCheckin.svelte` | Same windows; closes on quiet/lockout, no prompt after midnight. |
| `src/lib/components/SliderField.svelte` | Themed track fill variables for both themes. |
| `src/lib/components/ProgressRing.svelte` | Theme-aware track and accent stroke. |
| `src/lib/components/WeightCurve.svelte` | Point outline follows the card token. |
| `src/lib/components/BiometricsPanel.svelte` | Date-neutral copy and token borders. |
| `src/App.svelte`, `src/main.ts`, `index.html`, `src/app.css`, `vite.config.ts` | Nav border token, theme/reminder boot, pre-paint theme script, light tokens + themed slider, Workbox importScripts. |

### Data / schema

- IndexedDB stays **v4**. No migration, no store change.
- New settings keys: `themeMode` (`system` | `light` | `dark`) and `nightReminderEnabled` (boolean).
- `dailyLogs[date].completion` is rewritten for past dates only when that day is edited.

### Known limitations

- The 10:00 PM reminder is a foreground scheduler: it fires while the app is open or when it
  returns to the foreground. Android may delay it while the PWA is fully closed.
- Permission must be granted from the Settings switch; if Chrome has blocked notifications the
  switch reports it and changes nothing.
- Opening a past day for the first time clones that weekday's routine into the day log
  (same lazy rule as today) and shows a 0 progress day.
- Light mode is tuned from token remaps; unusual custom colors inside chat Markdown fall back to
  the same dark text tokens and stay readable, but the weekly-brief accent is a darker cyan.

### Manual verification on Android (Chrome, installed PWA)

1. Today → `<` to yesterday: the `Editing past day` badge shows. Open **Body**: the same date opens with the past-day banner.
2. Tap a set stepper or check a stretch, back out and reopen: the value persists; Stats/heatmap reflect that date's new percentage.
3. Tap **Back to Today** on Body, then Today: both show today again.
4. Between 18:00 and 21:59, Body shows no check-in card and no check-in sheet opens.
5. Between 00:00 and 04:59, no check-in prompt or quick entry appears anywhere.
6. At/after 22:00 with stress or weight missing: grant notifications in **Settings → Night reminder**, keep the app open, and confirm the 10:00 PM notification; tapping it focuses the app. Turn the switch off and confirm no new notification next night.
7. **Settings → Appearance**: switch System/Light/Dark; cards, borders, sliders, nav, and chat text stay legible, and the choice survives a reload with no flash.
8. Airplane mode: repeat steps 1, 2, 4, 7 — everything except the notification is local.

---

## Module 2 — split workout/stretch sessions, superset rounds, voice set trigger (2026-12-12)

**Scope:** user-requested upgrade between M7 and M8. Workout and daily stretch sessions are
now fully separate, supersets run as one zero-rest round with independent per-exercise logs,
and the full-screen overlay gains an optional hands-free Voice Start switch.

### New files

| File | Purpose |
|---|---|
| `src/lib/voice/speech.ts` | Web Speech feature detection, minimal typed recognizer, trigger phrase matching. |
| `src/lib/state/voice.svelte.ts` | Persisted `Voice Start` preference, single recognizer lifecycle, restart and error messages. |

### Modified files

| File | Change |
|---|---|
| `src/lib/db/types.ts` | `SetLogEntry.exerciseId` and `actualReps` optional fields. |
| `src/lib/set-progress.ts` | Per-set entries now store the catalog id and performed reps alongside duration and weight. |
| `src/lib/state/body.svelte.ts` | `SessionScope`, scope-filtered `sessionItems` / `nextSessionItem`, block kind/order/rest data on session items. |
| `src/lib/state/session.svelte.ts` | Overlay state carries the workout/stretches scope. |
| `src/lib/components/SessionTimer.svelte` | Scope-aware title and selector, superset A→B zero-rest transitions, one rest per round, Voice Start switch and phrase actions. |
| `src/screens/Body.svelte` | Separate Start Workout and Start Stretches cards with per-scope set counts; section play shortcuts pass the matching scope. |
| `src/main.ts` | Loads the persisted Voice Start preference after mount. |

### Data / schema

- IndexedDB stays **v4**. No migration, no store or index change.
- New settings key: `voiceStartEnabled` (boolean).
- New optional set fields: `exerciseId`, `actualReps`.

### Behavior notes

- Workout sessions show only workout blocks; stretch sessions show Wake-up, Post-workout, and Bedtime blocks. They never share a selector or timer.
- In a superset, finishing Exercise A selects Exercise B immediately with no rest. The single rest countdown starts after the round, then the next round begins with the block's first pending exercise.
- Every set is still logged alone: item, exercise id, reps or measured duration, weight.
- Voice Start is opt-in and persisted. Saying `start` / `go` starts a set, `next` / `done` finishes the working set or skips rest. Unsupported browsers show a disabled switch with an explanation.

### Known limitations

- Chrome's SpeechRecognition needs a network connection and microphone permission; it is optional and does not work offline.
- Voice recognition language is fixed to `en-US` in the recognizer setup.
- The superset round cursor is derived from completed set counts, so manually stepping a superset on Body can start a round from a different exercise than the session would.
- Measured reps are assumed to equal the prescribed reps; there is no per-set rep correction UI yet.

### Manual verification on Android (Chrome, installed PWA)

1. Create one workout block and one Wake-up stretch. Tap **Start Workout**: the selector lists only the workout exercise. Exit and tap **Start Stretches**: only stretches appear.
2. Build a 2-exercise superset with 2 sets each. Start the workout session, finish set 1 of Exercise A: Exercise B is selected immediately with no rest countdown. Finish B: one rest countdown starts, then the next round begins on A.
3. Expand the block on Body: each exercise shows its own completed sets; export the JSON and confirm each `setLogs` entry has its own `itemId`, `exerciseId`, `actualReps` or `actualDurationSec`, and `weightKg`.
4. In the overlay, turn **Voice Start** on and grant the microphone permission. Say "start", then "done"; confirm the set starts and finishes. During rest, say "next" and confirm the next set starts.
5. Deny the microphone permission: the overlay shows the permission message and tap controls keep working. On a browser without the API, the switch is disabled and explains why.
6. Airplane mode: the tap-based workout/stretch sessions, supersets, and logging still work; Voice Start reports that it needs a network connection.

---

## Module 3 — tab swipe, completion chime, individual exercise skip (2026-12-13)

**Scope:** user-requested upgrade between M7 and M8. The main tabs are swipeable, the session
timer can skip single exercises, and finishing an exercise or a whole session now plays a
dedicated chime.

### New files

| File | Purpose |
|---|---|
| `src/lib/actions/tabSwipe.ts` | Horizontal swipe action with vertical-scroll, field, slider, horizontal-scroller, and overlay guards. |

### Modified files

| File | Change |
|---|---|
| `src/App.svelte` | `use:tabSwipe` on the shell, direction-aware keyed screen wrapper, nav taps reset the animation direction. |
| `src/app.css` | `.tab-pane` slide-in keyframes using `transform`/`opacity` only. |
| `src/lib/feedback/audio.ts` | `playExerciseComplete()` arpeggio and `playSessionComplete()` fanfare. |
| `src/lib/db/types.ts` | `DailyLogBody.skippedItems?: string[]`, `DailySetEntry.skipped?`. |
| `src/lib/routine.ts` | `skippedItemIds`, `totalSetsSkipping`. |
| `src/lib/set-progress.ts` | Progress clamp uses the skip-aware section total. |
| `src/lib/completion.ts` | Workout/stretch set counts exclude skipped exercises and their logged sets. |
| `src/lib/db/entries.ts` | Granular set entries record `skipped`. |
| `src/lib/state/body.svelte.ts` | `SessionItem.skipped`, `skipItem` / `undoSkipItem` / `isItemSkipped`, exercise/session chimes, skip-aware `nextSessionItem`. |
| `src/lib/components/SessionTimer.svelte` | `Skip Exercise` / `Undo Skip`, skipped state, inline Sound switch, skip-aware selector and superscript navigation. |
| `src/lib/components/RoutineSection.svelte` | Per-exercise Skip / Undo Skip on Body cards and inside expanded items, `Skipped` badge and styling, new `onToggleSkip` / `isSkipped` props. |
| `src/lib/components/Icon.svelte` | Hand-written `skip` icon. |
| `src/screens/Body.svelte` | Wires skip handlers, skip-aware set totals and block counters. |
| `src/screens/Settings.svelte` | Sound copy mentions session chimes. |

### Data / schema

- IndexedDB stays **v4**. No migration, no store or index change.
- New optional fields: `dailyLogs[date].body.skippedItems` (array of item ids) and `DailySetEntry.skipped`.

### Behavior notes

- Swiping left moves forward (`Today → Body → Stats → Chats`), right moves back. Settings is never a swipe destination.
- A skipped exercise adds nothing to the day's completion (neither done sets nor planned sets). Its logged sets are preserved, so Undo Skip restores the exact previous state.
- The session timer moves to the next pending exercise after a skip; skipped items are marked `Skipped` in the selector and can be un-skipped from inside the overlay.
- Exercise completion plays a 3-note arpeggio; finishing the whole workout or stretch session plays a 4-note fanfare. Both obey the Sound toggle (on by default).

### Known limitations

- Skipping a superset exercise is available in the expanded item list on Body, not as a separate button on the collapsed superset card.
- Audio is silent until the first tap of a session (Chrome autoplay policy, unchanged from M5).
- The tab slide is a short fade/slide, not a 1:1 finger-follow drag; the gesture itself has no live preview.
- Chime volume follows the device media volume; there is no separate alarm level.

### Manual verification on Android (Chrome, installed PWA)

1. On Today, swipe left once per gesture: Body, Stats, Chats appear with a subtle directional slide. Swipe right to return. Confirm the bottom nav also selects the same screens.
2. Scroll Today vertically with a diagonal drag: the tab must not change. Open Body's heatmap and swipe across it: the grid scrolls, the tab stays.
3. Open a habit sheet, the Week drawer, or a session overlay and swipe: nothing navigates. Open Settings from the gear: swipe does nothing.
4. Add a 2-set workout exercise on Body, open the session, and finish both sets: a short rising chime plays when the exercise completes and the fanfare plays when the whole session is done.
5. In the session overlay, set **Completion chime** to Off: finishing sets is silent. Turn it back on (or use Settings → Feedback → Sound) and confirm sound returns.
6. Tap **Skip Exercise** on an exercise card in Body: it shows `Skipped`, the day's set totals and ring drop that exercise's contribution. Tap **Undo Skip** and the totals return.
7. Inside the session timer, tap **Skip Exercise**: the timer resets and selects the next pending exercise; `Undo Skip` reverses it. Reload the PWA and confirm the skipped state persists for that date.
8. Airplane mode: steps 1–3 and 6–7 work fully offline; only the sound depends on device audio.

