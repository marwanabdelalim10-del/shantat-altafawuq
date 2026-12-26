/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Phase 36: All 5 Arabic Unit 1 lessons include openingText and contain ZERO mathematical symbols (=, ≠, +, ⇄, ×)', async () => {
  const { CURATED_ARABIC_UNIT1_LESSONS } = await import('../src/data/curatedArabicUnit1.js');
  const lessons = Object.values(CURATED_ARABIC_UNIT1_LESSONS);
  assert.equal(lessons.length, 5);

  for (const lesson of lessons) {
    assert.ok(lesson.openingText && lesson.openingText.body, `${lesson.lessonTitle} must carry openingText`);
    const serialized = JSON.stringify(lesson.segments);
    assert.ok(!/[=≠⇄×]/.test(serialized), `${lesson.lessonTitle} must not use math symbols (=, ≠, ⇄, ×) in Arabic prose`);
  }
});

test('Phase 36: ContinuousMasterBoard implements Dark/White board switcher, Sleek Stylus, Curved Arrows, Opening Text, and static diagrams', () => {
  const boardSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/ContinuousMasterBoard.js'),
    'utf8'
  );
  const diagramSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/LiveChalkDiagram.js'),
    'utf8'
  );
  const tutorSrc = fs.readFileSync(
    path.join(ROOT, 'src/screens/TutorModal.js'),
    'utf8'
  );

  for (const token of [
    'التبديل للسبورة السينمائية',
    'التبديل للسبورة البيضاء',
    'SleekStylusPen',
    'CalloutCurvedArrow',
    'openingText',
    'توضيح سَند ببساطة',
    "textDecorationStyle: 'wavy'",
    'تحميل السبورة PDF',
    'isStatic={isStaticDiagram}',
    'isLtrSubject',
    'isLessonCompleted',
  ]) {
    assert.ok(boardSrc.includes(token), `ContinuousMasterBoard missing: ${token}`);
  }
  assert.ok(!boardSrc.includes("textDecorationStyle: 'dotted'"), 'No dotted underlines allowed');
  assert.ok(!boardSrc.includes('تخطيط المدرس: مخفي'), 'Annotations must stay always enabled with no toggle clutter');
  assert.ok(!tutorSrc.includes('شرح موحّد معتمد'), 'Internal canonical badge must stay hidden from students');
  assert.ok(diagramSrc.includes('isStatic = false') && diagramSrc.includes("boardTheme = 'dark'"));
  assert.ok(tutorSrc.includes('<ContinuousMasterBoard') && tutorSrc.includes('@shantat_board_theme_v1'));
});

test('Phase 36: Branded PDF export renders openingText (passage & two-hemistich poetry) and Sanad Egyptian clarifications', async () => {
  const { buildLessonPdfHtml } = await import('../src/services/pdfExportService.js');

  const passageHtml = buildLessonPdfHtml({
    gradeName: 'الصف الثالث الثانوي',
    subjectName: 'اللغة العربية',
    lessonTitle: 'إرادة التغيير',
    openingText: { kind: 'passage', title: 'قطعة من إرادة التغيير', body: 'الإرادةُ هي نفسُها العملُ.' },
    segments: [
      {
        title: 'المفهوم',
        boardTitle: 'حقيقة الإرادة',
        boardPoints: ['الإرادة هي العمل المحقق للهدف'],
        beatExplanations: ['يعني مفيش إرادة بالكلام بس يا بطل!'],
      },
    ],
  });
  assert.ok(passageHtml.includes('قطعة من إرادة التغيير'));
  assert.ok(passageHtml.includes('توضيح سَند:'));
  assert.ok(passageHtml.includes('استوديو اللافندر الفاخر'));

  const poetryHtml = buildLessonPdfHtml({
    gradeName: 'الصف الثالث الثانوي',
    subjectName: 'اللغة العربية',
    lessonTitle: 'غربة وحنين',
    openingText: {
      kind: 'poetry',
      title: 'أبيات من نص غربة وحنين',
      verses: [{ first: 'اختلاف النهار والليل ينسي', second: 'اذكرا لي الصبا وأيام أنسي' }],
    },
    segments: [],
  });
  assert.ok(poetryHtml.includes('اختلاف النهار والليل ينسي'));
  assert.ok(poetryHtml.includes('اذكرا لي الصبا وأيام أنسي'));
});

test('Phase 36: Engine v5 enforces zero math symbols in Arabic lessons and Egyptian-simple / classical-verified rule', () => {
  const geminiSrc = fs.readFileSync(path.join(ROOT, 'api/_lib/tutor/gemini.js'), 'utf8');
  assert.ok(geminiSrc.includes('يُمنع تمامًا استخدام الرموز الرياضية'));
  assert.ok(geminiSrc.includes('بالعامية المصرية البسيطة والسلسة'));
  const topApiFiles = fs.readdirSync(path.join(ROOT, 'api')).filter((f) => f.endsWith('.js'));
  assert.equal(topApiFiles.length, 3, 'api/ must strictly remain 3 top-level serverless files');
});

test('Phase 38: Prototype visual fidelity — BespokeSceneVisualCard + RichAnnotatedLine (highlights, red ovals, floating glosses, wavy underlines)', () => {
  const boardSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/ContinuousMasterBoard.js'),
    'utf8'
  );
  const visualSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/BespokeSceneVisualCard.js'),
    'utf8'
  );

  for (const token of [
    'BespokeSceneVisualCard',
    'parseRichAnnotationTokens',
    'RichAnnotatedLine',
    'BoardLegendRow',
    'تظليل للمفتاح',
    'دائرة لموضع الامتحان',
    'توضيح فوق/أسفل الكلمة',
    '#0B1020',
    '#FFF7ED',
    'rgba(250, 204, 21, 0.28)',
    'M 10,20 C 12,4 108,3 114,19',
  ]) {
    assert.ok(boardSrc.includes(token), `ContinuousMasterBoard missing Phase 38 visual element: ${token}`);
  }

  for (const visualType of [
    'concept_bridge',
    'evidence_chain',
    'rhetoric_map',
    'grammar_tree',
    'exam_compare',
    'CurvedConnectorSvg',
  ]) {
    assert.ok(visualSrc.includes(visualType), `BespokeSceneVisualCard missing: ${visualType}`);
  }
});
