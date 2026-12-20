const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { VALID_TUTOR_MODES, normalizeTutorMode, getTutorPersona } = require('../api/_lib/tutor/personas');
const { buildLessonKey, sanitizeCheckpoint, sanitizeSegments } = require('../api/_lib/tutor/constants');
const { buildPilotSegments, buildPilotUnitReview, buildPilotReply } = require('../api/_lib/tutor/pilots');

const ROOT = process.cwd();

test('normalizeTutorMode and getTutorPersona support calm, fun, strict with calm fallback', () => {
  assert.deepEqual(VALID_TUTOR_MODES, ['calm', 'fun', 'strict']);
  assert.equal(normalizeTutorMode('calm'), 'calm');
  assert.equal(normalizeTutorMode('FUN'), 'fun');
  assert.equal(normalizeTutorMode(' strict '), 'strict');
  assert.equal(normalizeTutorMode('unknown_mode'), 'calm');
  assert.equal(normalizeTutorMode(''), 'calm');
  assert.equal(getTutorPersona('calm').label, 'هادي');
  assert.equal(getTutorPersona('fun').label, 'مرح');
  assert.equal(getTutorPersona('strict').label, 'حازم');
});

test('fun persona uses respectful Egyptian humor and preserves 100% exam accuracy', () => {
  const fun = getTutorPersona('fun');
  assert.match(fun.promptDirective, /قلش|إفيهات/);
  assert.match(fun.promptDirective, /محترم/);
  assert.match(fun.promptDirective, /100%/);
  assert.match(fun.chatDirective, /ممنوع أي ألفاظ غير لائقة/);

  const strict = getTutorPersona('strict');
  assert.match(strict.promptDirective, /حازم/);
  assert.match(strict.promptDirective, /ممنوع تمامًا الإهانة/);
});

test('buildLessonKey stays backward-compatible for calm and isolates fun/strict cache keys', () => {
  const base = buildLessonKey({ gradeId: 'sec3', subjectId: 'physics', lessonTitle: 'قانون أوم' });
  const calmKey = buildLessonKey({ gradeId: 'sec3', subjectId: 'physics', lessonTitle: 'قانون أوم', tutorMode: 'calm' });
  const funKey = buildLessonKey({ gradeId: 'sec3', subjectId: 'physics', lessonTitle: 'قانون أوم', tutorMode: 'fun' });
  const strictKey = buildLessonKey({ gradeId: 'sec3', subjectId: 'physics', lessonTitle: 'قانون أوم', tutorMode: 'strict' });

  assert.equal(calmKey, base);
  assert.equal(funKey, `${base}::mode_fun`);
  assert.equal(strictKey, `${base}::mode_strict`);
  assert.notEqual(funKey, strictKey);
});

test('sanitizeSegments keeps valid checkpoints and drops malformed checkpoints safely', () => {
  const validCp = sanitizeCheckpoint({
    prompt: 'ما وحدة شدة التيار؟',
    options: ['الأمبير', 'الفولت', 'الأوم'],
    correctIndex: 0,
    feedbackRight: 'ممتاز!',
    feedbackWrong: 'راجع الوحدة.',
  });
  assert.deepEqual(validCp, {
    prompt: 'ما وحدة شدة التيار؟',
    options: ['الأمبير', 'الفولت', 'الأوم'],
    correctIndex: 0,
    feedbackRight: 'ممتاز!',
    feedbackWrong: 'راجع الوحدة.',
  });

  assert.equal(sanitizeCheckpoint({ prompt: 'سؤال', options: ['واحد فقط'], correctIndex: 0 }), null);
  assert.equal(sanitizeCheckpoint({ prompt: 'سؤال', options: ['أ', 'ب'], correctIndex: 5 }), null);

  const sanitized = sanitizeSegments([
    { title: '1', boardTitle: 'ب1', boardPoints: ['نقطة 1'], speechText: 'شرح 1', checkpoint: validCp },
    { title: '2', boardTitle: 'ب2', boardPoints: ['نقطة 2'], speechText: 'شرح 2', checkpoint: { prompt: 'خاطئ' } },
    { title: '3', boardTitle: 'ب3', boardPoints: ['نقطة 3'], speechText: 'شرح 3' },
  ]);
  assert.equal(sanitized.length, 3);
  assert.deepEqual(sanitized[0].checkpoint, validCp);
  assert.equal('checkpoint' in sanitized[1], false);
  assert.equal('checkpoint' in sanitized[2], false);
});

test('pilot lessons, reviews, and replies include checkpoints and reflect selected tutorMode', () => {
  const sampleFacts = [
    { question: 'ما وحدة المقاومة الكهربية؟', answer: 'الأوم', hint: 'تساوي فولت على أمبير' },
    { question: 'العلاقة بين المقاومة وطول السلك؟', answer: 'طردية', hint: 'بزيادة الطول تزداد المقاومة' },
  ];

  const calmSegs = buildPilotSegments({
    gradeId: 'sec3',
    subjectId: 'physics',
    subjectName: 'الفيزياء',
    lessonTitle: 'المقاومة الكهربية',
    lessonFacts: sampleFacts,
    tutorMode: 'calm',
  });
  const funSegs = buildPilotSegments({
    gradeId: 'sec3',
    subjectId: 'physics',
    subjectName: 'الفيزياء',
    lessonTitle: 'المقاومة الكهربية',
    lessonFacts: sampleFacts,
    tutorMode: 'fun',
  });
  const strictSegs = buildPilotSegments({
    gradeId: 'sec3',
    subjectId: 'physics',
    subjectName: 'الفيزياء',
    lessonTitle: 'المقاومة الكهربية',
    lessonFacts: sampleFacts,
    tutorMode: 'strict',
  });

  assert.ok(calmSegs[1].checkpoint && calmSegs[2].checkpoint && calmSegs[3].checkpoint);
  assert.notEqual(funSegs[0].speechText, calmSegs[0].speechText);
  assert.notEqual(strictSegs[0].speechText, calmSegs[0].speechText);
  assert.match(funSegs[0].speechText, /يا فنان|حمادة|فقاقه/);
  assert.match(strictSegs[0].speechText, /ركّز/);

  const reviewSegs = buildPilotUnitReview({
    subjectName: 'الفيزياء',
    unitTitle: 'الكهربية',
    lessonTitle: 'قانون أوم',
    lessonFacts: sampleFacts,
    tutorMode: 'fun',
  });
  assert.ok(reviewSegs[1].checkpoint);

  const funReply = buildPilotReply({
    message: 'كلمة مرور',
    lessonTitle: 'قانون أوم',
    subjectName: 'الفيزياء',
    tutorMode: 'fun',
  });
  assert.match(funReply.reply, /يا فنان/);
});

test('Stage A UI components are memoized, respect fontSize >= 12px, and api/ stays strictly 3 files', () => {
  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);

  for (const rel of [
    'src/components/tutor/TutorModePicker.js',
    'src/components/tutor/LessonCheckpointCard.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(src, /React\.memo\(/, `${rel} must be wrapped in React.memo`);
    const fontMatches = [...src.matchAll(/fontSize\s*:\s*([0-9.]+)/g)];
    assert.ok(fontMatches.length > 0, `${rel} must declare font sizes`);
    for (const m of fontMatches) {
      assert.ok(Number(m[1]) >= 12, `${rel} has fontSize ${m[1]} < 12`);
    }
  }
});
