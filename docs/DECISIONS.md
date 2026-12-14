# DECISIONS.md — Habit & Body OS

Append-only log of every technical decision made while building. Format: date | decision | reason.

---

## 2026-12-09 — M0: Open decisions resolved

| Decision | Value | Reason |
|---|---|---|
| **Router** | No router — simple screen state | Personal PWA with 4–5 screens; no need for deep linking or URL state. Keeps bundle minimal, boot instant, and code simple. |
| **IndexedDB wrapper** | `idb` (tiny dependency) | ~3 KB, Promise-based, clean upgrade handling for versioned migrations. Avoids hand-written boilerplate for cursors/transactions. |
| **PWA tooling** | `vite-plugin-pwa` | Generates service worker, manifest, icons; handles precaching, offline shell, update flow. Well-maintained, zero-config for standard needs. |
| **Units & week start** | Weight: **kg**; Week starts: **Monday** | Metric units; ISO 8601 week (Mon–Sun) aligns with auto Weekly Brief creation on first Monday app open. |
| **Google Apps Script for Drive backup** | Agent writes script + deploy steps in M7 | User doesn't have one yet. Agent will provide the Apps Script code and step-by-step deploy instructions (new project → deploy as Web App → set permissions). |

---

*Next: M1 — Scaffold, PWA shell, data layer.*

---

## 2026-12-09 — M1: Scaffold, PWA shell, data layer

| Decision | Value | Reason |
|---|---|---|
| **Project layout** | `src/lib/db` (all IndexedDB), `src/lib/state` (rune modules), `src/lib/components`, `src/screens` | Matches AGENTS.md §4. Components only talk to repositories/state, never to IndexedDB directly. |
| **Tailwind CSS** | v4 via `@tailwindcss/vite` (no `tailwind.config`) | CSS-first theme tokens in `src/app.css`; fewer files, faster builds, Vite-native plugin. |
| **TypeScript** | Pinned to `^6.0.0` | `svelte-check` 4.7 supports TS `^5 || ^6`; TS 7 requires the `--tsgo` flag. TS 7 installed by default, so pinned down. |
| **Strictness** | `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax`, `isolatedModules`, `allowJs` | `allowJs` is required because script-less `.svelte` components are checked as JS modules. |
| **Screen navigation** | Rune state (`src/lib/state/app.svelte.ts`), no router | Confirmed in M0. Four screens switch by state; no URL routing. |
| **UI theme** | Dark neutral (`#0b0f14`) with emerald accent, bottom tab bar with 56 px targets, safe-area insets | Mobile-first, one-handed thumb zone, Android Chrome. |
| **PWA** | `vite-plugin-pwa` `generateSW`, `registerType: 'autoUpdate'`, precached app shell, manifest scoped to `/habit-os/` | Installable + fully offline shell. Icons are hand-written SVG (`sizes: any`), including a maskable variant. |
| **IndexedDB schema v1** | DB `habit_body_os`, stores: `habits` (key `id`), `dailyLogs` (key `date`), `threads` (key `threadId`, index `by-updatedAt`), `messages` (key `messageId`, indexes `by-thread`, `by-status`, `by-thread-time`), `settings` (key `key`) | Baseline migration in `src/lib/db/index.ts`; every future data change bumps `DB_VERSION` and adds an `oldVersion < N` branch. |
| **Date helper** | `src/lib/date.ts`: local `YYYY-MM-DD` via `toDateKey`/`todayKey`, plus `parseDateKey`, `addDaysToKey`, `startOfWeekKey` (Monday) | Single source for date keys; weekly brief alignment uses Monday weeks. |
| **Units** | Weight stored in kilograms | Confirmed in M0. |
| **Deployment** | GitHub Actions → GitHub Pages, Vite `base: '/habit-os/'`, Node 24 | Matches SPEC hosting. Pages source must be set to "GitHub Actions" by the user. |
| **M1 verification** | `svelte-check`: 0 errors; `vite build` passes; local browser test confirmed offline shell (server stopped) and IndexedDB self-test value surviving a reload | Runtime check done in the built app, not just type-checked. |

---

## 2026-12-09 — M2: Today screen

| Decision | Value | Reason |
|---|---|---|
| **Theme hexes** | Background `#09090B`, cards `#141417`, raised `#1C1C21`, accent `#10B981` | User's explicit OLED palette for M2; replaces the M1 `#0b0f14`/`#11171f` tokens. `index.html` `theme-color` and the PWA manifest were updated to match. |
| **Habit order** | Optional `order?: number` on `Habit`, scoped per time slot; IndexedDB **v2** migration backfills it (slot order, then name) | The spec requires user-controlled ordering inside a slot. Optional field + backfill keeps existing data valid; `sortHabits` falls back to name when `order` is missing. |
| **Slot grouping** | `src/lib/habit-slots.ts`: `SLOT_ORDER` (`morning` → `afternoon` → `night` → `any`), labels, `slotForHour` (05–11 / 12–17 / 18–04), `nextOrder` | One shared source for slot order; `any` is grouped last so it never hides between fixed slots. The current slot gets a `NOW` badge instead of reordering the list (list stays stable while logging). |
| **Today state** | `src/lib/state/today.svelte.ts` rune module: `todayState` + `loadToday`, optimistic `toggleCheck`/`stepCounter`/`toggleRelapse`, habit CRUD helpers | Matches the "components never touch IndexedDB" rule. Mutations update the rune log immediately (`$state` deep proxy), then persist via `saveDailyLog`; failures surface in `todayState.error`. |
| **Day rollover** | 30 s interval + `visibilitychange` compare `todayState.dateKey` with `todayKey()` and reload | Keeps Today correct across midnight without a reload, and after the phone has been asleep. |
| **Avoid interaction** | Tap does nothing; **long-press (450 ms)** logs a relapse, second long-press undoes it | Matches the roadmap. Deliberate friction prevents accidental relapse logs, and the card shows `Hold to log a relapse` / `Hold to undo` so it is discoverable. |
| **Completion celebration** | `playCompletionChord()` + `pulseCompletion()` once per day, guarded by the `settings` key `celebration:YYYY-MM-DD` | The chord must fire exactly once per day, including after a reload. |
| **Feedback modules** | `src/lib/feedback/audio.ts` (lazy `AudioContext`, triangle click, 3-note C-E-G chord) and `haptics.ts` (`navigator.vibrate`) | Synthesized only — no audio files, no libraries. Both feature-detect and swallow errors so unsupported devices just stay silent. |
| **Habit Manager placement** | Bottom sheet opened from a header pencil button (not a floating `+`) | A fixed FAB overlapped the last habit card on a 537 px-tall viewport (measured: FAB bottom 461 vs card bottom 467). The header button keeps the list unobstructed and the touch target is 44×44 px. |
| **M2 scope** | Habit Manager (create/edit/slot/order/archive/restore) shipped inside M2 per the user's instruction, **without** the M3 `goalTag` filter | Roadmap lists the manager under M3. `goalTag` is captured and displayed but does not filter Today yet — that stays M3. |
| **M2 verification** | `svelte-check`: 0 errors; `npm run build` passes; browser run: created all three types, logged check/counter/avoid, 100 % ring + chord state, reload persistence, reorder, archive + restore, slot edit, no console errors | Runtime check in the production build (`npm run preview`), not just type-checked. |

