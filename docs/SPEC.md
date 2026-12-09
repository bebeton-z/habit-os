# Habit & Body OS — Master Product & Architecture Spec

## 1. Core Principles & Technical Constraints
* **App Language:** 100% English across the entire UI, system prompts, and AI responses.
* **Local-First Speed & Feel:** Designed exclusively for personal mobile use (one-handed thumb-zone UX). Instant boot (< 100 ms), 60fps GPU-accelerated animations (`transform`/`opacity`), zero layout shift, zero long forms, synthesized Web Audio click feedback, and tactile haptic vibration (`navigator.vibrate`).
* **Tech Stack:** Svelte 5 (Runes) + Vite + Tailwind CSS + Offline PWA. Hand-coded inline SVG for all charts and icons (zero heavy chart or icon libraries).
* **Zero Hardcoding:** Every habit, goal text, time slot, routine entry, and numeric target is created, edited, or archived directly in the UI without touching code. The bundled exercise catalog is the only shipped content and is always extendable with custom exercises.
* **Storage & Silent Cloud Backup ($0 Cost):**
  * **Primary Engine (`IndexedDB`):** All habits, daily biometric logs, chat threads, branches, and offline message queues live locally on the phone for zero-latency reads/writes.
  * **Background Google Drive Sync (via Google Apps Script):** Whenever local data changes, a debounced background worker (15s idle or on app close/online event) silently updates a single master JSON file (`habit_body_os_backup.json`) on Google Drive (excluding temporary audio files). Includes one-tap full restore from Google Drive and manual `.json` export/import.
* **Hosting & Deployment (GitHub Pages):** Hosted on GitHub Pages (`https://bebeton-z.github.io/habit-os/`) and deployed automatically via GitHub Actions (`.github/workflows/deploy.yml`) on every push to `main`. Vite `base` MUST be set to `'/habit-os/'`, and all PWA manifest paths (`start_url`, `scope`, icons) must resolve under `/habit-os/`.
---

## 2. Dynamic Data Architecture
* **Habit Config:**
  * `{ id, name, type: 'check' | 'counter' | 'avoid', target?: number, slot: 'morning' | 'afternoon' | 'night' | 'any', order?: number, active: boolean }`
  * Archiving a habit (`active: false`) removes it from the daily view when switching training/life phases while preserving all historical data.
  * Per-habit `goalTag` is **removed** and no longer filters Today. Goals now live in one global, dated `goalHistory` (see below).
* **Weekly Plan (`weeklyPlan`, settings-scoped):**
  * Exactly 7 fixed weekday templates: `{ mon, tue, wed, thu, fri, sat, sun }`, each `{ workout: RoutineBlock[], stretches: StretchGroups }`.
  * `StretchGroups = { morning: RoutineBlock[], postWorkout: RoutineBlock[], night: RoutineBlock[] }` — optional sub-groups, so multi-session daily stretching stays clean.
  * `RoutineBlock = { blockId, kind: 'single' | 'superset', items: ExerciseItem[] }`; a `superset` block always holds 2+ items.
  * `ExerciseItem = { itemId, exerciseId?, name, sets, reps?, durationSec?, restSec, weightKg? }` — `reps` for rep-based work, `durationSec` for timed work; `exerciseId` links to the catalog, custom entries may omit it.
  * Editable anytime from the Week (`Mon–Sun`) drawer at the top-right of the Body screen.
* **DailyLog (`YYYY-MM-DD`):**
  * `habits`: `{ [habitId]: boolean | number }` (`avoid` habits initialize as `true` by default each day).
  * `body` biometrics: `{ energy?: 1-10, focus?: 1-10, stress?: 1-10, sleepHours?: number, wakeState?: 'heavy' | 'normal' | 'refreshed', weight?: number }` (weight in `kg`, decimal allowed).
  * `body.routine` (created lazily, once): a deep clone of `weeklyPlan[weekday]` for that date plus `checked: { [itemId]: boolean }` per block. After cloning it is fully independent of `weeklyPlan`.
  * `body.note?: string` — freeform note, editable on **any** date, including past days.
