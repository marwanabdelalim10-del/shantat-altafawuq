const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');

const { applyCors, getAllowedOrigins } = require('../api/_lib/cors');
const { consumeRateLimit } = require('../api/_lib/rateLimit');
const {
  isVerifiedAdmin,
  verifyOwnerRequest,
  validateXpUpdate,
} = require('../api/_lib/authGuard');
const syncHandler = require('../api/sync');
const tutorHandler = require('../api/tutor');
const ttsHandler = require('../api/tts');

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  let ended = false;
  return {
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value;
    },
    getHeader(name) {
      return headers[String(name).toLowerCase()];
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      ended = true;
      return this;
    },
    end() {
      ended = true;
      return this;
    },
    getResult() {
      return { statusCode, headers, body, ended };
    },
  };
}

function signTestToken(payload, secret) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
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
    if (out && typeof out.then === 'function') {
      return out.finally(restore);
    }
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

test('CORS blocks disallowed origins with 403 and never emits wildcard *', async () => {
  await withEnv(
    {
      VERCEL_ENV: 'production',
      PUBLIC_APP_URL: 'https://shantat-altafawuq.vercel.app',
      ALLOWED_ORIGINS: 'https://www.shantat.app',
    },
    async () => {
      for (const handler of [syncHandler, tutorHandler, ttsHandler]) {
        const res = createMockRes();
        await handler(
          {
            method: 'POST',
            headers: { origin: 'https://evil.example.com' },
            body: {},
          },
          res
        );
        const out = res.getResult();
        assert.equal(out.statusCode, 403);
        assert.notEqual(out.headers['access-control-allow-origin'], '*');
      }
    }
  );
});

test('CORS allows http://localhost:8081 in dev but blocks it in production', () => {
  withEnv(
    {
      VERCEL_ENV: 'development',
      PUBLIC_APP_URL: 'https://shantat-altafawuq.vercel.app',
      ALLOWED_ORIGINS: '',
    },
    () => {
      const devAllow = getAllowedOrigins();
      assert.ok(devAllow.has('http://localhost:8081'));
      const res = createMockRes();
      const ok = applyCors({ method: 'OPTIONS', headers: { origin: 'http://localhost:8081' } }, res);
      assert.equal(ok, false);
      assert.equal(res.getResult().statusCode, 204);
      assert.equal(res.getResult().headers['access-control-allow-origin'], 'http://localhost:8081');
    }
  );

  withEnv(
    {
      VERCEL_ENV: 'production',
      PUBLIC_APP_URL: 'https://shantat-altafawuq.vercel.app',
      ALLOWED_ORIGINS: '',
    },
    () => {
      const prodAllow = getAllowedOrigins();
      assert.equal(prodAllow.has('http://localhost:8081'), false);
      assert.ok(prodAllow.has('https://shantat-altafawuq.vercel.app'));
      const res = createMockRes();
      const ok = applyCors({ method: 'OPTIONS', headers: { origin: 'http://localhost:8081' } }, res);
      assert.equal(ok, false);
      assert.equal(res.getResult().statusCode, 403);
    }
  );
});

test('TTS enforces max text length and lowered guest burst rate limit', async () => {
  await withEnv(
    {
      VERCEL_ENV: 'development',
      SESSION_SECRET: 'test-session-secret-1234567890',
      AZURE_SPEECH_KEY: '',
      GEMINI_API_KEY: '',
      ELEVENLABS_API_KEY: '',
    },
    async () => {
      assert.equal(ttsHandler.MAX_TTS_TEXT_LENGTH, 500);
      assert.ok(ttsHandler.GUEST_RATE_MAX <= 20);

      const longRes = createMockRes();
      await ttsHandler(
        {
          method: 'POST',
          headers: { 'x-forwarded-for': '203.0.113.99' },
          body: { text: 'أ'.repeat(ttsHandler.MAX_TTS_TEXT_LENGTH + 1) },
        },
        longRes
      );
      assert.equal(longRes.getResult().statusCode, 400);

      const testIp = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
      for (let i = 0; i < ttsHandler.GUEST_RATE_MAX; i += 1) {
        const okRes = createMockRes();
        await ttsHandler(
          {
            method: 'POST',
            headers: { 'x-forwarded-for': testIp },
            body: { text: 'مرحبا بك في شنطة التفوق' },
          },
          okRes
        );
        assert.equal(okRes.getResult().statusCode, 200);
      }

      const blockedRes = createMockRes();
      await ttsHandler(
        {
          method: 'POST',
          headers: { 'x-forwarded-for': testIp },
          body: { text: 'مرحبا بك في شنطة التفوق' },
        },
        blockedRes
      );
      assert.equal(blockedRes.getResult().statusCode, 429);
    }
  );
});