---

## 2026-12-09 — M3: Goal tag filter

| Decision | Value | Reason |
|---|---|---|
| **Filter state** | New rune module `src/lib/state/filter.svelte.ts` holding `activeGoalTag`, `goalTags`, `loaded`, `error` | Settings and Today must read/write the same filter. A module singleton matches the existing `today.svelte.ts` pattern and keeps DB access out of components. |
| **Persistence key** | `settings.activeGoalTag` (`string \| null`; `null` = All) | Uses the existing flat `settings` store, so **no IndexedDB migration** (schema stays v2). The same key will feed the M9 Body context builder's "active goalTag". |
| **Tag options** | Derived from **every** habit record, including archived, trimmed and sorted A→Z; no hardcoded tags | Satisfies the "all existing `goalTag` values stored in IndexedDB" requirement and the zero-hardcoding rule. |
| **Stale filter reset** | If the active tag disappears from all habits (e.g. renamed/edited), `syncGoalTags` resets the filter to All and persists `null` | Prevents an invisible, permanently empty Today screen with no way to recover except Settings. |
| **Today filtering** | Only **active** habits whose `goalTag` exactly matches are shown; grouping, counts, and the progress ring use that filtered subset | The user asked for the displayed habits to be filtered; scoring the visible subset keeps the ring and list consistent. |
| **Full-day celebration** | `completion()` can accept a habit list, but `isDayComplete()` always passes the default (all active habits) | Filtering down to "100% of this goal" must not fire the once-per-day chord while the real day is incomplete. |
| **Today indicator** | Slim emerald bar under the header: "Showing {tag}" + 44 px "Show all" action; filtered-empty state offers "Show all habits" | Subtle, thumb-reachable, and always gives a one-tap escape from the filter. |
| **M3 verification** | `svelte-check`: 0 errors / 0 warnings; `npm run build` passes (PWA precache generated) | Type-check + production build; Android manual steps listed in `CHANGELOG.md`. |

---

*Next: M6 — 15-second Night Check-in.*

---

## 2026-12-09 — M4: Architecture & UX spec lock (docs only, no code)

| Decision | Value | Reason |
|---|---|---|
| **Exercise catalog** | Bundled static module `src/lib/data/exercises.ts`, ~100 exercises, ~10 KB, categories `Home` / `Gym` / `Stretches` | Zero fetch, fully offline, instant search. A source-code dataset (not IndexedDB) keeps boot fast; custom exercises are persisted separately so the bundle stays read-only. No dependency added. |
| **Catalog picker** | Category pills + instant client-side search over name/muscle/equipment, `+ Create custom exercise` always last | Matches the no-keyboard, tap-first rule; instant filtering avoids any async state and layout shift. |
| **Supersets** | `RoutineBlock { blockId, kind: 'single' \| 'superset', items: ExerciseItem[] }`; superset requires 2+ items, each with `sets`, `reps` **or** `durationSec`, `restSec`, optional `weightKg` | One reusable block type covers normal exercises and supersets; grouping as a block (not a flag on items) makes rendering, checking off, and persistence simple. |
| **Routine schedule model** | `weeklyPlan` with exactly 7 weekday templates (`mon`–`sun`); no recurring rules, no calendar math | Zero date math means zero date bugs. Weekday lookup is a fixed 7-key map; everything else is a plain daily log. |
| **Lazy daily clone** | On first open of a date, deep-clone `weeklyPlan[weekday]` into `dailyLogs[date].body.routine` (with `checked` maps), then never re-read the plan | Guarantees today's edits cannot mutate the template and template edits cannot rewrite history. Also keeps past snapshots trustworthy. |
| **Edit scope** | Today + future uninitialized days editable; past days read-only for exercises; `body.note` editable on every date | Past performance must be immutable for honest trends, while notes remain a journal that can be written late. |
| **Stretch sub-groups** | Optional `Morning` / `Post-workout` / `Night` lists inside the Stretches block | Supports multi-session stretching without one ambiguous mega-list; each session checks off independently. |
| **Contextual check-in card** | One card at the top of Body, chosen by device clock: Morning (sleep + wake state), Afternoon (Energy & Focus), Night (Stress + decimal weight in `kg` with last weight as reference); collapses once answered; `All Biometrics` expands every field | Removes the "wall of sliders", keeps the current-context action in the thumb zone, and still allows full manual entry. Weight becomes a direct decimal input instead of a stepper. |
| **Progress visuals** | 90-day GitHub-style heatmap (tap → read-only snapshot + editable note) + inline SVG 7-day moving-average weight curve; **no** anatomical silhouette | Heatmap communicates consistency at a glance; moving average filters water noise. Silhouette dropped: low value, high SVG/weight cost, hard to keep accurate. |
| **Today linkage** | Streak pill next to the progress ring; linked `Workout` / `Stretches` cards navigate to Body and auto-complete from block check-off | Surfaces routines without duplicating the logging UI; completion is derived from real items, never a manual toggle that could lie. |
| **Goals** | Per-habit `goalTag` removed (M3 filter retired). Two global freeform goals, Physique + General, appended to dated `goalHistory` | Goals are phase-level, not per-habit; append-only history preserves context over time. AI reads goals only on explicit user request, so casual chats stay unbiased. |
| **Schema** | IndexedDB **v3**: `settings` keys `weeklyPlan`, `goalHistory`, `customExercises`; `dailyLogs.body` gains `routine` + `note`; habit `goalTag` ignored/purged | Uses existing stores where possible (no new object stores needed) but still a versioned migration, so the upgrade is explicit and reversible in code. |
| **Copy & deps** | All new UI strings strictly English; no new dependencies | Follows AGENTS.md; catalog is hand-written TS, charts stay hand-written SVG. |
| **Scope** | Documentation only in this step; implementation starts at M4 | User requested the spec be locked before coding. |

