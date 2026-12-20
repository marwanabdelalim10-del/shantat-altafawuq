const test = require('node:test');
const assert = require('node:assert/strict');

const syncHandler = require('../api/sync');

const SECRET = 'phase16-admin-pro-session-secret-123456';
const OWNER_CODE = 'OwnerProVerify#2026';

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

function makeReq(body, { token = '', ip = '192.0.2.80' } = {}) {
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
  SUPABASE_URL: undefined,
  SUPABASE_SERVICE_ROLE_KEY: undefined,
  KV_REST_API_URL: undefined,
  KV_REST_API_TOKEN: undefined,
  UPSTASH_REDIS_REST_URL: undefined,
  UPSTASH_REDIS_REST_TOKEN: undefined,
};

async function setupAdminAndStudent() {
  const ownerReg = createMockRes();
  await syncHandler(
    makeReq(
      { action: 'register', password: 'OwnerStrong#2026', user: { identifier: 'owner@shantat.app', fullName: 'المالك', role: 'student' } },
      { ip: '192.0.2.81' }
    ),
    ownerReg
  );
  const adminLogin = createMockRes();
  await syncHandler(
    makeReq(
      { action: 'admin_login', identifier: 'owner@shantat.app', password: 'OwnerStrong#2026', code: OWNER_CODE },
      { ip: '192.0.2.82' }
    ),
    adminLogin
  );
  const studentReg = createMockRes();
  await syncHandler(
    makeReq(
      {
        action: 'register',
        password: 'StudentInit#2026',
        deviceId: 'dev_secret_student_1',
        user: { identifier: 'sara@example.com', fullName: 'سارة أحمد', grade: '3sec', gov: 'الإسكندرية', role: 'student' },
      },
      { ip: '192.0.2.83' }
    ),
    studentReg
  );
  return {
    adminToken: adminLogin.getResult().body.token,
    studentToken: studentReg.getResult().body.token,
  };
}

test('All Admin CRM endpoints block unauthenticated and non-admin requests with 403', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();
    const { studentToken } = await setupAdminAndStudent();

    const adminActions = [
      { action: 'admin_list_students' },
      { action: 'admin_get_student', identifier: 'sara@example.com' },
      { action: 'admin_update_student', identifier: 'sara@example.com', planTier: 'yearly' },
      { action: 'admin_reset_student_password', identifier: 'sara@example.com', newPassword: 'HackedPassword#99' },
      { action: 'admin_revoke_student_sessions', identifier: 'sara@example.com' },
    ];

    for (const payload of adminActions) {
      const noAuth = createMockRes();
      await syncHandler(makeReq(payload), noAuth);
      assert.equal(noAuth.getResult().statusCode, 403, `${payload.action} must reject unauthenticated`);

      const studentAuth = createMockRes();
      await syncHandler(makeReq(payload, { token: studentToken }), studentAuth);
      assert.equal(studentAuth.getResult().statusCode, 403, `${payload.action} must reject student`);
    }
  });
});

test('Admin can list/filter students, inspect sanitized profile, update subscription/credits, and see updated stats', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();
    const { adminToken } = await setupAdminAndStudent();

    const listRes = createMockRes();
    await syncHandler(makeReq({ action: 'admin_list_students', search: 'سارة' }, { token: adminToken }), listRes);
    assert.equal(listRes.getResult().statusCode, 200);
    assert.equal(listRes.getResult().body.total, 1);
    const listed = listRes.getResult().body.students[0];
    assert.equal(listed.passwordHash, undefined);
    assert.equal(listed.deviceIds, undefined);

    const profileRes = createMockRes();
    await syncHandler(makeReq({ action: 'admin_get_student', identifier: 'sara@example.com' }, { token: adminToken }), profileRes);
    assert.equal(profileRes.getResult().statusCode, 200);
    assert.equal(profileRes.getResult().body.student.identifier, 'sara@example.com');
    assert.equal(profileRes.getResult().body.student.passwordHash, undefined);

    const expiresIn5Days = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const updateRes = createMockRes();
    await syncHandler(
      makeReq(
        { action: 'admin_update_student', identifier: 'sara@example.com', planTier: 'monthly', planExpiresAt: expiresIn5Days, addAiBonusCredits: 15 },
        { token: adminToken }
      ),
      updateRes
    );
    assert.equal(updateRes.getResult().statusCode, 200);
    assert.equal(updateRes.getResult().body.student.planTier, 'monthly');
    assert.equal(updateRes.getResult().body.student.aiBonusCredits, 15);

    const statsRes = createMockRes();
    await syncHandler(makeReq({ action: 'admin_usage_stats' }, { token: adminToken }), statsRes);
    assert.equal(statsRes.getResult().statusCode, 200);
    const stats = statsRes.getResult().body.stats;
    assert.equal(stats.plans.monthly, 1);
    assert.equal(stats.estimatedRevenueEgp, 99);
    assert.equal(stats.expiringSoonCount, 1);
    assert.ok(stats.auditLog.length >= 1);
  });
});

test('Admin can reset student password and revoke sessions safely (invalidating old tokens)', async () => {
  await withEnv(DEV_ENV, async () => {
    syncHandler.__resetMemoryForTests();
    const { adminToken, studentToken } = await setupAdminAndStudent();

    // Weak password rejected
    const weakRes = createMockRes();
    await syncHandler(
      makeReq({ action: 'admin_reset_student_password', identifier: 'sara@example.com', newPassword: '123' }, { token: adminToken }),
      weakRes
    );
    assert.equal(weakRes.getResult().statusCode, 400);

    // Strong password succeeds and invalidates old student token
    const okReset = createMockRes();
    await syncHandler(
      makeReq({ action: 'admin_reset_student_password', identifier: 'sara@example.com', newPassword: 'NewStudentPass#2027' }, { token: adminToken }),
      okReset
    );
    assert.equal(okReset.getResult().statusCode, 200);

    const oldTokCheck = createMockRes();
    await syncHandler(makeReq({ action: 'update_xp', xp: 150 }, { token: studentToken }), oldTokCheck);
    assert.equal(oldTokCheck.getResult().statusCode, 401);

    // Student can log in with the new password
    const loginNew = createMockRes();
    await syncHandler(
      makeReq({ action: 'login', identifier: 'sara@example.com', password: 'NewStudentPass#2027' }, { ip: '192.0.2.90' }),
      loginNew
    );
    assert.equal(loginNew.getResult().statusCode, 200);
    const freshToken = loginNew.getResult().body.token;
    assert.ok(freshToken);

    // Emergency revoke invalidates fresh token immediately
    const revokeRes = createMockRes();
    await syncHandler(makeReq({ action: 'admin_revoke_student_sessions', identifier: 'sara@example.com' }, { token: adminToken }), revokeRes);
    assert.equal(revokeRes.getResult().statusCode, 200);

    const revokedCheck = createMockRes();
    await syncHandler(makeReq({ action: 'update_xp', xp: 150 }, { token: freshToken }), revokedCheck);
    assert.equal(revokedCheck.getResult().statusCode, 401);
  });
});
