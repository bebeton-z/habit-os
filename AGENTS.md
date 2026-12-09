# AGENTS.md — Habit & Body OS

Personal, single-user, mobile-first PWA for habits and body metrics with a typed AI chat (Gemini).
**Source of truth: `docs/SPEC.md`.** Read it fully before any task. If this file and the spec disagree, stop and ask.

Related files:
- `docs/ROADMAP.md` — milestones with checkboxes and acceptance criteria.
- `docs/DECISIONS.md` — every decision made while building (append-only log).

---

## 1. How to work (read this first)

1. **One milestone at a time.** Open `docs/ROADMAP.md`, work only on the milestone the user names (or the first unchecked one). Never build ahead.
2. **Ask before coding when unsure.** If a requirement is ambiguous, missing, or contradicts the spec, ask the user. Group questions (max 5 per round), offer a recommended default for each, and wait for answers.
3. **Plan, then build.** For any non-trivial task, first state a short plan (files to touch, data changes, risks). Wait for approval if the change is large or touches the data model.
4. **Log decisions.** After the user answers a question or you make a notable technical choice, append it to `docs/DECISIONS.md` (date, decision, reason).
5. **Small, working steps.** Keep the app runnable at all times. Don't leave half-migrated code.
6. **Finish properly.** When done: tick the checkbox in `ROADMAP.md`, then tell the user (a) what changed, (b) exactly how to test it on a phone, (c) anything left unresolved.
7. **Don't touch what wasn't asked.** No drive-by refactors, no dependency additions without asking.

---

## 2. Stack & hard constraints

