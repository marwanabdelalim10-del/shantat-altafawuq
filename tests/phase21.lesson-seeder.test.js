const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const {
  parseMarkdownCurriculum,
  parseSeedInputFile,
  buildSeedJobList,
  validateSeedQuestionBank,
} = require('../scripts/lib/seedHelpers');

const ROOT = process.cwd();

test('parseSeedInputFile parses sample JSON pack and Markdown curriculum cleanly', () => {
  const samplePath = path.join(ROOT, 'scripts/curriculum-inbox/sample.lesson-pack.json');
  const parsed = parseSeedInputFile(samplePath);
  assert.equal(parsed.lessons.length, 1);
  assert.equal(parsed.lessons[0].subjectId, 'physics');
  assert.equal(parsed.lessons[0].lessonTitle, 'المقاومة الكهربية والمقاومة النوعية');
  assert.equal(parsed.questions.length, 1);

  const md = [
    '# الفصل الأول: الكهربية',
    '## قانون أوم',
    '- شدة التيار تتناسب طرديًا مع فرق الجهد عند ثبوت درجة الحرارة',
    '- وحدة المقاومة هي الأوم',
  ].join('\n');
  const mdLessons = parseMarkdownCurriculum(md, {
    gradeId: '3sec',
    subjectId: 'physics',
    subjectName: 'الفيزياء',
  });
  assert.equal(mdLessons.length, 1);
  assert.equal(mdLessons[0].unitTitle, 'الفصل الأول: الكهربية');
  assert.equal(mdLessons[0].lessonTitle, 'قانون أوم');
  assert.equal(mdLessons[0].lessonFacts.length, 2);
});

test('buildSeedJobList creates 3 distinct canonical keys across calm, fun, strict modes', () => {
  const jobs = buildSeedJobList({
    lessons: [
      {
        gradeId: '3sec',
        subjectId: 'physics',
        lessonTitle: 'قانون أوم',
        lessonFacts: [],
      },
    ],
    modes: ['calm', 'fun', 'strict', 'FUN'],
  });
  assert.equal(jobs.length, 3);
  const keys = new Set(jobs.map((j) => j.lessonKey));
  assert.equal(keys.size, 3);
  assert.ok(jobs.some((j) => j.lessonKey.endsWith('::mode_fun')));
  assert.ok(jobs.some((j) => j.lessonKey.endsWith('::mode_strict')));
});

test('validateSeedQuestionBank separates valid MCQs from malformed items', () => {
  const res = validateSeedQuestionBank([
    {
      type: 'choice',
      question: 'ما وحدة شدة التيار؟',
      options: ['الأمبير', 'الفولت'],
      correctIndex: 0,
      hint: 'تقاس شدة التيار بالأمبير.',
    },
    {
      type: 'essay',
      question: 'سؤال مقالي مرفوض',
    },
    {
      type: 'choice',
      question: 'سؤال بدون شرح',
      options: ['أ', 'ب'],
      correctIndex: 0,
      hint: '',
    },
  ]);
  assert.equal(res.valid.length, 1);
  assert.equal(res.errors.length, 2);
});

test('seed-lessons CLI dry-run exits 0 cleanly and api/ stays strictly 3 files', () => {
  const output = execFileSync(
    process.execPath,
    [
      path.join(ROOT, 'scripts/seed-lessons.js'),
      '--input',
      path.join(ROOT, 'scripts/curriculum-inbox/sample.lesson-pack.json'),
      '--dry-run',
    ],
    { encoding: 'utf8' }
  );
  assert.match(output, /Lessons found: 1/);
  assert.match(output, /Seed jobs \(lessons x modes\): 3/);
  assert.match(output, /Questions validated: 1 valid, 0 invalid/);
  assert.match(output, /Dry-run mode active/);

  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);
});
