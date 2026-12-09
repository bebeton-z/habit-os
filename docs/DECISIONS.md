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

*Next: M4 — Body screen, exercise catalog & routines.*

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