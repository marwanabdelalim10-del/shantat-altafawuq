/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Phase 35: Engine v5 removes artificial 6-scene/6-point caps and validates sceneVisual types', () => {
  const constants = require(path.join(ROOT, 'api/_lib/tutor/constants.js'));
  const bigLesson = Array.from({ length: 10 }, (_, i) => ({
    title: `مشهد رقم ${i + 1}`,
    boardTitle: `عنوان علمي مفصل للمشهد ${i + 1}`,
    boardPoints: Array.from({ length: 9 }, (__, j) => `نقطة علمية مكتملة ${j + 1}`),
    beatExplanations: Array.from({ length: 9 }, (__, j) => `شرح تفصيلي واضح للنقطة ${j + 1}`),
    speechText: `شرح علمي كامل للمشهد رقم ${i + 1} دون أي اختصار مخل.`,
    sceneVisual: {
      type: ['concept_bridge', 'evidence_chain', 'rhetoric_map', 'grammar_tree', 'exam_compare'][i % 5],
      header: `لوحة ${i + 1}`,
    },
  }));
  const sanitized = constants.sanitizeSegments(bigLesson);
  assert.ok(Array.isArray(sanitized));
  assert.equal(sanitized.length, 10, 'Engine v5 must preserve >6 scenes for long lessons');
  assert.equal(sanitized[0].boardPoints.length, 9, 'Engine v5 must preserve >6 board points per scene');
  assert.equal(sanitized[0].sceneVisual.type, 'concept_bridge');
});

test('Phase 35: Strict Subject & Lesson Scope Lock blocks cross-subject drift at 0 token cost', () => {
  const { detectOutOfScopeSubject } = require(path.join(ROOT, 'api/_lib/tutor/constants.js'));

  const drift = detectOutOfScopeSubject({
    subjectId: 'arabic',
    lessonTitle: 'إرادة التغيير',
    message: 'اشرحلي قانون كيرشوف في الفيزياء',
  });
  assert.ok(drift && drift.matchedSubject === 'physics');

  const inScope = detectOutOfScopeSubject({
    subjectId: 'arabic',
    lessonTitle: 'إرادة التغيير',
    message: 'إعراب كلمة ضئيلاً في درس إرادة التغيير إيه؟',
  });
  assert.equal(inScope, null);

  // Arabic grammar المشتقات must never falsely trigger Math
  const arabicDeriv = detectOutOfScopeSubject({
    subjectId: 'arabic',
    lessonTitle: 'الأبنية والمشتقات',
    message: 'اشرحلي اسم الفاعل في المشتقات',
  });
  assert.equal(arabicDeriv, null);
});

test('Phase 35: Gemini Engine v5 uses valid Gemini 2.5 models, 8192/2048 tokens, RAG, and zero word-count caps', () => {
  const geminiSrc = fs.readFileSync(path.join(ROOT, 'api/_lib/tutor/gemini.js'), 'utf8');
  const storageSrc = fs.readFileSync(path.join(ROOT, 'api/_lib/tutor/storage.js'), 'utf8');
  const tutorSrc = fs.readFileSync(path.join(ROOT, 'api/tutor.js'), 'utf8');

  assert.ok(geminiSrc.includes("'gemini-2.5-flash'"));
  assert.ok(geminiSrc.includes("'gemini-2.5-pro'"));
  assert.ok(!geminiSrc.includes('gemini-3.5-flash-lite'), 'Old invalid model name must be removed');
  assert.ok(!geminiSrc.includes('gemini-3.8-flash'), 'Old invalid model name must be removed');
  assert.ok(geminiSrc.includes('maxOutputTokens: 8192'));
  assert.ok(geminiSrc.includes('maxOutputTokens: 2048'));
  assert.ok(!geminiSrc.includes('6 إلى 11 كلمة'), 'Artificial word-count cap must be removed');
  assert.ok(geminiSrc.includes('الاكتمال العلمي 100%'));
  assert.ok(storageSrc.includes('async function fetchLessonRagContext'));
  assert.ok(tutorSrc.includes('detectOutOfScopeSubject'));
  assert.ok(tutorSrc.includes('fetchLessonRagContext'));
});

test('Phase 35: Knowunity-grade UX widgets exist and wire cleanly into TutorModal with 3-function api/ cap', () => {
  const tutorModalSrc = fs.readFileSync(path.join(ROOT, 'src/screens/TutorModal.js'), 'utf8');
  for (const rel of [
    'src/components/tutor/FocusTimerPill.js',
    'src/components/tutor/StackedFlashcardsDeck.js',
    'src/components/tutor/MathSymbolsBar.js',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing component: ${rel}`);
  }
  assert.ok(tutorModalSrc.includes('<FocusTimerPill'));
  assert.ok(tutorModalSrc.includes('<StackedFlashcardsDeck'));
  assert.ok(tutorModalSrc.includes('<MathSymbolsBar'));
  assert.ok(tutorModalSrc.includes('lessonSlug: activeLesson?.lessonSlug'));
  assert.ok(tutorModalSrc.includes('الفكرة ببساطة'));

  const topApiFiles = fs.readdirSync(path.join(ROOT, 'api')).filter((f) => f.endsWith('.js'));
  assert.equal(topApiFiles.length, 3, 'api/ must strictly remain 3 top-level serverless files');
});
