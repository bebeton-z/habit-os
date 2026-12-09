# Habit & Body OS — Master Product & Architecture Spec

## 1. Core Principles & Technical Constraints
* **App Language:** 100% English across the entire UI, system prompts, and AI responses.
* **Local-First Speed & Feel:** Designed exclusively for personal mobile use (one-handed thumb-zone UX). Instant boot (< 100 ms), 60fps GPU-accelerated animations (`transform`/`opacity`), zero layout shift, zero long forms, synthesized Web Audio click feedback, and tactile haptic vibration (`navigator.vibrate`).
* **Tech Stack:** Svelte 5 (Runes) + Vite + Tailwind CSS + Offline PWA. Hand-coded inline SVG for all charts and icons (zero heavy chart or icon libraries).
* **Zero Hardcoding:** Every habit, goal phase tag (`goalTag`), time slot, and numeric target is created, edited, or archived directly in the UI without touching code.
* **Storage & Silent Cloud Backup ($0 Cost):**
  * **Primary Engine (`IndexedDB`):** All habits, daily biometric logs, chat threads, branches, and offline message queues live locally on the phone for zero-latency reads/writes.
  * **Background Google Drive Sync (via Google Apps Script):** Whenever local data changes, a debounced background worker (15s idle or on app close/online event) silently updates a single master JSON file (`habit_body_os_backup.json`) on Google Drive (excluding temporary audio files). Includes one-tap full restore from Google Drive and manual `.json` export/import.
* **Hosting & Deployment (GitHub Pages):** Hosted on GitHub Pages (`https://bebeton-z.github.io/habit-os/`) and deployed automatically via GitHub Actions (`.github/workflows/deploy.yml`) on every push to `main`. Vite `base` MUST be set to `'/habit-os/'`, and all PWA manifest paths (`start_url`, `scope`, icons) must resolve under `/habit-os/`.
---

## 2. Dynamic Data Architecture
* **Habit Config:**
  * `{ id, name, type: 'check' | 'counter' | 'avoid', target?: number, slot: 'morning' | 'afternoon' | 'night' | 'any', goalTag?: string, active: boolean }`
  * Archiving a habit (`active: false`) removes it from the daily view when switching training/life phases while preserving all historical data.
* **DailyLog (`YYYY-MM-DD`):**
  * `habits`: `{ [habitId]: boolean | number }` (`avoid` habits initialize as `true` by default each day).
  * `body`: `{ energy?: 1-10, focus?: 1-10, stress?: 1-10, sleepHours?: number, wakeState?: 'heavy' | 'normal' | 'refreshed', weight?: number }`.
* **Chat Thread & Branching Model:**
  * `{ threadId, parentId?: string, forkedFromMessageId?: string, type: 'habits' | 'body' | 'weekly_brief', title, rollingSummary?: string, createdAt, updatedAt }`
* **Chat Message & Offline Outbox Queue:**
  * `{ messageId, threadId, role: 'user' | 'model', content: string, audioBlobRef?: string, status: 'sent' | 'queued' | 'retrying' | 'failed', retryCount: number, timestamp }`

---

## 3. Typed AI Chat System (Direct Gemini API)
All AI insights, correlations, and reviews live inside a unified, color-coded **AI Chat** interface connected directly to the Gemini API (`gemini-2.5-flash`) using a locally stored API key:

### A. Color-Coded Chat Types & Strict Context Isolation
1. **Emerald Green — `Habits` Chat:**
   * **Creation:** Launched via a contextual floating **Ask AI** button directly from the `Today` screen or from `+ New Chat`.
   * **Data Scope:** Sends **only** configured habits and `dailyLogs.habits` history. Ignores body metrics completely.
   * **Behavior:** Specialized system prompt for adherence, streaks, time-slot friction, and consistency.
2. **Amber / Orange — `Body` Chat:**
   * **Creation:** Launched via a contextual floating **Ask AI** button directly from the `Body` screen or from `+ New Chat`.
   * **Data Scope:** Sends **only** `dailyLogs.body` metrics (energy, focus, stress, sleep hours, wake feel, weight) + active `goalTag`.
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

