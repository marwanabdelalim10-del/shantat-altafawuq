# شنطة التفوق — Shantat Al-Tafawuq

An Arabic RTL educational platform built for Egyptian Secondary (`1sec`, `2sec`, `3sec`) and Baccalaureate students, featuring an AI Smart Tutor (**بروفيسور شنطة**), synchronized interactive whiteboard, Egyptian Arabic TTS narration, curriculum MCQ arenas, and private challenge rooms.

---

## 1. Ground Truth Stack & Feature Flags

- **Language:** Plain JavaScript (`.js` only — no TypeScript, no `tsc`).
- **Frontend:** Expo (`~58`), React (`19`), React Native + `react-native-web`, Arabic RTL (`Cairo` font). Navigation is state-driven inside `App.js` (no `expo-router`).
- **Backend:** Exactly **3** Vercel Serverless Function entrypoints (`api/sync.js`, `api/tutor.js`, `api/tts.js`) delegating to underscore-prefixed modules in `api/_lib/`.
- **Database & Cache:** Supabase PostgreSQL (server-side via `SUPABASE_SERVICE_ROLE_KEY`) + Upstash Redis / Vercel KV REST API.
- **Auth:** Custom HMAC-SHA256 session tokens (`SESSION_SECRET`) + `scrypt` password hashing.

### V1 / V2 Feature Flags (`src/config/featureFlags.js`)
| Flag | Default | Purpose |
| :--- | :---: | :--- |
| `ENABLE_PREP_STAGE` | `false` | Keeps Preparatory JSON banks intact on disk for V2 while excluding them from V1 client bundles. |
| `ENABLE_TEACHER_FLOW` | `false` | Gates teacher dashboards/flows off for V1 student launch. |
| `COMMUNITY_FORUM` | `false` | Keeps community Q&A forum gated until moderation rollout. |
| `PUBLIC_TEACHER_PAGE` | `false` | Gates public teacher profile pages. |
| `AI_QUESTION_HELPER` | `false` | Gates teacher AI question authoring helper. |
| `ENABLE_LEGACY_EXTRAS` | `false` | Hides legacy wheel/story/boss extras for a calm V1 UI. |

---

## 2. Architecture & Folder Map

```text
.
├── App.js                         # Root component & state-driven navigation (landing/auth/hub/arena/boss)
├── vercel.json                    # Build config, function timeouts, CSP/HSTS/security headers
├── api/                           # Exactly 3 Vercel Serverless entrypoints
│   ├── sync.js                    # Thin router -> api/_lib/sync/
│   ├── tutor.js                   # Thin router -> api/_lib/tutor/
│   ├── tts.js                     # 3-tier Egyptian Arabic TTS with bounded timeouts & Redis cache
│   └── _lib/                      # Internal shared modules (ignored by Vercel function routing)
│       ├── authGuard.js           # HMAC sessions, timing-safe admin check, ownership & XP anti-cheat
│       ├── cache.js               # Upstash Redis / Vercel KV shared JSON cache (256 KB guard)
│       ├── cors.js                # Strict origin allowlist (no wildcard '*')
│       ├── piiScrubber.js         # Minors PII scrubber (emails, EG phones, national IDs, device IDs)
│       ├── rateLimit.js           # Atomic Redis INCR+EXPIRE rate limits & daily AI quotas
│       ├── sync/                  # Modular sync handlers (utils, store, auth, profileAndAdmin, social)
│       └── tutor/                 # Modular tutor helpers (constants, storage, pilots, gemini)
├── src/
│   ├── components/                # Shared UI, memoized SmartWhiteboard & TutorMascot3D, hub/ tabs
│   ├── config/featureFlags.js     # Central V1/V2 feature toggles
│   ├── data/                      # Curriculum & lazy-loaded questionBank/ JSON datasets
│   ├── i18n/                      # Arabic UI copy strings
│   ├── screens/                   # Screen & modal views
│   ├── services/                  # appBackend, questionBankLoader, secureStorage, tutorVoice, streak
│   ├── styles/                    # Extracted StyleSheet modules
│   └── utils/                     # Formula isolation & helpers
├── supabase/migrations/           # PostgreSQL schema & RLS migrations (001 through 007)
└── tests/                         # Node test suites (baseline + phase1 through phase14)
```

