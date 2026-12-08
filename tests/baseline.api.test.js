const test = require('node:test');
const assert = require('node:assert/strict');

// Inject test-only env vars (never hardcoded in production code)
process.env.OWNER_EMAILS = 'owner-test@example.com';
process.env.SESSION_SECRET = 'test-session-secret-at-least-32-chars-long-001';
process.env.OWNER_VERIFY_CODE = 'verify-owner-code-2026';

const handler = require('../api/sync.js');

function mockRes() {
  const res = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k, v) => {
    res.headers[k] = v;
  };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.body = data;
    return res;
  };
  res.end = () => res;
  return res;
}

function makeReq(body, { token, ip = '10.0.0.1' } = {}) {
  const headers = { 'x-forwarded-for': ip };
  if (token) headers.authorization = `Bearer ${token}`;
  return { method: 'POST', headers, body };
}

test('health endpoint returns ok and reports sessionSecretConfigured', async () => {
  const res = mockRes();
  await handler(makeReq({ action: 'health' }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.sessionSecretConfigured, true);
});

test('register sanitizes isAdmin/xp and strips passwordHash', async () => {
  handler.__resetMemoryForTests();
  const res = mockRes();
  await handler(
    makeReq({
      action: 'register',
      password: 'Str0ng!Pass99',
      user: {
        name: 'طالب اختبار',
        identifier: '01099887766',
        isAdmin: true,
        xp: 999999,
        grade: '3sec',
      },
    }),
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.user.isAdmin, false);
  assert.equal(res.body.user.xp, 100);
  assert.equal('passwordHash' in res.body.user, false);
  assert.ok(res.body.token);
});

test('analytics blocks unauthenticated and non-owner tokens with 403', async () => {
  const unauthRes = mockRes();
  await handler(makeReq({ action: 'analytics' }), unauthRes);
  assert.equal(unauthRes.statusCode, 403);
  assert.equal(unauthRes.body.ok, false);

  const loginRes = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01099887766', password: 'Str0ng!Pass99' }, { ip: '10.0.0.2' }),
    loginRes
  );
  const studentRes = mockRes();
  await handler(makeReq({ action: 'analytics' }, { token: loginRes.body.token }), studentRes);
  assert.equal(studentRes.statusCode, 403);
  assert.equal(studentRes.body.ok, false);
});

test('owner email gets admin access ONLY after verification', async () => {
  const regRes = mockRes();
  await handler(
    makeReq(
      {
        action: 'register',
        password: 'Owner!Strong99',
        user: {
          name: 'مالك اختبار',
          identifier: 'owner-test@example.com',
          role: 'teacher',
          grade: '3sec',
        },
      },
      { ip: '10.0.0.3' }
    ),
    regRes
  );
  assert.equal(regRes.body.user.isAdmin, false);
  assert.equal(regRes.body.user.emailVerified, false);

  const verifyRes = mockRes();
  await handler(
    makeReq({ action: 'verify_owner', code: 'verify-owner-code-2026' }, { token: regRes.body.token, ip: '10.0.0.3' }),
    verifyRes
  );
  assert.equal(verifyRes.statusCode, 200);
  assert.equal(verifyRes.body.user.isAdmin, true);
  assert.equal(verifyRes.body.user.emailVerified, true);

  const statsRes = mockRes();
  await handler(makeReq({ action: 'analytics' }, { token: verifyRes.body.token }), statsRes);
  assert.equal(statsRes.statusCode, 200);
  assert.equal(statsRes.body.ok, true);
  assert.ok(statsRes.body.stats.registeredCount >= 2);
});

test('get_friends leaderboard never leaks identifier (PII)', async () => {
  const loginRes = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01099887766', password: 'Str0ng!Pass99' }, { ip: '10.0.0.4' }),
    loginRes
  );
  const res = mockRes();
  await handler(
    makeReq({ action: 'get_friends', grade: '3sec' }, { token: loginRes.body.token }),
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.ok(Array.isArray(res.body.gradeLeaders));
  for (const leader of res.body.gradeLeaders) {
    assert.equal('identifier' in leader, false);
    assert.equal('passwordHash' in leader, false);
  }
});

test('private room create and join enforces grade isolation', async () => {
  const createRes = mockRes();
  await handler(
    makeReq({
      action: 'create_room',
      room: {
        code: 'EG-1234',
        hostId: 'h1',
        hostName: 'أحمد',
        grade: '3sec',
        subject: 'physics',
        subjName: 'الفيزياء',
        players: [{ id: 'h1', name: 'أحمد', isHost: true }],
      },
    }),
    createRes
  );
  assert.equal(createRes.body.ok, true);

  const wrongGradeRes = mockRes();
  await handler(
    makeReq({
      action: 'join_room',
      code: 'EG-1234',
      userGrade: '1prep',
      player: { id: 'p2', name: 'طالب إعدادي' },
    }),
    wrongGradeRes
  );
  assert.ok(wrongGradeRes.body.roomError);
});
