// Pure engine for ultra-lightweight educational study arcade games:
// 1. "صح ولا فخ؟" (FlipShift gravity-flipping True/Trap speed drill)
// 2. "سباق الـ 4 بوابات" (4-lane MCQ sprint with Turbo Boost meter)
// Zero React/RN imports for direct Node testability.

export const MAX_ARCADE_XP = 120;

function isValidMcq(q) {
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

function normalizeText(raw = '') {
  return String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function cleanQuestionStem(stem = '') {
  return String(stem || '')
    .trim()
    .replace(/[:؟?]+$/g, '')
    .trim();
}

/**
 * Converts standard curriculum MCQs into balanced True/Trap FlipShift cards.
 * Alternates true statements and plausible trap statements using a distractor option.
 */
export function buildFlipShiftCards(rawQuestions = [], targetCount = 14) {
  const cap = Math.max(1, Number(targetCount) || 14);
  const seen = new Set();
  const cards = [];

  (Array.isArray(rawQuestions) ? rawQuestions : []).forEach((q, idx) => {
    if (cards.length >= cap || !isValidMcq(q)) return;
    const key = normalizeText(q.question);
    if (seen.has(key)) return;
    seen.add(key);

    const correctOpt = String(q.options[q.correctIndex] || '').trim();
    const wrongOpts = q.options
      .map((o, i) => ({ o: String(o || '').trim(), i }))
      .filter((x) => x.i !== q.correctIndex && x.o.length > 0);

    const makeTrue = idx % 2 === 0 || wrongOpts.length === 0;
    const shownAnswer = makeTrue ? correctOpt : wrongOpts[idx % wrongOpts.length].o;
    const stem = cleanQuestionStem(q.question);

    cards.push({
      id: q.id || `fs_${idx}`,
      question: q.question.trim(),
      statement: `${stem}: «${shownAnswer}»`,
      isTrue: makeTrue,
      correctAnswer: correctOpt,
      shownAnswer,
      hint: String(q.hint || q.explanation || 'راجع القاعدة الأساسية للدرس.').trim(),
      difficulty: String(q.difficulty || 'متوسط').trim(),
    });
  });

  return cards;
}

/**
 * Builds 4-lane sprint rounds for "سباق الـ 4 بوابات" from existing curriculum MCQs.
 */
export function buildFourGatesRounds(rawQuestions = [], targetCount = 12) {
  const cap = Math.max(1, Number(targetCount) || 12);
  const seen = new Set();
  const rounds = [];

  (Array.isArray(rawQuestions) ? rawQuestions : []).forEach((q, idx) => {
    if (rounds.length >= cap || !isValidMcq(q)) return;
    const key = normalizeText(q.question);
    if (seen.has(key)) return;
    seen.add(key);

    rounds.push({
      id: q.id || `fg_${idx}`,
      question: q.question.trim(),
      options: q.options.slice(0, 4).map((o) => String(o)),
      correctIndex: Math.min(q.correctIndex, Math.min(q.options.length, 4) - 1),
      hint: String(q.hint || q.explanation || 'راجع القاعدة الأساسية للدرس.').trim(),
      difficulty: String(q.difficulty || 'متوسط').trim(),
    });
  });

  return rounds;
}

/**
 * Computes anti-cheat capped XP reward and supportive Arabic rank badge.
 */
export function computeArcadeReward({ correct = 0, total = 0, maxStreak = 0 }) {
  const safeCorrect = Math.max(0, Number(correct) || 0);
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeStreak = Math.max(0, Number(maxStreak) || 0);
  const accuracy = safeTotal > 0 ? Math.round((safeCorrect / safeTotal) * 100) : 0;
  const rawXp = safeCorrect * 8 + Math.min(24, safeStreak * 4);
  const earnedXp = Math.min(MAX_ARCADE_XP, rawXp);

  let badge = 'بداية قوية 💪';
  if (accuracy >= 85) badge = 'أسطوري 🔥';
  else if (accuracy >= 65) badge = 'ممتاز 🌟';

  return { accuracy, earnedXp, badge };
}