* **Goals (`goalHistory`, settings-scoped):**
  * Append-only array of `{ goalId, kind: 'physique' | 'general', text: string, effectiveFrom: 'YYYY-MM-DD', createdAt }`.
  * Exactly two freeform goals in Settings: **Physique Goal** and **General Goal**. Editing a goal appends a new dated entry; the latest entry per `kind` is the current goal. History is never rewritten or deleted.
  * AI cross-references `goalHistory` **only** when the user explicitly asks about goals in chat; goals are never injected unconditionally.
* **Chat Thread & Branching Model:**
  * `{ threadId, parentId?: string, forkedFromMessageId?: string, type: 'habits' | 'body' | 'weekly_brief', title, rollingSummary?: string, createdAt, updatedAt }`
* **Chat Message & Offline Outbox Queue:**
  * `{ messageId, threadId, role: 'user' | 'model', content: string, audioBlobRef?: string, status: 'sent' | 'queued' | 'retrying' | 'failed', retryCount: number, timestamp }`

---

## 3. Preloaded Exercise Catalog & Bug-Proof Routine Architecture

### A. Curated Exercise Catalog (`src/lib/data/exercises.ts`)
* **Bundled static dataset:** ~100 essential exercises split across three categories: `Home`, `Gym`, `Stretches`. Written as a plain typed TS module (no fetch, no JSON request, no library) so it adds roughly 10 KB to the bundle and is available fully offline.
* **Shape:** `Exercise = { exerciseId, name, category: 'Home' | 'Gym' | 'Stretches', equipment: string, primaryMuscles: string[], isCustom?: boolean }`.
* **Discovery:** category filter pills (`Home` | `Gym` | `Stretches`) + instant client-side search over name, muscle, and equipment, with zero debounce lag.
* **`+ Create custom exercise`:** always the last row in the picker; saves a user exercise to IndexedDB and marks it `isCustom: true`. Custom exercises are searchable and filterable exactly like bundled ones, and are never hardcoded.
* **`Create a superset`:** a prominent action button in the routine editor. It groups 2+ selected exercises into one superset block; each item keeps its own `sets`, `reps` **or** `durationSec`, `restSec`, and optional `weightKg`. A superset renders as one visually grouped card, checks off as a unit, and counts once toward its block's completion.

### B. Routine Architecture (Zero Complex Date Math)
* **`weeklyPlan` = 7 simple weekday templates** (`mon`–`sun`). No calendar math, no recurring-rule engine, no exceptions list beyond the daily clone.
* **Editing the plan:** the top-right **Week (`Mon–Sun`)** drawer on the Body screen opens the 7 templates. Tap a weekday to edit its workout and stretch sub-groups.
* **Lazy one-time clone:** `dailyLogs[date].body.routine` is cloned from `weeklyPlan[weekday]` the first time a date is opened (deep copy, including `checked` maps initialized to unchecked). If no plan exists, the day starts with empty blocks.
* **Independence after cloning:** editing today's list modifies **only** today (`dailyLogs[today]`). Editing `weeklyPlan` affects **only future uninitialized days**. Cloned days never re-read the plan, so past data can never silently change.
* **Past days:** exercises are read-only for dates before today; `dailyLogs[date].body.note` stays editable on any date, past or present.
* **Stretch sub-groups:** the Stretches block supports optional `Morning`, `Post-workout`, and `Night` sub-groups. Each sub-group is its own checkable list, so a user who stretches in three sessions a day sees three small, clean checklists instead of one long ambiguous list.

---

## 4. Typed AI Chat System (Direct Gemini API)
All AI insights, correlations, and reviews live inside a unified, color-coded **AI Chat** interface connected directly to the Gemini API (`gemini-3.5-flash-lite`) using a locally stored API key:

### A. Color-Coded Chat Types & Strict Context Isolation
1. **Emerald Green — `Habits` Chat:**
   * **Creation:** Launched via a contextual floating **Ask AI** button directly from the `Today` screen or from `+ New Chat`.
   * **Data Scope:** Sends **only** configured habits and `dailyLogs.habits` history. Ignores body metrics completely.
   * **Behavior:** Specialized system prompt for adherence, streaks, time-slot friction, and consistency.
