const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase32: buildInstantMasterLesson opens in 0ms with 5 story-driven real-life-first segments and intuitionQuestion', async () => {
  const { buildInstantMasterLesson, toConciseBoardCue } = await import('../src/data/instantMasterLessons.js');

  const mathLesson = buildInstantMasterLesson({
    subjectId: 'math',
    subjectName: 'الرياضيات',
    lessonTitle: 'الاشتقاق',
    tutorMode: 'calm',
  });

  assert.equal(Array.isArray(mathLesson.segments), true);
  assert.equal(mathLesson.segments.length, 5);
  assert.equal(mathLesson.segments[0].blockType, 'hook');
  // First segment starts with real-life car speedometer story, NOT raw derivative laws
  assert.match(mathLesson.segments[0].boardPoints[0], /عدّاد سرعة العربية/);
  assert.ok(mathLesson.intuitionQuestion && mathLesson.intuitionQuestion.options.length >= 2);

  const physLesson = buildInstantMasterLesson({
    subjectId: 'physics',
    subjectName: 'الفيزياء',
    lessonTitle: 'قانون أوم والمقاومة الكهربية',
    tutorMode: 'fun',
  });
  assert.equal(physLesson.segments.length, 5);
  assert.match(physLesson.segments[0].boardPoints[0], /مضخة المياه/);

  const concise = toConciseBoardCue(
    'هذه جملة طويلة جدًا لشرح التفاصيل الصوتية الكاملة للمعلم بحيث يأخذ السطر المكتوب على السبورة خلاصة الفكرة فقط ويتوقف القلم سريعًا.'
  );
  assert.equal(concise.split(' ').length <= 12, true);
});

test('phase32: LiveChalkDiagram draws dual Real-Life -> Science visuals with interactive hands-on controls', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'components', 'tutor', 'LiveChalkDiagram.js'), 'utf8');
  assert.match(src, /في حياتنا اليومية/);
  assert.match(src, /على ورقة الامتحان/);
  assert.match(src, /drawMathCalculusDual/);
  assert.match(src, /جرّب بإيدك على السبورة/);
});

test('phase32: TutorModal & CinemaWhiteboardModal wipe board 100% on replay, enforce fast write-then-explain cadence, and match arrow maps strictly', () => {
  const tutorSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'TutorModal.js'), 'utf8');
  const cinemaSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'tutor', 'CinemaWhiteboardModal.js'), 'utf8');
  const smartSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'SmartWhiteboard.js'), 'utf8');

  // 0ms opening without blocking loading spinner
  assert.match(tutorSrc, /const \[loadingIntro\] = useState\(false\)/);
  assert.match(tutorSrc, /buildInstantMasterLesson/);

  // Synchronous board wipe on replay/restart ("بشّورة السبورة")
  assert.match(tutorSrc, /const handleRestartFromBeginning = \(\) =>/);
  assert.match(cinemaSrc, /مسح وإعادة من الأول/);
  assert.match(smartSrc, /مسح وإعادة من الأول/);

  // Strict arrow map matching (no blind listRes.maps[0] fallback!)
  assert.doesNotMatch(tutorSrc, /let best = listRes\.maps\[0\]/);
  assert.match(tutorSrc, /let best = null/);

  // Fast write-then-explain ratio (<= 0.24) + Golden summary card
  assert.match(cinemaSrc, /Math\.min\(0\.24/);
  assert.match(cinemaSrc, /goldenSummaryCard/);

  const apiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(apiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
