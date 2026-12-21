const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase29: questionClassifier orders easy -> medium -> hard -> advanced and deduplicates', async () => {
  const {
    normalizeDifficulty,
    sortByDifficulty,
    buildGradedSet,
    getDifficultyBreakdown,
    filterByLessonOrUnit,
  } = await import('../src/services/questionClassifier.js');

  assert.equal(normalizeDifficulty('easy'), 'easy');
  assert.equal(normalizeDifficulty('متوسط'), 'medium');
  assert.equal(normalizeDifficulty('صعب'), 'hard');
  assert.equal(normalizeDifficulty('advanced'), 'advanced');
  assert.equal(normalizeDifficulty('', { question: 'ما هو التيار؟' }), 'easy');

  const raw = [
    { questionCode: 'Q4', difficulty: 'advanced', lessonSlug: 'g12-phys-u01-l01', question: 'Advanced Q' },
    { questionCode: 'Q3', difficulty: 'صعب', lessonSlug: 'g12-phys-u01-l01', question: 'Hard Q' },
    { questionCode: 'Q2', difficulty: 'medium', lessonSlug: 'g12-phys-u01-l01', question: 'Medium Q' },
    { questionCode: 'Q1', difficulty: 'سهل', lessonSlug: 'g12-phys-u01-l01', question: 'Easy Q' },
    { questionCode: 'Q1', difficulty: 'سهل', lessonSlug: 'g12-phys-u01-l01', question: 'Easy Q duplicate' },
    { questionCode: 'QX', difficulty: 'easy', lessonSlug: 'g12-phys-u02-l01', question: 'Other lesson' },
  ];

  const filtered = filterByLessonOrUnit(raw, { lessonSlug: 'g12-phys-u01-l01' });
  assert.equal(filtered.length, 4);
  assert.deepEqual(
    filtered.map((q) => q.difficulty),
    ['easy', 'medium', 'hard', 'advanced']
  );

  const sorted = sortByDifficulty(filtered);
  assert.deepEqual(
    sorted.map((q) => q.difficultyLabelAr),
    ['سهل', 'متوسط', 'صعب', 'متفوقين']
  );

  const counts = getDifficultyBreakdown(filtered);
  assert.deepEqual(counts, { easy: 1, medium: 1, hard: 1, advanced: 1, total: 4 });

  const graded = buildGradedSet(filtered, { targetCount: 3 });
  assert.equal(graded.length, 3);
  assert.equal(graded[0].difficulty, 'easy');
});

test('phase29: TutorModal merges LessonArrowMapCard and LessonAssessmentModal uses sortByDifficulty', () => {
  const tutorSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'TutorModal.js'), 'utf8');
  assert.match(tutorSrc, /LessonArrowMapCard/);
  assert.match(tutorSrc, /fetchArrowMapFromSupabase/);

  const assessSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'assessment', 'LessonAssessmentModal.js'),
    'utf8'
  );
  assert.match(assessSrc, /sortByDifficulty/);
  assert.match(assessSrc, /getDifficultyLabelAr/);

  const topLevelApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(topLevelApiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
