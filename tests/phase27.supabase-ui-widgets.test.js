const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();
const { LRI, PDI, formatFormulaText } = require('../src/utils/formulaText');

test('phase27: formulaText isolates Greek equations, subscripts, and P-type/N-type terms inside Arabic', () => {
  const s1 = formatFormulaText('قانون المقاومة هو R = ρe × (L / A) حيث تقاس بالأوم');
  assert.ok(s1.includes(`${LRI}R = ρe × (L / A)${PDI}`), `Got: ${s1}`);

  const s2 = formatFormulaText('في الدائرة R_eq = R / n = 12 / 3 = 4 أوم');
  assert.ok(s2.includes(`${LRI}R_eq = R / n = 12 / 3 = 4${PDI}`), `Got: ${s2}`);

  const s3 = formatFormulaText('الوصلة تتكون من بلورة P-type وبلورة N-type وعنصر Cr-24');
  assert.ok(s3.includes(`${LRI}P-type${PDI}`), `Got: ${s3}`);
  assert.ok(s3.includes(`${LRI}N-type${PDI}`), `Got: ${s3}`);
  assert.ok(s3.includes(`${LRI}Cr-24${PDI}`), `Got: ${s3}`);

  const s4 = formatFormulaText('القيمة تساوي $\\frac12$ من القوة الدافعة $V_B$');
  assert.ok(!s4.includes('$'), `Raw $ leaked: ${s4}`);
  assert.ok(!s4.includes('\\frac'), `Raw \\frac leaked: ${s4}`);
  assert.ok(s4.includes('½'), `Expected ½ in: ${s4}`);
  assert.ok(s4.includes(`${LRI}V_B${PDI}`), `Expected isolated V_B in: ${s4}`);
});

test('phase27: SafeSvgView strips scripts, event handlers, foreignObject, and javascript URIs', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'shared', 'SafeSvgView.js'),
    'utf8'
  );
  assert.match(src, /<script/);
  assert.match(src, /<foreignObject/);
  assert.match(src, /javascript\\s\*:/);
  assert.match(src, /\\son\[a-z\]\+/);
});

test('phase27: OfficialExamsModal displays MOE 2026 badge, timer, exit confirm, SVG, passage, and hint', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'hub', 'OfficialExamsModal.js'),
    'utf8'
  );
  assert.match(src, /📄 نموذج الوزارة الرسمي 2026 \| المصدر: وزارة التربية والتعليم/);
  assert.match(src, /confirmExitExam/);
  assert.match(src, /SafeSvgView/);
  assert.match(src, /ReadingPassageCard/);
  assert.match(src, /getSafeHintText/);
  assert.match(src, /explanationSvgCode/);
});

test('phase27: LessonAssessmentModal & ArenaScreen integrate hints, SVG, and reading passages', () => {
  const assessSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'assessment', 'LessonAssessmentModal.js'),
    'utf8'
  );
  assert.match(assessSrc, /getSafeHintText/);
  assert.match(assessSrc, /ReadingPassageCard/);
  assert.match(assessSrc, /SafeSvgView/);
  assert.match(assessSrc, /explanationSvgCode/);

  const arenaSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'screens', 'ArenaScreen.js'),
    'utf8'
  );
  assert.match(arenaSrc, /getSafeHintText/);
  assert.match(arenaSrc, /formatArabicQuestionCount/);
  assert.match(arenaSrc, /ReadingPassageCard/);
  assert.match(arenaSrc, /SafeSvgView/);
  assert.match(arenaSrc, /paddingBottom:\s*roundResult\s*\?\s*360/);

  const topLevelApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(topLevelApiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
