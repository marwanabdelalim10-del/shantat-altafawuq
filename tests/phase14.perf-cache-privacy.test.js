const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { cacheGet, cacheSet, cacheDel, clearDevCache, DEFAULT_MAX_BYTES } = require('../api/_lib/cache');
const { containsPii, scrubPii } = require('../api/_lib/piiScrubber');

const ROOT = process.cwd();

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

test('questionBankLoader loads only requested subject, caches hits, and blocks Prep stage', async () => {
  const loaderUrl = pathToFileURL(path.join(ROOT, 'src/services/questionBankLoader.js')).href;
  const loader = await import(loaderUrl);
  loader.clearQuestionBankCache();

  let physicsCalls = 0;
  let chemistryCalls = 0;
  const customLoaders = {
    '3sec_physics': async () => {
      physicsCalls += 1;
      return { default: [{ id: 'p1' }] };
    },
    '3sec_chemistry': async () => {
      chemistryCalls += 1;
      return { default: [{ id: 'c1' }] };
    },
  };

  assert.equal(loader.hasQuestionBank('1prep', 'arabic'), false);
  assert.equal(loader.isPrepGrade('2prep'), true);
  assert.equal(await loader.loadQuestionBank('1prep', 'arabic', { customLoaders }), null);
  assert.equal(loader.isQuestionBankLoaded('1prep', 'arabic'), true);

  const first = await loader.loadQuestionBank('3sec', 'physics', { customLoaders });
  assert.deepEqual(first, [{ id: 'p1' }]);
  assert.equal(physicsCalls, 1);
  assert.equal(chemistryCalls, 0);

  const second = await loader.loadQuestionBank('3sec', 'physics', { customLoaders });
  assert.deepEqual(second, [{ id: 'p1' }]);
  assert.equal(physicsCalls, 1);
  assert.equal(chemistryCalls, 0);
  assert.deepEqual(loader.getCachedQuestionBank('3sec', 'physics'), [{ id: 'p1' }]);

  loader.clearQuestionBankCache();
});

test('Client bundle files contain zero static imports of Preparatory JSON files', () => {
  const files = [
    'src/services/questionBankLoader.js',
    'src/data/questionBank/index.js',
    'src/data/curriculum.js',
  ];
  const forbiddenPrepImport = /import\s*\(\s*['"][^'"]*prep[^'"]*\.json['"]\s*\)/i;
  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(
      forbiddenPrepImport.test(content),
      false,
      `${rel} must not statically reference Preparatory JSON files in V1`
    );
  }
});

test('api/_lib/cache supports hit/miss, TTL, payload size cap, and dev fallback', async () => {
  await withEnv(
    {
      VERCEL_ENV: 'development',
      KV_REST_API_URL: undefined,
      KV_REST_API_TOKEN: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
    async () => {
      clearDevCache();
      assert.equal(await cacheGet('shantat:test:missing'), null);

      const saved = await cacheSet('shantat:test:item', { ok: true, n: 42 }, { ttlSec: 60 });
      assert.equal(saved.stored, true);
      assert.equal(saved.reason, 'memory_dev');
      assert.deepEqual(await cacheGet('shantat:test:item'), { ok: true, n: 42 });

      const deleted = await cacheDel('shantat:test:item');
      assert.equal(deleted, true);
      assert.equal(await cacheGet('shantat:test:item'), null);

      // Oversized payload (> 256 KB) must be skipped
      const huge = { audioBase64: 'A'.repeat(DEFAULT_MAX_BYTES + 2048) };
      const skipped = await cacheSet('shantat:test:huge', huge);
      assert.equal(skipped.stored, false);
      assert.equal(skipped.reason, 'payload_too_large');
    }
  );

  await withEnv(
    {
      VERCEL_ENV: 'production',
      KV_REST_API_URL: undefined,
      KV_REST_API_TOKEN: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
    async () => {
      const res = await cacheSet('shantat:test:prod', { a: 1 });
      assert.equal(res.stored, false);
      assert.equal(res.reason, 'redis_missing');
      assert.equal(await cacheGet('shantat:test:prod'), null);
    }
  );
});

test('api/_lib/piiScrubber redacts emails, Egyptian phones, national IDs, and device IDs', () => {
  const dirty =
    'اسمي طالب، إيميلي student@example.com ورقمي 01012345678 والرقم القومي 30501011234567 ومعرف dev_abc123456';
  assert.equal(containsPii(dirty), true);

  const cleaned = scrubPii(dirty);
  assert.equal(cleaned.redacted, true);
  assert.equal(cleaned.canPublishToForum, false);
  assert.equal(cleaned.text.includes('student@example.com'), false);
  assert.equal(cleaned.text.includes('01012345678'), false);
  assert.equal(cleaned.text.includes('30501011234567'), false);
  assert.equal(cleaned.text.includes('dev_abc123456'), false);

  const arabicDigits = 'تواصل معايا على ٠١٢٣٤٥٦٧٨٩٠';
  assert.equal(containsPii(arabicDigits), true);
  assert.equal(scrubPii(arabicDigits).canPublishToForum, false);

  const cleanStudyQ = 'ما العلاقة بين المقاومة الكهربية وطول السلك؟';
  assert.equal(containsPii(cleanStudyQ), false);
  const cleanResult = scrubPii(cleanStudyQ);
  assert.equal(cleanResult.redacted, false);
  assert.equal(cleanResult.canPublishToForum, true);
});

test('Migration 007 drops unrestricted public SELECT policies on tutor_lessons and tutor_qa_bank', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/007_harden_tutor_public_access.sql'),
    'utf8'
  );
  assert.ok(/drop\s+policy\s+if\s+exists\s+"tutor_lessons_public_read"\s+on\s+public\.tutor_lessons/i.test(sql));
  assert.ok(/drop\s+policy\s+if\s+exists\s+"tutor_qa_public_read"\s+on\s+public\.tutor_qa_bank/i.test(sql));
  assert.ok(/revoke\s+select\s+on\s+public\.tutor_lessons\s+from\s+anon,\s*authenticated/i.test(sql));
  assert.ok(/revoke\s+select\s+on\s+public\.tutor_qa_bank\s+from\s+anon,\s*authenticated/i.test(sql));
});
