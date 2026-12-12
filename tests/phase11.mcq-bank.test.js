const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('All verified_secondary.json questions are valid 4-option MCQs with explanations', () => {
  const bank = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src/data/questionBank/verified_secondary.json'), 'utf8')
  );
  const keys = Object.keys(bank);
  assert.ok(keys.length >= 22, `Expected >= 22 secondary subjects, got ${keys.length}`);
  let total = 0;
  for (const key of keys) {
    const arr = bank[key];
    assert.ok(Array.isArray(arr) && arr.length >= 18, `Expected >= 18 MCQs for ${key}, got ${arr?.length}`);
    for (const q of arr) {
      total++;
      assert.equal(q.type, 'choice', `Non-choice question in ${key}`);
      assert.ok(Array.isArray(q.options) && q.options.length >= 2, `Missing options in ${key}`);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Invalid correctIndex in ${key}`);
      assert.ok(typeof q.hint === 'string' && q.hint.trim().length > 5, `Missing explanation in ${key}`);
    }
  }
  assert.ok(total >= 450, `Expected >= 450 verified secondary MCQs, got ${total}`);
});

test('All verified_prep.json questions are valid 4-option MCQs with explanations', () => {
  const bank = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src/data/questionBank/verified_prep.json'), 'utf8')
  );
  const keys = Object.keys(bank);
  assert.equal(keys.length, 18, 'Expected 18 prep grade+subject banks (1prep/2prep/3prep x 6 subjects)');
  for (const key of keys) {
    const arr = bank[key];
    assert.ok(Array.isArray(arr) && arr.length >= 20, `Expected >= 20 MCQs for ${key}, got ${arr?.length}`);
    for (const q of arr) {
      assert.equal(q.type, 'choice');
      assert.equal(q.options.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
      assert.ok(typeof q.hint === 'string' && q.hint.trim().length > 5);
    }
  }
});

test('ArenaScreen uses upgraded exam counts (10/12/20) and has zero free-text essay TextInput', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/screens/ArenaScreen.js'), 'utf8');
  assert.match(src, /isUnitExam\s*\?\s*20\s*:\s*isBlitz\s*\?\s*10\s*:\s*stageFilter\?\.lessonFilter\s*\?\s*12\s*:\s*20/);
  assert.ok(!src.includes('<TextInput'), 'ArenaScreen must not render free-text essay TextInput');
});