2. **Amber / Orange — `Body` Chat:**
   * **Creation:** Launched via a contextual floating **Ask AI** button directly from the `Body` screen or from `+ New Chat`.
   * **Data Scope:** Sends **only** `dailyLogs.body` metrics (energy, focus, stress, sleep hours, wake feel, weight, routine completion counts). Body-data scope never includes habit data.
   * **Goals:** `goalHistory` (current Physique Goal + General Goal) is added **only** when the user explicitly asks about goals in the message; otherwise it is omitted entirely.
   * **Behavior:** Specialized system prompt for physical recovery, accumulated fatigue detection, sleep quality, and weight/energy trends.
3. **Indigo / Cyan — `Weekly Brief` Chat:**
   * **Dual Trigger:** Automatically creates a new `Weekly Brief` thread on the first app open every **Monday** (analyzing the past 7 days of both habits and body logs), **AND** can be triggered on-demand anytime via a `+ Weekly Brief` button.
   * **Interactive Thread:** Because the Weekly Brief is a standard chat thread, the user can reply directly to it via text or voice (e.g., *"Why did Thursday drop?"*) or branch off any point.

### B. Chat UX, Branching & Infinite Context Scaling
* **Multimodal Input:** Supports both fast text messages and press-and-hold voice notes (`MediaRecorder` -> `base64` audio sent directly to Gemini). Once Gemini responds, the audio blob is discarded while the text response remains in the thread history.
* **Filterable Chat List:** Top filter pills (`All` | `Habits` | `Body` | `Weekly Brief`) with color-coded thread indicators.
* **Conversation Branching (`Fork from here`):** Long-pressing or tapping a branch icon on any message creates an independent child thread (`parentId`, `forkedFromMessageId`) that inherits **only** the messages up to that exact point, inheriting the parent's color, system prompt, and data scope without polluting the original thread.
* **Infinite Thread Scaling:** Each thread sends only its `rollingSummary` + the last 6–8 messages + the type-filtered logs to Gemini, keeping latency constant and preventing context bloat even after hundreds of messages.
* **Response Style:** Clear, direct, well-explained American English backed by exact dates and numbers from the user's logs—never overly terse or cryptic, and free of robotic greetings.

---

## 5. Resilient Offline Outbox Queue (`FIFO` + Fault Tolerance)
* **Collision-Free Sequential Processing:** Messages or voice notes sent while offline are saved in `IndexedDB` with status `queued` and processed strictly one-by-one (`FIFO` with a single-worker lock) once connectivity returns, routing every response to its exact `threadId` or branch without race conditions.
* **API Error Resilience (`503` / `429` / Network Drop):** Queued messages and audio blobs are never deleted until a valid `200 OK` response is persisted. Transient errors trigger automatic exponential backoff retries (`2s → 5s → 15s → 30s`), falling back to a `Retry Needed` badge with a manual one-tap retry button if the API remains unreachable.

---

## 6. Complete Screen & Feature Scope

### 1. `Today` Screen (Habits)
* **Top Progress Ring:** Hand-coded SVG circular ring showing daily habit completion `%`.
* **Streak Pill:** A compact daily streak counter pill sits immediately next to the progress ring — consecutive days where the full active habit set reached 100%.
* **Two Linked Routine Cards:** Directly under the ring, `Workout` and `Stretches` cards show that day's routine completion and navigate straight to the Body screen. They mark themselves complete automatically when every item in that block is checked off; there is no manual card toggle.
* **Dynamic Time-Slot Sorting:** Active habits auto-ordered by current device clock (`morning` → `afternoon` → `night`).
* **Zero-Keyboard Card Gestures:** Single tap (`check`), `-` / `+` stepper (`counter`), long-press to log relapse (`avoid`).
* **Sensory Feedback:** Synthesized Web Audio click + haptic pulse per action; 3-note harmonic chord at 100%.
* **Contextual AI Entry:** Floating **Ask AI** button that immediately opens a new **Emerald Green (`Habits`)** chat.
* **Dynamic Habit Manager (`+` Modal):** Create, edit, or archive (`active: false`) habits with custom `name`, `type`, `target`, and `slot`. No goal tag field.

