const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = process.cwd();

async function loadPdfService() {
  return import(pathToFileURL(path.join(ROOT, 'src/services/pdfExportService.js')).href);
}

test('Style 2 Luxury Lavender PDF builders generate branded RTL A4 HTML and escape XSS payloads', async () => {
  const {
    escapeHtml,
    buildLessonPdfHtml,
    buildHomeworkBeforePdfHtml,
    buildExamPdfHtml,
    buildAssessmentAfterPdfHtml,
  } = await loadPdfService();

  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');

  const sampleQs = [
    {
      question: 'وحدة المقاومة النوعية؟ <script>evil()</script>',
      options: ['أوم/متر', 'أوم.متر', 'فولت', 'أمبير'],
      correctIndex: 1,
      hint: 'من القانون R = ρe × L / A',
      difficulty: 'سهل',
    },
  ];

  const lessonHtml = buildLessonPdfHtml({
    gradeName: 'الصف الثالث الثانوي',
    subjectName: 'الفيزياء',
    unitTitle: 'الكهربية',
    lessonTitle: 'المقاومة الكهربية',
    tutorMode: 'fun',
    segments: [
      {
        title: '1. القانون',
        boardTitle: 'قانون المقاومة',
        boardPoints: ['R = ρe × (L / A)'],
        examKeywords: [{ clue: 'أُعيد تشكيله', action: 'المقاومة تزيد n²' }],
        trapWrong: 'تزداد المقاومة النوعية',
        trapRight: 'تظل ثابتة لنفس المادة والحرارة',
      },
    ],
  });

  const hwBeforeHtml = buildHomeworkBeforePdfHtml({
    studentName: 'أحمد <img src=x onerror=1>',
    gradeName: '3 ثانوي',
    subjectName: 'الفيزياء',
    lessonTitle: 'المقاومة الكهربية',
    questions: sampleQs,
  });

  const examHtml = buildExamPdfHtml({
    studentName: 'أحمد',
    gradeName: '3 ثانوي',
    subjectName: 'الفيزياء',
    lessonTitle: 'المقاومة الكهربية',
    questions: sampleQs,
    passPercent: 70,
  });

  const afterHtml = buildAssessmentAfterPdfHtml({
    studentName: 'أحمد',
    gradeName: '3 ثانوي',
    subjectName: 'الفيزياء',
    lessonTitle: 'المقاومة الكهربية',
    questions: sampleQs,
    answers: { 0: 1 },
    analysis: {
      mode: 'homework',
      scorePercent: 100,
      correctCount: 1,
      totalCount: 1,
      passed: true,
      headline: 'ممتاز يا بطل',
      supportiveNote: 'أتقنت الدرس بالكامل',
    },
  });

  for (const [label, html] of [
    ['lesson', lessonHtml],
    ['hwBefore', hwBeforeHtml],
    ['exam', examHtml],
    ['after', afterHtml],
  ]) {
    assert.match(html, /dir="rtl"/, `${label} must be RTL`);
    assert.match(html, /#4C1D95/, `${label} must use Luxury Lavender primary color`);
    assert.match(html, /#0E7490/, `${label} must use Luxury Lavender cyan accent`);
    assert.match(html, /mascot-3d\.png/, `${label} must include 3D mascot image`);
    assert.match(html, /@page\s*\{\s*size:\s*A4/, `${label} must declare A4 @page`);
    assert.match(html, /print-color-adjust:\s*exact/, `${label} must force exact print colors`);
    assert.ok(!html.includes('<script>evil()</script>'), `${label} must escape script tags`);
    assert.ok(!html.includes('<img src=x onerror=1>'), `${label} must escape injected img tags`);
  }

  assert.match(lessonHtml, /فخ الامتحان والزيتونة/);
  assert.match(hwBeforeHtml, /قبل الحل/);
  assert.match(examHtml, /70%/);
  assert.match(afterHtml, /100%/);
});

test('public/mascot-3d.png exists, fontSize >= 12px on touched UI, and api/ stays strictly 3 files', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'public/mascot-3d.png')), 'public/mascot-3d.png must exist');

  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);

  for (const rel of [
    'src/components/assessment/LessonActionSheetModal.js',
    'src/components/assessment/LessonAssessmentModal.js',
    'src/components/assessment/GapAnalysisView.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/fontSize\s*:\s*([0-9.]+)/g)) {
      assert.ok(Number(m[1]) >= 12, `${rel} has fontSize ${m[1]} < 12`);
    }
  }
});
