// Phase 6 — Teacher Studio, Classes, CSV Bulk Import, Permissions & Weak-Lesson Analytics
const { FEATURE_FLAGS } = require('../config/featureFlags');

const VALID_VISIBILITIES = new Set(['private', 'class', 'public']);
const VALID_MODERATION = new Set(['draft', 'pending', 'approved', 'hidden']);
const VALID_TYPES = new Set(['choice', 'true_false', 'keypad']);

function validateTeacherQuestion(input, teacher) {
  const errors = [];
  if (!teacher || !teacher.id) errors.push('بيانات المعلم غير مكتملة.');
  const question = String(input?.question || '').trim();
  const explanation = String(input?.explanation || '').trim();
  const grade = String(input?.grade || '').trim();
  const subject = String(input?.subject || '').trim();
  const unit = String(input?.unit || 'الوحدة الأولى').trim();
  const lesson = String(input?.lesson || 'درس عام').trim();
  const difficulty = String(input?.difficulty || 'متوسط').trim();
  const type = VALID_TYPES.has(input?.type) ? input.type : 'choice';

  if (question.length < 5) errors.push('نص السؤال قصير جدًا (5 أحرف على الأقل).');
  if (explanation.length < 5) errors.push('الشرح (explanation) إجباري ويجب ألا يقل عن 5 أحرف.');
  if (!grade || !subject) errors.push('يجب تحديد الصف والمادة.');

  const options = Array.isArray(input?.options)
    ? input.options.map((o) => String(o || '').trim()).filter(Boolean)
    : [];
  const correctIndex = Number(input?.correctIndex);

  if (type === 'choice' || type === 'true_false') {
    if (options.length < 2) errors.push('يجب إدخال خيارين على الأقل.');
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      errors.push('يجب تحديد رقم الإجابة الصحيحة (correctIndex) بشكل صحيح.');
    }
  }

  let visibility = VALID_VISIBILITIES.has(input?.visibility) ? input.visibility : 'private';
  const canPublishPublic = Boolean(teacher?.teacherVerified && teacher?.canPublishPublic);
  if (visibility === 'public' && !canPublishPublic) {
    errors.push('المعلمون غير الموثّقين يمكنهم النشر بشكل خاص أو للفصل فقط حتى يتم توثيق الحساب.');
    visibility = 'private';
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const moderationStatus =
    visibility === 'public'
      ? 'pending'
      : VALID_MODERATION.has(input?.moderationStatus)
      ? input.moderationStatus
      : 'approved';

  return {
    ok: true,
    question: {
      id: input.id || `tq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      authorId: teacher.id,
      type,
      grade,
      subject,
      unit,
      lesson,
      difficulty,
      question,
      options,
      correctIndex,
      explanation,
      imageUrl: input.imageUrl ? String(input.imageUrl).trim() : null,
      visibility,
      moderationStatus,
      verified: true,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Parses CSV lines: question,opt1,opt2,opt3,opt4,correctIndex(0-3),explanation,unit,lesson,difficulty
 */
function parseTeacherQuestionsCsv(csvText, defaults = {}, teacher = null) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const validQuestions = [];
  const errors = [];

  lines.forEach((line, idx) => {
    // Skip header row if detected
    if (idx === 0 && /question|السؤال/i.test(line)) return;
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length < 7) {
      errors.push({ row: idx + 1, reason: 'عدد الأعمدة أقل من المطلوب (السؤال، 4 اختيارات، رقم الإجابة، الشرح).' });
      return;
    }
    const [question, o1, o2, o3, o4, correctStr, explanation, unit, lesson, difficulty] = cols;
    const res = validateTeacherQuestion(
      {
        ...defaults,
        type: 'choice',
        question,
        options: [o1, o2, o3, o4].filter(Boolean),
        correctIndex: Number(correctStr),
        explanation,
        unit: unit || defaults.unit || 'الوحدة الأولى',
        lesson: lesson || defaults.lesson || 'درس عام',
        difficulty: difficulty || defaults.difficulty || 'متوسط',
      },
      teacher
    );
    if (!res.ok) {
      errors.push({ row: idx + 1, reason: res.errors.join(' ') });
    } else {
      validQuestions.push(res.question);
    }
  });

  return {
    validQuestions,
    errors,
    summary: { totalRows: lines.length, imported: validQuestions.length, failed: errors.length },
  };
}

function createTeacherClass({ teacher, title, system, grade, subject }) {
  const code = `EG-${Math.floor(1000 + Math.random() * 9000)}`;
  return {
    id: `cls_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    code,
    teacherId: teacher.id,
    title: String(title || 'فصل دراسي').trim(),
    system,
    grade,
    subject,
    roster: [], // [{ studentId, classAlias, joinedAt }]
    createdAt: new Date().toISOString(),
  };
}

function canTeacherAccessResource(requesterTeacherId, resourceOwnerId) {
  return Boolean(requesterTeacherId && resourceOwnerId && requesterTeacherId === resourceOwnerId);
}

function computeWeakLessonHeatmap(submissions = []) {
  const lessonCounts = {};
  const perStudent = [];

  for (const sub of submissions) {
    const weakList = Array.isArray(sub.weakLessons)
      ? sub.weakLessons
      : sub.weakLesson
      ? [sub.weakLesson]
      : [];
    for (const wl of weakList) {
      lessonCounts[wl] = (lessonCounts[wl] || 0) + 1;
    }
    perStudent.push({
      alias: sub.classAlias || sub.student || 'طالب',
      scorePct: Number(sub.scorePct ?? sub.score ?? 0),
      weakLessons: weakList,
    });
  }

  const heatmap = Object.entries(lessonCounts)
    .map(([lesson, count]) => ({ lesson, count }))
    .sort((a, b) => b.count - a.count);

  const averageScore =
    perStudent.length > 0
      ? Math.round(perStudent.reduce((acc, s) => acc + s.scorePct, 0) / perStudent.length)
      : 0;

  return { heatmap, perStudent, averageScore };
}

function isAiQuestionHelperEnabled() {
  return Boolean(FEATURE_FLAGS.AI_QUESTION_HELPER);
}

module.exports = {
  validateTeacherQuestion,
  parseTeacherQuestionsCsv,
  createTeacherClass,
  canTeacherAccessResource,
  computeWeakLessonHeatmap,
  isAiQuestionHelperEnabled,
};
