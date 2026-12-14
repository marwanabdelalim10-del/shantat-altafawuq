const test = require('node:test');
const assert = require('node:assert/strict');
const { Buffer } = require('buffer');
const tutorHandler = require('../api/tutor');
const {
  buildPilotSegments,
  buildPilotUnitReview,
  buildPilotReply,
  buildLessonKey,
  getSubjectPlaybook,
  checkDailyChatQuota,
  DAILY_CHAT_LIMIT,
  normalizeArabicQuestion,
  buildQaKey,
} = tutorHandler;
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

test('Subject playbooks are distinct per subject and contain zero third-party teacher names', () => {
  const phys = getSubjectPlaybook('physics');
  const arab = getSubjectPlaybook('arabic');
  const hist = getSubjectPlaybook('history');
  assert.notEqual(phys, arab);
  assert.notEqual(arab, hist);
  const combined = `${phys} ${arab} ${hist}`;
  assert.ok(!/(?:صلاح|صقر|الفاروق|المعبود|الجوهري|البحيري|زهران|الباشا|شحتو)/.test(combined));

  const segs = buildPilotSegments({
    subjectName: 'الفيزياء',
    unitTitle: 'التيار الكهربي',
    lessonTitle: 'قانون أوم',
    lessonFacts: [{ question: 'س', answer: 'ج', hint: 'ش' }],
  });
  assert.equal(segs[0].blockType, 'hook');
  assert.equal(segs[4].blockType, 'trap');
  assert.ok(segs[4].trapWrong && segs[4].trapRight);
  const tiers = new Set(segs.map((s) => s.difficultyTier));
  assert.ok(tiers.has('basic') && tiers.has('medium') && tiers.has('advanced'));

  const rev = buildPilotUnitReview({
    subjectName: 'الفيزياء',
    unitTitle: 'التيار الكهربي',
    lessonTitle: 'قانون أوم',
    lessonFacts: [{ question: 'س', answer: 'ج', hint: 'ش' }],
  });
  assert.equal(rev.length, 4);
  assert.ok(rev[3].trapWrong && rev[3].trapRight);
});

test('Admin Content Studio endpoints fail-closed with 403 for unauthenticated requests', async () => {
  let statusCode = 0;
  let body = null;
  const res = {
    setHeader() {},
    status(c) {
      statusCode = c;
      return this;
    },
    json(b) {
      body = b;
      return this;
    },
    end() {},
  };
  await tutorHandler({ method: 'POST', headers: {}, body: { mode: 'admin_list' } }, res);
  assert.equal(statusCode, 403);
  assert.equal(body?.ok, false);
});

test('Daily AI chat quota allows 12 questions per student per day then falls back gracefully', () => {
  assert.equal(DAILY_CHAT_LIMIT, 12);
  const testUser = `quota_test_${Date.now()}`;
  for (let i = 1; i <= 12; i += 1) {
    const q = checkDailyChatQuota(testUser);
    assert.equal(q.allowed, true);
    assert.equal(q.remaining, 12 - i);
  }
  const over = checkDailyChatQuota(testUser);
  assert.equal(over.allowed, false);
  assert.equal(over.remaining, 0);
});

test('Arabic Q&A normalizer maps equivalent student questions to the exact same canonical qa_key', () => {
  const n1 = normalizeArabicQuestion('يا مستر يعني إيه المقاومة النوعية؟');
  const n2 = normalizeArabicQuestion('يعنى ايه المقاومه النوعيه');
  assert.equal(n1, n2);
  const k1 = buildQaKey({ gradeId: '3sec', subjectId: 'physics', question: 'يا مستر يعني إيه المقاومة النوعية؟' });
  const k2 = buildQaKey({ gradeId: '3SEC', subjectId: 'PHYSICS', question: 'يعنى ايه المقاومه النوعيه' });
  assert.equal(k1, k2);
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
