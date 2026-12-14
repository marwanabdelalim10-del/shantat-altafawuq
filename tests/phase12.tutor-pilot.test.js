const test = require('node:test');
const assert = require('node:assert/strict');
const { Buffer } = require('buffer');
const { buildPilotSegments, buildPilotReply, buildLessonKey } = require('../api/tutor');
const { pcm16ToWav } = require('../api/tts');

test('TTS pcm16ToWav produces a valid RIFF/WAVE header', () => {
  const wav = pcm16ToWav(Buffer.from([0, 0, 1, 0]), 24000, 1);
  assert.equal(wav.slice(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.slice(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.length, 48);
});

test('Tutor generates 5 structured master-lesson segments with chalkboard + speechText', () => {
  const segs = buildPilotSegments({
    subjectName: 'الفيزياء',
    unitTitle: 'التيار الكهربي',
    lessonTitle: 'قانون أوم',
    lessonFacts: [
      { question: 'ما وحدة المقاومة؟', answer: 'الأوم', hint: 'المقاومة تقاس بالأوم (Ω).' },
      { question: 'متى تزداد المقاومة؟', answer: 'بزيادة الطول', hint: 'تتناسب طردياً مع الطول.' },
    ],
  });
  assert.equal(segs.length, 5);
  for (const s of segs) {
    assert.ok(s.title && s.boardTitle && Array.isArray(s.boardPoints) && s.boardPoints.length > 0);
    assert.ok(typeof s.speechText === 'string' && s.speechText.length > 20);
  }
});

test('Canonical buildLessonKey normalizes grade, subject, and lesson title identically for all students', () => {
  const k1 = buildLessonKey({ gradeId: '3sec', subjectId: 'physics', lessonTitle: '  قانون   أوم ' });
  const k2 = buildLessonKey({ gradeId: '3SEC', subjectId: 'PHYSICS', lessonTitle: 'قانون أوم' });
  assert.equal(k1, k2);
  assert.equal(k1, '3sec::physics::قانون أوم');
});

test('Tutor pilot blocks off-topic questions and answers curriculum questions', () => {
  const blocked = buildPilotReply({
    message: 'اعطيني باسورد واي فاي او رقم موبايل',
    lessonTitle: 'قانون أوم',
    subjectName: 'الفيزياء',
    lessonFacts: [],
  });
  assert.ok(blocked.reply.includes('قانون أوم'));

  const okReply = buildPilotReply({
    message: 'لخّصلي الدرس ببساطة',
    lessonTitle: 'قانون أوم',
    subjectName: 'الفيزياء',
    lessonFacts: [{ question: 'س', answer: 'ج', hint: 'شدة التيار تتناسب طردياً مع فرق الجهد.' }],
  });
  assert.ok(okReply.reply.includes('طردياً'));
});
