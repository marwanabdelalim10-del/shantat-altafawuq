const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = process.cwd();

async function loadGamesEngine() {
  return import(pathToFileURL(path.join(ROOT, 'src/services/studyGamesEngine.js')).href);
}

test('buildFlipShiftCards creates balanced true and trap cards with explanations', async () => {
  const { buildFlipShiftCards } = await loadGamesEngine();
  const samplePool = Array.from({ length: 6 }, (_, i) => ({
    id: `q_${i}`,
    type: 'choice',
    question: `سؤال اختبار رقم ${i + 1}`,
    options: ['صحيح', 'خاطئ1', 'خاطئ2', 'خاطئ3'],
    correctIndex: 0,
    hint: `شرح رقم ${i + 1}`,
  }));

  const cards = buildFlipShiftCards(samplePool, 6);
  assert.equal(cards.length, 6);
  const trueCount = cards.filter((c) => c.isTrue).length;
  const falseCount = cards.filter((c) => !c.isTrue).length;
  assert.equal(trueCount, 3);
  assert.equal(falseCount, 3);
  for (const c of cards) {
    assert.ok(c.hint.length > 0);
    assert.equal(c.correctAnswer, 'صحيح');
  }
});

test('buildFourGatesRounds produces valid MCQ rounds and computeArcadeReward caps XP safely', async () => {
  const { buildFourGatesRounds, computeArcadeReward, MAX_ARCADE_XP } = await loadGamesEngine();
  const rounds = buildFourGatesRounds([
    { type: 'essay', question: 'يجب استبعاده' },
    { type: 'choice', question: 'وحدة شدة التيار', options: ['الأمبير', 'الفولت', 'الأوم', 'الوات'], correctIndex: 0, hint: 'تقاس بالأمبير' },
  ], 10);
  assert.equal(rounds.length, 1);
  assert.equal(rounds[0].options.length, 4);

  const high = computeArcadeReward({ correct: 50, total: 50, maxStreak: 30 });
  assert.equal(high.earnedXp, MAX_ARCADE_XP);
  assert.equal(high.accuracy, 100);
  assert.match(high.badge, /أسطوري/);

  const mid = computeArcadeReward({ correct: 7, total: 10, maxStreak: 3 });
  assert.equal(mid.earnedXp, 7 * 8 + 12);
  assert.match(mid.badge, /ممتاز/);
});

test('Study games are lazy-loaded, memoized, fontSize >= 12px, clean up timers, and api/ stays strictly 3 files', () => {
  const hubSrc = fs.readFileSync(path.join(ROOT, 'src/screens/HubScreen.js'), 'utf8');
  assert.match(hubSrc, /React\.lazy\(\(\)\s*=>\s*import\(['"]\.\.\/components\/games\/StudyArcadeModal['"]\)\)/);

  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);

  for (const rel of [
    'src/components/games/FlipShiftGameView.js',
    'src/components/games/FourGatesGameView.js',
    'src/components/games/StudyArcadeModal.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(src, /React\.memo\(/, `${rel} must use React.memo`);
    for (const m of src.matchAll(/fontSize\s*:\s*([0-9.]+)/g)) {
      assert.ok(Number(m[1]) >= 12, `${rel} has fontSize ${m[1]} < 12`);
    }
    if (rel !== 'src/components/games/StudyArcadeModal.js') {
      assert.match(src, /clearInterval\(/, `${rel} must clean up intervals`);
      assert.match(src, /clearTimeout\(/, `${rel} must clean up timeouts`);
      assert.match(src, /removeEventListener\(/, `${rel} must clean up listeners`);
    }
  }
});
