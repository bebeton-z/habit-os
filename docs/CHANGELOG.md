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
