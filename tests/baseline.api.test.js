const test = require('node:test');
const assert = require('node:assert/strict');

// Inject test-only owner email via env (never hardcoded in production code)
process.env.OWNER_EMAILS = 'owner-test@example.com';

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

test('health endpoint returns ok', async () => {
  const res = mockRes();
  await handler({ method: 'POST', headers: {}, body: { action: 'health' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
});

test('register sanitizes isAdmin/xp and strips passwordHash', async () => {
  const res = mockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: {
        action: 'register',
        password: 'pass1234',
        user: {
          name: 'طالب اختبار',
          identifier: '01099887766',
          isAdmin: true,
          xp: 999999,
          grade: '3sec',
        },
      },
    },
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
  await handler({ method: 'POST', headers: {}, body: { action: 'analytics' } }, unauthRes);
  assert.equal(unauthRes.statusCode, 403);
  assert.equal(unauthRes.body.ok, false);

  const loginRes = mockRes();
  await handler(
    { method: 'POST', headers: {}, body: { action: 'login', identifier: '01099887766', password: 'pass1234' } },
    loginRes
  );
  const studentRes = mockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${loginRes.body.token}` },
      body: { action: 'analytics' },
    },
    studentRes
  );
  assert.equal(studentRes.statusCode, 403);
  assert.equal(studentRes.body.ok, false);
});

test('owner email from OWNER_EMAILS env gets admin access to analytics', async () => {
  const regRes = mockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: {
        action: 'register',
        password: 'owner-pass-1',
        user: {
          name: 'مالك اختبار',
          identifier: 'owner-test@example.com',
          role: 'teacher',
          grade: '3sec',
        },
      },
    },
    regRes
  );
  assert.equal(regRes.body.user.isAdmin, true);

  const statsRes = mockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${regRes.body.token}` },
      body: { action: 'analytics' },
    },
    statsRes
  );
  assert.equal(statsRes.statusCode, 200);
  assert.equal(statsRes.body.ok, true);
  assert.ok(statsRes.body.stats.registeredCount >= 2);
});

test('get_friends leaderboard never leaks identifier (PII)', async () => {
  const loginRes = mockRes();
  await handler(
    { method: 'POST', headers: {}, body: { action: 'login', identifier: '01099887766', password: 'pass1234' } },
    loginRes
  );
  const res = mockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${loginRes.body.token}` },
      body: { action: 'get_friends', grade: '3sec' },
    },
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
    {
      method: 'POST',
      headers: {},
      body: {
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
      },
    },
    createRes
  );
  assert.equal(createRes.body.ok, true);

  const wrongGradeRes = mockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: {
        action: 'join_room',
        code: 'EG-1234',
        userGrade: '1prep',
        player: { id: 'p2', name: 'طالب إعدادي' },
      },
    },
    wrongGradeRes
  );
  assert.ok(wrongGradeRes.body.roomError);
});
