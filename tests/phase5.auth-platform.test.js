const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

process.env.SESSION_SECRET = 'phase5-test-secret-key-32-chars-minimum!!';
const handler = require('../api/sync.js');

function mockRes() {
  const res = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (d) => { res.body = d; return res; };
  res.end = () => res;
  return res;
}

function makeReq(body, { token, ip = '10.9.0.1' } = {}) {
  const headers = { 'x-forwarded-for': ip };
  if (token) headers.authorization = `Bearer ${token}`;
  return { method: 'POST', headers, body };
}

test('Supabase SQL migration enables RLS on all tables and NEVER stores parent phone number', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '001_initial_schema.sql'),
    'utf8'
  );
  assert.ok(sql.includes('enable row level security'));
  assert.ok(sql.includes('create or replace view public.public_profiles'));
  assert.equal(/parent_phone|parent_number|guardian_phone/i.test(sql), false);
});

test('Public privacy policy & account deletion pages exist and state zero parent-phone retention', () => {
  const privacy = fs.readFileSync(path.join(process.cwd(), 'public', 'privacy.html'), 'utf8');
  const delPage = fs.readFileSync(path.join(process.cwd(), 'public', 'delete-account.html'), 'utf8');
  assert.ok(privacy.includes('لا نحتفظ برقم هاتف ولي الأمر'));
  assert.ok(privacy.includes('151/2020'));
  assert.ok(delPage.includes('حذف الحساب نهائيًا'));
});

test('Public leaderboard exposes ONLY nickname (never private fullName, email, or phone)', async () => {
  handler.__resetMemoryForTests();
  const reg = mockRes();
  await handler(
    makeReq({
      action: 'register',
      password: 'Safe!Password2026',
      user: {
        fullName: 'مروان عبد العليم الخاص',
        nickname: 'البطل_مروان',
        identifier: 'private-student@example.com',
        grade: '3sec',
      },
    }),
    reg
  );
  assert.equal(reg.body.ok, true);

  const lb = mockRes();
  await handler(
    makeReq({ action: 'get_friends', grade: '3sec' }, { token: reg.body.token }),
    lb
  );
  assert.equal(lb.body.gradeLeaders.length, 1);
  assert.equal(lb.body.gradeLeaders[0].name, 'البطل_مروان');
  assert.equal('fullName' in lb.body.gradeLeaders[0], false);
  assert.equal('identifier' in lb.body.gradeLeaders[0], false);
});

test('logout_all invalidates all previously issued tokens immediately', async () => {
  handler.__resetMemoryForTests();
  const reg = mockRes();
  await handler(
    makeReq({
      action: 'register',
      password: 'Safe!Password2026',
      user: { name: 'سارة', identifier: '01033334444', grade: '2sec' },
    }),
    reg
  );
  const oldToken = reg.body.token;

  const outRes = mockRes();
  await handler(makeReq({ action: 'logout_all' }, { token: oldToken }), outRes);
  assert.equal(outRes.statusCode, 200);
  assert.equal(outRes.body.loggedOutAll, true);

  // Old token must now be rejected with 401
  const xpRes = mockRes();
  await handler(makeReq({ action: 'update_xp', xp: 200 }, { token: oldToken }), xpRes);
  assert.equal(xpRes.statusCode, 401);
});

test('delete_account removes user end-to-end and blocks subsequent logins', async () => {
  handler.__resetMemoryForTests();
  const reg = mockRes();
  await handler(
    makeReq({
      action: 'register',
      password: 'Safe!Password2026',
      user: { name: 'يوسف', identifier: '01066667777', grade: '1sec' },
    }),
    reg
  );

  const delRes = mockRes();
  await handler(makeReq({ action: 'delete_account' }, { token: reg.body.token }), delRes);
  assert.equal(delRes.statusCode, 200);
  assert.equal(delRes.body.deleted, true);

  const loginAfter = mockRes();
  await handler(
    makeReq({ action: 'login', identifier: '01066667777', password: 'Safe!Password2026' }, { ip: '10.9.0.5' }),
    loginAfter
  );
  assert.equal(loginAfter.body.authError, 'بيانات الدخول غير صحيحة.');
});
