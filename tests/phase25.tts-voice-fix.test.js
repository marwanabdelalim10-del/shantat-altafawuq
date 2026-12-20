const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();
const ttsHandler = require('../api/tts');

test('phase25: tutorVoice raises live timeout >= 10s and removes premature 2.8s abort', () => {
  const voiceSrc = fs.readFileSync(path.join(ROOT, 'src', 'services', 'tutorVoice.js'), 'utf8');
  assert.doesNotMatch(voiceSrc, /timeoutMs:\s*2800/);
  assert.match(voiceSrc, /LIVE_TTS_TIMEOUT_MS\s*=\s*1[2-9]\d{3}/);
  assert.match(voiceSrc, /PREFETCH_TTS_TIMEOUT_MS\s*=\s*1[4-9]\d{3}/);
  assert.match(voiceSrc, /timeoutMs:\s*LIVE_TTS_TIMEOUT_MS/);
});

test('phase25: tutorVoice attaches Authorization Bearer header using exported getAuthToken', () => {
  const backendSrc = fs.readFileSync(path.join(ROOT, 'src', 'services', 'appBackend.js'), 'utf8');
  const voiceSrc = fs.readFileSync(path.join(ROOT, 'src', 'services', 'tutorVoice.js'), 'utf8');

  assert.match(backendSrc, /export\s+async\s+function\s+getAuthToken\s*\(/);
  assert.match(voiceSrc, /import\s*\{[^}]*getAuthToken[^}]*\}\s*from\s*'\.\/appBackend'/);
  assert.match(voiceSrc, /headers\.Authorization\s*=\s*`Bearer \$\{token\}`/);
});

test('phase25: tutorVoice signals rate-limited on HTTP 429 and preserves strict human-only policy', () => {
  const voiceSrc = fs.readFileSync(path.join(ROOT, 'src', 'services', 'tutorVoice.js'), 'utf8');
  assert.match(voiceSrc, /res\.status\s*===\s*429/);
  assert.match(voiceSrc, /'rate-limited'/);
  assert.match(voiceSrc, /STRICT HUMAN-ONLY VOICE PICKER/);
  assert.match(voiceSrc, /return null;\s*\n\}/);
});

test('phase25: api/tts tunes Gemini timeout & Redis cache cap while preserving security bounds', () => {
  assert.ok(ttsHandler.GEMINI_TIMEOUT_MS >= 10000, 'GEMINI_TIMEOUT_MS must be >= 10000ms');
  assert.ok(ttsHandler.TTS_CACHE_MAX_BYTES >= 350 * 1024, 'TTS_CACHE_MAX_BYTES must cache ~250KB WAV beats');
  assert.equal(ttsHandler.MAX_TTS_TEXT_LENGTH, 500);
  assert.ok(ttsHandler.GUEST_RATE_MAX <= 20, 'GUEST_RATE_MAX must stay <= 20');
  assert.ok(ttsHandler.AUTH_RATE_MAX > ttsHandler.GUEST_RATE_MAX, 'AUTH_RATE_MAX should exceed GUEST_RATE_MAX');

  const topLevelApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(topLevelApiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
