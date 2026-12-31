const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { FEATURE_FLAGS } = require('../src/config/featureFlags.js');

const root = process.cwd();

test('Feature flags default all upcoming/risky features to OFF (false)', () => {
  assert.equal(FEATURE_FLAGS.COMMUNITY_FORUM, false);
  assert.equal(FEATURE_FLAGS.PUBLIC_TEACHER_PAGE, false);
  assert.equal(FEATURE_FLAGS.AI_QUESTION_HELPER, false);
});

test('PWA manifest.json and sw.js are valid and configured for Arabic RTL standalone install', () => {
  const manifestPath = path.join(root, 'public', 'manifest.json');
  const swPath = path.join(root, 'public', 'sw.js');
  assert.ok(fs.existsSync(manifestPath));
  assert.ok(fs.existsSync(swPath));

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.lang, 'ar');
  assert.equal(manifest.dir, 'rtl');
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 1);

  const sw = fs.readFileSync(swPath, 'utf8');
  assert.ok(sw.includes("addEventListener('install'"));
  assert.ok(sw.includes("addEventListener('fetch'"));
});

test('LandingScreen is web-only (zero APK downloads) and offers Student + Teacher paths', () => {
  const landing = fs.readFileSync(path.join(root, 'src', 'screens', 'LandingScreen.js'), 'utf8');
  assert.equal(landing.includes('APK_DOWNLOAD_URL'), false);
  assert.equal(landing.includes('تطبيق الأندرويد'), false);
  assert.ok(landing.includes('منصة ويب'));
  assert.ok(landing.includes('أنا مدرس'));
});

test('HubScreen exposes 5 bottom tabs, resume CTA, 5-minute daily challenge, and mascot slot', () => {
  const hub = fs.readFileSync(path.join(root, 'src', 'screens', 'HubScreen.js'), 'utf8');
  for (const label of ['الرئيسية', 'تعلّم', 'المجتمع', 'الترتيب', 'أنا']) {
    assert.ok(hub.includes(label), `Missing bottom tab label: ${label}`);
  }
  assert.ok(hub.includes('كمّل من حيث وقفت'));
  assert.ok(hub.includes('5 دقايق'));
  assert.ok(hub.includes('MASCOT_PLACEHOLDER'));
});
