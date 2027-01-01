import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';

const MASCOT_IMG = require('../../../assets/mascot-3d.png');
const CARD_DURATION_MS = 10000;
const TICK_MS = 200;

function FlipShiftGameView({ theme, cards = [], onFinish }) {
  const [idx, setIdx] = useState(0);
  const [lane, setLane] = useState('true'); // 'true' (top) | 'false' (bottom)
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [missed, setMissed] = useState([]);
  const [timeLeftMs, setTimeLeftMs] = useState(CARD_DURATION_MS);
  const [feedback, setFeedback] = useState(null); // { isRight, text, correctLabel }

  const card = cards[idx] || null;
  const pct = Math.max(0, Math.min(100, Math.round((timeLeftMs / CARD_DURATION_MS) * 100)));

  const advance = useCallback(
    (nextLives, nextCorrect, nextMaxStreak, nextMissed) => {
      const nextIdx = idx + 1;
      if (nextLives <= 0 || nextIdx >= cards.length) {
        if (onFinish) {
          onFinish({
            correct: nextCorrect,
            total: Math.min(cards.length, nextIdx),
            maxStreak: nextMaxStreak,
            missed: nextMissed,
          });
        }
        return;
      }
      setIdx(nextIdx);
      setTimeLeftMs(CARD_DURATION_MS);
      setFeedback(null);
    },
    [idx, cards.length, onFinish]
  );

  const lockAnswer = useCallback(
    (chosenLane) => {
      if (!card || feedback) return;
      const isRight = (chosenLane === 'true') === card.isTrue;
      const nextCorrect = isRight ? correct + 1 : correct;
      const nextLives = isRight ? lives : Math.max(0, lives - 1);
      const nextStreak = isRight ? streak + 1 : 0;
      const nextMaxStreak = Math.max(maxStreak, nextStreak);
      const nextMissed = isRight
        ? missed
        : [...missed, { statement: card.statement, correctAnswer: card.correctAnswer, hint: card.hint }];

      setCorrect(nextCorrect);
      setLives(nextLives);
      setStreak(nextStreak);
      setMaxStreak(nextMaxStreak);
      setMissed(nextMissed);
      setFeedback({
        isRight,
        text: card.hint,
        correctLabel: card.isTrue ? 'العبارة صحيحة ✓' : `تريكة! الصح: ${card.correctAnswer}`,
      });
    },
    [card, feedback, correct, lives, streak, maxStreak, missed]
  );

  useEffect(() => {
    if (!card || feedback) return undefined;
    const timer = setInterval(() => {
      setTimeLeftMs((prev) => {
        const next = prev - TICK_MS;
        return next <= 0 ? 0 : next;
      });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [card, feedback]);

  useEffect(() => {
    if (!card || feedback || timeLeftMs > 0) return undefined;
    const t = setTimeout(() => {
      lockAnswer(lane);
    }, 0);
    return () => clearTimeout(t);
  }, [card, feedback, timeLeftMs, lane, lockAnswer]);

  useEffect(() => {
    if (!feedback) return undefined;
    const t = setTimeout(() => {
      advance(lives, correct, maxStreak, missed);
    }, 1500);
    return () => clearTimeout(t);
  }, [feedback, advance, lives, correct, maxStreak, missed]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (e) => {
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        setLane('true');
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setLane('false');
      } else if (e.code === 'Space') {
        e.preventDefault();
        setLane((l) => (l === 'true' ? 'false' : 'true'));
      } else if (e.code === 'Enter') {
        e.preventDefault();
        lockAnswer(lane);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lane, lockAnswer]);

  if (!card) return null;

  return (
    <View style={styles.wrap}>
      {/* HUD */}
      <View style={styles.hudRow}>
        <View style={[styles.hudPill, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
          <Text style={[styles.hudText, { color: theme.rose || '#E11D48' }]}>
            {'❤️'.repeat(lives)}{'🤍'.repeat(Math.max(0, 3 - lives))}
          </Text>
        </View>
        <View style={[styles.hudPill, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright || theme.border }]}>
          <Text style={[styles.hudText, { color: theme.primary }]}>سلسلة x{streak}</Text>
        </View>
        <Text style={[styles.counter, { color: theme.muted }]}>
          {idx + 1} / {cards.length}
        </Text>
      </View>

      {/* Countdown Bar */}
      <View style={[styles.timerTrack, { backgroundColor: theme.cardSoft }]}>
        <View
          style={[
            styles.timerFill,
            {
              width: `${pct}%`,
              backgroundColor: pct < 30 ? '#E11D48' : pct < 60 ? '#F59E0B' : '#0891B2',
            },
          ]}
        />
      </View>

      {/* Top Track: TRUE */}
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={Boolean(feedback)}
        onPress={() => setLane('true')}
        style={[
          styles.trackLane,
          {
            backgroundColor: lane === 'true' ? 'rgba(16, 185, 129, 0.14)' : theme.cardSoft,
            borderColor: lane === 'true' ? '#10B981' : theme.border,
          },
        ]}
      >
        <View style={styles.mascotSlot}>
          {lane === 'true' && <Image source={MASCOT_IMG} style={styles.mascotMini} resizeMode="contain" />}
        </View>
        <Text style={[styles.laneLabel, { color: lane === 'true' ? '#047857' : theme.muted }]}>
          المسار العلوي: صح ✓
        </Text>
      </TouchableOpacity>

      {/* Center Statement Card */}
      <View style={[styles.statementCard, { backgroundColor: '#161838', borderColor: '#7C3AED' }]}>
        <Text style={styles.statementTag}>صح ولا تريكة امتحان؟</Text>
        <Text style={styles.statementText}>{formatFormulaText(card.statement)}</Text>
      </View>

      {/* Bottom Track: TRAP / FALSE */}
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={Boolean(feedback)}
        onPress={() => setLane('false')}
        style={[
          styles.trackLane,
          {
            backgroundColor: lane === 'false' ? 'rgba(225, 29, 72, 0.13)' : theme.cardSoft,
            borderColor: lane === 'false' ? '#E11D48' : theme.border,
          },
        ]}
      >
        <View style={styles.mascotSlot}>
          {lane === 'false' && <Image source={MASCOT_IMG} style={styles.mascotMini} resizeMode="contain" />}
        </View>
        <Text style={[styles.laneLabel, { color: lane === 'false' ? '#BE123C' : theme.muted }]}>
          المسار السفلي: تريكة / غلط ✕
        </Text>
      </TouchableOpacity>

      {/* Inline Feedback or Controls */}
      {feedback ? (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: feedback.isRight ? theme.successSoft : theme.errorSoft,
              borderColor: feedback.isRight ? '#10B981' : '#E11D48',
            },
          ]}
        >
          <Text style={[styles.fbTitle, { color: feedback.isRight ? '#047857' : '#BE123C' }]}>
            {feedback.isRight ? 'إجابة صحيحة! عاش يا بطل' : feedback.correctLabel}
          </Text>
          <Text style={[styles.fbHint, { color: theme.text }]} numberOfLines={2}>
            {formatFormulaText(feedback.text)}
          </Text>
        </View>
      ) : (
        <View style={styles.controlsRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setLane((l) => (l === 'true' ? 'false' : 'true'))}
            style={[styles.flipBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
          >
            <Text style={[styles.flipBtnText, { color: theme.text }]}>اقلب المسار ↕️</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => lockAnswer(lane)}
            style={[styles.confirmBtn, { backgroundColor: theme.brand || '#7C3AED' }]}
          >
            <Text style={styles.confirmBtnText}>تأكيد الإجابة</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hudPill: { borderRadius: 999, borderWidth: 1, paddingVertical: 5, paddingHorizontal: 10 },
  hudText: { fontSize: 12, fontWeight: '800' },
  counter: { fontSize: 12.5, fontWeight: '900' },
  timerTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  timerFill: { height: '100%', borderRadius: 999 },
  trackLane: {
    borderRadius: 16,
    borderWidth: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 62,
  },
  mascotSlot: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  mascotMini: { width: 46, height: 46 },
  laneLabel: { fontSize: 14, fontWeight: '900', textAlign: 'right' },
  statementCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  statementTag: { fontSize: 12, fontWeight: '800', color: '#67E8F9' },
  statementText: { fontSize: 15.5, fontWeight: '900', color: '#FFFFFF', textAlign: 'center', lineHeight: 25 },
  controlsRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  flipBtn: { flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 13, alignItems: 'center' },
  flipBtnText: { fontSize: 13.5, fontWeight: '900' },
  confirmBtn: { flex: 1.2, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  confirmBtnText: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' },
  feedbackBox: { borderRadius: 14, borderWidth: 1.5, padding: 12, gap: 4 },
  fbTitle: { fontSize: 13, fontWeight: '900', textAlign: 'right' },
  fbHint: { fontSize: 12, fontWeight: '600', textAlign: 'right', lineHeight: 19 },
});

export default React.memo(FlipShiftGameView);
