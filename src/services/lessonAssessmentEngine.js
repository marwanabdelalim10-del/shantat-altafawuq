// Pure engine for Stage C: per-lesson Homework (25+ Qs), Mastery Exam (10+ Qs, 70% pass gate),
// and supportive diagnostic gap analysis. Zero React/RN imports for direct Node testability.

export const HOMEWORK_MIN_QUESTIONS = 25;
export const EXAM_MIN_QUESTIONS = 10;
export const EXAM_PASS_PERCENT = 70;

const DIFF_ORDER = ['سهل', 'متوسط', 'صعب'];

export function buildLessonProgressKey(userKey, gradeId, subjectId) {
  const u = String(userKey || 'guest').trim().toLowerCase().slice(0, 80);
  const g = String(gradeId || 'general').trim().toLowerCase().slice(0, 40);
  const s = String(subjectId || 'subject').trim().toLowerCase().slice(0, 40);
  return `@shantat_lesson_progress_v1:${u}:${g}:${s}`;
}

export function normalizeQuestionKey(raw = '') {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isValidChoiceQuestion(q) {
  return (
    q &&
    typeof q === 'object' &&
    q.type === 'choice' &&
    typeof q.question === 'string' &&
    q.question.trim().length > 0 &&
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    Number.isInteger(q.correctIndex) &&
    q.correctIndex >= 0 &&
    q.correctIndex < q.options.length
  );
}

function normalizeItem(q, idx) {
  const difficulty = String(q.difficulty || 'متوسط').trim();
  const lessonTitle = String(q.lessonTitle || q.lesson || '').trim();
  const unitTitle = String(q.unitTitle || q.unit || '').trim();
  const concept = lessonTitle || unitTitle || difficulty;
  return {
    id: q.id || `la_q_${idx}`,
    question: q.question.trim(),
    options: q.options.map((o) => String(o)),
    correctIndex: q.correctIndex,
    hint: String(q.hint || q.explanation || 'راجع القاعدة الأساسية للدرس وحاول مرة أخرى.').trim(),
    difficulty,
    lessonTitle,
    unitTitle,
    concept,
  };
}

function collectUniqueValid(pools = []) {
  const seen = new Set();
  const out = [];
  for (const pool of pools) {
    for (const q of Array.isArray(pool) ? pool : []) {
      if (!isValidChoiceQuestion(q)) continue;
      const key = normalizeQuestionKey(q.question);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(normalizeItem(q, out.length));
    }
  }
  return out;
}

/**
 * Builds a structured Homework set targeting 25+ unique MCQs.
 * Prioritizes exact lesson questions -> same unit questions -> same subject questions.
 */
export function buildHomeworkQuestions({
  lessonQuestions = [],
  unitQuestions = [],
  subjectQuestions = [],
  targetCount = HOMEWORK_MIN_QUESTIONS,
}) {
  const cap = Math.max(1, Number(targetCount) || HOMEWORK_MIN_QUESTIONS);
  const all = collectUniqueValid([lessonQuestions, unitQuestions, subjectQuestions]);
  return all.slice(0, cap);
}

/**
 * Builds a Mastery Exam set targeting 10+ MCQs (70% pass gate).
 * Prioritizes unseen questions not in `excludeKeys` and balances difficulty tiers.
 */
export function buildMasteryExamQuestions({
  lessonQuestions = [],
  unitQuestions = [],
  subjectQuestions = [],
  excludeKeys = [],
  targetCount = EXAM_MIN_QUESTIONS,
}) {
  const cap = Math.max(1, Number(targetCount) || EXAM_MIN_QUESTIONS);
  const excluded = new Set((Array.isArray(excludeKeys) ? excludeKeys : []).map(normalizeQuestionKey));
  const combined = collectUniqueValid([lessonQuestions, unitQuestions, subjectQuestions]);

  const preferred = combined.filter((q) => !excluded.has(normalizeQuestionKey(q.question)));
  const fallback = combined.filter((q) => excluded.has(normalizeQuestionKey(q.question)));

  const sortByDifficulty = (arr) => {
    const copy = [...arr];
    copy.sort((a, b) => {
      const ia = DIFF_ORDER.indexOf(a.difficulty);
      const ib = DIFF_ORDER.indexOf(b.difficulty);
      return (ia === -1 ? 1 : ia) - (ib === -1 ? 1 : ib);
    });
    return copy;
  };

  const ordered = [...sortByDifficulty(preferred), ...sortByDifficulty(fallback)];
  return ordered.slice(0, cap);
}

/**
 * Analyzes completed Homework / Mastery Exam / Gap Retry answers into mastered concepts,
 * missed weak gaps (ready for AI explanation or targeted retry), and supportive Arabic feedback.
 */
export function analyzeAssessmentGaps({
  mode = 'homework',
  questions = [],
  answers = {},
  lessonTitle = '',
  passPercent = EXAM_PASS_PERCENT,
}) {
  const list = Array.isArray(questions) ? questions : [];
  const totalCount = list.length;
  let correctCount = 0;

  const bucketMap = new Map();
  const weakGaps = [];

  list.forEach((q, idx) => {
    const chosenIdx = answers && idx in answers ? answers[idx] : null;
    const isCorrect = chosenIdx === q.correctIndex;
    const tag = String(q.difficulty || 'متوسط').trim();

    if (!bucketMap.has(tag)) bucketMap.set(tag, { label: tag, correct: 0, total: 0 });
    const entry = bucketMap.get(tag);
    entry.total += 1;

    if (isCorrect) {
      correctCount += 1;
      entry.correct += 1;
    } else {
      weakGaps.push({
        id: q.id || `gap_${idx}`,
        index: idx,
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        chosenIndex: chosenIdx,
        chosenAnswer: chosenIdx !== null && q.options[chosenIdx] ? q.options[chosenIdx] : 'لم تُجَب',
        correctAnswer: q.options[q.correctIndex] || '',
        hint: q.hint || 'راجع القاعدة الأساسية للدرس.',
        difficulty: tag,
        concept: q.concept || lessonTitle || tag,
        lessonTitle: q.lessonTitle || lessonTitle,
        unitTitle: q.unitTitle || '',
      });
    }
  });

  const scorePercent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = mode === 'exam' ? scorePercent >= passPercent : true;

  const conceptStats = Array.from(bucketMap.values()).map((b) => ({
    ...b,
    percent: b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0,
  }));

  const masteredConcepts = conceptStats.filter((c) => c.percent >= passPercent);

  let headline = 'عاش يا بطل! خطوة مهمة جدًا في تثبيت الدرس';
  let supportiveNote =
    weakGaps.length === 0
      ? `مستواك ممتاز في «${lessonTitle || 'الدرس'}» — ما غلطتش في ولا سؤال!`
      : `مجهود رائع! راجع الـ ${weakGaps.length} نقطة اللي تحت بهدوء وكل غلطة دلوقتي هي درجة مضمونة في الامتحان.`;
  let nextStepTip =
    mode === 'homework'
      ? 'الخطوة الجاية: ادخل امتحان الانتقال (10 أسئلة) لفتح المستوى التالي.'
      : 'تقدر تتدرّب على أخطائك فورًا أو تطلب من سَند AI يشرحلك أي نقطة.';

  if (mode === 'exam') {
    if (passed) {
      headline = 'مبروك! نجحت وفتحت المستوى التالي 🎉';
      supportiveNote = `جبت ${scorePercent}% في امتحان «${lessonTitle || 'الدرس'}» وتخطّيت نسبة النجاح (${passPercent}%).`;
      nextStepTip =
        weakGaps.length > 0
          ? 'لو تحب تقفّل 100%، راجع النقط القليلة اللي فاتتك تحت قبل ما تنتقل.'
          : 'أداء أسطوري! جاهز الآن للدرس التالي بكل ثقة.';
    } else {
      headline = 'قريب جدًا يا بطل — خطوة كمان وتفتح المستوى التالي 💪';
      supportiveNote = `جبت ${scorePercent}% والمطلوب ${passPercent}% للانتقال. ده طبيعي جدًا — ركّز على الثغرات المحددة تحت وهتعدّي المرة الجاية بسهولة.`;
      nextStepTip = 'اضغط «اتدرّب على أخطائي» أو «اشرحلي النقطة دي مع سَند AI» ثم أعد الامتحان.';
    }
  } else if (mode === 'gap_retry') {
    headline =
      weakGaps.length === 0
        ? 'قفّلت كل ثغرات الدرس بنجاح 🌟'
        : `تحسّن ممتاز! باقي ${weakGaps.length} نقطة بس للمراجعة`;
  }

  return {
    mode,
    scorePercent,
    correctCount,
    totalCount,
    passPercent,
    passed,
    conceptStats,
    masteredConcepts,
    weakGaps,
    headline,
    supportiveNote,
    nextStepTip,
    completedAt: new Date().toISOString(),
  };
}
