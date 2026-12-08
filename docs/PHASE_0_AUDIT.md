# Phase 0 — Architecture Audit & Baseline Report (شنطة التفوق)

**Date:** 2026-12-08  
**Branch:** `phase-0-audit-baseline` (branched from baseline commit `ee96979` on `master`)  
**SDK & Stack:** Expo `~58.0.26`, React `19.3.0`, React Native `0.88.1`, `react-native-web` `^0.21.4`, Vercel Serverless (`api/sync.js`), Upstash Redis REST (with in-memory fallback).

---

## 1. Architecture Summary

- **Entry & Navigation:** [`index.js`](../index.js) → [`App.js`](../App.js) manages navigation via React state (`screen = 'landing' | 'auth' | 'hub' | 'arena' | 'boss'`) plus 10+ modals (`StudyPlanModal`, `TeacherDashboardModal`, `FriendsModal`, `AdminRoomModals`, `Modals.js`).
  - **Discrepancy with `AGENTS.md`:** `AGENTS.md` prescribes Expo Router (`src/app/`), whereas the current codebase does not have `expo-router` installed and relies on state-based routing.
  - **Least-Risk Recommendation (for Phase 4):** Keep a thin, clean tab/stack state architecture OR migrate incrementally to `expo-router` only after verifying SDK 58 docs — keeping all existing state/AsyncStorage hooks intact so zero user progress or modal flows break. We will present both options with pros/cons in Phase 4 Step A.
- **Backend (`api/sync.js`):** Single Vercel serverless handler supporting `health`, `register`, `login`, `update_profile`, `visitor`, `heartbeat`, `analytics`, `create_room`, `join_room`, `sync_room`, `add_friend`, `get_friends`, and `update_xp`.
  - Passwords use server-side `crypto.scryptSync` + per-user random salt + `timingSafeEqual` (with lazy upgrade from legacy Base64 hashes).
  - Session tokens are HMAC-SHA256 signed (30-day expiry).
- **Client Persistence (`src/services/appBackend.js` & `App.js`):**
  - Session: `@shantat_session_v2`, auth token: `@shantat_auth_token_v2`, device ID: `@shantat_device_id_v2`, local fallback DB: `@shantat_local_db_v2`.
  - Per-user progress: `@shantat_user_state_v2_<identifier>` (preserves XP, coins, spins, mistakes, solved counts, completed World Map nodes, daily/weekly missions, and study plan).
- **Multiplayer Rooms:** Max 4 players (`slice(0, 4)`), 2-hour TTL in Redis (`EX 7200`), 3-second polling via `sync_room`. Answers live on the client.

---

## 2. Verification of "CURRENT STATE" Items (Confirmed / Corrected)

| # | Item from Brief | Verified Status | Exact Measurements / Evidence |
|---|---|---|---|
| 1 | `OWNER_EMAILS` hardcoded; admin granted at registration without verification | **CONFIRMED** (hardcoding fixed in Phase 0; verification deferred to Phase 1) | Removed hardcoded `OWNER_EMAILS` from `api/sync.js` and `src/services/appBackend.js`. Now read from `process.env.OWNER_EMAILS`. Email verification gate remains for Phase 1. |
| 2 | No email/phone verification, no rate limiting, min password 4, login reveals account existence, no password reset, self-selected `teacher` role | **CONFIRMED** | Verified in `api/sync.js` (`register`, `login`) and `src/services/appBackend.js` (`cleanPass.length < 4`). All targeted for Phase 1 & Phase 5. |
| 3 | `SESSION_SECRET` falls back to KV token slice or hardcoded string | **CONFIRMED** | Verified in `api/sync.js` lines 20–23 (`'shantat-altafawuq-hmac-secret-2026-v3'`). Will fail closed in Phase 1. |
| 4 | Hardcoded `"أسرع من 84% من طلاب صفك"` in `Modals.js` | **CONFIRMED** | Exact lines in `src/screens/Modals.js`: **L34, L328, L402**. Targeted for Phase 2. |
| 5 | `LandingScreen.js` claims `"100% إجابات موثّقة بالشرح"` — explanation coverage unverified | **CONFIRMED FALSE** | Measured across all 42 question JSON files (**5.26 MB** raw JSON, **14,905** total questions): **40 textbook files (`14,768` Q) have `0` hints (`0.00%`)**. Only **137 curated verified MCQs** (`112` in `verified_secondary.json` + `25` in `prep1_arabic.json`) have non-empty `hint` (**`0.92%`** of all JSON questions). Claim appears at `LandingScreen.js` L25, L53, L165. Must be corrected in Phase 2. |
| 6 | No real streak system despite `SHOP_ITEMS` having `id: 'streak'` | **CONFIRMED** | `src/data/curriculum.js` contains `SHOP_ITEMS` entry `id: 'streak'`, while `HubScreen.js` displays a static/non-tracked streak counter. Targeted for Phase 2. |
| 7 | `theme.js` semantic colors all orange/amber; ~56% font sizes `<= 12px`; `#fff` on `#f97316` is ~2.8:1 | **CONFIRMED (EXACT NUMBERS)** | `src/theme.js` maps `blue`, `violet`, `gold`, `emerald` all to orange/amber (`#f59e0b`, `#ea580c`, `#f97316`). Typography audit across `App.js` + `src/screens/*.js`: **278** total `fontSize` declarations, **157 (56.5%) `<= 12px`**, **80 (28.8%) `< 12px`**. Contrast: `#ffffff` on `#f97316` = **2.80:1** (fails WCAG AA 4.5:1); `#ffffff` on `#c2410c` = **5.18:1** (passes). Targeted for Phase 3. |
| 8 | Cairo font loaded only on web via `<link>` tag; no `expo-font` | **CONFIRMED** | `App.js` injects Google Fonts `<link>` on `Platform.OS === 'web'` only; `expo-font` is not in `package.json`. Targeted for Phase 3. |
| 9 | No Open Graph tags (`public/` has only `favicon.png`); no loading skeletons | **CONFIRMED** | `public/` contains only `favicon.png`. No skeleton loaders exist. Targeted for Phase 2. |

