// Pure diagnostic placement test engine for per-subject level assessment.
// Zero React/React Native imports so it runs directly in Node tests and Metro/Expo bundles.

export const PLACEMENT_QUESTION_COUNT = 12;

const DIFF_ORDER = ['سهل', 'متوسط', 'صعب'];

export function buildPlacementStorageKey(userKey, gradeId, subjectId) {
  const u = String(userKey || 'guest').trim().toLowerCase().slice(0, 80);
  const g = String(gradeId || 'general').trim().toLowerCase().slice(0, 40);
  const s = String(subjectId || 'subject').trim().toLowerCase().slice(0, 40);
  return `@shantat_placement_v1:${u}:${g}:${s}`;
}

function isValidPlacementMcq(q) {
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

function normalizeQuestion(q, fallbackIdx) {
  const unitTitle = String(q.unitTitle || q.unit || 'الوحدة الأولى').trim();
  const lessonTitle = String(q.lessonTitle || q.lesson || '').trim();
  const difficulty = String(q.difficulty || 'متوسط').trim();
  return {
    id: q.id || `pl_q_${fallbackIdx}`,
    question: q.question.trim(),
    options: q.options.map((opt) => String(opt)),
    correctIndex: q.correctIndex,
    hint: String(q.hint || q.explanation || '').trim(),
    unitTitle,
    lessonTitle,
    difficulty,
  };
}

function buildUnitOrderIndex(worldMap) {
  const order = new Map();
  const regions = Array.isArray(worldMap?.regions) ? worldMap.regions : [];
  regions.forEach((reg, idx) => {
    const title = String(reg?.unitTitle || '').trim();
    if (title && !order.has(title)) order.set(title, idx);
  });
  return order;
}

/**
 * Selects a balanced diagnostic question set distributed round-robin across curriculum units
 * and difficulty tiers (`سهل`, `متوسط`, `صعب`).
 */
export function buildPlacementQuestions(rawQuestions = [], worldMap = null, targetCount = PLACEMENT_QUESTION_COUNT) {
  const cap = Math.max(1, Number(targetCount) || PLACEMENT_QUESTION_COUNT);
  const seen = new Set();
  const normalized = [];

  (Array.isArray(rawQuestions) ? rawQuestions : []).forEach((q, idx) => {
    if (!isValidPlacementMcq(q)) return;
    const key = q.question.trim().toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    normalized.push(normalizeQuestion(q, idx));
  });

  if (normalized.length === 0) return [];

  const unitOrder = buildUnitOrderIndex(worldMap);
  const buckets = new Map();

  for (const q of normalized) {
    if (!buckets.has(q.unitTitle)) buckets.set(q.unitTitle, []);
    buckets.get(q.unitTitle).push(q);
  }

  const orderedUnits = Array.from(buckets.keys()).sort((a, b) => {
    const oa = unitOrder.has(a) ? unitOrder.get(a) : 999;
    const ob = unitOrder.has(b) ? unitOrder.get(b) : 999;
    return oa - ob;
  });

  for (const unit of orderedUnits) {
    const list = buckets.get(unit);
    list.sort((a, b) => {
      const ia = DIFF_ORDER.indexOf(a.difficulty);
      const ib = DIFF_ORDER.indexOf(b.difficulty);
      return (ia === -1 ? 1 : ia) - (ib === -1 ? 1 : ib);
    });
  }

  const picked = [];
  const cursors = new Map(orderedUnits.map((u) => [u, 0]));
  let round = 0;

  while (picked.length < cap && round < normalized.length + 2) {
    let addedInRound = false;
    for (const unit of orderedUnits) {
      if (picked.length >= cap) break;
      const list = buckets.get(unit);
      const cur = cursors.get(unit);
      if (cur < list.length) {
        picked.push(list[cur]);
        cursors.set(unit, cur + 1);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return picked;
}

function findFirstLessonForUnit(worldMap, unitTitle) {
  const regions = Array.isArray(worldMap?.regions) ? worldMap.regions : [];
  const match = regions.find((reg) => String(reg?.unitTitle || '').trim() === unitTitle);
  if (!match || !Array.isArray(match.lessons)) return null;
  const lesson = match.lessons.find((l) => !l.isUnitExam) || match.lessons[0];
  if (!lesson) return null;
  return {
    id: lesson.id || null,
    unitTitle: lesson.unitTitle || match.unitTitle || unitTitle,
    lessonTitle: lesson.lessonTitle || lesson.title || '',
    title: lesson.fullTitle || lesson.title || lesson.lessonTitle || unitTitle,
  };
}

function pickRecommendedLesson({ unitBreakdown, worldMap, questions }) {
  const firstWeak = unitBreakdown.find((u) => u.status === 'weak');
  const firstReview = unitBreakdown.find((u) => u.status === 'review');
  const targetUnit = firstWeak || firstReview || null;

  if (targetUnit) {
    const mapped = findFirstLessonForUnit(worldMap, targetUnit.unitTitle);
    if (mapped) return mapped;
    const sampleQ = questions.find((q) => q.unitTitle === targetUnit.unitTitle && q.lessonTitle);
    return {
      id: null,
      unitTitle: targetUnit.unitTitle,
      lessonTitle: sampleQ?.lessonTitle || targetUnit.unitTitle,
      title: sampleQ?.lessonTitle || targetUnit.unitTitle,
    };
  }

  const regions = Array.isArray(worldMap?.regions) ? worldMap.regions : [];
  for (const reg of regions) {
    const lessons = Array.isArray(reg?.lessons) ? reg.lessons : [];
    const pending = lessons.find((l) => !l.isUnitExam && l.status !== 'done');
    if (pending) {
      return {
        id: pending.id || null,
        unitTitle: pending.unitTitle || reg.unitTitle || '',
        lessonTitle: pending.lessonTitle || pending.title || '',
        title: pending.fullTitle || pending.title || pending.lessonTitle || '',
      };
    }
  }
  const fallbackQ = questions[0];
  return {
    id: null,
    unitTitle: fallbackQ?.unitTitle || 'الوحدة الأولى',
    lessonTitle: fallbackQ?.lessonTitle || fallbackQ?.unitTitle || 'الدرس الأول',
    title: fallbackQ?.lessonTitle || fallbackQ?.unitTitle || 'الدرس الأول',
  };
}

/**
 * Evaluates a completed placement quiz into level classification, per-unit diagnostic
 * breakdown, supportive Arabic feedback, and a recommended starting lesson.
 */
export function evaluatePlacement({ questions = [], answers = {}, worldMap = null }) {
  const list = Array.isArray(questions) ? questions : [];
  const totalCount = list.length;
  let correctCount = 0;

  const unitMap = new Map();
  list.forEach((q, idx) => {
    const unitTitle = String(q.unitTitle || q.unit || 'الوحدة الأولى').trim();
    if (!unitMap.has(unitTitle)) unitMap.set(unitTitle, { unitTitle, correct: 0, total: 0 });
    const entry = unitMap.get(unitTitle);
    entry.total += 1;
    if (answers && answers[idx] === q.correctIndex) {
      entry.correct += 1;
      correctCount += 1;
    }
  });

  const scorePercent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  const unitOrder = buildUnitOrderIndex(worldMap);
  const unitBreakdown = Array.from(unitMap.values())
    .map((u) => {
      const percent = u.total > 0 ? Math.round((u.correct / u.total) * 100) : 0;
      const status = percent >= 75 ? 'strong' : percent >= 50 ? 'review' : 'weak';
      return { ...u, percent, status };
    })
    .sort((a, b) => {
      const oa = unitOrder.has(a.unitTitle) ? unitOrder.get(a.unitTitle) : 999;
      const ob = unitOrder.has(b.unitTitle) ? unitOrder.get(b.unitTitle) : 999;
      return oa - ob;
    });

  const strongUnits = unitBreakdown.filter((u) => u.status === 'strong').map((u) => u.unitTitle);
  const weakUnits = unitBreakdown.filter((u) => u.status === 'weak').map((u) => u.unitTitle);

  let levelId = 'foundation';
  let levelTitle = 'مستوى تأسيسي 🌱';
  let supportiveMessage =
    'بداية ممتازة جدًا! المهم إنك عرفت بالظبط منين تبدأ بدون ما تضيع وقتك — هنبني الأساس خطوة بخطوة لحد التقفيل.';

  if (scorePercent >= 80) {
    levelId = 'advanced';
    levelTitle = 'مستوى متقدّم 🏆';
    supportiveMessage =
      'عاش يا بطل! أساسك قوي جدًا — تقدر تنطلق فورًا لأفكار المستويات العليا وتثبّت الدرجة النهائية.';
  } else if (scorePercent >= 50) {
    levelId = 'intermediate';
    levelTitle = 'مستوى متوسط 💪';
    supportiveMessage =
      'عندك أرضية كويسة جدًا! ركّز بس على الوحدات اللي تحتاج تقوية وهتلاقي نفسك بتتقدّم بسرعة كبيرة.';
  }

  const recommendedLesson = pickRecommendedLesson({ unitBreakdown, worldMap, questions: list });

  return {
    scorePercent,
    correctCount,
    totalCount,
    levelId,
    levelTitle,
    supportiveMessage,
    unitBreakdown,
    strongUnits,
    weakUnits,
    recommendedLesson,
    completedAt: new Date().toISOString(),
  };
}