## 4. Resilient Offline Outbox Queue (`FIFO` + Fault Tolerance)
* **Collision-Free Sequential Processing:** Messages or voice notes sent while offline are saved in `IndexedDB` with status `queued` and processed strictly one-by-one (`FIFO` with a single-worker lock) once connectivity returns, routing every response to its exact `threadId` or branch without race conditions.
* **API Error Resilience (`503` / `429` / Network Drop):** Queued messages and audio blobs are never deleted until a valid `200 OK` response is persisted. Transient errors trigger automatic exponential backoff retries (`2s → 5s → 15s → 30s`), falling back to a `Retry Needed` badge with a manual one-tap retry button if the API remains unreachable.

---

## 5. Complete Screen & Feature Scope

### 1. `Today` Screen (Habits)
* **Top Progress Ring:** Hand-coded SVG circular ring showing daily habit completion `%`.
* **Dynamic Time-Slot Sorting:** Active habits auto-ordered by current device clock (`morning` → `afternoon` → `night`).
* **Zero-Keyboard Card Gestures:** Single tap (`check`), `-` / `+` stepper (`counter`), long-press to log relapse (`avoid`).
* **Sensory Feedback:** Synthesized Web Audio click + haptic pulse per action; 3-note harmonic chord at 100%.
* **Contextual AI Entry:** Floating **Ask AI** button that immediately opens a new **Emerald Green (`Habits`)** chat.
* **Dynamic Habit Manager (`+` Modal):** Create, edit, or archive (`active: false`) habits with custom `name`, `type`, `target`, `slot`, and freeform `goalTag`.

### 2. `Body` Screen (Personal Biometrics)
* **Daily State Thermometer:** Three discrete `1–10` touch sliders for **Energy**, **Mental Focus**, and **Stress / Tension**.
* **Sleep & Recovery:** Quick-pick hour buttons (`6h`, `7h`, `7.5h`, `8h` + `±0.5h` fine stepper) and 3-state wake-up feel selector (**Heavy** / **Normal** / **Refreshed**).
* **Body Weight & Trend:** `-0.1` / `+0.1` stepper initialized from the last logged weight (avoiding keyboard input) + inline SVG **7-day moving average** trend curve to filter daily water fluctuations.
* **Contextual AI Entry:** Floating **Ask AI** button that immediately opens a new **Amber (`Body`)** chat.

### 3. 15-Second Night Check-in
* Swipeable card deck accessible at the end of the day to quickly close pending habits and finish with a final quick-slider card for `Energy / Focus / Stress` before sleep.

### 4. `Chats` Screen
* Filter pills (`All` | `Habits` | `Body` | `Weekly Brief`), `+ New Chat` color-coded selector, `+ Weekly Brief` manual trigger, automated Monday Weekly Brief creation, voice/text input, offline queue status badges, and message-level `Branch` creation.

### 5. Settings & Backup Drawer
* Local `GEMINI_API_KEY` field, active `goalTag` selector, Google Apps Script Web App URL for silent Drive sync, one-tap **Restore from Drive**, and manual `.json` export/import.

---

## 6. Recommended Modular Build Order (For AI Coding Agents)
1. **Module 1 — Core Data Engine (`IndexedDB` + State):** Stores (`habits`, `dailyLogs`, `threads`, `messages`, `settings`), reactive `$state` wrappers, `avoid` daily defaults, and JSON export/import helpers.
2. **Module 2 — Sensory & SVG Primitives:** Web Audio API synth sounds, `navigator.vibrate()` wrapper, and inline SVG components (progress ring, 7-day moving average weight line, icons).
3. **Module 3 — `Today` Screen & Habit Manager:** Dynamic time sorting, card gestures, Habit Manager modal, and habit cards for the Night Check-in.
4. **Module 4 — `Body` Screen & Biometric Check-in:** `1–10` touch sliders, sleep/wake selectors, `±0.1` weight stepper with 7-day moving average SVG curve, and final Night Check-in biometric card.
5. **Module 5 — Typed AI Chat Engine, Branching & Offline Outbox Queue:** `Habits`, `Body`, and `Weekly Brief` channels (Monday auto + manual), multimodal voice/text input, `Fork from here` branching, rolling context window, and `FIFO` fault-tolerant queue.
6. **Module 6 — Settings & Silent Google Drive Sync (GAS):** API key/URL config, debounced background sync to `habit_body_os_backup.json`, and one-tap restore.