- **Svelte 5 with Runes** (`$state`, `$derived`, `$effect`, `$props`). No legacy `$:` or stores syntax in new code.
- **Vite + Tailwind CSS + offline PWA** (installable, works fully offline).
- **No chart libraries and no icon libraries.** All charts and icons are hand-written inline SVG.
- **Target platform: Android only** (installed PWA from Chrome). Optimize and test for Chrome on Android; do not spend effort on iOS/Safari quirks. Still feature-detect APIs and degrade silently.
- **Language:** 100% English everywhere (UI strings, AI system prompts, AI responses, code comments, commit messages).
- **Zero hardcoding:** habits, `goalTag` values, time slots, and numeric targets are always user data created in the UI. Never hardcode a habit name, tag, or target in code. (Fixed enums like habit `type` and `slot` are fine.)
- **$0 cost:** no paid services, no custom backend. Only Gemini API (user's own key) and Google Apps Script for Drive backup.
- **Ask before adding any dependency.** Prefer the platform (Web APIs) over packages.

---

## 3. Performance & UX rules (non-negotiable)

- Instant boot (< 100 ms to first meaningful paint): render the shell immediately, hydrate data from IndexedDB after.
- Animate **only** `transform` and `opacity` (60 fps, GPU). Never animate layout properties.
- **Zero layout shift:** reserve space for async content; no jumping UI.
- **One-handed thumb-zone design:** primary actions in the bottom half of the screen; minimum 44×44 px touch targets.
- **No keyboards for logging.** Use taps, steppers, sliders, and quick-pick buttons. No long forms.
- Every logging action gives feedback: synthesized Web Audio click + `navigator.vibrate` pulse; 3-note chord at 100% daily completion.
- Always feature-detect (`'vibrate' in navigator`, `AudioContext`) and degrade silently. Create/resume `AudioContext` only after a user gesture.

---

## 4. Architecture conventions

Suggested layout (confirm with the user in Milestone 1 and record in `DECISIONS.md`):

```
src/
  lib/
    db/          ← ALL IndexedDB access (schema, migrations, repositories)
    state/       ← Rune-based state modules (*.svelte.ts)
    feedback/    ← audio.ts, haptics.ts
    ai/          ← Gemini client, prompt builders, context builders, rolling summary
    outbox/      ← offline queue worker (FIFO, single-worker lock, retries)
    sync/        ← Drive backup/restore, export/import
    components/  ← reusable UI + svg/ (icons, ring, charts)
  screens/       ← Today, Body, NightCheckin, Chats, ChatThread, Settings
```

Rules:
- **Components never touch IndexedDB directly.** They go through `lib/db` repositories / `lib/state`.
- **IndexedDB is the primary engine.** Every read/write is local first. Network is never on the critical path of a user action.
- **Versioned schema.** Every data-model change needs an IndexedDB migration. Never silently break existing data.
- **Dates:** daily logs are keyed by local date `YYYY-MM-DD`. Use one shared helper for "today" and never compute it ad hoc.
- **Archiving, never deleting:** habits are archived with `active: false`. Historical logs are never deleted.
- Keep modules small and typed (TypeScript). Strict mode on. No `any` without a comment explaining why.

---

## 5. Data model (summary — full detail in `docs/SPEC.md`)

- `Habit`: `{ id, name, type: 'check'|'counter'|'avoid', target?, slot: 'morning'|'afternoon'|'night'|'any', goalTag?, active }`
- `DailyLog` (`YYYY-MM-DD`): `habits: { [habitId]: boolean|number }` (`avoid` defaults to `true` each day) and `body: { energy?, focus?, stress? (1–10), sleepHours?, wakeState?: 'heavy'|'normal'|'refreshed', weight? }`
- `Thread`: `{ threadId, parentId?, forkedFromMessageId?, type: 'habits'|'body'|'weekly_brief', title, rollingSummary?, createdAt, updatedAt }`
- `Message`: `{ messageId, threadId, role: 'user'|'model', content, audioBlobRef?, status: 'sent'|'queued'|'retrying'|'failed', retryCount, timestamp }`

---

## 6. AI chat rules

- Direct client → Gemini API using the user's own API key, entered in Settings and stored only locally.
- **Model: `gemini-3.5-flash-lite`** (chosen for higher rate limits and low saturation). It must live as **a single constant in one config file** so it can be swapped. Model-specific rules for this model:
  - Do **not** set custom `temperature`, `topK`, or `topP` (they are ignored); never set frequency/presence penalties (they throw an error).
  - The last item in `contents` must have `role: "user"`. A request ending with a `model` turn returns an error. Build requests accordingly (summary + recent messages + new user message).
  - It defaults to minimal thinking. Make the thinking level a config value; use a higher level only if answer quality for weekly briefs/correlations is poor.
  - If a request fails with an unknown-model or schema error, check the current Gemini API docs before guessing.
- **Strict context isolation** by thread type:
  - `habits` → only configured habits + `dailyLogs.habits`. Never body data.
  - `body` → only `dailyLogs.body` + active `goalTag`. Never habit data.
  - `weekly_brief` → past 7 days of both habits and body.
- **Context budget per request:** `rollingSummary` + last 6–8 messages + the type-filtered logs. Never send the whole history.
- **Branching:** a child thread inherits only messages up to the fork point, plus the parent's type, color, system prompt, and data scope. It must never modify the parent.
- **Weekly Brief:** auto-created on the first app open each Monday (once per week, idempotent) and creatable on demand.
- **Response style** (put in every system prompt): clear, direct, well-explained American English, backed by exact dates and numbers from the logs; never terse or cryptic; no robotic greetings.
- **Voice notes:** `MediaRecorder` → base64 → Gemini. Pick the recorded MIME type at runtime with `MediaRecorder.isTypeSupported` (Android Chrome typically gives `audio/webm;opus`) and **verify Gemini accepts it in Milestone 12 before building the UI around it**; if not, ask the user before adding any transcoding. Discard the audio blob after a successful response; keep the text.
- Thread colors: Habits = emerald, Body = amber/orange, Weekly Brief = indigo/cyan.

---

## 7. Offline outbox invariants (do not violate)

- Anything sent while offline is stored in IndexedDB with `status: 'queued'`.
- **Strict FIFO with a single-worker lock.** One message processed at a time; each response is routed to its exact `threadId`.
- **Never delete a queued message or its audio blob until a valid `200 OK` response is persisted.**
- Transient errors (`503`, `429`, network drop) → automatic backoff retries at `2s → 5s → 15s → 30s`, then show a `Retry Needed` badge with a one-tap manual retry.
- The worker must survive app reloads (resume from IndexedDB state on boot) and must be safe if two tabs/instances open.

---

## 8. Backup & sync

- A debounced worker (15 s idle, or on app close / `online` event) writes **one** master JSON (`habit_body_os_backup.json`) to Google Drive via the user's Apps Script Web App URL. Exclude temporary audio blobs.
- Provide one-tap **Restore from Drive** and manual `.json` export/import. Restore must validate the file and confirm before overwriting local data.
- Be honest about limits: even on Android, a PWA cannot guarantee sync while closed (Background Sync support exists in Chrome but is not reliable). Sync runs while the app is open or on lifecycle events (`visibilitychange`, `pagehide`, `online`); never depend on true background sync.

---

## 9. Security & privacy

- The Gemini API key lives only in local storage on the device. **Never hardcode it, log it, commit it, or include it in the Drive backup unless the user explicitly asks.**
- Never commit secrets. Keep `.env*` in `.gitignore`.
- Health data is personal: no analytics, no third-party trackers.

---

## 10. Definition of done (every milestone)

- [ ] Works offline (airplane mode) where applicable.
- [ ] No console errors; `npm run build` passes; type-check and lint pass.
- [ ] Tested at a ~390 px wide viewport, one-handed reachability checked.
- [ ] No layout shift; animations only on `transform`/`opacity`.
- [ ] Data changes include a migration and don't break existing data.
- [ ] `ROADMAP.md` ticked and `DECISIONS.md` updated.
- [ ] Final message includes phone test steps.

---
## 11. Open decisions (ask the user in Milestone 1, then log answers)

Already decided (do not re-ask): Android only; the user has a Gemini API key; model is `gemini-3.5-flash-lite`; hosting is GitHub Pages via GitHub Actions with Vite `base: '/habit-os/'`.

- Router: none / lightweight hash router / SvelteKit?
- IndexedDB wrapper: tiny `idb` dependency or hand-written?
- PWA tooling: `vite-plugin-pwa` or manual service worker?
- Units for weight (kg/lb) and week start day.
- Does the user already have a Google Apps Script Web App for Drive backup, or should the agent write it (script + deploy steps) in Milestone 7?

---
## 12. Milestone Closure & Handover Protocol
Before concluding ANY milestone (`M1`–`M14`), the agent MUST complete these documentation steps before reporting done:
1. **Update `docs/ROADMAP.md`:** Tick completed acceptance criteria `[x]` and note any scope adjustments or items deferred to the next milestone.
2. **Update `docs/DECISIONS.md`:** Append any architectural, schema, UX, or dependency decisions made during the milestone (dated `YYYY-MM-DD`), including IndexedDB version bumps or trade-offs.
3. **Maintain `docs/CHANGELOG.md`:** Append a concise milestone block listing:
   - New or modified files (`src/...`) with a one-line purpose.
   - Current IndexedDB schema version and store changes.
   - Known limitations or manual verification steps required on Android.
4. **Session Continuity:** Every doc update must be written so a fresh OpenCode session with zero chat history can immediately pick up the next milestone without re-reading the entire codebase.

---
## 13. Git & Token Conservation Policy
- **Never run `git commit`, `git push`, `git pull`, or branch commands.** The user manages all Git operations manually from their own terminal to conserve agent quota.
- After completing a milestone and updating the docs (`ROADMAP.md`, `DECISIONS.md`, `CHANGELOG.md`), simply provide a suggested commit message at the end of your summary so the user can commit and push themselves.

---
## 14. Concise Output Policy
- Keep your final chat response **concise**.
- Do NOT repeat file lists, test checklists, or doc updates already written in `docs/CHANGELOG.md`.
- Output ONLY: (1) `svelte-check` & `build` status, (2) any blocking blocker/limitation if one exists, and (3) a single-line `git commit` command.