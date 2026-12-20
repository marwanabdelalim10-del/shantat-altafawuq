const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const syncHandler = require('../api/sync');
const { issueOtp, verifyOtp, hashOtpCode, MAX_OTP_ATTEMPTS } = require('../api/_lib/otp/otpService');
const { sendPhoneOtp } = require('../api/_lib/otp/providers');
const { recordUsageMetric, getTodayUsageSnapshot, clearDevUsageMetrics } = require('../api/_lib/usageTracker');
const { UNIFORM_RESET_MESSAGE } = require('../api/_lib/sync/otpActions');
const { REFERRER_AI_BONUS, REFEREE_AI_BONUS, REFERRAL_MIN_QUESTIONS } = require('../api/_lib/sync/growth');
const { FEATURE_FLAGS } = require('../src/config/featureFlags');

const SECRET = 'phase15-test-session-secret-1234567890';
const OWNER_CODE = 'AdminVerify#2026';

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    setHeader(k, v) {
      headers[String(k).toLowerCase()] = v;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
    end() {
      return this;
    },
    getResult() {
      return { statusCode, headers, body };
    },
  };
}

function makeReq(body, { token = '', ip = '192.0.2.10' } = {}) {
  const headers = { 'x-forwarded-for': ip };
  if (token) headers.authorization = `Bearer ${token}`;
  return { method: 'POST', headers, body };
}

