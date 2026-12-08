# Phase 10 — Hardening, Security & Release Sign-Off Checklist (شنطة التفوق)

**Date:** 2026-12-08  
**Branch:** `phase-10-hardening-release` → `master`

---

## 1. Automated Verification Summary
- **Unit & Integration Test Suite (`npm test`):** **48/48 passed** (Phases 0–9: API security, fail-closed secret, verified admin, rate limiting, legacy scrypt upgrade, streak engine, WCAG AA contrast, `>= 12px` typography floor, formula LTR isolation, PWA/navigation, Supabase RLS & deletion, Teacher Studio CSV & isolation, Community Forum PII/ad moderation, Games Engine 8a/8b, Spaced Repetition & PII-free Analytics).
- **ESLint on all Phase 0–10 new/hardened modules:** **0 errors, 0 warnings**.
- **Expo Doctor (`npx expo-doctor`):** Improved from `17/20` (Phase 0 baseline) → **`19/20`** (`expo-font` installed + invalid `androidNavigationBar` schema field removed; only optional minor patch `expo` `58.0.26` vs `~58.1.1` remains).
- **Performance Budget (`npm run build:web`):**
  - Initial JS bundle reduced from **9.5 MB → 1.4 MB (-85.3%)**.
  - 42 per-subject lazy-loaded async chunks (`32 KB – 526 KB`).
  - Cairo font (`500/600/700/800`) bundled natively via `expo-font`.
  - PWA (`manifest.json` + `sw.js`), Open Graph, Twitter Card, `/privacy.html`, `/delete-account.html` exported cleanly to `dist/`.

---

## 2. Security & Minors' Privacy Review (Egyptian Law 151/2020)
- [x] `SESSION_SECRET` fails closed (`503`) if missing or `< 16` chars — zero fallback secret.
- [x] `OWNER_EMAILS` externalized to Vercel Environment Variables; admin access requires **verified** owner account (`emailVerified === true`).
- [x] Rate limiting (`5 attempts / 15 min` per identifier and per IP) on `login`, `register`, `verify_owner`.
- [x] Uniform login error (`بيانات الدخول غير صحيحة.`) + timing equalization.
- [x] Password policy (`>= 8` chars + common blocklist) on new registrations; legacy users still log in with lazy `scrypt` upgrade.
- [x] Native auth token stored in OS Keychain/Keystore via `expo-secure-store`.
- [x] `logout_all` (`tokenVersion` invalidation) and end-to-end `delete_account` implemented & tested.
- [x] **Zero parent phone numbers stored**, zero ads, zero data selling, zero teacher-student DMs.
- [x] Public surfaces show ONLY `nickname`, `avatar`, `grade` (+ optional `gov`).
- [x] All risky/upcoming features (`COMMUNITY_FORUM`, `PUBLIC_TEACHER_PAGE`, `AI_QUESTION_HELPER`) gated OFF by default in `src/config/featureFlags.js`.

---

## 3. Google Play Release Checklist
1. **Privacy Policy URL:** `https://shantat-altafawuq.vercel.app/privacy.html` *(draft ready — review legally before submission)*.
2. **Public Account Deletion URL:** `https://shantat-altafawuq.vercel.app/delete-account.html` + in-app deletion (`أنا → تعديل الملف الشخصي → حذف الحساب نهائيًا`).
3. **Data Safety Form:** Declare email/nickname/app activity only; encrypted in transit (HTTPS); user can request/execute deletion; no data sold or shared with advertisers.
4. **Production Android Bundle (AAB):** `npx eas-cli@latest build -p android --profile production` (configured in `eas.json`).
5. **Closed Testing (Google Play Personal Account):** 12+ testers for 14 consecutive days → submit to Production.

---

## 4. Staged Rollout, Backups & Rollback Plan
- **Staged Rollout:** Deploy Web on Vercel (`vercel deploy --prod`) → verify `/api/sync?action=health` (`sessionSecretConfigured: true`) → roll out Android APK/AAB to 10% internal testers → 50% → 100%.
- **Backups:** Once Supabase project is attached (`supabase/migrations/001_initial_schema.sql`), enable Supabase automated daily Postgres backups + keep Upstash Redis for ephemeral presence/rooms only.
- **Rollback:**
  - Web: instant 1-click rollback to previous deployment in Vercel Dashboard (`vercel rollback`).
  - Git: `git revert <commit>` or `git checkout <previous-tag>`.
  - Feature Flags: toggle any feature OFF immediately in `src/config/featureFlags.js`.