test('Rate limiter fails closed in production when Redis env vars are missing', async () => {
  await withEnv(
    {
      VERCEL_ENV: 'production',
      KV_REST_API_URL: undefined,
      KV_REST_API_TOKEN: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
    async () => {
      const res = await consumeRateLimit('shantat:test:prod-fail-closed', { windowSec: 60, max: 10 });
      assert.equal(res.allowed, false);
      assert.equal(res.store, 'redis-missing');
    }
  );
});

test('update_xp anti-cheat rejects invalid, negative, excessive, and rapid deltas', async () => {
  const secret = 'test-session-secret-xp-guard-123456';
  assert.equal(validateXpUpdate({ currentXp: 100, requestedXp: 50 }).status, 400);
  assert.equal(validateXpUpdate({ currentXp: 100, requestedXp: -10 }).status, 400);
  assert.equal(validateXpUpdate({ currentXp: 100, requestedXp: 800 }).ok, true);
  assert.equal(validateXpUpdate({ currentXp: 100, requestedXp: 1200 }).status, 400);
  assert.equal(
    validateXpUpdate({
      currentXp: 100,
      requestedXp: 120,
      lastXpUpdateAt: new Date(Date.now() - 2000).toISOString(),
    }).status,
    429
  );
  assert.equal(
    validateXpUpdate({
      currentXp: 100,
      requestedXp: 120,
      lastXpUpdateAt: new Date(Date.now() - 60000).toISOString(),
    }).ok,
    true
  );

  await withEnv(
    {
      VERCEL_ENV: 'development',
      SESSION_SECRET: secret,
      SUPABASE_URL: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      KV_REST_API_URL: undefined,
      KV_REST_API_TOKEN: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
    async () => {
      const email = `anticheat_${Date.now()}@example.com`;
      const regRes = createMockRes();
      await syncHandler(
        {
          method: 'POST',
          headers: { 'x-forwarded-for': '192.0.2.50' },
          body: {
            action: 'register',
            password: 'StrongPassword#2026',
            user: {
              identifier: email,
              fullName: 'طالب اختبار',
              nickname: 'بطل',
              grade: '3sec',
              role: 'student',
            },
          },
        },
        regRes
      );
      assert.equal(regRes.getResult().statusCode, 200);
      const token = regRes.getResult().body.token;
      assert.ok(token);

      const bigJumpRes = createMockRes();
      await syncHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          body: { action: 'update_xp', xp: 9999 },
        },
        bigJumpRes
      );
      assert.equal(bigJumpRes.getResult().statusCode, 400);

      const validRes = createMockRes();
      await syncHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          body: { action: 'update_xp', xp: 200 },
        },
        validRes
      );
      assert.equal(validRes.getResult().statusCode, 200);
      assert.equal(validRes.getResult().body.xp, 200);

      const rapidRes = createMockRes();
      await syncHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          body: { action: 'update_xp', xp: 250 },
        },
        rapidRes
      );
      assert.equal(rapidRes.getResult().statusCode, 429);
    }
  );
});

test('Admin verification enforces timing-safe OWNER_EMAILS match and emailVerified', () => {
  const secret = 'owner-verify-secret-abcdef123456';
  withEnv(
    {
      SESSION_SECRET: secret,
      OWNER_EMAILS: 'owner@shantat.app',
    },
    () => {
      assert.equal(isVerifiedAdmin({ identifier: 'owner@shantat.app', emailVerified: false }), false);
      assert.equal(isVerifiedAdmin({ identifier: 'other@shantat.app', emailVerified: true }), false);
      assert.equal(isVerifiedAdmin({ identifier: 'OWNER@shantat.app', emailVerified: true }), true);

      const badToken = signTestToken({ id: 'attacker@shantat.app', adm: true, iat: Date.now() }, secret);
      assert.equal(verifyOwnerRequest({ headers: { authorization: `Bearer ${badToken}` } }), null);

      const goodToken = signTestToken({ id: 'owner@shantat.app', adm: true, iat: Date.now() }, secret);
      const verified = verifyOwnerRequest({ headers: { authorization: `Bearer ${goodToken}` } });
      assert.ok(verified);
      assert.equal(verified.id, 'owner@shantat.app');
    }
  );
});

test('vercel.json enforces required HTTP security headers including HSTS and CSP', () => {
  const vercelPath = path.join(process.cwd(), 'vercel.json');
  const config = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
  const headersList = config?.headers?.[0]?.headers || [];
  const byKey = Object.fromEntries(headersList.map((h) => [h.key.toLowerCase(), h.value]));
  assert.equal(byKey['x-content-type-options'], 'nosniff');
  assert.equal(byKey['x-frame-options'], 'DENY');
  assert.equal(byKey['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.ok(String(byKey['strict-transport-security'] || '').includes('max-age='));
  assert.ok(String(byKey['content-security-policy'] || '').includes("default-src 'self'"));
  assert.ok(String(byKey['content-security-policy'] || '').includes('fonts.googleapis.com'));
  assert.ok(String(byKey['content-security-policy'] || '').includes('fonts.gstatic.com'));
});