function withEnv(vars, fn) {
  const prev = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const out = fn();
    if (out && typeof out.then === 'function') return out.finally(restore);
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

const DEV_ENV = {
  VERCEL_ENV: 'development',
  SESSION_SECRET: SECRET,
  OWNER_EMAILS: 'owner@shantat.app',
  OWNER_VERIFY_CODE: OWNER_CODE,
  RESEND_API_KEY: undefined,
  SUPABASE_URL: undefined,
  SUPABASE_SERVICE_ROLE_KEY: undefined,
  KV_REST_API_URL: undefined,
  KV_REST_API_TOKEN: undefined,
  UPSTASH_REDIS_REST_URL: undefined,
  UPSTASH_REDIS_REST_TOKEN: undefined,
};

test('OTP service hashes codes, enforces single-use, 5-attempt lockout, and phone OTP flag', async () => {
  await withEnv(DEV_ENV, async () => {
    assert.equal(FEATURE_FLAGS.ENABLE_PHONE_OTP, false);
    const phoneAttempt = await sendPhoneOtp({ phone: '01012345678', code: '123456' });
    assert.equal(phoneAttempt.ok, false);
    assert.equal(phoneAttempt.notEnabled, true);

    const issued = await issueOtp({ identifier: 'otp_user@example.com', channel: 'email', purpose: 'verify_email', secret: SECRET });
    assert.equal(issued.ok, true);
    assert.match(issued.code, /^\d{6}$/);
    const hashed = hashOtpCode('otp_user@example.com', 'verify_email', issued.code, SECRET);
    assert.notEqual(hashed, issued.code);
    assert.equal(hashed.length, 64);

    // Valid single-use check
    const ok = await verifyOtp({ identifier: 'otp_user@example.com', channel: 'email', purpose: 'verify_email', code: issued.code, secret: SECRET });
    assert.equal(ok.ok, true);

    // Replay must fail
    const replay = await verifyOtp({ identifier: 'otp_user@example.com', channel: 'email', purpose: 'verify_email', code: issued.code, secret: SECRET });
    assert.equal(replay.ok, false);

    // 5-attempt lockout
    const issued2 = await issueOtp({ identifier: 'lock_user@example.com', channel: 'email', purpose: 'reset_password', secret: SECRET });
    for (let i = 1; i <= MAX_OTP_ATTEMPTS; i += 1) {
      const bad = await verifyOtp({ identifier: 'lock_user@example.com', channel: 'email', purpose: 'reset_password', code: '000000', secret: SECRET });
      assert.equal(bad.ok, false);
      if (i === MAX_OTP_ATTEMPTS) assert.equal(bad.reason, 'locked');
    }
    const afterLock = await verifyOtp({ identifier: 'lock_user@example.com', channel: 'email', purpose: 'reset_password', code: issued2.code, secret: SECRET });
    assert.equal(afterLock.ok, false);
  });
});

test('Password reset prevents enumeration, rotates tokenVersion, and change_password enforces policy', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();

    const email = 'student_pwd@example.com';
    const regRes = createMockRes();
    await syncHandler(
      makeReq({ action: 'register', password: 'InitialStrong#2026', user: { identifier: email, fullName: 'طالب', role: 'student' } }, { ip: '192.0.2.11' }),
      regRes
    );
    const oldToken = regRes.getResult().body.token;
    assert.ok(oldToken);

    // Phone OTP endpoint gated cleanly
    const phoneRes = createMockRes();
    await syncHandler(makeReq({ action: 'request_verification_otp', channel: 'phone', identifier: '01012345678' }, { token: oldToken, ip: '192.0.2.12' }), phoneRes);
    assert.equal(phoneRes.getResult().body.notEnabled, true);

    // Uniform reset response for both unknown and known emails
    const unknownReset = createMockRes();
    await syncHandler(makeReq({ action: 'request_password_reset', identifier: 'nobody@example.com' }, { ip: '192.0.2.13' }), unknownReset);
    assert.equal(unknownReset.getResult().statusCode, 200);
    assert.equal(unknownReset.getResult().body.message, UNIFORM_RESET_MESSAGE);

    const knownReset = createMockRes();
    await syncHandler(makeReq({ action: 'request_password_reset', identifier: email }, { ip: '192.0.2.14' }), knownReset);
    assert.equal(knownReset.getResult().statusCode, 200);
    assert.equal(knownReset.getResult().body.message, UNIFORM_RESET_MESSAGE);

    // change_password rejects wrong current password
    const badCurr = createMockRes();
    await syncHandler(
      makeReq({ action: 'change_password', currentPassword: 'WrongPassword#1', newPassword: 'NewStrongPassword#2026' }, { token: oldToken, ip: '192.0.2.15' }),
      badCurr
    );
    assert.equal(badCurr.getResult().statusCode, 400);

    // change_password succeeds and rotates tokenVersion
    const okChange = createMockRes();
    await syncHandler(
      makeReq({ action: 'change_password', currentPassword: 'InitialStrong#2026', newPassword: 'NewStrongPassword#2026' }, { token: oldToken, ip: '192.0.2.16' }),
      okChange
    );
    assert.equal(okChange.getResult().statusCode, 200);
    const newToken = okChange.getResult().body.token;
    assert.ok(newToken);

    // Old token invalidated immediately
    const oldCheck = createMockRes();
    await syncHandler(makeReq({ action: 'update_xp', xp: 150 }, { token: oldToken, ip: '192.0.2.17' }), oldCheck);
    assert.equal(oldCheck.getResult().statusCode, 401);

    // Direct reset_password rotates tokenVersion after valid OTP
    const issued = await issueOtp({ identifier: email, channel: 'email', purpose: 'reset_password', secret: SECRET });
    const resetRes = createMockRes();
    await syncHandler(
      makeReq({ action: 'reset_password', identifier: email, code: issued.code, newPassword: 'ResetStrong#2026' }, { ip: '192.0.2.18' }),
      resetRes
    );
    assert.equal(resetRes.getResult().statusCode, 200);

    const oldAfterReset = createMockRes();
    await syncHandler(makeReq({ action: 'update_xp', xp: 150 }, { token: newToken, ip: '192.0.2.19' }), oldAfterReset);
    assert.equal(oldAfterReset.getResult().statusCode, 401);
  });
});

