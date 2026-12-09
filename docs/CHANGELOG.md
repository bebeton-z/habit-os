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