---

## 2026-12-10 — M4: Implementation (Body, catalog, routines)

| Decision | Value | Reason |
|---|---|---|
| **Storage location** | `weeklyPlan`, `goalHistory`, and `customExercises` are keys inside the existing `settings` (`{ key, value }`) store; no new object stores | Keeps the schema edit to one version bump and avoids four extra stores. All access stays behind `db/plan.ts`, `db/goals.ts`, and `db/customExercises.ts`. |
| **Schema v3 migration** | `DB_VERSION = 3`; upgrade purges legacy `habit.goalTag` and deletes `settings.activeGoalTag`. `dailyLogs.body` gains `routine`/`note` lazily (no bulk rewrite) | Existing habits/logs stay valid; old filter state cannot leak back. Routines are added only when a day is opened, so migration is O(habits), not O(history). |
| **Routine types** | `RoutineBlock = { blockId, kind: 'single' \| 'superset', items: ExerciseItem[], checked?: Record<itemId, boolean> }`; templates omit `checked`, daily clones include it | One shape for the Week template and the day snapshot; `checked` optional keeps template edits from carrying stale day state. |
| **Catalog size** | 114 bundled exercises: 42 Home, 48 Gym, 24 Stretches (`src/lib/data/exercises.ts`) | Slightly above the ~100 target for coverage at the same zero-fetch cost. Custom exercises append to the picker pool and persist with `isCustom: true`, id `custom-<uuid>`. |
| **Lazy clone** | `ensureDailyRoutine(date, plan, activeHabits)` returns the existing log if `body.routine` exists, otherwise clones `plan[weekdayOfKey(date)]` once and persists | Called from both Today and Body load; idempotent, so opening either screen cannot duplicate or reset the day. |
| **Plan writes** | `updatePlanBlocks()` in `lib/state/body.svelte.ts` mutates `bodyState.plan` and persists via `saveWeeklyPlan` | The Week drawer must survive reloads; Body passes `onUpdateBlocks` straight through, so template edits are not UI-only. |
| **Day writes** | `updateDayBlocks`/`toggleDayBlock` mutate `bodyState.log.body.routine` and persist the day via `saveDailyLog` | Today-only editing; no path exists to write a past day's routine. |
| **Heatmap score** | Average of available ratios: habit log ratio (`true` or counter `> 0`), completed routine blocks / total blocks, filled biometrics / 6. Levels: `0`, `<0.3`, `<0.6`, `<0.9`, else 4 | Works from stored logs only (no habit config needed) and reflects a whole day, not just one screen. Counter ratio is intentionally a simple `> 0` (truthiness) heuristic, so it does not know per-habit targets. |
| **Note sheet** | Heatmap tap opens a sheet with a read-only snapshot (six biometrics, habit/workout/stretch totals) plus the editable note | The roadmap asks for a snapshot + note; showing the numbers avoids a bare text box with no context. Notes save on any date, creating a minimal log when needed. |
| **Weight curve** | Inline SVG, trailing 7-calendar-day mean over available entries, sparse points positioned by real day offset; fewer than 2 points shows a hint instead of an empty chart | Prevents a misleading evenly spaced line and keeps the widget honest with sparse data. |
| **Streak** | `computeStreak` only counts days with a stored log (today counts once 100% of active habits are complete) | Missing days are not evidence of completion; the earlier `avoid`-only edge case would otherwise count empty days as clean. `todayState.logs` is kept in memory and the streak recomputes on every log write. |
| **Today cards** | `Workout`/`Stretches` cards derive done/total from `routineCompletion`/`stretchCompletion`, show `Done` only when `total > 0` and fully complete, and navigate via `goTo('body')` | Cards never claim success for an empty schedule and never duplicate check-off state. |
| **Goals UI** | Settings keeps a draft per goal; the saved value is read from `goalHistory` and dated ("since YYYY-MM-DD"). Save is disabled until the trimmed draft differs | Prevents unsaved text from looking saved and keeps the append-only history meaningful. |
| **Settings copy** | Units card states weight is `kg` and weeks start Monday; goals, storage check, and coming-soon cards remain | Matches the locked unit/week decisions without adding new settings. |
| **M4 verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries); manual dev-browser run created a habit, added a single block and a 3-item superset, created a custom exercise, checked off blocks, saw Today auto-complete, edited a Friday template (persisted across reload), saved a dated Physique Goal, logged weight (curve + heatmap updated), and saved a dated note that survived reload; console clean apart from Chrome's expected `navigator.vibrate` gesture warning in automated clicks | Type-check, production build, and end-to-end UI checks; Android phone steps are in `CHANGELOG.md`. |

---
## 2026-12-10 - M4 follow-up: Android test fixes

