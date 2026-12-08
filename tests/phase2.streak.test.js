const test = require('node:test');
const assert = require('node:assert/strict');

const {
  STREAK_FREEZE_COST,
  STREAK_FREEZE_MAX,
  createDefaultStreakState,
  normalizeStreakState,
  reconcileStreakOnOpen,
  recordStreakActivity,
  buyStreakFreeze,
} = require('../src/services/streak.js');

test('Streak increments once per day and is idempotent on same day', () => {
  let state = createDefaultStreakState();
  const r1 = recordStreakActivity(state, '2026-12-01');
  assert.equal(r1.incremented, true);
  assert.equal(r1.state.currentStreak, 1);
  assert.equal(r1.state.longestStreak, 1);
  assert.equal(r1.state.lastActiveDate, '2026-12-01');

  // Second activity on same day does not double-increment
  const r2 = recordStreakActivity(r1.state, '2026-12-01');
  assert.equal(r2.incremented, false);
  assert.equal(r2.state.currentStreak, 1);

  // Next day increments to 2
  const r3 = recordStreakActivity(r2.state, '2026-12-02');
  assert.equal(r3.incremented, true);
  assert.equal(r3.state.currentStreak, 2);
  assert.equal(r3.state.longestStreak, 2);
});

test('Streak survives JSON serialization (app restart) and day changes', () => {
  let state = createDefaultStreakState();
  state = recordStreakActivity(state, '2026-12-01').state;
  state = recordStreakActivity(state, '2026-12-02').state;

  // Simulate AsyncStorage persist & reload
  const reloaded = normalizeStreakState(JSON.parse(JSON.stringify(state)));
  assert.equal(reloaded.currentStreak, 2);
  assert.equal(reloaded.lastActiveDate, '2026-12-02');

  const day3 = recordStreakActivity(reloaded, '2026-12-03');
  assert.equal(day3.state.currentStreak, 3);
});

test('Missed 1 day with freeze consumes freeze and preserves streak', () => {
  let state = createDefaultStreakState();
  state = recordStreakActivity(state, '2026-12-01').state;
  state = recordStreakActivity(state, '2026-12-02').state;

  const buy = buyStreakFreeze(state, 100);
  assert.equal(buy.ok, true);
  assert.equal(buy.coins, 100 - STREAK_FREEZE_COST);
  assert.equal(buy.state.freezes, 1);

  // Skip 2026-12-03, open on 2026-12-04 -> freeze consumed, streak stays 2, then activity makes it 3
  const openRes = reconcileStreakOnOpen(buy.state, '2026-12-04');
  assert.equal(openRes.freezeUsed, true);
  assert.equal(openRes.wasReset, false);
  assert.equal(openRes.state.freezes, 0);
  assert.equal(openRes.state.currentStreak, 2);

  const actRes = recordStreakActivity(openRes.state, '2026-12-04');
  assert.equal(actRes.state.currentStreak, 3);
});

test('Missed 1 day without freeze resets currentStreak to 0 but keeps longestStreak', () => {
  let state = createDefaultStreakState();
  state = recordStreakActivity(state, '2026-12-01').state;
  state = recordStreakActivity(state, '2026-12-02').state;
  state = recordStreakActivity(state, '2026-12-03').state;

  const openRes = reconcileStreakOnOpen(state, '2026-12-05');
  assert.equal(openRes.freezeUsed, false);
  assert.equal(openRes.wasReset, true);
  assert.equal(openRes.state.currentStreak, 0);
  assert.equal(openRes.state.longestStreak, 3);

  const restartRes = recordStreakActivity(openRes.state, '2026-12-05');
  assert.equal(restartRes.state.currentStreak, 1);
  assert.equal(restartRes.state.longestStreak, 3);
});

test('Milestones unlock exactly once at 7 days and 30 days', () => {
  let state = createDefaultStreakState();
  let unlocked7 = 0;
  let unlocked30 = 0;

  for (let i = 0; i < 30; i++) {
    const dt = new Date(Date.UTC(2026, 0, 1 + i));
    const ds = dt.toISOString().slice(0, 10);
    const res = recordStreakActivity(state, ds);
    state = res.state;
    for (const m of res.newlyUnlockedMilestones) {
      if (m.days === 7) unlocked7++;
      if (m.days === 30) unlocked30++;
    }
  }

  assert.equal(state.currentStreak, 30);
  assert.equal(unlocked7, 1);
  assert.equal(unlocked30, 1);
  assert.deepEqual(state.milestonesClaimed, [7, 30]);
});

test('Freeze purchase enforces coin cost and max cap (2)', () => {
  let state = createDefaultStreakState();
  const poor = buyStreakFreeze(state, 50);
  assert.equal(poor.ok, false);

  const b1 = buyStreakFreeze(state, 200);
  assert.equal(b1.ok, true);
  const b2 = buyStreakFreeze(b1.state, b1.coins);
  assert.equal(b2.ok, true);
  assert.equal(b2.state.freezes, STREAK_FREEZE_MAX);

  const b3 = buyStreakFreeze(b2.state, 500);
  assert.equal(b3.ok, false);
});
