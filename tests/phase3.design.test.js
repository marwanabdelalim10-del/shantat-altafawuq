const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const {
  TYPE_SCALE,
  SEMANTIC_LIGHT,
  SEMANTIC_DARK,
} = require('../src/design/tokens.js');
const { formatFormulaText, LRI, PDI } = require('../src/utils/formulaText.js');

function relLum(hex) {
  const clean = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(clean.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1, hex2) {
  const l1 = relLum(hex1);
  const l2 = relLum(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('Type scale enforces caption >= 12px and body 15-16px', () => {
  assert.ok(TYPE_SCALE.caption >= 12);
  assert.ok(TYPE_SCALE.secondary >= 13);
  assert.ok(TYPE_SCALE.bodySm >= 15 && TYPE_SCALE.body <= 16);
  for (const val of Object.values(TYPE_SCALE)) {
    assert.ok(val >= 12, `Found type scale token < 12px: ${val}`);
  }
});

test('Light theme semantic text & button pairs meet WCAG AA (>= 4.5:1)', () => {
  const pairs = [
    ['text on card', SEMANTIC_LIGHT.text, SEMANTIC_LIGHT.card],
    ['muted on card', SEMANTIC_LIGHT.muted, SEMANTIC_LIGHT.card],
    ['onBrand on brand', SEMANTIC_LIGHT.onBrand, SEMANTIC_LIGHT.brand],
    ['brand on card', SEMANTIC_LIGHT.brand, SEMANTIC_LIGHT.card],
    ['onSuccess on success', SEMANTIC_LIGHT.onSuccess, SEMANTIC_LIGHT.success],
    ['success on successSoft', SEMANTIC_LIGHT.success, SEMANTIC_LIGHT.successSoft],
    ['onError on error', SEMANTIC_LIGHT.onError, SEMANTIC_LIGHT.error],
    ['error on errorSoft', SEMANTIC_LIGHT.error, SEMANTIC_LIGHT.errorSoft],
    ['onInfo on info', SEMANTIC_LIGHT.onInfo, SEMANTIC_LIGHT.info],
    ['info on infoSoft', SEMANTIC_LIGHT.info, SEMANTIC_LIGHT.infoSoft],
    ['onGold on gold', SEMANTIC_LIGHT.onGold, SEMANTIC_LIGHT.gold],
    ['gold on card', SEMANTIC_LIGHT.gold, SEMANTIC_LIGHT.card],
    ['onPurple on purple', SEMANTIC_LIGHT.onPurple, SEMANTIC_LIGHT.purple],
    ['purple on purpleSoft', SEMANTIC_LIGHT.purple, SEMANTIC_LIGHT.purpleSoft],
  ];

  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 < 4.5:1`);
  }
});

test('Dark theme semantic text & button pairs meet WCAG AA (>= 4.5:1)', () => {
  const pairs = [
    ['text on card', SEMANTIC_DARK.text, SEMANTIC_DARK.card],
    ['muted on card', SEMANTIC_DARK.muted, SEMANTIC_DARK.card],
    ['onBrand on brand', SEMANTIC_DARK.onBrand, SEMANTIC_DARK.brand],
    ['brandText on card', SEMANTIC_DARK.brandText, SEMANTIC_DARK.card],
    ['onSuccess on success', SEMANTIC_DARK.onSuccess, SEMANTIC_DARK.success],
    ['successText on card', SEMANTIC_DARK.successText, SEMANTIC_DARK.card],
    ['onError on error', SEMANTIC_DARK.onError, SEMANTIC_DARK.error],
    ['errorText on card', SEMANTIC_DARK.errorText, SEMANTIC_DARK.card],
    ['onInfo on info', SEMANTIC_DARK.onInfo, SEMANTIC_DARK.info],
    ['infoText on card', SEMANTIC_DARK.infoText, SEMANTIC_DARK.card],
    ['goldText on card', SEMANTIC_DARK.goldText, SEMANTIC_DARK.card],
    ['purpleText on card', SEMANTIC_DARK.purpleText, SEMANTIC_DARK.card],
  ];

  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 < 4.5:1`);
  }
});

test('Zero fontSize declarations below 12px across App.js, screens, and UI components', () => {
  const root = process.cwd();
  const files = [
    path.join(root, 'App.js'),
    ...fs.readdirSync(path.join(root, 'src/screens')).filter((f) => f.endsWith('.js')).map((f) => path.join(root, 'src/screens', f)),
    ...fs.readdirSync(path.join(root, 'src/components/ui')).filter((f) => f.endsWith('.js')).map((f) => path.join(root, 'src/components/ui', f)),
  ];

  const violations = [];
  for (const fp of files) {
    const content = fs.readFileSync(fp, 'utf8');
    const matches = content.match(/fontSize\s*:\s*(\d+(?:\.\d+)?)/g) || [];
    for (const m of matches) {
      const val = parseFloat(m.split(':')[1]);
      if (val < 12) violations.push(`${path.basename(fp)}: ${m}`);
    }
  }
  assert.deepEqual(violations, []);
});

test('formatFormulaText isolates math/chemistry formulas inside Arabic RTL text', () => {
  const physics = formatFormulaText('احسب القوة من القانون F = m × a بوحدة النيوتن');
  assert.ok(physics.includes(`${LRI}F = m × a${PDI}`));

  const chem = formatFormulaText('حمض الكبريتيك صيغته الكيميائية H₂SO₄ ويستخدم في الصناعة');
  assert.ok(chem.includes(`${LRI}H₂SO₄${PDI}`));

  const plainArabic = 'ما عاصمة جمهورية مصر العربية؟';
  assert.equal(formatFormulaText(plainArabic), plainArabic);
});