| Decision | Value | Reason |
|---|---|---|
| **Workout count** | Added `workoutCompletion()` to `lib/routine.ts` (section completion of `workout` only); the Today card uses it instead of whole-routine `routineCompletion` | Whole-routine totals made stretches count toward `Workout` (2/2 with zero workouts done). `routineCompletion` stays for the overall heatmap/note score. |
| **Template -> today sync** | `updatePlanBlocks` also writes the edited section into today when the weekday is today and that section has no item checked; `syncTodayFromTemplate` replaces today's routine from the template | Matches the user's mental model (fix today's template, see it now) without ever discarding checked work. The drawer shows a `Sync today from template` button whenever `routinesDiffer` reports drift (ignores `checked`). |
| **Heatmap scroll** | Header and legend stay outside an `overflow-x-auto` wrapper (`w-max` grid); `onMount` sets `scrollLeft = scrollWidth` | 13 weeks cannot fit 390 px without sub-44 px cells; scrolling keeps 24 px cells and lands on today. |
| **Screen top inset** | `App.svelte` main lost its `safe-area-inset-top` padding; each screen section owns `pt-[calc(0.75rem_+_env(safe-area-inset-top))]` | One owner for the notch/status-bar inset avoids double padding and keeps card headers off the status bar. |
| **Body actions** | `Add exercise` / `Create a superset` are `h-9 text-xs` single-row buttons; other check/edit targets stay >= 44 px | User-requested vertical compaction on Body; these are secondary creation actions, not primary logging targets. |
| **Scope** | UI/state only: IndexedDB stays **v3**, no new settings keys, no new dependencies | Fixes a display bug and sync gap without touching stored data. |

---

## 2026-12-10 — M5: Sensory feedback & polish

| Decision | Value | Reason |
|---|---|---|
| **Preference store** | `settings` keys `feedback.sound` / `feedback.haptics` (`boolean`, default `true`) | Reuses the flat `settings` store, so **no IndexedDB migration** (schema stays v3). A missing key means "on", which keeps existing installs behaving as before. |
| **Preference module** | `src/lib/state/feedback.svelte.ts` (`feedbackState`, `isSoundEnabled`, `isHapticsEnabled`, `loadFeedbackPrefs`, setters) | One rune source of truth read by both the Settings UI and the plain `lib/feedback/*` helpers; no duplicated flags or storage listeners. Hydrated from `main.ts` after mount, so boot is not blocked. |
| **AudioContext unlock** | `installAudioUnlock()` primes the context on the first `pointerdown` / `touchend` / `keydown`; `resume()` promises are caught; `visibilitychange` re-resumes | Chrome only allows starting audio inside a gesture. Priming on the first tap means the first logged action already plays, and catching the rejected resume promise removes the unhandled-rejection / autoplay warnings. The context is never constructed at module load. |
| **Haptics gating** | `pulse()` returns early when haptics are off, when `navigator.vibrate` is absent, or before the first user gesture | Removes Chrome's blocked-`vibrate` console warning and makes the Settings toggle authoritative. Settings shows "Not supported on this device" when the API is missing. |
| **Habit scoring helper** | New `src/lib/habit-score.ts`: `habitTargetValue`, `isHabitValueComplete`, `habitLogStats` | One target-aware rule for Today, the streak, the heatmap, and the day snapshot, replacing the duplicated truthiness checks. Counter habits count only at `value >= target`; unknown legacy ids fall back to truthiness so old logs still score. |
| **Heatmap inputs** | `ConsistencyHeatmap` takes a `habits` prop; `bodyState` keeps the habit list (archived included) | Scoring historical days needs the target, which only the habit record holds. Archived habits are kept so old days still score correctly. |
| **Animation audit** | No layout-animating transitions exist: list reordering uses `animate:flip`, drawers use `fly` / `fade`, skeletons use `animate-pulse`, presses use `active:scale-*`; a new `prefers-reduced-motion` block collapses every duration | Matches the transform/opacity rule with zero measured layout shift. The Settings switches animate the knob with `translate-x` only. |
| **Known exception** | `ProgressRing` keeps `transition: stroke-dashoffset` | Paint-only on a 72 px SVG path (no reflow, no ancestor invalidation) and disabled under reduced motion. CSS has no `transform`-based equivalent for an arbitrary arc, and a masked/rotated rebuild risked visual regressions for no measurable gain. |
| **M5 verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries); browser run: toggled Sound off → `feedback.sound = false` persisted in IndexedDB and survived a reload, toggled Haptics, tapped habits with a clean console (no autoplay/vibrate warnings), and a seeded counter habit with target 2 scored `1/2` as not complete and `2/2` as `Complete` | Type-check, production build, and end-to-end UI checks; Android phone steps are in `CHANGELOG.md`. |

---

## 2026-12-11 — M5.5: Daily core upgrade

| Decision | Value | Reason |
|---|---|---|
| **Schema** | IndexedDB stays **v3**, no migration. New data lives inside existing values: `settings.userName`, `settings.workoutPriority2x`, `settings.stretchesPriority2x`, `settings.dailyFixedStretches`, and `dailyLogs[date].body.setProgress` / `.body.fixedStretches` / `.completion` | Every new field is optional and created lazily by `ensureDailyRoutine`; adding a store or index would force a version bump for no benefit and risk existing installs. |
| **Completion snapshot** | `DailyLog.completion = { pct, totalWeight, weights, updatedAt }`; `weights.habits` maps habit id → `1 or 2`, plus optional `weights.workout` / `weights.stretches` | Freezing the weights on the day it was scored is what makes history immutable: editing a habit, its weight, or a routine template can never rewrite a past percentage. `pct` is a stored integer, so the ring never re-derives history. |
| **Weighted formula** | `pct = round(100 * Σ(progress_i × weight_i) / Σ weight_i)`; habit progress is `1/0` for `check` and `avoid`, `clamp(current/target)` for `counter`; routine progress is `doneSets / totalSets` | Proportional credit means a counter at `4/8` contributes exactly half, which plain done/total habit counting could not express. Workout/Stretches join the total only when that section has scheduled sets. |
| **Today vs past scoring** | Today always recomputes from the current config; a past day uses `rescoreCompletion` with the stored weight map, and only falls back to the current config when the day has no snapshot | Matches the user's mental model ("today follows my settings, yesterday stays as it was") while keeping pre-upgrade days scoreable. |
| **Set progress** | `body.setProgress = { workout, stretches }` is the authoritative per-day counter; section totals are derived from `sets` on routine items; block check-offs apply their set delta to the counter | Cards need to step `-1`/`+1` independently of items, and block toggles must not wipe partial counts. Derived totals keep the card honest if the routine is edited. |
| **Fixed stretches** | `settings.dailyFixedStretches = { wakeUp, bedtime }` is cloned into `dailyLogs[date].body.fixedStretches` on first open; editing a fixed group on Body writes both the day clone and the settings template | Widgets needed Wake-up/Bedtime routines every day without Mon–Sun setup; the clone keeps past days frozen while the template drives future days. The Week drawer still edits weekday templates only. |
| **Card weights** | `workoutPriority2x` / `stretchesPriority2x` live in `settings` and are surfaced **only** through the long-press card sheet, never in Settings | Keeps global Settings for identity/backup concerns and makes the weight discoverable where it acts. Habit weights use `Habit.priority?: 1 or 2` in the main habit form instead. |
| **Long-press gesture** | New `src/lib/actions/longPress.ts`: 450 ms hold, cancels on >10 px movement, scroll, pointer leave/cancel; starts are ignored when the pointer lands inside a nested `<button>` that is not the action node; the follow-up click is swallowed in the capture phase for 700 ms | Prevents accidental toggles/relapses after a hold, and keeps the `avoid` badge and steppers owning their own gestures. The grace window survives Android's delayed synthetic click. |
| **Day navigation** | `todayState.viewDate` + `selectViewDate` / `shiftViewDate`, clamped to `today − 7 … today`; past-day edits go through the same `toggleCheck` / `stepCounter` / `setViewedBodyFields` paths and only touch that date's log | One code path for every day means past-day editing cannot fork behaviour. `ensureViewLog()` fabricates a minimal log on first edit so an empty past day can be back-filled. |
| **Quick check-in** | `QuickCheckin.svelte` is mounted once in `App.svelte`; it reads the current slot, reuses the existing `SleepField` / `WakeField` / `SliderField` / `WeightField`, and closes automatically as soon as the slot's two fields exist | Reuses the exact Body controls (no duplicated logging UI), stays out of the way on later slots, and never opens while the user is viewing a past day. |
| **Profile** | `src/lib/state/profile.svelte.ts` with `profileState.name`; `settings.userName`, default `Jaasiel`, editable in Settings | The greeting needs a name but the UI must not hardcode a habit/tag/target; a single settings key keeps it local-only. |
| **M5.5 verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries); browser run: weighted ring moved `50 → 75 → 100` with a `2×` counter habit, `avoid` relapse dropped it to `80`, a past day scored `100` stayed `100` after its habit was changed to `1×` while today recomputed to `75`, Workout/Stretches `±1` set steppers and the Body block toggle both moved `setProgress`, the fixed Wake-up stretch rendered on Today as `0/1 → 1/1`, and the greeting followed a Settings name change | Type-check, production build, and end-to-end UI checks; Android steps are in `CHANGELOG.md`. |

