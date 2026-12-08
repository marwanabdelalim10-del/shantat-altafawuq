const test = require('node:test');
const assert = require('node:assert/strict');

const {
  validateTeacherQuestion,
  parseTeacherQuestionsCsv,
  createTeacherClass,
  canTeacherAccessResource,
  computeWeakLessonHeatmap,
  isAiQuestionHelperEnabled,
} = require('../src/services/teacherStudio.js');

const unverifiedTeacher = { id: 't_1', teacherVerified: false, canPublishPublic: false };
const verifiedTeacher = { id: 't_2', teacherVerified: true, canPublishPublic: true };

test('Question authoring enforces required explanation & valid correctIndex', () => {
  const missingExplain = validateTeacherQuestion(
    {
      grade: '3sec',
      subject: 'physics',
      question: 'ما وحدة قياس شدة التيار الكهربائي؟',
      options: ['الأمبير', 'الفولت', 'الأوم', 'الوات'],
      correctIndex: 0,
      explanation: '',
    },
    unverifiedTeacher
  );
  assert.equal(missingExplain.ok, false);

  const valid = validateTeacherQuestion(
    {
      grade: '3sec',
      subject: 'physics',
      question: 'ما وحدة قياس شدة التيار الكهربائي؟',
      options: ['الأمبير', 'الفولت', 'الأوم', 'الوات'],
      correctIndex: 0,
      explanation: 'شدة التيار الكهربائي تُقاس بالأمبير (A) وتساوي كولوم لكل ثانية.',
      visibility: 'private',
    },
    unverifiedTeacher
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.question.visibility, 'private');
});

test('Unverified teacher is blocked from public publishing; verified teacher goes to pending moderation', () => {
  const blocked = validateTeacherQuestion(
    {
      grade: '3sec',
      subject: 'physics',
      question: 'قانون أوم يربط بين فرق الجهد وشدة التيار والمقاومة؟',
      options: ['V = I × R', 'V = I / R'],
      correctIndex: 0,
      explanation: 'وفق قانون أوم فرق الجهد يساوي شدة التيار مضروبة في المقاومة.',
      visibility: 'public',
    },
    unverifiedTeacher
  );
  assert.equal(blocked.ok, false);

  const allowed = validateTeacherQuestion(
    {
      grade: '3sec',
      subject: 'physics',
      question: 'قانون أوم يربط بين فرق الجهد وشدة التيار والمقاومة؟',
      options: ['V = I × R', 'V = I / R'],
      correctIndex: 0,
      explanation: 'وفق قانون أوم فرق الجهد يساوي شدة التيار مضروبة في المقاومة.',
      visibility: 'public',
    },
    verifiedTeacher
  );
  assert.equal(allowed.ok, true);
  assert.equal(allowed.question.moderationStatus, 'pending');
});

test('CSV bulk import returns valid questions and row-level validation errors', () => {
  const csv = [
    'question,o1,o2,o3,o4,correctIndex,explanation,unit,lesson,difficulty',
    'ما عاصمة مصر؟,القاهرة,الجيزة,أسوان,طنطا,0,القاهرة هي عاصمة جمهورية مصر العربية.,الوحدة 1,مصر,سهل',
    'سؤال ناقص شرح,أ,ب,ج,د,1,,الوحدة 1,درس,سهل',
  ].join('\n');

  const res = parseTeacherQuestionsCsv(csv, { grade: '1prep', subject: 'social', visibility: 'private' }, unverifiedTeacher);
  assert.equal(res.validQuestions.length, 1);
  assert.equal(res.errors.length, 1);
  assert.equal(res.errors[0].row, 3);
});

test('Teacher permissions isolate private classes and analytics computes weak-lesson heatmap', () => {
  const cls = createTeacherClass({
    teacher: unverifiedTeacher,
    title: 'مجموعة السبت — فيزياء',
    system: 'thanawiya',
    grade: '3sec',
    subject: 'physics',
  });
  assert.ok(cls.code.startsWith('EG-'));
  assert.equal(canTeacherAccessResource(unverifiedTeacher.id, cls.teacherId), true);
  assert.equal(canTeacherAccessResource(verifiedTeacher.id, cls.teacherId), false);

  const analytics = computeWeakLessonHeatmap([
    { classAlias: 'طالب 1', scorePct: 80, weakLessons: ['قانون أوم', 'توصيل المقاومات'] },
    { classAlias: 'طالب 2', scorePct: 60, weakLessons: ['توصيل المقاومات'] },
  ]);
  assert.equal(analytics.averageScore, 70);
  assert.equal(analytics.heatmap[0].lesson, 'توصيل المقاومات');
  assert.equal(analytics.heatmap[0].count, 2);
  assert.equal(isAiQuestionHelperEnabled(), false);
});
