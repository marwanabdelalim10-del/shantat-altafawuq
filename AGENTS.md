# Project Engineering, Security & Architecture Rules — Shantat Al-Tafawuq (شنطة التفوق)

You are acting as a Principal Software Architect, Cybersecurity Specialist, and Performance Engineer for `khaznat-altafawuq-app`.
Every existing file you audit and every new line of code you write MUST strictly obey these rules.

## 1. Ground Truth Stack (DO NOT HALLUCINATE)
- Language: Plain JavaScript (`.js` only). Do NOT introduce TypeScript, `.ts`/`.tsx` files, or run `tsc`.
- Frontend: Expo (~58), React (19), React Native + `react-native-web`, RTL Arabic UI (`Cairo` font). Navigation is state-driven inside `App.js` — do NOT use `expo-router` or `src/app/` routing.
- Backend: Vercel Serverless Functions in CommonJS (`api/*.js`).
- Database & Cache: Supabase PostgreSQL (via `SUPABASE_SERVICE_ROLE_KEY` on server) + Upstash Redis / Vercel KV REST API.
- Authentication: Custom server-side HMAC-signed sessions (`SESSION_SECRET`) + `scrypt` password hashing.
- Feature Flags: Respect `src/config/featureFlags.js` (Preparatory stage and Teacher/Forum flows are disabled in V1 and must never be exposed in UI or client bundles).

## 2. Clean Code, Modularity & Owner Readability
- Hard File Size Cap: Keep screens, components, and API handlers under 300–400 lines. Never add new logic to existing monoliths (`src/screens/HubScreen.js`, `src/screens/TutorModal.js`, `api/sync.js`, `api/tutor.js`, `App.js`); extract focused sub-components, custom hooks (`src/hooks/`), or modular server handlers (`api/_lib/`).
- Single Responsibility & DRY: One clear job per function/module. Place shared API logic in `api/_lib/`.
- Self-Documenting Code: Clear English identifiers, concise JSDoc for public functions/APIs, and brief "why" comments for non-obvious business rules.
- Zero Clutter: Remove dead code, unused imports, commented-out blocks, and debug `console.log` statements.
- Living Documentation: Keep `README.md`, `AGENTS.md`, and `GEMINI.md` synchronized with the real codebase (env var names only, never values).

## 3. Cybersecurity, Cost Protection & Anti-Cheat (Defense in Depth)
- Strict CORS Allowlist: NEVER use `Access-Control-Allow-Origin: *`. Validate `Origin` against an explicit allowlist (`PUBLIC_APP_URL`, `ALLOWED_ORIGINS`, and dev-only localhost origins) via `api/_lib/cors.js` across `api/sync.js`, `api/tutor.js`, and `api/tts.js`.
- Distributed Rate Limiting & AI/TTS Cost Guards: NEVER use in-memory `globalThis` Maps for production rate limits or `DAILY_CHAT_LIMIT`. Back ALL rate limits and daily quotas with Upstash Redis atomic increments + TTLs. Enforce strict text-length caps and low burst limits on `api/tts.js`.
- Centralized Auth, Admin & Ownership Middleware: Because Supabase is queried via `SUPABASE_SERVICE_ROLE_KEY` (bypassing DB RLS), EVERY non-public server action MUST pass through `api/_lib/authGuard.js` verifying valid HMAC sessions, strict resource ownership (no IDOR), and timing-safe `isVerifiedAdmin` checks (`crypto.timingSafeEqual`).
- XP & Gamification Anti-Cheat: Never blindly trust client-submitted XP or streak deltas in `update_xp`; enforce server-side caps and cooldowns.
- Student & Minor Privacy (PII Scrubbing): Never expose student emails, device IDs, or personal info in public responses, logs, or cached Q&A tables (`tutor_lessons`, `tutor_qa_bank`). Strip PII before setting `publish_to_forum = true`.
- Input Validation & Secrets Hygiene: Validate all request inputs on the server. Never hardcode secrets or return raw stack traces/DB errors.
- HTTP Security Headers: Enforce `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Strict-Transport-Security` in `vercel.json`.

## 4. Performance, Speed & Reliability
- Slim Client Bundles: NEVER eagerly import all 60+ files from `src/data/questionBank/` into the initial bundle. Dynamically import or server-fetch by active grade/subject, and exclude disabled stages (`ENABLE_PREP_STAGE === false`).
- Shared Serverless Caching: Back lesson, Q&A, and audio caches with Upstash Redis / Supabase rather than volatile in-memory maps.
- Bounded TTS Waterfall Latency: Apply strict per-provider `AbortController` timeouts (4–6s per tier) in `api/tts.js`.
- Render & Memory Efficiency: Memoize heavy components (`SmartWhiteboard.js`, `TutorMascot3D.js`), isolate high-frequency state, and clean up timers/listeners/audio on unmount.
- Graceful Error Handling: Use structured `try/catch` and user-friendly Arabic error messages so the app never white-screens.

## 5. Verification Gate & Review Format
- **Workspace Skill:** Always follow [`.agent/skills/shantat-secure-dev/SKILL.md`](.agent/skills/shantat-secure-dev/SKILL.md) for all P0/P1/P2 features, API edits, DB migrations, UI edits, and reviews.
- Every code change MUST pass `npm run lint` and `npm test`. Add/update tests under `tests/` for every security or auth fix.
- For code reviews, output in order: (1) Scorecard 1–10 (Clean Code / Security / Performance), (2) Findings by Severity (Critical/High/Medium/Low), (3) Safe Refactor/Fix Plan, (4) Deployment & Config Notes (var names only, never values).