---

---

## 2026-12-11 — Phase B: Clean stretch architecture

| Decision | Value | Reason |
|---|---|---|
| **Stretch model** | `DayTemplate = { workout, stretches }` where `stretches` now means **post-workout only**; the old `StretchGroups` object is gone. Daily fixed routines live in `settings.dailyFixedStretches = { wakeUp, bedtime }` and are cloned into each day. | Removes the Morning/Night sub-groups from weekday templates while keeping daily stretch routines without per-weekday setup. |
| **Section keys** | `RoutineSectionKey = 'workout' \| 'wakeUp' \| 'postWorkout' \| 'bedtime'`; `ROUTINE_SECTION_ORDER` is exported from `body.svelte.ts` and drives Body order and the session picker. | One canonical order keeps the screen, editor, and timer consistent. |
| **Exercise mode** | `ExerciseItem.mode?: 'reps' \| 'time'` and `weightKg?: number \| null`. Older items infer the mode from `durationSec`; `null` means bodyweight. | Allows the Reps/Time switcher on every item and an optional weight without inventing a second item type. |
| **Schema / migration** | IndexedDB bumped to **v4**. `src/lib/db/migrations.ts` folds every legacy Morning block into `dailyFixedStretches.wakeUp` and every Night block into `.bedtime`, both at settings level and per stored day. Blocks are de-duplicated by signature and checked state is merged. No stores or indexes added. | Prevents data loss for existing installs; fresh v0 installs skip the branch because there is no legacy data. |
| **Granular history** | `DailyLog.habitEntries`, `DailyLog.setEntries`, and `DailyLog.updatedAt`, rebuilt by `src/lib/db/entries.ts`. Set entries store exercise id/name, section/group, target vs completed sets, mode, reps/duration, rest, weightKg/null, first/last timestamps, and the day completion pct. | Gives the future AI layer exact per-exercise history without exposing raw JSON in the UI and without changing the primary `habits`/`routine` values the app already reads. |
| **Catalog hiding** | Hidden ids live in the `hiddenExercises` settings key; custom exercises also keep a `hidden` flag. Hiding never edits past logs or scheduled blocks; built-ins can only be hidden, custom exercises can be permanently deleted. | Keeps history immutable while letting the picker stay short. |
| **Session state** | `src/lib/state/session.svelte.ts` (`sessionState`, `openSession`, `selectSessionItem`, `closeSession`) plus a mounted `SessionTimer.svelte`. The overlay uses `deadline - Date.now()` so Pause freezes the exact remaining time; every completed set is persisted immediately, so Minimize/Exit and reload never lose progress. | Timer state is ephemeral UI, but logged sets must survive closing the overlay. |
| **Navigation** | Bottom nav is exactly `Today · Body · Stats · Chats`; Settings is a gear in the Today and Stats headers and has a back button. Stats reuses `ConsistencyHeatmap` (preferring the stored `completion.pct`) and `WeightCurve`; the day note sheet moved from Body to Stats. | Matches the requested four-tab layout and gives analytics a dedicated place while Body stays logging-focused. |
| **Body scope** | Body shows Workout, Wake-up (daily), Post-workout, and Bedtime (daily). Its editors write only today's `dailyLogs` snapshot; the Week drawer edits weekday templates and the daily fixed templates. | Clear separation between "today" and "template" avoids accidental history rewrites. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries). | Type-check and production build. Android verification steps are in `CHANGELOG.md`. |

---

## 2026-12-11 - M6: AI Coach Chats (user-requested redefinition)

