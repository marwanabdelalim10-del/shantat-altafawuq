const test = require('node:test');
const assert = require('node:assert/strict');

const {
  MAX_CARAVAN_PLAYERS,
  generateTrueFalseFlash,
  scoreAccuracyFirst,
  createAsyncChallengeLink,
  createSurvivalState,
  applySurvivalAnswer,
  createCaravanRoom,
  joinCaravanRoom,
  advanceCaravanState,
  submitCaravanAnswer,
  revealCaravanQuestion,
  teacherControlCaravan,
  buildPositiveBoard,
  openFreeTreasureChest,
  createRoomTransport,
  estimateCaravanRequestVolume,
} = require('../src/services/gamesEngine.js');

const SAMPLE_MCQS = [
  { id: 'q1', question: 'وحدة قياس القوة؟', options: ['النيوتن', 'الجول', 'الوات', 'الأمبير'], correctIndex: 0, hint: 'تقاس القوة بالنيوتن.' },
  { id: 'q2', question: 'عاصمة مصر؟', options: ['الجيزة', 'القاهرة', 'طنطا', 'أسوان'], correctIndex: 1, hint: 'القاهرة عاصمة مصر.' },
];

test('8a: True/False Flash, accuracy-first scoring, async seed link, and Survival 3 lives', () => {
  const flash = generateTrueFalseFlash(SAMPLE_MCQS, 2026);
  assert.equal(flash.length, 2);
  assert.equal(typeof flash[0].isStatementTrue, 'boolean');

  const slowAccurate = scoreAccuracyFirst({ isCorrect: true, combo: 0, remainingSec: 0, durationSec: 20 });
  const fastWrong = scoreAccuracyFirst({ isCorrect: false, combo: 5, remainingSec: 20, durationSec: 20 });
  assert.ok(slowAccurate.points >= 100);
  assert.equal(fastWrong.points, 0);

  const link = createAsyncChallengeLink('https://shantat-altafawuq.vercel.app', { grade: '3sec', subject: 'physics', seed: 4242 });
  assert.ok(link.includes('seed=4242'));

  let surv = createSurvivalState();
  surv = applySurvivalAnswer(surv, false);
  surv = applySurvivalAnswer(surv, false);
  assert.equal(surv.lives, 1);
  assert.equal(surv.gameOver, false);
  surv = applySurvivalAnswer(surv, false);
  assert.equal(surv.gameOver, true);
});

test('8b: Qafilat Al-Fasl enforces 40-player cap, one answer per question, cooperative obstacle clearing, and Top-5 positive board', () => {
  const room = createCaravanRoom({
    teacherId: 'teacher_1',
    grade: '3sec',
    subject: 'physics',
    questions: SAMPLE_MCQS,
    thinkPairEnabled: true,
  });
  assert.equal(room.state, 'lobby');
  assert.deepEqual(room.thinkPairPhaseSec, { silence: 20, discuss: 20 });

  for (let i = 1; i <= MAX_CARAVAN_PLAYERS; i++) {
    const j = joinCaravanRoom(room, { id: `p${i}`, nickname: `بطل_${i}` });
    assert.equal(j.ok, true);
  }
  const overflow = joinCaravanRoom(room, { id: 'p41', nickname: 'زيادة' });
  assert.equal(overflow.ok, false);

  advanceCaravanState(room, 'question', 1000);
  const s1 = submitCaravanAnswer(room, { playerId: 'p1', choiceIndex: 0, nowMs: 5000 });
  assert.equal(s1.ok, true);
  assert.equal(s1.isCorrect, true);

  // Duplicate answer rejected
  const dup = submitCaravanAnswer(room, { playerId: 'p1', choiceIndex: 1, nowMs: 6000 });
  assert.equal(dup.ok, false);

  const reveal = revealCaravanQuestion(room);
  assert.equal(reveal.classAccuracy, 100);
  assert.equal(reveal.clearedObstacle, true);
  assert.equal(room.obstaclesCleared, 1);

  // Teacher controls: non-host rejected, host can kick/pause
  assert.equal(teacherControlCaravan(room, 'intruder', 'pause').ok, false);
  assert.equal(teacherControlCaravan(room, 'teacher_1', 'kick', { playerId: 'p40' }).ok, true);
  assert.equal('p40' in room.players, false);

  // Positive board shows at most 5 (never last place) + free treasure chest
  const board = buildPositiveBoard(room.players);
  assert.equal(board.top5.length, 5);
  assert.ok(board.badges.mostAccurate);

  const chest = openFreeTreasureChest(reveal.classAccuracy);
  assert.equal(chest.paid, false);
  assert.ok(chest.bonusXp > 0);

  // Transport abstraction & load volume estimator
  const transport = createRoomTransport({ mode: 'polling' });
  assert.equal(transport.mode, 'polling');
  const vol = estimateCaravanRequestVolume({ players: 40, pollIntervalSec: 2, durationMin: 10 });
  assert.equal(vol.totalRequests, 12000);
});
