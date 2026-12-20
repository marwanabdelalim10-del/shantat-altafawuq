const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = process.cwd();

async function loadPlacementEngine() {
  return import(pathToFileURL(path.join(ROOT, 'src/services/placementEngine.js')).href);
}

const SAMPLE_WORLD_MAP = {
  regions: [
    {
      unitTitle: 'الوحدة الأولى: الكهربية',
      lessons: [
        { id: 'u1_l1', unitTitle: 'الوحدة الأولى: الكهربية', lessonTitle: 'التيار الكهربي وقانون أوم', status: 'done' },
        { id: 'u1_l2', unitTitle: 'الوحدة الأولى: الكهربية', lessonTitle: 'المقاومة الكهربية', status: 'current' },
      ],
    },
    {
      unitTitle: 'الوحدة الثانية: المغناطيسية',
      lessons: [
        { id: 'u2_l1', unitTitle: 'الوحدة الثانية: المغناطيسية', lessonTitle: 'الفيض المغناطيسي', status: 'locked' },
      ],
    },
    {
      unitTitle: 'الوحدة الثالثة: الحث',
      lessons: [
        { id: 'u3_l1', unitTitle: 'الوحدة الثالثة: الحث', lessonTitle: 'قانون فاراداي', status: 'locked' },
      ],
    },
  ],
};

test('buildPlacementStorageKey isolates results by user, grade, and subject', async () => {
  const { buildPlacementStorageKey } = await loadPlacementEngine();
  const k1 = buildPlacementStorageKey('u1', '3sec', 'physics');
  const k2 = buildPlacementStorageKey('u2', '3sec', 'physics');
  const k3 = buildPlacementStorageKey('u1', '2sec', 'physics');
  const k4 = buildPlacementStorageKey('u1', '3sec', 'chemistry');

  assert.equal(k1, '@shantat_placement_v1:u1:3sec:physics');
  assert.notEqual(k1, k2);
  assert.notEqual(k1, k3);
  assert.notEqual(k1, k4);
});

test('buildPlacementQuestions filters invalid items, distributes round-robin across units, and respects targetCount', async () => {
  const { buildPlacementQuestions } = await loadPlacementEngine();
  const pool = [
    { type: 'essay', question: 'سؤال مقالي يجب استبعاده', unit: 'الوحدة الأولى: الكهربية' },
    { type: 'choice', question: 'سؤال ناقص خيارات', options: ['فقط'], correctIndex: 0 },
    { type: 'choice', question: 'ك1', options: ['أ', 'ب', 'ج', 'د'], correctIndex: 0, unitTitle: 'الوحدة الأولى: الكهربية', difficulty: 'صعب' },
    { type: 'choice', question: 'ك2', options: ['أ', 'ب', 'ج', 'د'], correctIndex: 1, unitTitle: 'الوحدة الأولى: الكهربية', difficulty: 'سهل' },
    { type: 'choice', question: 'م1', options: ['أ', 'ب', 'ج', 'د'], correctIndex: 2, unitTitle: 'الوحدة الثانية: المغناطيسية', difficulty: 'متوسط' },
    { type: 'choice', question: 'ح1', options: ['أ', 'ب', 'ج', 'د'], correctIndex: 0, unitTitle: 'الوحدة الثالثة: الحث', difficulty: 'سهل' },
  ];

  const picked = buildPlacementQuestions(pool, SAMPLE_WORLD_MAP, 3);
  assert.equal(picked.length, 3);
  assert.equal(picked[0].unitTitle, 'الوحدة الأولى: الكهربية');
  assert.equal(picked[0].difficulty, 'سهل');
  assert.equal(picked[1].unitTitle, 'الوحدة الثانية: المغناطيسية');
  assert.equal(picked[2].unitTitle, 'الوحدة الثالثة: الحث');
});

test('evaluatePlacement classifies levels, unit breakdown, and recommends first weak unit lesson', async () => {
  const { evaluatePlacement } = await loadPlacementEngine();
  const questions = [
    { question: 'س1', options: ['أ', 'ب'], correctIndex: 0, unitTitle: 'الوحدة الأولى: الكهربية' },
    { question: 'س2', options: ['أ', 'ب'], correctIndex: 1, unitTitle: 'الوحدة الأولى: الكهربية' },
    { question: 'س3', options: ['أ', 'ب'], correctIndex: 0, unitTitle: 'الوحدة الثانية: المغناطيسية' },
    { question: 'س4', options: ['أ', 'ب'], correctIndex: 1, unitTitle: 'الوحدة الثانية: المغناطيسية' },
  ];

  // 50% intermediate: unit 1 strong (100%), unit 2 weak (0%)
  const inter = evaluatePlacement({
    questions,
    answers: { 0: 0, 1: 1, 2: 1, 3: 0 },
    worldMap: SAMPLE_WORLD_MAP,
  });
  assert.equal(inter.scorePercent, 50);
  assert.equal(inter.levelId, 'intermediate');
  assert.deepEqual(inter.strongUnits, ['الوحدة الأولى: الكهربية']);
  assert.deepEqual(inter.weakUnits, ['الوحدة الثانية: المغناطيسية']);
  assert.equal(inter.recommendedLesson.lessonTitle, 'الفيض المغناطيسي');

  // 100% advanced: recommends first uncompleted lesson in curriculum order
  const adv = evaluatePlacement({
    questions,
    answers: { 0: 0, 1: 1, 2: 0, 3: 1 },
    worldMap: SAMPLE_WORLD_MAP,
  });
  assert.equal(adv.scorePercent, 100);
  assert.equal(adv.levelId, 'advanced');
  assert.equal(adv.recommendedLesson.lessonTitle, 'المقاومة الكهربية');

  // 0% foundation: unit 1 is weak so recommends its first lesson
  const found = evaluatePlacement({
    questions,
    answers: { 0: 1, 1: 0, 2: 1, 3: 0 },
    worldMap: SAMPLE_WORLD_MAP,
  });
  assert.equal(found.scorePercent, 0);
  assert.equal(found.levelId, 'foundation');
  assert.equal(found.recommendedLesson.lessonTitle, 'التيار الكهربي وقانون أوم');
});

test('Stage B UI components use React.memo, fontSize >= 12px, and api/ remains strictly 3 files', () => {
  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);

  for (const rel of [
    'src/components/placement/PlacementBannerCard.js',
    'src/components/placement/PlacementTestModal.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(src, /React\.memo\(/, `${rel} must use React.memo`);
    const fontMatches = [...src.matchAll(/fontSize\s*:\s*([0-9.]+)/g)];
    assert.ok(fontMatches.length > 0, `${rel} must declare font sizes`);
    for (const m of fontMatches) {
      assert.ok(Number(m[1]) >= 12, `${rel} has fontSize ${m[1]} < 12`);
    }
  }
});