### Correction to Brief's Question Bank Count
- The brief noted *"38 JSON files statically imported (~5.4 MB)"*.
- **Exact verified count:** **42 question JSON files** + `catalog.json` = **43 JSON files** total (**5.26 MB** raw on disk; **41** statically imported in `src/data/questionBank/index.js` + **2** statically imported in `src/data/curriculum.js`).
- **Baseline Web JS Bundle Size:** `dist/_expo/static/js/web/index-*.js` = **9.07 MB** uncompressed.

---

## 3. Secrets to Rotate (HUMAN ACTION REQUIRED)

Per security policy, `.env.local` was **never opened, read, logged, or committed**. Treat any secret that has ever existed in local files, terminal history, or Vercel/Expo configs as potentially exposed and rotate the following:

1. **Vercel OIDC / CLI Tokens** (any token stored in `.env.local` or local Vercel CLI session) — revoke/rotate in Vercel Account Settings → Tokens.
2. **Upstash Redis / Vercel KV REST Token (`UPSTASH_REDIS_REST_TOKEN` / `KV_REST_API_TOKEN`)** — rotate in Upstash Console / Vercel Storage and update Vercel Environment Variables.
3. **`SESSION_SECRET`** — generate a fresh 32+ byte cryptographically random secret (`openssl rand -hex 32`) and set it in Vercel Environment Variables (required before Phase 1 fail-closed enforcement).
4. **`OWNER_EMAILS`** — set in Vercel Environment Variables (comma-separated owner email(s), e.g., your verified owner email) before deploying Phase 0/1.
5. **Expo / EAS Access Token** (if used locally on this machine) — review/rotate in Expo Dashboard → Access Tokens.

---

## 4. Baseline Tooling Results

- **Unit/API Tests (`npm test`):** **6/6 passed** (`tests/baseline.api.test.js`, ~440 ms).
- **Lint (`npx expo lint`):** Configured with official SDK 58 `eslint@^9.0.0` + `eslint-config-expo@~58.0.4` (`eslint.config.js`). Baseline result: **23 pre-existing problems (9 errors, 14 warnings)** across `AdminRoomModals.js`, `ArenaScreen.js`, `HubScreen.js`, `Modals.js` (including `no-undef` for `SHOP_ITEMS` in unused `ShopModal`), and `StudyPlanModal.js`. Recorded as baseline without unrelated Phase 0 refactors.
- **Expo Doctor (`npx expo-doctor`):** **17/20 checks passed, 3 failed**:
  1. `app.json` schema: `androidNavigationBar` is not an allowed top-level property in SDK 58 schema.
  2. Missing peer dependency `expo-font` (required by `@expo/vector-icons` — scheduled for Phase 3).
  3. Minor SDK patch version mismatch: `expo` found `58.0.26`, expected `~58.1.1`.
- **Web Export (`npx expo export --platform web`):** Succeeded cleanly; baseline bundle **9.07 MB** (`dist/_expo/static/js/web/index-*.js`).
