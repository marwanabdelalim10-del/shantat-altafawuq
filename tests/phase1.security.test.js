const test = require('node:test');
const assert = require('node:assert/strict');
const { Buffer } = require('buffer');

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

function makeReq(body, { token, ip = '192.168.1.10' } = {}) {
  const headers = { 'x-forwarded-for': ip };
  if (token) headers.authorization = `Bearer ${token}`;
  return { method: 'POST', headers, body };
}

test('Rule 1: fail closed (503) when SESSION_SECRET is missing or too short', async () => {
  handler.__resetMemoryForTests();
  const prevSecret = process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;

  try {
    const healthRes = mockRes();
    await handler(makeReq({ action: 'health' }), healthRes);
    assert.equal(healthRes.statusCode, 200);
    assert.equal(healthRes.body.sessionSecretConfigured, false);

    const loginRes = mockRes();
    await handler(makeReq({ action: 'login', identifier: '01011112222', password: 'Strong!Password9' }), loginRes);
    assert.equal(loginRes.statusCode, 503);
    assert.equal(loginRes.body.ok, false);

    // Too short (< 16 chars) also fails closed
    process.env.SESSION_SECRET = 'short-secret';
    const regRes = mockRes();
    await handler(
      makeReq({
        action: 'register',
        password: 'Strong!Password9',
        user: { name: 'طالب', identifier: '01011112222' },
      }),
      regRes
    );
    assert.equal(regRes.statusCode, 503);
    assert.equal(regRes.body.ok, false);
  } finally {
    process.env.SESSION_SECRET = prevSecret || 'phase1-test-secret-key-32-chars-minimum!';
  }
});

test('Rule 2: admin rights require OWNER_EMAILS match AND emailVerified === true', async () => {
  handler.__resetMemoryForTests();
  process.env.SESSION_SECRET = 'phase1-test-secret-key-32-chars-minimum!';
  process.env.OWNER_EMAILS = 'boss@example.com';
  process.env.OWNER_VERIFY_CODE = 'super-secret-owner-code';

  // Registering with owner email must NOT grant admin rights before verification
  const regRes = mockRes();
  await handler(
    makeReq(
      {
        action: 'register',
        password: 'Boss!Password2026',
        user: { name: 'المالك', identifier: 'boss@example.com', isAdmin: true, emailVerified: true },
      },
      { ip: '10.1.0.1' }
    ),
    regRes
  );
  assert.equal(regRes.body.ok, true);
  assert.equal(regRes.body.user.isAdmin, false);
  assert.equal(regRes.body.user.emailVerified, false);

  // Analytics must reject unverified owner with 403
  const analyticsBefore = mockRes();
  await handler(makeReq({ action: 'analytics' }, { token: regRes.body.token }), analyticsBefore);
  assert.equal(analyticsBefore.statusCode, 403);

  // Wrong verification code must return 403
  const badVerify = mockRes();
  await handler(
    makeReq({ action: 'verify_owner', code: 'wrong-code-1234' }, { token: regRes.body.token, ip: '10.1.0.1' }),
    badVerify
  );
  assert.equal(badVerify.statusCode, 403);

  // Correct verification code grants verified admin rights
  const goodVerify = mockRes();
  await handler(
    makeReq({ action: 'verify_owner', code: 'super-secret-owner-code' }, { token: regRes.body.token, ip: '10.1.0.1' }),
    goodVerify
  );
  assert.equal(goodVerify.statusCode, 200);
  assert.equal(goodVerify.body.user.emailVerified, true);
  assert.equal(goodVerify.body.user.isAdmin, true);

  // Analytics now succeeds
  const analyticsAfter = mockRes();
  await handler(makeReq({ action: 'analytics' }, { token: goodVerify.body.token }), analyticsAfter);
  assert.equal(analyticsAfter.statusCode, 200);
  assert.equal(analyticsAfter.body.ok, true);
});

test('Rule 3: uniform login error for non-existent account vs wrong password', async () => {
  handler.__resetMemoryForTests();
  process.env.SESSION_SECRET = 'phase1-test-secret-key-32-chars-minimum!';

  const regRes = mockRes();
  await handler(
    makeReq(
      {
        action: 'register',
        password: 'Valid!Password99',
        user: { name: 'أحمد', identifier: '01022223333' },
      },
      { ip: '10.2.0.1' }
    ),
    regRes
  );
  assert.equal(regRes.body.ok, true);

  const missingAccRes = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01099998888', password: 'SomePassword99' }, { ip: '10.2.0.2' }),
    missingAccRes
  );

  const wrongPassRes = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01022223333', password: 'WrongPassword99' }, { ip: '10.2.0.3' }),
    wrongPassRes
  );

  assert.equal(missingAccRes.body.authError, 'بيانات الدخول غير صحيحة.');
  assert.equal(wrongPassRes.body.authError, 'بيانات الدخول غير صحيحة.');
  assert.equal(missingAccRes.body.authError, wrongPassRes.body.authError);
});

