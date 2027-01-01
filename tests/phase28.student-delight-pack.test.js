const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase28: StudentPowerPackCard covers all 4 student personas with color mastery bar', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'hub', 'StudentPowerPackCard.js'),
    'utf8'
  );
  assert.match(src, /ابدأ بـ 3 أسئلة فقط/);
  assert.match(src, /خطة 25 دقيقة اليوم/);
  assert.match(src, /وضع المتفوقين والتريكات/);
  assert.match(src, /امتحان كل أخطائي/);
  assert.match(src, /masteryColor/);
});

test('phase28: OfficialExamsModal displays average seconds per question on submit', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'hub', 'OfficialExamsModal.js'),
    'utf8'
  );
  assert.match(src, /متوسط زمن السؤال/);
  assert.match(src, /totalExamSec - remainingSec/);
});

test('phase28: TutorModal exposes simple ELI5 re-explain button and api/ remains 3 files', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'TutorModal.js'), 'utf8');
  assert.match(src, /مش فاهم خالص — اشرحلي ببساطة جدًا/);
  assert.match(src, /خامسة ابتدائي/);

  const topLevelApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(topLevelApiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
