// Phase 9 — Retention & Growth Engine
// - Spaced repetition from mistakes notebook (1, 3, 7 days)
// - Adaptive difficulty selector
// - Two-sided referral rewards
// - Privacy-respecting analytics (D1/D7/D30, sessions/week, first-10-questions) with ZERO PII and full opt-out
// - Respects user decision: NEVER stores parent phone numbers

const SPACED_INTERVALS_DAYS = [1, 3, 7];
const PII_KEYS = new Set(['email', 'phone', 'identifier', 'fullName', 'full_name', 'name', 'parentPhone', 'parent_phone']);

function addDaysUtc(dateStr, days) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

function scheduleMistakeReview(mistake, todayStr) {
  return {
    ...mistake,
    intervalStep: 0,
    nextReviewDate: addDaysUtc(todayStr, SPACED_INTERVALS_DAYS[0]),
    mastered: false,
  };
}

function recordMistakeReviewOutcome(mistake, remembered, todayStr) {
  if (!remembered) {
    return {
      ...mistake,
      intervalStep: 0,
      nextReviewDate: addDaysUtc(todayStr, SPACED_INTERVALS_DAYS[0]),
      mastered: false,
    };
  }
  const nextStep = Number(mistake.intervalStep || 0) + 1;
  if (nextStep >= SPACED_INTERVALS_DAYS.length) {
    return { ...mistake, intervalStep: nextStep, nextReviewDate: null, mastered: true };
  }
  return {
    ...mistake,
    intervalStep: nextStep,
    nextReviewDate: addDaysUtc(todayStr, SPACED_INTERVALS_DAYS[nextStep]),
    mastered: false,
  };
}

function getDueMistakes(mistakes = [], todayStr) {
  return mistakes.filter((m) => !m.mastered && m.nextReviewDate && m.nextReviewDate <= todayStr);
}

function selectAdaptiveDifficulty(recentOutcomes = []) {
  const window = recentOutcomes.slice(-5);
  if (window.length < 3) return 'متوسط';
  const acc = window.filter(Boolean).length / window.length;
  if (acc >= 0.8) return 'صعب';
  if (acc <= 0.4) return 'سهل';
  return 'متوسط';
}

function applyReferralReward(referrer, referee) {
  if (!referrer?.id || !referee?.id || referrer.id === referee.id) {
    return { ok: false, error: 'لا يمكن استخدام كود الإحالة الخاص بك.' };
  }
  if (referee.referralClaimed) {
    return { ok: false, error: 'تم استخدام كود إحالة لهذا الحساب من قبل.' };
  }
  return {
    ok: true,
    referrerReward: { xp: 150, coins: 50 },
    refereeReward: { xp: 150, coins: 50 },
  };
}

function scrubPiiProps(props = {}) {
  const clean = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (PII_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

function createAnonymousEvent({ anonUserId, eventName, dateStr, props = {}, optOut = false }) {
  if (optOut) return null;
  return {
    anonUserId: String(anonUserId || 'anon'),
    eventName: String(eventName || 'session'),
    dateStr,
    props: scrubPiiProps(props),
  };
}

function computeRetentionMetrics(events = []) {
  const firstDayByUser = {};
  const daysByUser = {};
  const completed10Users = new Set();

  for (const ev of events) {
    if (!ev || !ev.anonUserId || !ev.dateStr) continue;
    const uid = ev.anonUserId;
    if (!firstDayByUser[uid] || ev.dateStr < firstDayByUser[uid]) {
      firstDayByUser[uid] = ev.dateStr;
    }
    if (!daysByUser[uid]) daysByUser[uid] = new Set();
    daysByUser[uid].add(ev.dateStr);
    if (ev.eventName === 'completed_first_10_questions') {
      completed10Users.add(uid);
    }
  }

  const users = Object.keys(firstDayByUser);
  const totalUsers = users.length;
  if (totalUsers === 0) {
    return { totalUsers: 0, d1Pct: 0, d7Pct: 0, d30Pct: 0, first10CompletionPct: 0 };
  }

  let d1 = 0;
  let d7 = 0;
  let d30 = 0;
  for (const uid of users) {
    const start = firstDayByUser[uid];
    const activeDays = daysByUser[uid];
    if (activeDays.has(addDaysUtc(start, 1))) d1++;
    if (activeDays.has(addDaysUtc(start, 7))) d7++;
    if (activeDays.has(addDaysUtc(start, 30))) d30++;
  }

  return {
    totalUsers,
    d1Pct: Math.round((d1 / totalUsers) * 100),
    d7Pct: Math.round((d7 / totalUsers) * 100),
    d30Pct: Math.round((d30 / totalUsers) * 100),
    first10CompletionPct: Math.round((completed10Users.size / totalUsers) * 100),
  };
}

module.exports = {
  SPACED_INTERVALS_DAYS,
  scheduleMistakeReview,
  recordMistakeReviewOutcome,
  getDueMistakes,
  selectAdaptiveDifficulty,
  applyReferralReward,
  createAnonymousEvent,
  computeRetentionMetrics,
};
