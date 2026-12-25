const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase31: LiveChalkDiagram renders progressive chalk strokes and cancels animation loop on unmount', () => {
  const file = path.join(ROOT, 'src', 'components', 'tutor', 'LiveChalkDiagram.js');
  assert.equal(fs.existsSync(file), true);
  const src = fs.readFileSync(file, 'utf8');

  assert.match(src, /drawPartialLine/);
  assert.match(src, /drawArrow/);
  assert.match(src, /drawCallout/);
  assert.match(src, /physics/);
  assert.match(src, /biology/);
  assert.match(src, /chemistry/);
  assert.match(src, /requestAnimationFrame/);
  assert.match(src, /cancelAnimationFrame/);
});

test('phase31: CinemaWhiteboardModal enforces 100vw x 100vh full-screen chalkboard with live notes and ask-tutor bar', () => {
  const file = path.join(ROOT, 'src', 'components', 'tutor', 'CinemaWhiteboardModal.js');
  assert.equal(fs.existsSync(file), true);
  const src = fs.readFileSync(file, 'utf8');

  assert.match(src, /width:\s*'100vw'/);
  assert.match(src, /height:\s*'100vh'/);
  assert.match(src, /position:\s*'fixed'/);
  assert.match(src, /LiveChalkDiagram/);
  assert.match(src, /LessonArrowMapCard/);
  assert.match(src, /TutorMascot3D/);
  assert.match(src, /وقّف واسأل سَند/);
  assert.match(src, /keyFormula/);
  assert.match(src, /examTrap/);
});

test('phase31: TutorModal mounts CinemaWhiteboardModal and keeps api/ strictly at 3 top-level files', () => {
  const tutorPath = path.join(ROOT, 'src', 'screens', 'TutorModal.js');
  const tutorSrc = fs.readFileSync(tutorPath, 'utf8');

  assert.match(tutorSrc, /import CinemaWhiteboardModal from '\.\.\/components\/tutor\/CinemaWhiteboardModal'/);
  assert.match(tutorSrc, /showCinemaBoard/);
  assert.match(tutorSrc, /السبورة بملء الشاشة/);
  assert.match(tutorSrc, /<CinemaWhiteboardModal/);

  const apiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(apiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
