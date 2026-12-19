---
name: shantat-secure-dev
description: Enforces security, cost protection, minor privacy, performance, and clean-architecture rules inherited from v1-hardened-base on every new feature, API route/action edit, Supabase migration, UI screen/component edit, bug fix, or code review in khaznat-altafawuq-app (including P0 Auth/OTP/AI-Cost, P1 Referrals/Guest Conversion, and P2 Plans/Paymob/Coupons).
---

# Shantat Al-Tafawuq — Secure & Clean Development Skill (`v1-hardened-base`)

This skill protects all security, performance, minor-privacy, and clean-architecture gains established in `v1-hardened-base` across every future change in `khaznat-altafawuq-app`.

## 1. When to Activate
Activate and strictly follow this skill on:
- Every new feature implementation (P0 Auth/OTP/AI-Cost, P1 Referrals/Guest Conversion, P2 Plans/Paymob/Coupons, and V2 features).
- Any edit to API routes/actions (`api/` or `api/_lib/`).
- Any new or modified Supabase SQL migration (`supabase/migrations/`).
- Any UI screen, modal, hook, or component edit (`App.js`, `src/`).
- Any bug fix, refactoring, or security/code audit in `khaznat-altafawuq-app`.

## 2. Pre-Flight Safety Protocol (Before Editing Any File)
- **Branch Isolation:** Never modify `main` directly for new features; always create a dedicated feature branch from `main` (e.g., `feature/auth-password-recovery`).
- **Zero Secret Exposure:** Never read/print secret values, tokens, or `.env.local` contents. Never stage or commit `.env.local` or `.dist-check/`.
- **Vercel Serverless Entrypoint Cap:** Keep top-level files under `api/` strictly at **3 files** (`api/sync.js`, `api/tutor.js`, `api/tts.js`). ALL new backend logic, handlers, and helpers MUST live inside underscore-prefixed modules under `api/_lib/`.

## 3. Mandatory Security Reuse & New-Feature Guardrails (Zero Regression)

### Reuse Existing Guards
- Every new API action MUST reuse:
  - `api/_lib/cors.js` — explicit origin allowlist (never re-introduce `Access-Control-Allow-Origin: *`).
  - `api/_lib/rateLimit.js` — Upstash Redis / Vercel KV atomic counters (`INCR` + `EXPIRE`), fail-closed in production (never introduce production `globalThis` rate-limit Maps).
  - `api/_lib/authGuard.js` — HMAC session verification, strict resource ownership checks (no IDOR), timing-safe admin verification (`crypto.timingSafeEqual`), and XP anti-cheat validation.
  - `api/_lib/cache.js` — shared Redis JSON cache with TTL and 256 KB max payload guard.
  - `api/_lib/piiScrubber.js` — redacts emails, Egyptian mobile numbers (Latin and Arabic-Indic digits), 14-digit national IDs, and `dev_*` device IDs before any public/cached write.

### P0 Auth / OTP / Password Recovery Guardrails
- **Change Password:** Require valid authenticated session, verify the current password, enforce `>= 8` characters + reject common passwords, and rotate `tokenVersion` to immediately invalidate all older sessions.
- **Forgot / Reset Password & Email Verification OTPs:**
  - Store OTPs **hashed** (never plaintext).
  - Expire OTPs in `<= 10` minutes and mark them **single-use** (invalidate immediately on consumption or max attempts).
  - Enforce strict Redis rate limits (`5` attempts / `15` minutes per identifier AND per IP).
  - **Zero Account Enumeration:** Never leak whether an email/phone exists in reset or verification responses (always return uniform Arabic messaging).

### P1 Referral & Guest Conversion Guardrails
- Enforce both `device_id` AND email/identifier self-referral blocks.
- Enforce Redis IP daily caps (max `2` qualified referrals per IP per `24h`).
- Make `referred_by` **single-assignment** (immutable once set).
- Grant referral rewards **only after qualification** (verified email + `10` real Arena questions completed, OR confirmed payment).

### P2 Monetization / Plans / Paymob / Coupons Guardrails
- Verify all Paymob webhooks with HMAC signature comparison using `crypto.timingSafeEqual`.
- Enforce **idempotent transaction keys** in `payments` / `subscriptions` so duplicate webhooks cannot double-credit or double-extend plans.
- Enforce daily AI/TTS fair-use caps in Redis (never offer or implement literally "unlimited" AI/TTS calls).
- Block stacking referral discounts with coupon codes.

### Supabase & Minor Privacy
- Never grant public/anon `SELECT` on sensitive, student, payment, OTP, or cached tutor tables (`007_harden_tutor_public_access.sql`).
- Scrub student PII with `api/_lib/piiScrubber.js` before caching Q&A rows or setting `publish_to_forum = true`.
- Never return raw stack traces, SQL errors, or secret configuration details to clients.

## 4. Clean Code & Performance Discipline
- **Stack Truth:** Plain JavaScript (`.js`) only — NO TypeScript, NO `.ts`/`.tsx`, NO `tsc`, NO `expo-router`.
- **Modularity & Size Cap:** Keep every new/refactored module under **300–400 lines**. Never inflate `App.js`, `src/screens/HubScreen.js`, or `src/screens/TutorModal.js`; extract focused sub-components, custom hooks (`src/hooks/`), and style modules (`src/styles/`).
- **Feature Flags & Lazy Loading:** Respect `src/config/featureFlags.js` (keep disabled V2 stages out of V1 static client imports) and follow `src/services/questionBankLoader.js` patterns for large datasets.
- **Render & Resource Hygiene:** Memoize heavy components (`React.memo`), isolate high-frequency state, and clean up all timers, listeners, and audio instances on unmount.

## 5. Mandatory Definition of Done (Verification Gate)
Before completing any task or merging any feature branch:
1. Add or update automated tests under `tests/` covering every new security rule, API endpoint, or business flow.
2. Run `npm test` — **100% pass** (zero regressions across all 71+ tests).
3. Run `npx eslint .` — **exit code 0, 0 errors** (and zero new warnings introduced).
4. If any client bundle imports changed, explicitly remind the user to run `npx expo export --platform web --output-dir .dist-check` locally before merging (and delete `.dist-check` afterward).
5. **Never run `git push` automatically.** Report clearly:
   - Active branch name
   - Created/modified files with line counts
   - Security guardrail confirmation checklist
   - Exact `npm test` and `npx eslint .` results
