const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase33: SMART_INSIGHT_VARIANTS rotates all 3 approved positive titles without repetition', async () => {
  const {
    SMART_INSIGHT_VARIANTS,
    getSmartInsightVariant,
    getFocusWakeUpFeedback,
    getInteractiveClickFeedback,
    deriveSegmentBoardInteraction,
  } = await import('../src/utils/tutorBoardInteractions.js');

  assert.equal(SMART_INSIGHT_VARIANTS.length, 3);
  const titles = SMART_INSIGHT_VARIANTS.map((v) => v.title);
  assert.ok(titles.some((t) => t.includes('💎 لمحة المتفوقين (سرّ الدرجة النهائية)')));
  assert.ok(titles.some((t) => t.includes('🔑 مفتاح الحل الذكي في الامتحان')));
  assert.ok(titles.some((t) => t.includes('🎯 تفرقة في 10 ثواني (خلي عينك لماحة)')));

  // Rotating across 3 consecutive segIdx values produces all 3 distinct titles
  const seen = new Set([
    getSmartInsightVariant(0, 'الاشتقاق').id,
    getSmartInsightVariant(1, 'الاشتقاق').id,
    getSmartInsightVariant(2, 'الاشتقاق').id,
  ]);
  assert.equal(seen.size, 3);

  // Mode-specific 5s wake-up focus alerts (calm / fun / strict)
  const calmWake = getFocusWakeUpFeedback('calm', 'أحمد', 'صفر');
  const funWake = getFocusWakeUpFeedback('fun', 'أحمد', 'صفر');
  const strictWake = getFocusWakeUpFeedback('strict', 'أحمد', 'صفر');

  assert.equal(calmWake.mascotEmotion, 'talking');
  assert.match(calmWake.spokenText, /معانا ومركز/);
  assert.match(calmWake.spokenText, /صفر/);

  assert.equal(funWake.mascotEmotion, 'talking_fun');
  assert.match(funWake.spokenText, /معانا ومركز/);

  assert.equal(strictWake.mascotEmotion, 'angry');
  assert.match(strictWake.spokenText, /معانا ومركز ولا سرحت/);

  // Direct student click feedback
  const rightClick = getInteractiveClickFeedback('fun', true, 'صفر');
  assert.equal(rightClick.mascotEmotion, 'celebrating');
  assert.match(rightClick.bannerText, /\+10 XP/);

  const derived = deriveSegmentBoardInteraction(
    {
      checkpoint: {
        prompt: 'مشتقة الثابت تساوي؟',
        options: ['صفر', 'واحد'],
        correctIndex: 0,
      },
    },
    0
  );
  assert.equal(derived.options.length, 2);
});

test('phase33: TutorModal, SmartWhiteboard, and CinemaWhiteboardModal wire 5s countdown, persona focus wake-up, and rotating insight card', () => {
  const tutorSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'TutorModal.js'), 'utf8');
  const cinemaSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'tutor', 'CinemaWhiteboardModal.js'), 'utf8');
  const smartSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'SmartWhiteboard.js'), 'utf8');
  const cardSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'tutor', 'BoardLiveCheckCard.js'), 'utf8');

  assert.match(tutorSrc, /interactive_check/);
  assert.match(tutorSrc, /triggerInteractionFocusWakeUp/);
  assert.match(tutorSrc, /handleSelectLiveInteractionOption/);
  assert.match(tutorSrc, /let left = 5/);

  assert.match(cinemaSrc, /BoardLiveCheckCard/);
  assert.match(cinemaSrc, /BoardSmartInsightCard/);
  assert.match(smartSrc, /BoardLiveCheckCard/);
  assert.match(smartSrc, /BoardSmartInsightCard/);
  assert.match(cardSrc, /أنا مركز معاك يا سَند/);

  const apiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(apiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});

test('phase33: Arabic lessons (including المشتقات) never hijack to Math Calculus and TutorModal supports subject switching', async () => {
  const { buildInstantMasterLesson } = await import('../src/data/instantMasterLessons.js');
  const arabDeriv = buildInstantMasterLesson({
    subjectId: 'arabic',
    subjectName: 'اللغة العربية',
    lessonTitle: 'المشتقات وإعمالها',
    tutorMode: 'calm',
  });
  assert.doesNotMatch(arabDeriv.segments[0].boardTitle, /الاشتقاق/);
  assert.match(arabDeriv.segments[0].boardTitle, /المشتقات/);

  const appSrc = fs.readFileSync(path.join(ROOT, 'App.js'), 'utf8');
  const tutorSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'TutorModal.js'), 'utf8');
  assert.match(appSrc, /onSelectSubject=\{\(nextSubjId\)/);
  assert.match(tutorSrc, /pickedBySubject/);
  assert.match(tutorSrc, /trackObj\.subjects\.map/);
});