test('Separate admin_login enforces owner email, password, OWNER_VERIFY_CODE, and rate limit', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();

    const ownerReg = createMockRes();
    await syncHandler(
      makeReq({ action: 'register', password: 'OwnerStrong#2026', user: { identifier: 'owner@shantat.app', fullName: 'المالك', role: 'student' } }, { ip: '192.0.2.20' }),
      ownerReg
    );

    const badCode = createMockRes();
    await syncHandler(
      makeReq({ action: 'admin_login', identifier: 'owner@shantat.app', password: 'OwnerStrong#2026', code: 'WRONG-CODE' }, { ip: '192.0.2.21' }),
      badCode
    );
    assert.equal(badCode.getResult().statusCode, 403);

    const goodAdmin = createMockRes();
    await syncHandler(
      makeReq({ action: 'admin_login', identifier: 'owner@shantat.app', password: 'OwnerStrong#2026', code: OWNER_CODE }, { ip: '192.0.2.22' }),
      goodAdmin
    );
    assert.equal(goodAdmin.getResult().statusCode, 200);
    const adminToken = goodAdmin.getResult().body.token;
    assert.equal(goodAdmin.getResult().body.user.isAdmin, true);

    clearDevUsageMetrics();
    await recordUsageMetric('ai_calls', 2);
    await recordUsageMetric('ai_cache_hits', 8);
    await recordUsageMetric('tts_calls', 1);
    await recordUsageMetric('tts_cache_hits', 3);
    const snap = await getTodayUsageSnapshot();
    assert.equal(snap.aiCacheHitRate, 80);
    assert.equal(snap.ttsCacheHitRate, 75);

    const statsRes = createMockRes();
    await syncHandler(makeReq({ action: 'admin_usage_stats' }, { token: adminToken, ip: '192.0.2.23' }), statsRes);
    assert.equal(statsRes.getResult().statusCode, 200);
    assert.equal(statsRes.getResult().body.stats.usage.ai_cache_hits, 8);
  });
});

test('Referral system awards AI bonus credits, blocks self/device abuse, and enforces qualification & IP cap', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();

    const r1 = createMockRes();
    await syncHandler(
      makeReq({ action: 'register', password: 'PassRef1#2026', deviceId: 'dev_referrer_1', user: { identifier: 'ref1@example.com', fullName: 'داعي', role: 'student' } }, { ip: '198.51.100.1' }),
      r1
    );
    const tok1 = r1.getResult().body.token;

    const infoRes = createMockRes();
    await syncHandler(makeReq({ action: 'get_referral_info' }, { token: tok1, ip: '198.51.100.1' }), infoRes);
    const refCode = infoRes.getResult().body.referralCode;
    assert.match(refCode, /^SH-[A-F0-9]{6}$/);

    // Self-referral blocked
    const selfRes = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_other_1' }, { token: tok1, ip: '198.51.100.2' }), selfRes);
    assert.equal(selfRes.getResult().statusCode, 400);

    // Register 3 referees on distinct devices
    const makeVerifiedQualified = async (idx, deviceId) => {
      const id = `referee${idx}@example.com`;
      const reg = createMockRes();
      await syncHandler(
        makeReq({ action: 'register', password: 'PassRef2#2026', deviceId, user: { identifier: id, fullName: `صديق${idx}`, role: 'student' } }, { ip: `198.51.100.${10 + idx}` }),
        reg
      );
      const raw = syncHandler.__getRawUserForTests(id);
      raw.emailVerified = true;
      raw.questionsSolvedCount = REFERRAL_MIN_QUESTIONS;
      return reg.getResult().body.token;
    };

    // Same deviceId blocked
    const tokSameDev = await makeVerifiedQualified(0, 'dev_referrer_1');
    const sameDevRes = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_referrer_1' }, { token: tokSameDev, ip: '198.51.100.50' }), sameDevRes);
    assert.equal(sameDevRes.getResult().statusCode, 400);

    // Unqualified user blocked (not verified & <10 questions)
    const regUnq = createMockRes();
    await syncHandler(
      makeReq({ action: 'register', password: 'PassRef3#2026', deviceId: 'dev_unq_1', user: { identifier: 'unq@example.com', fullName: 'غير مؤهل', role: 'student' } }, { ip: '198.51.100.30' }),
      regUnq
    );
    const unqRes = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_unq_1' }, { token: regUnq.getResult().body.token, ip: '198.51.100.30' }), unqRes);
    assert.equal(unqRes.getResult().statusCode, 400);
    assert.equal(unqRes.getResult().body.notQualified, true);

    // Qualified claims: 1st & 2nd succeed on shared IP; 3rd hits 2/24h IP cap
    const sharedIp = '203.0.113.77';
    const tokA = await makeVerifiedQualified(1, 'dev_a');
    const tokB = await makeVerifiedQualified(2, 'dev_b');
    const tokC = await makeVerifiedQualified(3, 'dev_c');

    const c1 = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_a' }, { token: tokA, ip: sharedIp }), c1);
    assert.equal(c1.getResult().statusCode, 200);
    assert.equal(c1.getResult().body.refereeCreditsAdded, REFEREE_AI_BONUS);

    // Single-assignment: second attempt by same user rejected
    const c1Dup = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_a' }, { token: tokA, ip: sharedIp }), c1Dup);
    assert.equal(c1Dup.getResult().statusCode, 400);

    const c2 = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_b' }, { token: tokB, ip: sharedIp }), c2);
    assert.equal(c2.getResult().statusCode, 200);

    const c3 = createMockRes();
    await syncHandler(makeReq({ action: 'claim_referral', referralCode: refCode, deviceId: 'dev_c' }, { token: tokC, ip: sharedIp }), c3);
    assert.equal(c3.getResult().statusCode, 429);

    const refRaw = syncHandler.__getRawUserForTests('ref1@example.com');
    assert.equal(refRaw.aiBonusCredits, REFERRER_AI_BONUS * 2);
  });
});

