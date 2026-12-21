const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
process.env.VERCEL_ENV = 'development';

const syncHandler = require('../api/sync');

async function callSync(body) {
  let statusCode = 200;
  let payload = null;
  const req = {
    method: 'POST',
    headers: { origin: 'http://localhost:8081' },
    body,
  };
  const res = {
    setHeader() {},
    status(c) {
      statusCode = c;
      return this;
    },
    json(data) {
      payload = data;
      return this;
    },
    end() {
      return this;
    },
  };
  await syncHandler(req, res);
  return { statusCode, payload };
}

test('phase26: content_get_questions blocks unfiltered requests when Supabase is configured', async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'dummy_test_key_never_real';
  try {
    const r = await callSync({ action: 'content_get_questions' });
    assert.equal(r.statusCode, 400);
    assert.equal(r.payload?.ok, false);

    const rMap = await callSync({ action: 'content_get_arrow_map' });
    assert.equal(rMap.statusCode, 400);
    assert.equal(rMap.payload?.ok, false);

    const rPass = await callSync({ action: 'content_get_passage' });
    assert.equal(rPass.statusCode, 400);
    assert.equal(rPass.payload?.ok, false);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});

test('phase26: content endpoints fail gracefully with 503 when Supabase env is absent', async () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const r = await callSync({ action: 'content_get_questions', lessonSlug: 'g12-chem-u01-l01' });
    assert.equal(r.statusCode, 503);
    assert.equal(r.payload?.ok, false);
    assert.equal(r.payload?.source, 'unavailable');
  } finally {
    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
    if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});

test('phase26: supabaseContentClient maps hint strictly to hint_egyptian & keeps api/ at 3 files', () => {
  const clientSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'services', 'supabaseContentClient.js'),
    'utf8'
  );
  assert.match(clientSrc, /hint:\s*row\.hint_egyptian/);
  assert.doesNotMatch(clientSrc, /hint:\s*row\.explanation/);
  assert.match(clientSrc, /content_get_questions/);
  assert.match(clientSrc, /content_get_arrow_map/);
  assert.match(clientSrc, /content_get_official_exams/);
  assert.match(clientSrc, /content_get_passage/);

  const topLevelApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(topLevelApiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