### 2. `Body` Screen (Biometrics, Routines, Trends)
* **Top-Right Week Drawer:** `Week (Mon–Sun)` button opens the 7 `weeklyPlan` templates for editing workout and stretch sub-groups at any time.
* **Contextual Check-in Card (top of screen):** Exactly one card, chosen by device clock, and it collapses to a single summary line once answered.
  * **Morning:** Sleep `6h`–`9h` quick picks + `±0.5h` stepper, and wake state (**Heavy** / **Normal** / **Refreshed**).
  * **Afternoon:** **Energy** and **Focus** `1–10` touch sliders.
  * **Night:** **Stress** `1–10` slider + a direct decimal **Weight (`kg`)** input, showing the last logged weight as a subtle reference under the field.
* **Expandable `All Biometrics` Section:** One tap reveals every biometric field (Energy, Focus, Stress, Sleep, Wake state, Weight) regardless of time of day.
* **Routine Block:** Today's Workout and Stretches lists (with `Morning` / `Post-workout` / `Night` sub-groups) and their check-off state, editable only for today and future days. Exercise picker: category pills, instant search, `+ Create custom exercise`, and a prominent `Create a superset` action.
* **90-Day Consistency Heatmap (bottom):** GitHub-style grid of the last 90 days; tapping any square opens that date's read-only snapshot (biometrics + routine) with an editable note.
* **Weight Curve:** Inline SVG 7-day moving-average weight line beneath the heatmap. No anatomical silhouette SVG.
* **Contextual AI Entry:** Floating **Ask AI** button that immediately opens a new **Amber (`Body`)** chat.

### 3. 15-Second Night Check-in
* Swipeable card deck accessible at the end of the day to quickly close pending habits and finish with a final quick-slider card for `Energy / Focus / Stress` before sleep.

### 4. `Chats` Screen
* Filter pills (`All` | `Habits` | `Body` | `Weekly Brief`), `+ New Chat` color-coded selector, `+ Weekly Brief` manual trigger, automated Monday Weekly Brief creation, voice/text input, offline queue status badges, and message-level `Branch` creation.

### 5. Settings & Backup Drawer
* Local `GEMINI_API_KEY` field, **Physique Goal** and **General Goal** freeform text fields (dated `goalHistory`), Google Apps Script Web App URL for silent Drive sync, one-tap **Restore from Drive**, and manual `.json` export/import.

---

## 7. Recommended Modular Build Order (For AI Coding Agents)
1. **Module 1 — Core Data Engine (`IndexedDB` + State):** Stores (`habits`, `dailyLogs`, `weeklyPlan`, `threads`, `messages`, `settings`), reactive `$state` wrappers, `avoid` daily defaults, schema migrations, and JSON export/import helpers.
2. **Module 2 — Sensory & SVG Primitives:** Web Audio API synth sounds, `navigator.vibrate()` wrapper, and inline SVG components (progress ring, 7-day moving average weight line, heatmap cells, icons).
3. **Module 3 — `Today` Screen & Habit Manager:** Dynamic time sorting, card gestures, Habit Manager modal, streak pill, Workout/Stretches linked cards, and habit cards for the Night Check-in.
4. **Module 4 — `Body` Screen, Exercise Catalog & Routines:** `src/lib/data/exercises.ts` (~100 exercises), category/search picker, custom exercises, supersets, `weeklyPlan` Week drawer, lazy daily clone, contextual morning/afternoon/night check-in card, All Biometrics expansion, 90-day heatmap with note, and the 7-day moving average SVG curve.
5. **Module 5 — Typed AI Chat Engine, Branching & Offline Outbox Queue:** `Habits`, `Body`, and `Weekly Brief` channels (Monday auto + manual), multimodal voice/text input, `Fork from here` branching, rolling context window, goal-on-request injection, and `FIFO` fault-tolerant queue.
6. **Module 6 — Settings & Silent Google Drive Sync (GAS):** API key/URL config, goal history editing, debounced background sync to `habit_body_os_backup.json`, and one-tap restore.