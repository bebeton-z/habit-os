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

*Next: M2 — Today screen (habits, all three types).*