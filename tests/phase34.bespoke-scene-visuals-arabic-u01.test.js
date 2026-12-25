/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('Phase 34: All 5 Grade 12 Arabic Unit 1 lessons carry deep scholarly content and 5 distinct bespoke sceneVisual types', async () => {
  const { CURATED_ARABIC_UNIT1_LESSONS, findCuratedArabicLesson } = await import(
    '../src/data/curatedArabicUnit1.js'
  );
  const { buildInstantMasterLesson } = await import('../src/data/instantMasterLessons.js');

  const expectedTitles = [
    'إرادة التغيير',
    'أبو الريحان البيروني',
    'القدس مدينة عربية إسلامية',
    'العلم في الإسلام',
    'قيم إنسانية',
  ];

  const allLessons = Object.values(CURATED_ARABIC_UNIT1_LESSONS);
  assert.equal(allLessons.length, 5);

  const requiredVisualTypes = [
    'concept_bridge',
    'evidence_chain',
    'rhetoric_map',
    'grammar_tree',
    'exam_compare',
  ];

  for (const title of expectedTitles) {
    const curated = findCuratedArabicLesson(title);
    assert.ok(curated, `Curated lesson missing for: ${title}`);
    assert.equal(curated.segments.length, 5, `${title} must have 5 full scenes`);

    const seenTypes = curated.segments.map((s) => s.sceneVisual && s.sceneVisual.type);
    assert.deepEqual(
      seenTypes,
      requiredVisualTypes,
      `${title} must have 5 distinct bespoke visual types without repeating the same diagram`
    );

    for (const seg of curated.segments) {
      assert.ok(seg.boardTitle && seg.boardTitle.length >= 6, `${title}: boardTitle too short`);
      assert.ok(Array.isArray(seg.boardPoints) && seg.boardPoints.length >= 3, `${title}: needs >=3 rich board points`);
      assert.ok(Array.isArray(seg.beatExplanations) && seg.beatExplanations.length >= 3, `${title}: needs >=3 beat explanations`);
      assert.ok(seg.speechText && seg.speechText.length >= 60, `${title}: speechText must be deep scholarly explanation`);
      assert.ok(seg.sceneVisual && seg.sceneVisual.header, `${title}: sceneVisual must have a bespoke header`);
    }

    // Verify 0ms instant master lesson picks curated deep lesson directly for Arabic
    const instant = buildInstantMasterLesson({
      subjectId: 'arabic',
      subjectName: 'اللغة العربية',
      lessonTitle: title,
      tutorMode: 'calm',
    });
    assert.ok(instant && Array.isArray(instant.segments) && instant.segments.length === 5);
    assert.equal(instant.segments[0].sceneVisual.type, 'concept_bridge');
    assert.equal(instant.segments[4].sceneVisual.type, 'exam_compare');
    // Must not downgrade to generic placeholder wording
    assert.ok(!instant.segments[0].speechText.includes('ماذا يقصد درس'), `${title} must not use generic placeholder text`);
  }
});

test('Phase 34: LiveChalkDiagram renders all 5 bespoke sceneVisual modes and hides repetitive boilerplate buttons', () => {
  const diagramSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/LiveChalkDiagram.js'),
    'utf8'
  );
  for (const fn of [
    'drawSceneConceptBridge',
    'drawSceneEvidenceChain',
    'drawSceneRhetoricMap',
    'drawSceneGrammarTree',
    'drawSceneExamCompare',
    'drawCustomSceneVisual',
  ]) {
    assert.ok(diagramSrc.includes(`function ${fn}`), `Missing renderer ${fn} in LiveChalkDiagram.js`);
  }
  assert.ok(
    diagramSrc.includes('hasBespokeSceneVisual'),
    'LiveChalkDiagram must detect sceneVisual and suppress generic concept boilerplate'
  );
});

test('Phase 34: CinemaWhiteboardModal & SmartWhiteboard pass sceneVisual and do not truncate scholarly lines with ellipsis', () => {
  const cinemaSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/tutor/CinemaWhiteboardModal.js'),
    'utf8'
  );
  const smartSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/SmartWhiteboard.js'),
    'utf8'
  );

  assert.ok(cinemaSrc.includes('sceneVisual={segment.sceneVisual'), 'CinemaWhiteboardModal must pass sceneVisual');
  assert.ok(smartSrc.includes('sceneVisual={segment.sceneVisual'), 'SmartWhiteboard must pass sceneVisual');
  assert.ok(!cinemaSrc.includes('toConciseBoardCue('), 'CinemaWhiteboardModal must not truncate board points with toConciseBoardCue');
  assert.ok(!smartSrc.includes('toConciseBoardCue('), 'SmartWhiteboard must not truncate board points with toConciseBoardCue');
});

test('Phase 34: TutorModal protects curated sceneVisual lessons from downgrade and api/ preserves sceneVisual & 3-function cap', () => {
  const tutorModalSrc = fs.readFileSync(path.join(ROOT, 'src/screens/TutorModal.js'), 'utf8');
  assert.ok(
    tutorModalSrc.includes('localHasBespokeVisuals') && tutorModalSrc.includes('serverHasBespokeVisuals'),
    'TutorModal must not overwrite local bespoke sceneVisual lessons with older non-visual remote rows'
  );

  const constants = require(path.join(ROOT, 'api/_lib/tutor/constants.js'));
  const sanitized = constants.sanitizeSegments([
    {
      title: 'مشهد 1',
      boardTitle: 'إرادة التغيير',
      boardPoints: ['نقطة علمية 1', 'نقطة علمية 2'],
      speechText: 'شرح علمي مفصل للدرس.',
      sceneVisual: { type: 'concept_bridge', header: 'جسر الفهم' },
    },
    {
      title: 'مشهد 2',
      boardTitle: 'الأدلة',
      boardPoints: ['دليل 1', 'دليل 2'],
      speechText: 'شرح الأدلة.',
      sceneVisual: { type: 'evidence_chain', header: 'سلسلة الأدلة' },
    },
    {
      title: 'مشهد 3',
      boardTitle: 'البلاغة',
      boardPoints: ['بلاغة 1', 'بلاغة 2'],
      speechText: 'شرح البلاغة.',
      sceneVisual: { type: 'rhetoric_map', header: 'خريطة البلاغة' },
    },
  ]);
  assert.ok(Array.isArray(sanitized) && sanitized.length === 3);
  assert.equal(sanitized[0].sceneVisual.type, 'concept_bridge');
  assert.equal(sanitized[2].sceneVisual.type, 'rhetoric_map');

  const topApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'));
  assert.equal(topApiFiles.length, 3, 'api/ must strictly remain 3 top-level serverless files');
});