| Decision | Value | Reason |
|---|---|---|
| **Roadmap redefinition** | The roadmap's original M6 (15-second Night Check-in) moves to **M6.5**; M6 is now the first working AI coach. This pulls the core of the original M8-M10 forward. | The user explicitly asked for a working chat coach now; the night deck can ship later without blocking the AI layer. |
| **Storage** | Reuses the existing `threads` / `messages` object stores and their `by-thread`, `by-status`, `by-thread-time` indexes. IndexedDB stays **v4**, no migration. | The stores were created in M1 for exactly this purpose; renaming them to `chatThreads` / `chatMessages` would force a version bump with zero benefit. |
| **API key** | `settings.geminiApiKey` (string, local only), read/written by `src/lib/state/ai.svelte.ts`. Masked input in Settings, never displayed after saving, never logged, never sent anywhere except the `x-goog-api-key` header. | Matches AGENTS.md section 9 and keeps the key out of URLs and error messages. |
| **Model config** | `src/lib/ai/config.ts` is the single source: `GEMINI_MODEL = 'gemini-3.5-flash-lite'`, `GEMINI_THINKING_LEVEL = 'low'`, 8-message window, summary trigger at 10 messages, 1400-char summary cap, 3-day auto context / 7-day audit context. | One constant to edit when the model changes. Thinking level is the only generation knob; `null` disables `generationConfig` entirely if the API ever rejects it. |
| **Request shape** | No `temperature` / `topK` / `topP` / penalties. `contents` is built from stored turns, consecutive same-role turns are merged, leading `model` turns are dropped, and the request is trimmed to end on a `user` turn. | Follows the model rules in AGENTS.md section 6; a request ending on `model` is rejected by the API. |
| **Error mapping** | `GeminiRequestError` kinds: `missing-key`, `invalid-key`, `rate-limit`, `unavailable`, `network`, `empty`, `unknown`. A non-OK response is classified from the body text so a schema/400 error is not misreported as an invalid key. | Users need the right next action (fix the key vs wait vs retry), and a wrong "bad key" message would be confusing. |
| **Context gating** | A digest is attached only when the thread is `weekly_brief`, an audit chip was tapped, or the message matches data hints (audit/review/trend/sleep/weight/habit/...). Otherwise the request carries no logs. | Keeps casual messages cheap and avoids dumping private data the user did not ask about. |
| **Isolation** | Habits: configured habits + `dailyLogs.habits` only. Body: `dailyLogs.body`, `setEntries`, `completion.pct`, weight trend, and **priority habit names only** as scoring context. Weekly Brief: both. `goalHistory` is added only on goal wording or a Weekly Brief. | Implements docs/SPEC.md section 4. The priority habit names are the one user-approved exception, needed to explain why a day with fewer habits still scored high. |
| **Rolling summary** | Local extractive summary (`src/lib/ai/summary.ts`): older sent turns are condensed into `User asked:` / `Coach answered:` lines, previous summary preserved, capped at 1400 chars. No extra Gemini call. | Zero extra tokens or latency, works offline, and is deterministic. The API only ever receives summary + last 8 messages + digest, so request size stays flat. |
| **Markdown** | Hand-written renderer (`src/lib/ai/markdown.ts`) escaping HTML before adding tags, rendered with `{@html}` inside a `.chat-md` wrapper. Supports headings, bold, italic, inline code, fenced code, lists, blockquotes, and rules. | No dependency allowed; escaping first makes model output unable to inject markup. |
| **Quick chips** | `src/lib/ai/chips.ts`, type-aware: "Audit my week" (all types), "Workout progress", "Sleep & energy patterns", plus a habits-only "Habit consistency" / "Streaks & friction". Tapping sends immediately with the audit flag and the chip label as the temporary thread title. | Guarantees an audit never depends on the user remembering the right wording, and keeps generated titles short. |
| **Threads UX** | One screen with two states: list and thread. `+ New` opens a bottom sheet with the three scope descriptions and colored dots (emerald / amber / cyan). Auto-title from the first message or chip; rename and delete (with confirmation) from the list or the thread header. Delete removes the thread and every message in one transaction. | Matches the requested "no JSON/schema in the UI" rule: the user only ever picks what the coach may see. |
| **Offline behavior** | A message typed offline is stored with `status: 'queued'`; `online` triggers `resumeQueuedMessages()` for the active thread, and a Retry button covers the manual case. Failed API calls store `status: 'failed'` with the user text intact. | The full FIFO outbox (backoff, cross-thread routing, multi-tab lock) is M12. Preserving the text now means no user input is ever lost. |
| **Deferred** | Branching (M11), filter pills and `Ask AI` buttons on Today/Body (M8/M9), Monday auto-brief (M10), full outbox (M12), voice notes (M13). | Explicitly out of scope for M6; the data model already has `parentId` / `forkedFromMessageId` ready. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries); desktop Chrome walkthrough: key save/remove, thread create/rename/delete, chip send, failed-request Retry, offline queue, Markdown rendering, and isolated system prompts captured per thread type. | Type-check, production build, and end-to-end UI checks; Android steps are in `CHANGELOG.md`. |

---

## 2026-12-11 - Workout set logging, session timer, duration estimates, CSV export

| Decision | Value | Reason |
|---|---|---|
| **Set-step engine** | New `src/lib/set-progress.ts` owns every `+1` / `-1`: updates the block check-off map, `setEntries`, `body.setProgress`, and `setLogs` together. Body cards, Today steppers, session Finish, and Undo all call it. | One path prevents the three surfaces from drifting apart; completion pct and card counters stay consistent. |
| **Granular set history** | `RoutineBlock.setLogs?: SetLogEntry[]` on the daily clone, with `{ setNumber, itemId, reps, targetDurationSec, actualDurationSec, restSec, weightKg, completedAt }`. `itemId` is added because superset blocks hold multiple exercises. IndexedDB stays **v4**, no migration (optional field). | Per-set timing must live next to the block it belongs to; no store or index change is needed. |
| **Quick vs timed sets** | Session completion stores the measured seconds (`actualDurationSec`); quick `+1` on Body or Today stores `null`. Time-mode session sets store `durationSec`. | Keeps historical rep averages honest when no stopwatch ran. |
| **Block +1 behavior** | The main card button advances the first incomplete item by one set and wraps the whole block to `0/N` only after `N/N`; `-1` (Undo set) lives in the expanded block controls. | Matches the requested step-by-step flow and keeps destructive reset out of the primary tap. |
| **Session timer** | Reps sets run a count-up stopwatch; time sets keep the countdown. Pause freezes the exact elapsed/remaining value; rest end auto-starts the next set when the exercise has sets left. Undo cancels rest and pops the last set log. | One timer state machine covers both modes without losing precision across pauses or reloads. |
| **Duration estimate** | `src/lib/estimate.ts`: time sets `sets × durationSec + (sets-1) × restSec`; rep sets use the historical average `actualDurationSec` (nulls ignored) or `max(15, reps × 3)`; +45 s per block transition; rounded to the nearest minute. | Uses real data but stays useful before any set has been timed. |
| **Exports** | `src/lib/sync/export.ts`: granular CSV (one row per logged set, habit value, or check-in) and full JSON backup. JSON excludes `settings.geminiApiKey`. CSV headers are fixed and documented in code. | The user asked for pandas/external-LLM-ready data while keeping the API key local and never in backups. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries). Android steps are in `CHANGELOG.md`. | Type-check and production build. |

---

## 2026-12-12 — M6.5 night check-in expansion & M7 import/Drive sync