test('Rule 4: rate limiting blocks 6th login attempt per identifier AND per IP with 429', async () => {
  handler.__resetMemoryForTests();
  process.env.SESSION_SECRET = 'phase1-test-secret-key-32-chars-minimum!';

  // 5 attempts from different IPs against same identifier -> 6th blocked
  for (let i = 1; i <= 5; i++) {
    const res = mockRes();
    await handler(
      makeReq({ action: 'login', identifier: '01055556666', password: 'WrongPassword99' }, { ip: `10.3.0.${i}` }),
      res
    );
    assert.equal(res.statusCode, 200);
  }
  const sixthById = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01055556666', password: 'WrongPassword99' }, { ip: '10.3.0.99' }),
    sixthById
  );
  assert.equal(sixthById.statusCode, 429);
  assert.equal(sixthById.body.rateLimited, true);
  assert.ok(sixthById.headers['Retry-After']);

  // 5 attempts from same IP against different identifiers -> 6th blocked
  for (let i = 1; i <= 5; i++) {
    const res = mockRes();
    await handler(
      makeReq({ action: 'login', identifier: `0107777000${i}`, password: 'WrongPassword99' }, { ip: '10.4.0.50' }),
      res
    );
    assert.equal(res.statusCode, 200);
  }
  const sixthByIp = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01077779999', password: 'WrongPassword99' }, { ip: '10.4.0.50' }),
    sixthByIp
  );
  assert.equal(sixthByIp.statusCode, 429);
  assert.equal(sixthByIp.body.rateLimited, true);
});

test('Rule 5: password policy enforces min 8 chars + common-password blocklist on register', async () => {
  handler.__resetMemoryForTests();
  process.env.SESSION_SECRET = 'phase1-test-secret-key-32-chars-minimum!';

  const shortPass = mockRes();
  await handler(
    makeReq(
      { action: 'register', password: 'Abc1234', user: { name: 'طالب', identifier: '01012341234' } },
      { ip: '10.5.0.1' }
    ),
    shortPass
  );
  assert.equal(shortPass.body.ok, false);

  const commonPass = mockRes();
  await handler(
    makeReq(
      { action: 'register', password: 'password123', user: { name: 'طالب', identifier: '01012341234' } },
      { ip: '10.5.0.2' }
    ),
    commonPass
  );
  assert.equal(commonPass.body.ok, false);

  const repeatedPass = mockRes();
  await handler(
    makeReq(
      { action: 'register', password: 'aaaaaaaa', user: { name: 'طالب', identifier: '01012341234' } },
      { ip: '10.5.0.3' }
    ),
    repeatedPass
  );
  assert.equal(repeatedPass.body.ok, false);

  const goodPass = mockRes();
  await handler(
    makeReq(
      { action: 'register', password: 'My!Safe2026', user: { name: 'طالب', identifier: '01012341234' } },
      { ip: '10.5.0.4' }
    ),
    goodPass
  );
  assert.equal(goodPass.body.ok, true);
});

test('Rule 6: teacher role always starts unverified with no public publishing rights', async () => {
  handler.__resetMemoryForTests();
  process.env.SESSION_SECRET = 'phase1-test-secret-key-32-chars-minimum!';

  const res = mockRes();
  await handler(
    makeReq(
      {
        action: 'register',
        password: 'Teach!Safe2026',
        user: {
          name: 'أ. كريم',
          identifier: 'teacher1@example.com',
          role: 'teacher',
          teacherVerified: true,
          verificationLevel: 2,
          canPublishPublic: true,
        },
      },
      { ip: '10.6.0.1' }
    ),
    res
  );
  assert.equal(res.body.ok, true);
  assert.equal(res.body.user.role, 'teacher');
  assert.equal(res.body.user.teacherVerified, false);
  assert.equal(res.body.user.verificationLevel, 0);
  assert.equal(res.body.user.canPublishPublic, false);
});

test('Rule 7: existing legacy user (<8 char password + Base64 hash) can still log in and upgrades lazily to scrypt', async () => {
  handler.__resetMemoryForTests();
  process.env.SESSION_SECRET = 'phase1-test-secret-key-32-chars-minimum!';

  const legacyPass = '1234';
  const legacyB64 = Buffer.from(encodeURIComponent(legacyPass), 'utf8').toString('base64');
  handler.__seedLegacyUserForTests({
    id: 'usr_legacy_1',
    name: 'طالب قديم',
    identifier: '01088887777',
    passwordHash: legacyB64,
    role: 'student',
    grade: '3sec',
    xp: 500,
  });

  const loginRes = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01088887777', password: legacyPass }, { ip: '10.7.0.1' }),
    loginRes
  );
  assert.equal(loginRes.statusCode, 200);
  assert.equal(loginRes.body.ok, true);
  assert.equal(loginRes.body.user.name, 'طالب قديم');
  assert.ok(loginRes.body.token);

  // Stored hash must now be upgraded lazily to scrypt$
  const rawAfter = handler.__getRawUserForTests('01088887777');
  assert.ok(rawAfter.passwordHash.startsWith('scrypt$'));
});
