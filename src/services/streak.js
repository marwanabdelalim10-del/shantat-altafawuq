// Pure, testable Streak Engine for Shantat Al-Tafawuq
// Supports daily counter, automatic 1-day freeze consumption, 7-day & 30-day milestones,
// and safe serialization for AsyncStorage & cloud sync.

const STREAK_FREEZE_COST = 80;
const STREAK_FREEZE_MAX = 2;

const STREAK_MILESTONES = [
  { days: 7, rewardXp: 200, rewardCoins: 100, badge: 'بطل الالتزام الأسبوعي' },
  { days: 30, rewardXp: 600, rewardCoins: 300, badge: 'أسطورة الـ 30 يومًا' },
];

function createDefaultStreakState() {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null, // 'YYYY-MM-DD'
    freezes: 0,
    milestonesClaimed: [], // e.g. [7, 30]
  };
}

function normalizeStreakState(raw) {
  if (!raw || typeof raw !== 'object') return createDefaultStreakState();
  return {
    currentStreak: Math.max(0, Math.floor(Number(raw.currentStreak) || 0)),
    longestStreak: Math.max(0, Math.floor(Number(raw.longestStreak) || 0)),
    lastActiveDate: typeof raw.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastActiveDate)
      ? raw.lastActiveDate
      : null,
    freezes: Math.max(0, Math.min(STREAK_FREEZE_MAX, Math.floor(Number(raw.freezes) || 0))),
    milestonesClaimed: Array.isArray(raw.milestonesClaimed)
      ? Array.from(new Set(raw.milestonesClaimed.map(Number).filter((n) => n === 7 || n === 30)))
      : [],
  };
}

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateUtcMs(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function dayDiff(fromDateStr, toDateStr) {
  if (!fromDateStr || !toDateStr) return null;
  return Math.round((parseDateUtcMs(toDateStr) - parseDateUtcMs(fromDateStr)) / 86400000);
}

function addDays(dateStr, deltaDays) {
  const dt = new Date(parseDateUtcMs(dateStr) + deltaDays * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Reconciles streak when the app opens on `todayStr`.
 * - diff <= 1: streak is still active (no change).
 * - diff === 2 (missed exactly 1 calendar day) AND freezes > 0:
 *     consumes 1 freeze, advances lastActiveDate to yesterday so today's study keeps the streak alive.
 * - diff >= 2 without freeze (or diff > 2): resets currentStreak to 0 (preserves longestStreak & milestones).
 */
function reconcileStreakOnOpen(rawState, todayStr = getLocalDateStr()) {
  const state = normalizeStreakState(rawState);
  if (!state.lastActiveDate || state.currentStreak === 0) {
    return { state, freezeUsed: false, wasReset: false };
  }
  const diff = dayDiff(state.lastActiveDate, todayStr);
  if (diff <= 1) {
    return { state, freezeUsed: false, wasReset: false };
  }
  if (diff === 2 && state.freezes > 0) {
    const next = {
      ...state,
      freezes: state.freezes - 1,
      lastActiveDate: addDays(todayStr, -1),
    };
    return { state: next, freezeUsed: true, wasReset: false };
  }
  const next = {
    ...state,
    currentStreak: 0,
  };
  return { state: next, freezeUsed: false, wasReset: true };
}

/**
 * Records a qualifying study activity (e.g., solved a question / completed a lesson) on `todayStr`.
 */
function recordStreakActivity(rawState, todayStr = getLocalDateStr()) {
  const { state: reconciled, freezeUsed, wasReset } = reconcileStreakOnOpen(rawState, todayStr);

  // Already counted today -> idempotent
  if (reconciled.lastActiveDate === todayStr && reconciled.currentStreak > 0) {
    return {
      state: reconciled,
      incremented: false,
      freezeUsed,
      wasReset,
      newlyUnlockedMilestones: [],
    };
  }

  const nextStreak = reconciled.currentStreak + 1;
  const nextLongest = Math.max(reconciled.longestStreak, nextStreak);
  const claimed = [...reconciled.milestonesClaimed];
  const newlyUnlockedMilestones = [];

  for (const m of STREAK_MILESTONES) {
    if (nextStreak >= m.days && !claimed.includes(m.days)) {
      claimed.push(m.days);
      newlyUnlockedMilestones.push(m);
    }
  }

  const nextState = {
    ...reconciled,
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastActiveDate: todayStr,
    milestonesClaimed: claimed,
  };

  return {
    state: nextState,
    incremented: true,
    freezeUsed,
    wasReset,
    newlyUnlockedMilestones,
  };
}

function buyStreakFreeze(rawState, coins) {
  const state = normalizeStreakState(rawState);
  if (state.freezes >= STREAK_FREEZE_MAX) {
    return { ok: false, error: 'لديك الحد الأقصى من بطاقات الحماية (2 بطاقة).', state, coins };
  }
  if ((Number(coins) || 0) < STREAK_FREEZE_COST) {
    return { ok: false, error: `تحتاج ${STREAK_FREEZE_COST} رصيد لشراء بطاقة حماية الالتزام.`, state, coins };
  }
  return {
    ok: true,
    state: { ...state, freezes: state.freezes + 1 },
    coins: coins - STREAK_FREEZE_COST,
  };
}

module.exports = {
  STREAK_FREEZE_COST,
  STREAK_FREEZE_MAX,
  STREAK_MILESTONES,
  createDefaultStreakState,
  normalizeStreakState,
  getLocalDateStr,
  dayDiff,
  reconcileStreakOnOpen,
  recordStreakActivity,
  buyStreakFreeze,
};