| Decision | Value | Reason |
|---|---|---|
| **Night slot refresh** | `QuickCheckin` keeps the slot in rune state, re-evaluated on launch and again on `visibilitychange` when the PWA becomes visible; a changed slot resets `dismissed` / `asked` so the new check-in can open without a reload. | Answers the M5.5 limitation ("reads the slot once per page load") without polling timers or waking the radio in the background. |
| **Pending habits in the sheet** | When the slot is `night`, the sheet lists active habits whose stored value is incomplete (target-aware). `check` toggles, `counter` uses `-` / `+` (44 px), `avoid` toggles clean/relapse. Auto-close requires stress + weight + zero pending habits; `Later` still dismisses. | Closes the day on one surface in ~15 seconds. A separate swipe deck would duplicate Today's cards and be easier to misfire one-handed, so the deck was replaced by this list. |
| **Write beacon** | New `src/lib/sync/write-beacon.ts` (no imports) exposes `onLocalDataChange()` / `notifyLocalDataChange()`. Every repository write (`settings`, `habits`, `dailyLogs`, `threads`, `messages`) calls the beacon. | Keeps `lib/db` unaware of sync while giving the worker an exact write signal. A leaf module avoids a `db <-> sync` import cycle. |
| **Drive worker** | `src/lib/sync/drive.ts`: 15 s debounce after the last write, flush on `visibilitychange` / `pagehide` / `online`, one in-flight request, revision counter so writes during a request remain dirty, 20 s request timeout. Status never throws into the UI. | Non-blocking, survives reloads (state is rebuilt), and cannot lose local data. A network failure only changes the status indicator. |
| **Auto-sync arming** | Background uploads run only when `settings.driveSyncArmed` is true; an explicit **Sync Now** (or a successful restore) arms it. Changing the URL or importing a JSON file disarms it. | Pasting a new URL and waiting 15 s would otherwise upload the current local database over an existing Drive backup before the user can restore. A foreign JSON import must not start writing to this device's Drive account. |
| **Sync status** | `src/lib/state/drive.svelte.ts`: `url`, `status` (`idle` / `syncing` / `synced` / `error`), `message`, session-only `lastSyncedAt`, `armed`. Last-sync time is deliberately not persisted. | Persisting it inside `settings` would trigger another write → another debounced upload on every success (an endless sync loop). |
| **Manual import** | `src/lib/sync/import.ts` validates `app`, all four arrays, habit/thread/message shapes, and refuses backups newer than the app schema; `window.confirm` shows counts and the overwrite warning; one transaction clears and rewrites all five stores, then re-hydrates every rune module. | A malformed file cannot half-replace data. The local `settings.geminiApiKey` is preserved when the file omits it (the default export never includes it). |
| **Drive restore** | `fetchDriveBackup()` GETs the Apps Script URL, validates with the same parser, confirms with the same prompt, applies, then arms sync and marks the current revision as in sync. | One validation path for manual and cloud restores; no immediate re-upload after restore. |
| **Apps Script protocol** | POST sends the raw backup JSON string with no custom headers (`text/plain`), so Chrome sends a CORS "simple" request and Apps Script needs no preflight handling. GET returns the stored file. Script + 4 deploy steps live in `docs/APPS_SCRIPT.md`. | Works with the free Apps Script Web App from a static PWA with zero backend. |
| **Schema** | IndexedDB stays **v4**, no migration. New settings keys: `driveSyncUrl` (string) and `driveSyncArmed` (boolean). No new stores or indexes. | Everything is additive inside the existing `settings` store; bumping the version would add risk without a shape change. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 12 entries). Runtime steps for import, sync status, offline failure, and restore are listed in `CHANGELOG.md` for the Android/desktop pass. | Type-check and production build were run here; the Drive round-trip needs the user's real Apps Script URL. |

---

## 2026-12-12 — Module 1: shared day editing, check-in windows, reminder, themes

| Decision | Value | Reason |
|---|---|---|
| **Shared selected day** | `src/lib/state/selectedDate.svelte.ts` holds one `dateKey` clamped to `today − 7 … today`; Today's arrows and Body both read/write it. | The user asked for the same day in Today and Body with one past-date banner; a single module avoids two drifting copies of "which day is open". |
| **Past-day editing** | Body is editable on every selected day; `persistLog` scores today with `computeCompletion` and older days with `rescoreCompletion`, then persists the `completion` snapshot. | History stays immutable in its weighting while backfilled sets, stretches, and biometrics still update that day's percentage. |
| **Opening a past day** | `loadBody(date)` runs `ensureDailyRoutine` for the selected day, so a never-opened past day gets that weekday's routine snapshot once. | Same lazy-clone rule as today; it lets the user backfill a missed day without a separate creation flow. Empty days score 0 and do not affect the streak. |
| **Check-in windows** | New `src/lib/checkin-window.ts`: Morning `05:00–11:59`, Afternoon `12:00–17:59`, quiet `18:00–21:59` (no card), Night `22:00–23:59`, lockout `00:00–04:59`. `CheckinCard` and `QuickCheckin` both consume it. | Strictly satisfies "night check-in only at 10 PM" and hides every prompt after midnight until the morning window. The habit-slot helper stays separate for sorting Today cards. |
| **Night reminder scheduler** | `src/lib/notifications/night-reminder.ts` runs a 30 s tick plus `visibilitychange`, checks `stress`/`weight`, and shows one notification per day (guarded by `localStorage` key `habit-os.night-reminder.YYYY-MM-DD`) through `ServiceWorkerRegistration.showNotification`. | Works offline and costs nothing; the guard makes extra ticks harmless. It is honestly a foreground scheduler, not a background alarm. |
| **Notification click** | `public/notification-click.js` is added via Workbox `importScripts`; it focuses an existing window or opens the app. | Avoids `injectManifest` and a new dependency while still making the notification useful. |
| **Reminder setting** | `settings.nightReminderEnabled`; enabling asks for `Notification.requestPermission()` in the same tap and surfaces blocked/unsupported states in Settings. | Chrome only grants permission from a user gesture. The switch must never pretend to be on when permission is denied. |
| **Theme system** | `themeMode` (`system` / `light` / `dark`) in `settings`, mirrored to `localStorage` for the inline boot script in `index.html`; `app.css` remaps surface, slate, accent, and tint tokens under `:root[data-theme='light']`. | Pre-paint theming avoids a flash, and remapping tokens flips every existing card without per-component rewrites. |
| **Slider track** | `SliderField` passes `--slider-color` / `--slider-fill`; `app.css` draws the track and thumb (Chrome's native track ignored the light tokens). | Keeps the accent fill while staying legible on white cards. |
| **Streak badge** | New `StreakBadge.svelte` (hand-written SVG flame + compact pill) replaces the inline pill on Today and Stats. | The old badge clipped two-digit streaks and read as a generic icon. |
| **Schema** | IndexedDB stays **v4**, no migration. New settings keys: `themeMode`, `nightReminderEnabled`; new optional `data-theme` attribute only. | Purely additive settings and CSS; no store or record shape changed. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes; desktop Chrome checked both themes, past-day date sharing, past-day set logging (`completion.pct` persisted), and `Back to Today`. Notification display itself needs the phone with permission granted. | Runtime actions were exercised in the dev server; permission + real notification delivery are phone-only checks. |

---

## 2026-12-12 — Module 2: split sessions, superset rounds, voice set trigger

| Decision | Value | Reason |
|---|---|---|
| **Session scope** | `SessionScope = 'workout' \| 'stretches'`; `sessionItems(scope)` filters workout blocks vs `wakeUp` / `postWorkout` / `bedtime`. Body has separate **Start Workout** and **Start Stretches** buttons. | The user asked for two fully isolated selectors and timers; a scope parameter is smaller and safer than duplicating the overlay. Post-workout stays in the stretch scope so no group becomes unreachable. |
| **Superset rounds** | After logging a superset item, the timer looks for a later block item that is behind the just-finished set (`completedSets < target` and `< finished.completedSets`). If found it switches to that exercise with no rest; otherwise it starts one rest countdown. Rest end resumes the block's first pending item. | Prescribes A → B with zero rest and one rest per round without persisting extra cursor state. Deriving from `setEntries` means Body quick steps and session steps share the same truth. |
| **Superset rest value** | The single rest uses the longest `restSec` among the block's items (`blockRestSec`). | One block only has one rest moment; the longest configured value is the least surprising and keeps long-rest exercises safe. |
| **Per-exercise metrics** | `SetLogEntry` gains optional `exerciseId` and `actualReps`; each entry already had `itemId`, `weightKg`, and `actualDurationSec`. Rep sets store the prescribed reps as performed reps; timed sets store measured seconds. | Satisfies independent per-exercise logging inside a superset (e.g. 8 reps for A and 15 s for B) without merging counts, and keeps old entries valid. |
| **Voice module** | `src/lib/voice/speech.ts` (feature detection + trigger matching) and `src/lib/state/voice.svelte.ts` (persisted preference, one recognizer, restart, error mapping). | The overlay must only start/stop listening; keeping recognition lifecycle out of the component prevents duplicate instances and handles Chrome auto-stopping after silence. |
| **Voice triggers** | `start`, `go`, `next`, `done` map to one contextual action: start the set when ready, finish the set when working, skip rest when resting. | One predictable mapping for muscle memory; tap controls remain unchanged and primary. |
| **Voice availability** | Hidden behind an opt-in switch; disabled with a visible explanation and `title` when `SpeechRecognition` / `webkitSpeechRecognition` is missing. Microphone/network errors show a one-line message inside the overlay. | Graceful degradation is required; Chrome's recognition also needs network, so the copy must not promise offline voice. |
| **Schema** | IndexedDB stays **v4**, no migration. New settings key `voiceStartEnabled`; new optional `SetLogEntry.exerciseId` / `actualReps`. | Additive inside existing records; no store or index change. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 13 entries); desktop Chrome checked scope-isolated selectors, A→B zero-rest transition, rest after the round, independent set logs, and the unsupported/disabled voice state. | Android voice recognition and microphone permission are phone-only checks listed in `CHANGELOG.md`. |

