const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = process.cwd();

async function loadEngine() {
  return import(pathToFileURL(path.join(ROOT, 'src/services/lessonAssessmentEngine.js')).href);
}

function makePool(prefix, count, difficulty = 'متوسط') {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}_${i}`,
    type: 'choice',
    question: `${prefix} سؤال رقم ${i + 1}`,
    options: ['أ', 'ب', 'ج', 'د'],
    correctIndex: i % 4,
    hint: `توضيح السؤال ${prefix} رقم ${i + 1}`,
    difficulty,
    lessonTitle: prefix,
  }));
}

test('buildHomeworkQuestions yields >= 25 unique MCQs prioritizing lesson -> unit -> subject', async () => {
  const { buildHomeworkQuestions, HOMEWORK_MIN_QUESTIONS } = await loadEngine();
  assert.equal(HOMEWORK_MIN_QUESTIONS, 25);

  const lessonQs = makePool('الدرس', 10, 'سهل');
  const dupLessonQ = { ...lessonQs[0] };
  const unitQs = [...makePool('الوحدة', 12, 'متوسط'), dupLessonQ];
  const subjectQs = makePool('المادة', 20, 'صعب');

  const hw = buildHomeworkQuestions({
    lessonQuestions: lessonQs,
    unitQuestions: unitQs,
    subjectQuestions: subjectQs,
  });

  assert.equal(hw.length, 25);
  assert.equal(hw[0].lessonTitle, 'الدرس');
  assert.equal(hw[10].lessonTitle, 'الوحدة');
  assert.equal(hw[22].lessonTitle, 'المادة');
  const uniq = new Set(hw.map((q) => q.question));
  assert.equal(uniq.size, 25);
});

test('buildMasteryExamQuestions yields >= 10 MCQs and avoids excluded homework questions when extras exist', async () => {
  const { buildMasteryExamQuestions, EXAM_MIN_QUESTIONS, normalizeQuestionKey } = await loadEngine();
  assert.equal(EXAM_MIN_QUESTIONS, 10);

  const lessonQs = makePool('الدرس', 10, 'سهل');
  const unitQs = makePool('الوحدة', 15, 'متوسط');
  const excludeKeys = lessonQs.map((q) => normalizeQuestionKey(q.question));

  const exam = buildMasteryExamQuestions({
    lessonQuestions: lessonQs,
    unitQuestions: unitQs,
    excludeKeys,
  });

  assert.equal(exam.length, 10);
  for (const q of exam) {
    assert.ok(!excludeKeys.includes(normalizeQuestionKey(q.question)), 'Exam should prefer unseen questions');
  }
});

test('analyzeAssessmentGaps enforces 70% pass gate and builds supportive gap analysis', async () => {
  const { analyzeAssessmentGaps, EXAM_PASS_PERCENT } = await loadEngine();
  assert.equal(EXAM_PASS_PERCENT, 70);

  const qs = makePool('قانون أوم', 10, 'متوسط');
  const passingAnswers = {};
  const failingAnswers = {};
  qs.forEach((q, idx) => {
    passingAnswers[idx] = idx < 7 ? q.correctIndex : (q.correctIndex + 1) % 4; // 70%
    failingAnswers[idx] = idx < 6 ? q.correctIndex : (q.correctIndex + 1) % 4; // 60%
  });

  const passRes = analyzeAssessmentGaps({
    mode: 'exam',
    questions: qs,
    answers: passingAnswers,
    lessonTitle: 'قانون أوم',
  });
  assert.equal(passRes.scorePercent, 70);
  assert.equal(passRes.passed, true);
  assert.equal(passRes.weakGaps.length, 3);
  assert.equal(passRes.masteredConcepts.length, 1);
  assert.match(passRes.headline, /مبروك|المستوى التالي/);

  const failRes = analyzeAssessmentGaps({
    mode: 'exam',
    questions: qs,
    answers: failingAnswers,
    lessonTitle: 'قانون أوم',
  });
  assert.equal(failRes.scorePercent, 60);
  assert.equal(failRes.passed, false);
  assert.equal(failRes.weakGaps.length, 4);
  assert.match(failRes.supportiveNote, /70%/);
});

test('Stage C UI components use React.memo, fontSize >= 12px, and api/ stays strictly 3 files', () => {
  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);

  for (const rel of [
    'src/components/assessment/GapAnalysisView.js',
    'src/components/assessment/LessonAssessmentModal.js',
    'src/components/assessment/LessonActionSheetModal.js',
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
