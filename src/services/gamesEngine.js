// Phase 8 — «رحلة الشنطة» Original Game Modes Engine
// Principles:
//   * Original mechanics & Arabic letter cards (أ ب ج د) — zero third-party/Kahoot look-alikes.
//   * Accuracy matters more than speed (speed is only a small bonus).
//   * Never ranks or displays last place: Top 5 + positive badges (الأدق، الأكثر تحسّنًا، أطول سلسلة).
//   * Treasure chest awards FREE points only (never paid loot boxes).

const MAX_CARAVAN_PLAYERS = 40;
const CARAVAN_STATES = ['lobby', 'question', 'reveal', 'board', 'end'];

function seededRand(seed) {
  let s = Number(seed) || 1234;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

// ==================== 8a: QUICK SOLO GAMES ====================

/** «صح ولا غلط خاطف» (60s) — pairs each MCQ with either the true option or a wrong option */
function generateTrueFalseFlash(mcqs = [], seed = 2026) {
  const rand = seededRand(seed);
  return mcqs
    .filter((q) => Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctIndex === 'number')
    .map((q, idx) => {
      const makeTrue = rand() >= 0.5;
      let shownIndex = q.correctIndex;
      if (!makeTrue) {
        const wrongIndices = q.options.map((_, i) => i).filter((i) => i !== q.correctIndex);
        shownIndex = wrongIndices[Math.floor(rand() * wrongIndices.length)];
      }
      return {
        id: `tf_${idx}_${q.id || idx}`,
        question: q.question,
        proposedAnswer: q.options[shownIndex],
        isStatementTrue: makeTrue,
        correctAnswer: q.options[q.correctIndex],
        explanation: q.hint || q.explanation || '',
      };
    });
}

function scoreAccuracyFirst({ isCorrect, combo = 0, remainingSec = 0, durationSec = 20 }) {
  if (!isCorrect) return { points: 0, nextCombo: 0 };
  const nextCombo = combo + 1;
  const comboMultiplier = nextCombo >= 5 ? 1.5 : nextCombo >= 3 ? 1.25 : 1;
  const baseAccuracyPoints = 100;
  // Small speed bonus (max +15 pts) so accuracy always outweighs speed
  const smallSpeedBonus = Math.round((Math.max(0, Math.min(remainingSec, durationSec)) / Math.max(1, durationSec)) * 15);
  return {
    points: Math.round(baseAccuracyPoints * comboMultiplier) + smallSpeedBonus,
    nextCombo,
  };
}

/** «تحدّى صاحبك» — deterministic shareable async challenge link */
function createAsyncChallengeLink(baseUrl, { grade, subject, seed }) {
  const cleanBase = String(baseUrl || 'https://shantat-altafawuq.vercel.app').replace(/\/+$/, '');
  const cleanSeed = Number(seed) || Math.floor(1000 + Math.random() * 9000);
  return `${cleanBase}/?mode=challenge&grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(subject)}&seed=${cleanSeed}`;
}

/** «البقاء» — 3 lives, rising difficulty */
function createSurvivalState() {
  return { lives: 3, score: 0, streak: 0, answered: 0, difficulty: 'سهل', gameOver: false };
}

function applySurvivalAnswer(state, isCorrect) {
  if (state.gameOver) return state;
  const answered = state.answered + 1;
  const lives = isCorrect ? state.lives : Math.max(0, state.lives - 1);
  const streak = isCorrect ? state.streak + 1 : 0;
  const score = isCorrect ? state.score + 100 + Math.min(50, streak * 10) : state.score;
  const difficulty = answered >= 10 ? 'صعب' : answered >= 5 ? 'متوسط' : 'سهل';
  return {
    lives,
    score,
    streak,
    answered,
    difficulty,
    gameOver: lives <= 0,
  };
}

// ==================== 8b: COOPERATIVE CLASS MODE «قافلة الفصل» ====================

function createCaravanRoom({ teacherId, grade, subject, questions = [], thinkPairEnabled = false }) {
  const code = `QF-${Math.floor(1000 + Math.random() * 9000)}`;
  return {
    code,
    teacherId,
    grade,
    subject,
    state: 'lobby', // lobby -> question -> reveal -> board -> end
    paused: false,
    thinkPairEnabled: Boolean(thinkPairEnabled),
    thinkPairPhaseSec: thinkPairEnabled ? { silence: 20, discuss: 20 } : null,
    questionIndex: 0,
    questionStartedAt: null,
    durationSec: 25,
    caravanProgress: 0, // 0..100 cooperative journey map
    obstaclesCleared: 0,
    questions,
    players: {}, // playerId -> { id, nickname, avatarType, score, correctCount, answeredCount, maxStreak, currentStreak, prevScore }
    answersByQuestion: {}, // qIdx -> { [playerId]: { choiceIndex, submittedAt } }
  };
}

function joinCaravanRoom(room, player) {
  const count = Object.keys(room.players).length;
  if (!room.players[player.id] && count >= MAX_CARAVAN_PLAYERS) {
    return { ok: false, error: `القافلة مكتملة (${MAX_CARAVAN_PLAYERS} طالبًا كحد أقصى).` };
  }
  if (!room.players[player.id]) {
    room.players[player.id] = {
      id: player.id,
      nickname: player.nickname || 'بطل',
      avatarType: player.avatarType || 'science',
      score: 0,
      prevScore: 0,
      correctCount: 0,
      answeredCount: 0,
      currentStreak: 0,
      maxStreak: 0,
    };
  }
  return { ok: true, room };
}

function advanceCaravanState(room, nextState, nowMs = Date.now()) {
  if (!CARAVAN_STATES.includes(nextState)) return { ok: false, error: 'حالة غير صالحة.' };
  room.state = nextState;
  if (nextState === 'question') {
    room.questionStartedAt = nowMs;
    room.paused = false;
  }
  return { ok: true, room };
}

function submitCaravanAnswer(room, { playerId, choiceIndex, nowMs = Date.now() }) {
  if (room.state !== 'question' || room.paused) {
    return { ok: false, error: 'الإجابة مغلقة حاليًا.' };
  }
  const player = room.players[playerId];
  if (!player) return { ok: false, error: 'الطالب غير منضم للقافلة.' };
  const qIdx = room.questionIndex;
  room.answersByQuestion[qIdx] = room.answersByQuestion[qIdx] || {};
  if (room.answersByQuestion[qIdx][playerId]) {
    return { ok: false, error: 'تم تسجيل إجابتك بالفعل لهذا السؤال.' };
  }

  const q = room.questions[qIdx];
  const isCorrect = Boolean(q && choiceIndex === q.correctIndex);
  const elapsedSec = room.questionStartedAt ? (nowMs - room.questionStartedAt) / 1000 : 0;
  const remainingSec = Math.max(0, room.durationSec - elapsedSec);

  player.prevScore = player.score;
  player.answeredCount += 1;
  if (isCorrect) {
    const scored = scoreAccuracyFirst({ isCorrect: true, combo: player.currentStreak, remainingSec, durationSec: room.durationSec });
    player.score += scored.points;
    player.correctCount += 1;
    player.currentStreak = scored.nextCombo;
    player.maxStreak = Math.max(player.maxStreak, player.currentStreak);
  } else {
    player.currentStreak = 0;
  }

  room.answersByQuestion[qIdx][playerId] = { choiceIndex, isCorrect, submittedAt: nowMs };
  return { ok: true, isCorrect };
}

function revealCaravanQuestion(room) {
  const qIdx = room.questionIndex;
  const q = room.questions[qIdx] || {};
  const submissions = Object.values(room.answersByQuestion[qIdx] || {});
  const distribution = [0, 0, 0, 0];
  let correctTotal = 0;
  for (const s of submissions) {
    if (s.choiceIndex >= 0 && s.choiceIndex < distribution.length) distribution[s.choiceIndex] += 1;
    if (s.isCorrect) correctTotal += 1;
  }
  const classAccuracy = submissions.length > 0 ? Math.round((correctTotal / submissions.length) * 100) : 0;
  const clearedObstacle = classAccuracy >= 70;
  if (clearedObstacle) {
    room.obstaclesCleared += 1;
    room.caravanProgress = Math.min(100, room.caravanProgress + Math.round(100 / Math.max(1, room.questions.length)));
  }
  room.state = 'reveal';
  return {
    distribution,
    classAccuracy,
    clearedObstacle,
    explanation: q.hint || q.explanation || '',
    correctIndex: q.correctIndex,
  };
}

function teacherControlCaravan(room, teacherId, command, payload = {}) {
  if (room.teacherId !== teacherId) return { ok: false, error: 'صلاحية المعلم المضيف فقط.' };
  if (command === 'pause') room.paused = !room.paused;
  else if (command === 'skip') {
    if (room.questionIndex + 1 < room.questions.length) {
      room.questionIndex += 1;
      room.state = 'question';
      room.questionStartedAt = Date.now();
    } else {
      room.state = 'end';
    }
  } else if (command === 'kick' && payload.playerId) {
    delete room.players[payload.playerId];
  } else if (command === 'end') {
    room.state = 'end';
  }
  return { ok: true, room };
}

/** Never shows last place — Top 5 + positive achievement badges only */
function buildPositiveBoard(playersMap) {
  const list = Object.values(playersMap || {});
  const top5 = [...list]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((p, idx) => ({ rank: idx + 1, nickname: p.nickname, score: p.score }));

  const mostAccurate = [...list]
    .filter((p) => p.answeredCount > 0)
    .sort((a, b) => b.correctCount / b.answeredCount - a.correctCount / a.answeredCount)[0];
  const longestStreak = [...list].sort((a, b) => b.maxStreak - a.maxStreak)[0];
  const mostImproved = [...list].sort((a, b) => (b.score - b.prevScore) - (a.score - a.prevScore))[0];

  return {
    top5,
    badges: {
      mostAccurate: mostAccurate ? { label: 'الأدق', nickname: mostAccurate.nickname } : null,
      longestStreak: longestStreak ? { label: 'أطول سلسلة', nickname: longestStreak.nickname } : null,
      mostImproved: mostImproved ? { label: 'الأكثر تحسّنًا', nickname: mostImproved.nickname } : null,
    },
  };
}

/** Free-points treasure chest at end of class journey (never paid random boxes) */
function openFreeTreasureChest(classAccuracy = 0) {
  const bonusXp = classAccuracy >= 85 ? 250 : classAccuracy >= 60 ? 150 : 100;
  return { paid: false, bonusXp, message: `صندوق القافلة المجاني: +${bonusXp} XP لكل أبطال الفصل!` };
}

/** Transport interface abstraction (polling now, swappable to Supabase Realtime) */
function createRoomTransport(adapter) {
  return {
    mode: adapter?.mode || 'polling',
    subscribe: (code, cb) => (adapter?.subscribe ? adapter.subscribe(code, cb) : () => {}),
    send: (code, event) => (adapter?.send ? adapter.send(code, event) : Promise.resolve(null)),
  };
}

/** Request volume estimator for capacity planning (Redis/Vercel limits) */
function estimateCaravanRequestVolume({ players = 40, pollIntervalSec = 2, durationMin = 10 } = {}) {
  const pollsPerPlayer = Math.floor((durationMin * 60) / pollIntervalSec);
  const totalRequests = players * pollsPerPlayer;
  return {
    players,
    pollIntervalSec,
    durationMin,
    totalRequests,
    note: '40 players × 2s polling × 10min ≈ 12,000 requests — switch transport adapter to Supabase Realtime at scale.',
  };
}

module.exports = {
  MAX_CARAVAN_PLAYERS,
  CARAVAN_STATES,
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
};