---

## 2026-12-13 — Module 3: tab swipe, completion chime, individual exercise skip

| Decision | Value | Reason |
|---|---|---|
| **Swipe implementation** | New action `src/lib/actions/tabSwipe.ts`, applied to the app shell with `use:tabSwipe`; no markup-level touch handlers. | Keeps the shell a plain container, avoids the Svelte static-element a11y warning, and gives the gesture one testable implementation. |
| **Swipe guards** | Ignore multi-touch, text fields, `input[type=range]`, any ancestor with `overflow-x: auto/scroll` and real overflow, open `role="dialog"`/`aria-modal` surfaces, an open session overlay, and non-tab screens (Settings). Axis locks at a 1.4 ratio with a 10 px dead zone; 64 px minimum travel. | Vertical scrolling, the heatmap, sliders, and sheets must never switch tabs by accident. Locking the axis early prevents diagonal scrolls from firing. |
| **Tab order & transition** | `Today → Body → Stats → Chats`; the keyed screen wrapper re-runs a 200 ms CSS animation (`translate3d` + opacity) in the swipe direction. Bottom-nav taps reset the direction. | Matches the requested order with a subtle cue, and keeps animation on `transform`/`opacity` only (no layout shift). Motion is disabled by the existing `prefers-reduced-motion` rule. |
| **Completion audio** | `playExerciseComplete()` (D5–F#5–A5 arpeggio) when one exercise reaches its target sets; `playSessionComplete()` (C5–E5–G5–C6 fanfare) when every exercise in the scope is complete or skipped. Fired from the shared state layer (`completeSessionSet` / `stepDayBlock`) so the timer and the Body card sound identical. | The user asked for an unmistakable cue without looking at the screen; two intensities separate "one exercise done" from "session done" without colliding with the existing daily 100% chord. |
| **Sound control** | Reuses `settings.feedback.sound` (default on) and the existing gesture-based `AudioContext` unlock; adds an inline Sound switch to the session overlay next to Voice Start. | One preference for the whole app; the in-session switch avoids leaving the timer to mute chimes. |
| **Skip storage** | `dailyLogs[date].body.skippedItems: string[]` (lazy) plus `DailySetEntry.skipped` for the silent granular history. IndexedDB stays **v4**, no migration. | Per-date state is what the user asked for, and optional fields inside the existing store need no version bump or data rewrite. |
| **Skip math** | Skipped exercises add neither done sets nor planned sets: `completion.ts` subtracts their logged sets from `setProgress` and excludes their target sets; `skipItem` lowers the stored section counter, `undoSkipItem` restores it from the preserved set history. | The ring, Today cards, heatmap, and snapshots stay truthful, and Undo Skip is non-destructive because no set log is deleted. |
| **Skip in the timer** | `SessionItem.skipped` drives the selector label, the central state, `nextSessionItem`, superset rotation, and rest advance. `Skip Exercise` skips and selects the next pending exercise; `Undo Skip` clears the mark. | Workout/stretch sessions must move on cleanly instead of offering sets on an exercise the user deliberately dropped. |
| **Verification** | `svelte-check`: **0 errors / 0 warnings**; `npm run build` passes (PWA precache 13 entries). Gesture, chime, and skip flows were type-checked and built; the phone checks are listed in `CHANGELOG.md`. | Type-check and production build here; real touch gestures, audio, and vibration need the Android device. |
