// Unified Question Classifier & Progression Engine for Shantat Al-Tafawuq.
// Works seamlessly across BOTH live Supabase question_bank (49,840 rows)
// AND legacy local JSON banks (fallback):
//   - Normalizes difficulty into: 'easy' | 'medium' | 'hard' | 'advanced'
//   - Orders questions progressively: Easy -> Medium -> Hard -> Advanced
//   - Deduplicates cleanly by questionCode or normalized text
//   - Enforces strict lesson/unit filtering when metadata is present

export const DIFFICULTY_RANK = {
  easy: 1,
  medium: 2,
  hard: 3,
  advanced: 4,
};

export const DIFFICULTY_LABEL_AR = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب',
  advanced: 'متفوقين',
};

/**
 * Normalize difficulty across English Supabase tags, Arabic legacy tags,
 * or untagged legacy questions (using a light heuristic).
 */
export function normalizeDifficulty(rawDiff, questionObj = null) {
  const s = String(rawDiff || questionObj?.difficulty || '').trim().toLowerCase();
  if (s === 'easy' || s === 'سهل' || s === 'مبتدئ' || s === 'أساسي' || s === 'تأسيس') return 'easy';
  if (s === 'medium' || s === 'متوسط' || s === 'تطبيق' || s === 'عادي') return 'medium';
  if (s === 'hard' || s === 'صعب' || s === 'فخ' || s === 'تحليل' || s === 'مستويات عليا') return 'hard';
  if (s === 'advanced' || s === 'متفوقين' || s === 'متقدم' || s === 'فائق' || s === 'أولمبياد') return 'advanced';

  // Light fallback heuristic for untagged legacy items
  const text = String(questionObj?.question || questionObj?.question_text || '').trim();
  if (questionObj?.passage || questionObj?.passageId || text.length > 170) return 'hard';
  if (/(احسب|استنتج|قارن|فسّر|علّل|إذا كان|نسبة|ضعف|نصف|كيرشوف|معادلة)/.test(text)) return 'medium';
  if (text.length > 0 && text.length < 85) return 'easy';
  return 'medium';
}

export function getDifficultyLabelAr(rawDiff, questionObj = null) {
  return DIFFICULTY_LABEL_AR[normalizeDifficulty(rawDiff, questionObj)] || 'متوسط';
}

function makeDedupeKey(q) {
  if (!q || typeof q !== 'object') return '';
  if (q.questionCode || q.question_code) {
    return `code:${String(q.questionCode || q.question_code).trim().toLowerCase()}`;
  }
  const text = String(q.question || q.question_text || '')
    .replace(/\s+/g, ' ')
    .replace(/[؟?!.,:؛،]/g, '')
    .trim()
    .toLowerCase();
  return text ? `txt:${text.slice(0, 140)}` : '';
}

/**
 * Deduplicate and strictly sort questions from Easy -> Medium -> Hard -> Advanced.
 */
export function sortByDifficulty(questions = []) {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const seen = new Set();
  const unique = [];
  for (const q of questions) {
    const k = makeDedupeKey(q);
    if (k && seen.has(k)) continue;
    if (k) seen.add(k);
    const difficulty = normalizeDifficulty(q?.difficulty, q);
    unique.push({
      ...q,
      difficulty,
      difficultyLabelAr: DIFFICULTY_LABEL_AR[difficulty],
      difficultyRank: DIFFICULTY_RANK[difficulty],
    });
  }
  return unique.sort((a, b) => a.difficultyRank - b.difficultyRank);
}

/**
 * Build a balanced graded set (e.g. homework = 25Q, exam = 10Q) strictly ordered Easy -> Advanced.
 */
export function buildGradedSet(
  questions = [],
  { targetCount = 25, ratios = { easy: 0.35, medium: 0.4, hard: 0.2, advanced: 0.05 } } = {}
) {
  const sorted = sortByDifficulty(questions);
  if (sorted.length <= targetCount) return sorted;

  const buckets = { easy: [], medium: [], hard: [], advanced: [] };
  for (const q of sorted) {
    buckets[q.difficulty].push(q);
  }

  const take = (arr, n) => arr.slice(0, Math.max(0, n));
  const picked = [
    ...take(buckets.easy, Math.round(targetCount * (ratios.easy || 0.35))),
    ...take(buckets.medium, Math.round(targetCount * (ratios.medium || 0.4))),
    ...take(buckets.hard, Math.round(targetCount * (ratios.hard || 0.2))),
    ...take(buckets.advanced, Math.round(targetCount * (ratios.advanced || 0.05))),
  ];

  const pickedKeys = new Set(picked.map(makeDedupeKey));
  if (picked.length < targetCount) {
    for (const q of sorted) {
      if (picked.length >= targetCount) break;
      const k = makeDedupeKey(q);
      if (!pickedKeys.has(k)) {
        pickedKeys.add(k);
        picked.push(q);
      }
    }
  }

  return sortByDifficulty(picked.slice(0, targetCount));
}

export function getDifficultyBreakdown(questions = []) {
  const counts = { easy: 0, medium: 0, hard: 0, advanced: 0, total: 0 };
  if (!Array.isArray(questions)) return counts;
  for (const q of questions) {
    const d = normalizeDifficulty(q?.difficulty, q);
    counts[d] += 1;
    counts.total += 1;
  }
  return counts;
}

/**
 * Filter questions strictly by lessonSlug / unitCode when tagged.
 * Prevents cross-chapter mixing on unified Supabase + legacy banks.
 */
export function filterByLessonOrUnit(questions = [], { lessonSlug = '', unitCode = '', difficultyFilter = '' } = {}) {
  if (!Array.isArray(questions)) return [];
  let list = questions;
  if (lessonSlug) {
    list = list.filter((q) => (q.lessonSlug || q.lesson_slug) === lessonSlug);
  } else if (unitCode) {
    list = list.filter((q) => (q.unitCode || q.unit_code) === unitCode);
  }
  if (difficultyFilter === 'hard_only' || difficultyFilter === 'hard') {
    list = list.filter((q) => {
      const d = normalizeDifficulty(q?.difficulty, q);
      return d === 'hard' || d === 'advanced';
    });
  } else if (difficultyFilter && DIFFICULTY_RANK[difficultyFilter]) {
    list = list.filter((q) => normalizeDifficulty(q?.difficulty, q) === difficultyFilter);
  }
  return sortByDifficulty(list);
}
