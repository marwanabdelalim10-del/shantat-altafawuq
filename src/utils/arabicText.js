// Shared Arabic grammar & text helpers for Shantat Al-Tafawuq

/**
 * Return grammatically correct Arabic count for questions:
 *  - 0 -> "لا توجد أسئلة"
 *  - 1 -> "سؤال واحد"
 *  - 2 -> "سؤالان"
 *  - 3..10 -> "3 أسئلة" .. "10 أسئلة"
 *  - 11..99 -> "20 سؤالاً"
 *  - 100+ -> "100 سؤال"
 */
export function formatArabicQuestionCount(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return 'لا توجد أسئلة';
  if (n === 1) return 'سؤال واحد';
  if (n === 2) return 'سؤالان';
  if (n >= 3 && n <= 10) return `${n} أسئلة`;
  if (n >= 11 && n <= 99) return `${n} سؤالاً`;
  const mod100 = n % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${n} أسئلة`;
  if (mod100 >= 11 && mod100 <= 99) return `${n} سؤالاً`;
  return `${n} سؤال`;
}

/**
 * Ensure a hint NEVER leaks the full explanation before the student answers.
 */
export function getSafeHintText(question = {}) {
  const rawHint = String(question.hint_egyptian || question.hint || '').trim();
  const rawExp = String(question.explanation_egyptian || question.explanation || '').trim();
  if (!rawHint) {
    return 'ركّز في المعطيات والمطلوب وراجع القانون الأساسي للدرس.';
  }
  // If old local JSON dumped the full explanation verbatim into hint, return a safe clue
  if (rawExp && rawHint === rawExp) {
    return 'ركّز في الكلمات المفتاحية داخل السؤال وحاول استبعاد إجابتين أولًا.';
  }
  return rawHint;
}
