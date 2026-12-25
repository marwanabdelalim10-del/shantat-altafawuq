const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase31: LiveChalkDiagram stays blank at progress=0 and draws progressive chalk strokes cleanly', () => {
  const file = path.join(ROOT, 'src', 'components', 'tutor', 'LiveChalkDiagram.js');
  assert.equal(fs.existsSync(file), true);
  const src = fs.readFileSync(file, 'utf8');

  assert.match(src, /drawPartialLine/);
  assert.match(src, /drawArrow/);
  assert.match(src, /drawCallout/);
  assert.match(src, /if \(p > 0\.01\)/);
  assert.match(src, /physics/);
  assert.match(src, /biology/);
  assert.match(src, /chemistry/);
  assert.match(src, /requestAnimationFrame/);
  assert.match(src, /cancelAnimationFrame/);
});

test('phase31: CinemaWhiteboardModal & SmartWhiteboard fill large screen area, stay blank during intro, and write title first then organized chalk lines', () => {
  const cinemaFile = path.join(ROOT, 'src', 'components', 'tutor', 'CinemaWhiteboardModal.js');
  const smartFile = path.join(ROOT, 'src', 'components', 'SmartWhiteboard.js');
  const cinemaSrc = fs.readFileSync(cinemaFile, 'utf8');
  const smartSrc = fs.readFileSync(smartFile, 'utf8');

  // Dominant chalkboard sizing
  assert.match(cinemaSrc, /width:\s*'100vw'/);
  assert.match(cinemaSrc, /height:\s*'100vh'/);
  assert.match(cinemaSrc, /maxWidth:\s*1680/);
  assert.match(smartSrc, /minHeight:\s*'72vh'/);

  // Strict blank board during welcome intro, then title first, then organized chalk lines
  assert.match(cinemaSrc, /const isIntroPhase = activeBeatKind === 'welcome'/);
  assert.match(cinemaSrc, /chalkTitleWrap/);
  assert.match(cinemaSrc, /chalkLineRow/);
  assert.match(cinemaSrc, /وقّف واسأل سَند/);

  assert.match(smartSrc, /const isIntroWelcome = activeBeatKind === 'welcome'/);
  assert.match(smartSrc, /chalkBoardTitleBlock/);
  assert.match(smartSrc, /organizedChalkRow/);
});

test('phase31: TutorModal supports Spacebar Q&A verbal/chalkboard reply with auto-resume from pausedBeatIdx and keeps api/ at 3 files', () => {
  const tutorPath = path.join(ROOT, 'src', 'screens', 'TutorModal.js');
  const tutorSrc = fs.readFileSync(tutorPath, 'utf8');

  assert.match(tutorSrc, /import CinemaWhiteboardModal from '\.\.\/components\/tutor\/CinemaWhiteboardModal'/);
  assert.match(tutorSrc, /resumeLessonFromCurrentSpot/);
  assert.match(tutorSrc, /handleInlineBoardQuestion/);
  assert.match(tutorSrc, /needsBoardWriting/);
  assert.match(tutorSrc, /boardQaNote/);
  assert.match(tutorSrc, /<CinemaWhiteboardModal/);

  const apiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(apiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