---

## 3. Local Development Commands

```bash
# Install dependencies
npm install

# Run all automated unit, API, security, cache, and privacy tests
npm test

# Run ESLint across the entire repository
npx eslint .

# Start local Expo dev server (web preview on http://localhost:8081)
npx expo start --web --port 8081

# Export production web bundle (verify lazy chunk layout)
npx expo export --platform web
```

> Local dev environment file `.env.local` is gitignored. Never commit secrets or `.env.local`.

---

## 4. Environment Variables Reference (Names Only)

| Variable Name | Required in Production | Purpose |
| :--- | :---: | :--- |
| `PUBLIC_APP_URL` | **Yes** | Primary production origin allowed by CORS (`api/_lib/cors.js`). |
| `ALLOWED_ORIGINS` | Optional | Comma-separated extra allowed origins for CORS. |
| `SESSION_SECRET` | **Yes** | HMAC-SHA256 signing secret (minimum 16 characters; fails closed if missing). |
| `OWNER_EMAILS` | **Yes** | Comma-separated owner/admin email identifiers. |
| `OWNER_VERIFY_CODE` | **Yes** | Server-side verification code (min 8 chars, timing-safe check) for `verify_owner`. |
| `UPSTASH_REDIS_REST_URL` | **Yes** | Redis REST URL for rate limiting, daily AI quotas, and shared caching (`KV_REST_API_URL` alias supported). |
| `UPSTASH_REDIS_REST_TOKEN` | **Yes** | Redis REST token (`KV_REST_API_TOKEN` alias supported). |
| `SUPABASE_URL` | **Yes** | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Server-only Supabase service key (never expose to client). |
| `GEMINI_API_KEY` | **Yes** | Gemini API key for AI Tutor and Gemini TTS fallback. |
| `AZURE_SPEECH_KEY` | Optional | Primary Egyptian Arabic neural TTS provider (`ar-EG-ShakirNeural` / `SalmaNeural`). |
| `AZURE_SPEECH_REGION` | Optional | Azure Speech region (e.g., `westeurope`). |
| `ELEVENLABS_API_KEY` | Optional | Tertiary TTS provider fallback. |
| `ELEVENLABS_VOICE_ID` | Optional | Custom ElevenLabs voice ID. |
| `EXPO_PUBLIC_API_URL` | Optional | Public API base URL override for native/dev clients. |
| `EXPO_PUBLIC_APK_URL` | Optional | Android APK install/project URL shown on landing screen. |

---

## 5. Production Deployment & Security Notes

1. **Apply Supabase Migration `007` Before Launch:** Run `supabase/migrations/007_harden_tutor_public_access.sql` in Supabase SQL Editor (or `supabase db push`). It drops unrestricted public `SELECT` policies and revokes `anon`/`authenticated` reads on `public.tutor_lessons` and `public.tutor_qa_bank`. All client access flows strictly through serverless routes using `SUPABASE_SERVICE_ROLE_KEY`.
2. **Redis Fail-Closed Cost Protection:** In `VERCEL_ENV=production`, `api/_lib/rateLimit.js` fails closed (`429` / blocked) if Upstash Redis env vars are missing or unreachable, protecting AI/TTS billing from unbounded bursts.
3. **Strict CORS Allowlist:** `Access-Control-Allow-Origin: *` is banned across all APIs. `http://localhost:*` origins are allowed **only** when `VERCEL_ENV !== 'production'`. Disallowed origins receive `403`.
4. **HTTP Security Headers:** `vercel.json` enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
5. **Minor Privacy (Egypt Law 151/2020):** `api/_lib/piiScrubber.js` strips emails, Egyptian mobile numbers, national IDs, and device IDs before caching Q&A rows and blocks automatic forum publishing (`publish_to_forum: false`) whenever PII was detected.
6. **Vercel Function Count:** Keep internal server modules under `api/_lib/` (underscore-prefixed) so Vercel deploys only the 3 serverless entrypoints (`sync.js`, `tutor.js`, `tts.js`).
