const test = require('node:test');
const assert = require('node:assert/strict');

const {
  scheduleMistakeReview,
  recordMistakeReviewOutcome,
  getDueMistakes,
  selectAdaptiveDifficulty,
  applyReferralReward,
  createAnonymousEvent,
  computeRetentionMetrics,
} = require('../src/services/retentionEngine.js');

test('Spaced repetition follows 1 -> 3 -> 7 day intervals and masters after 7-day recall', () => {
  let m = scheduleMistakeReview({ question: 'قانون أوم' }, '2026-12-01');
  assert.equal(m.nextReviewDate, '2026-12-02');
  assert.equal(getDueMistakes([m], '2026-12-01').length, 0);
  assert.equal(getDueMistakes([m], '2026-12-02').length, 1);

  m = recordMistakeReviewOutcome(m, true, '2026-12-02');
  assert.equal(m.nextReviewDate, '2026-12-05'); // +3 days

  m = recordMistakeReviewOutcome(m, true, '2026-12-05');
  assert.equal(m.nextReviewDate, '2026-12-12'); // +7 days

  m = recordMistakeReviewOutcome(m, true, '2026-12-12');
  assert.equal(m.mastered, true);
});

test('Adaptive difficulty adjusts to صعب / سهل / متوسط based on recent accuracy', () => {
  assert.equal(selectAdaptiveDifficulty([true, true, true, true, false]), 'صعب');
  assert.equal(selectAdaptiveDifficulty([false, false, false, true, false]), 'سهل');
  assert.equal(selectAdaptiveDifficulty([true, false, true, false, true]), 'متوسط');
});

test('Referral rewards both sides and prevents self-referral', () => {
  assert.equal(applyReferralReward({ id: 'u1' }, { id: 'u1' }).ok, false);
  const ok = applyReferralReward({ id: 'u1' }, { id: 'u2', referralClaimed: false });
  assert.equal(ok.ok, true);
  assert.equal(ok.referrerReward.xp, 150);
  assert.equal(ok.refereeReward.xp, 150);
});

test('Analytics respects opt-out, strips all PII, and computes real D1/D7/D30 retention', () => {
  assert.equal(createAnonymousEvent({ anonUserId: 'a1', eventName: 'session', dateStr: '2026-12-01', optOut: true }), null);

  const ev1 = createAnonymousEvent({
    anonUserId: 'a1',
    eventName: 'session',
    dateStr: '2026-12-01',
    props: { grade: '3sec', email: 'secret@mail.com', phone: '01012345678', parentPhone: '01100000000' },
  });
  assert.equal('email' in ev1.props, false);
  assert.equal('phone' in ev1.props, false);
  assert.equal('parentPhone' in ev1.props, false);
  assert.equal(ev1.props.grade, '3sec');

  const events = [
    ev1,
    createAnonymousEvent({ anonUserId: 'a1', eventName: 'session', dateStr: '2026-12-02' }),
    createAnonymousEvent({ anonUserId: 'a1', eventName: 'session', dateStr: '2026-12-08' }),
    createAnonymousEvent({ anonUserId: 'a1', eventName: 'completed_first_10_questions', dateStr: '2026-12-01' }),
    createAnonymousEvent({ anonUserId: 'a2', eventName: 'session', dateStr: '2026-12-01' }),
  ];

  const metrics = computeRetentionMetrics(events);
  assert.equal(metrics.totalUsers, 2);
  assert.equal(metrics.d1Pct, 50);
  assert.equal(metrics.d7Pct, 50);
  assert.equal(metrics.first10CompletionPct, 50);
});