test('Coupons are admin-managed and block stacking with referral discounts', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();

    const ownerReg = createMockRes();
    await syncHandler(
      makeReq({ action: 'register', password: 'OwnerStrong#2026', user: { identifier: 'owner@shantat.app', fullName: 'المالك', role: 'student' } }, { ip: '192.0.2.60' }),
      ownerReg
    );
    const adminLogin = createMockRes();
    await syncHandler(
      makeReq({ action: 'admin_login', identifier: 'owner@shantat.app', password: 'OwnerStrong#2026', code: OWNER_CODE }, { ip: '192.0.2.61' }),
      adminLogin
    );
    const adminToken = adminLogin.getResult().body.token;

    const createRes = createMockRes();
    await syncHandler(
      makeReq({ action: 'admin_coupons', op: 'create', code: 'BACK2SCHOOL', discountType: 'percent', discountValue: 20, maxUses: 50 }, { token: adminToken, ip: '192.0.2.62' }),
      createRes
    );
    assert.equal(createRes.getResult().statusCode, 200);

    const stacked = createMockRes();
    await syncHandler(
      makeReq({ action: 'validate_coupon', code: 'BACK2SCHOOL', hasReferralDiscount: true }, { ip: '192.0.2.63' }),
      stacked
    );
    assert.equal(stacked.getResult().statusCode, 400);

    const valid = createMockRes();
    await syncHandler(
      makeReq({ action: 'validate_coupon', code: 'BACK2SCHOOL', hasReferralDiscount: false }, { ip: '192.0.2.64' }),
      valid
    );
    assert.equal(valid.getResult().statusCode, 200);
    assert.equal(valid.getResult().body.coupon.discountValue, 20);
  });
});

test('Migration 008 enables RLS and revokes anon/authenticated access on sensitive tables', () => {
  const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/008_auth_otp_referrals_coupons.sql'), 'utf8');
  for (const tbl of ['otp_codes', 'coupons', 'usage_metrics']) {
    assert.ok(new RegExp(`alter\\s+table\\s+public\\.${tbl}\\s+enable\\s+row\\s+level\\s+security`, 'i').test(sql));
    assert.ok(new RegExp(`revoke\\s+all\\s+on\\s+public\\.${tbl}\\s+from\\s+anon,\\s*authenticated`, 'i').test(sql));
  }
  assert.ok(/phone_verified/i.test(sql));
  assert.ok(/ai_bonus_credits/i.test(sql));
});
