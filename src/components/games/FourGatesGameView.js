import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';

const MASCOT_IMG = require('../../../assets/mascot-3d.png');
const GATE_LETTERS = ['أ', 'ب', 'ج', 'د'];
const ROUND_MS = 12000;
const TICK_MS = 250;

function FourGatesGameView({ theme, rounds = [], onFinish }) {
  const [idx, setIdx] = useState(0);
  const [lives, setLives] = useState(3);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [missed, setMissed] = useState([]);
  const [chosenLane, setChosenLane] = useState(null);
  const [timeLeftMs, setTimeLeftMs] = useState(ROUND_MS);

  const round = rounds[idx] || null;
  const turboActive = streak >= 3;
  const timerPct = Math.max(0, Math.min(100, Math.round((timeLeftMs / ROUND_MS) * 100)));
  const turboPct = Math.min(100, Math.round((streak / 3) * 100));

  const advance = useCallback(
    (nextLives, nextCorrect, nextMaxStreak, nextMissed) => {
      const nextIdx = idx + 1;
      if (nextLives <= 0 || nextIdx >= rounds.length) {
        if (onFinish) {
          onFinish({
            correct: nextCorrect,
            total: Math.min(rounds.length, nextIdx),
            maxStreak: nextMaxStreak,
            missed: nextMissed,
          });
        }
        return;
      }
      setIdx(nextIdx);
      setChosenLane(null);
      setTimeLeftMs(ROUND_MS);
    },
    [idx, rounds.length, onFinish]
  );

  const enterGate = useCallback(
    (laneIdx) => {
      if (!round || chosenLane !== null) return;
      setChosenLane(laneIdx);
      const isRight = laneIdx === round.correctIndex;
      const nextCorrect = isRight ? correct + 1 : correct;
      const nextLives = isRight ? lives : Math.max(0, lives - 1);
      const nextStreak = isRight ? streak + 1 : 0;
      const nextMaxStreak = Math.max(maxStreak, nextStreak);
      const nextMissed = isRight
        ? missed
        : [
            ...missed,
            {
              statement: round.question,
              correctAnswer: round.options[round.correctIndex] || '',
              hint: round.hint,
            },
          ];

      setCorrect(nextCorrect);
      setLives(nextLives);
      setStreak(nextStreak);
      setMaxStreak(nextMaxStreak);
      setMissed(nextMissed);
    },
    [round, chosenLane, correct, lives, streak, maxStreak, missed]
  );

  useEffect(() => {
    if (chosenLane === null || !round) return undefined;
    const t = setTimeout(() => {
      advance(lives, correct, maxStreak, missed);
    }, 1450);
    return () => clearTimeout(t);
  }, [chosenLane, round, advance, lives, correct, maxStreak, missed]);

  useEffect(() => {
    if (!round || chosenLane !== null) return undefined;
    const timer = setInterval(() => {
      setTimeLeftMs((prev) => {
        const next = prev - TICK_MS;
        return next <= 0 ? 0 : next;
      });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [round, chosenLane]);

  useEffect(() => {
    if (!round || chosenLane !== null || timeLeftMs > 0) return undefined;
    const t = setTimeout(() => {
      enterGate(-1);
    }, 0);
    return () => clearTimeout(t);
  }, [round, chosenLane, timeLeftMs, enterGate]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (e) => {
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        enterGate(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enterGate]);

  if (!round) return null;

  return (
    <View style={styles.wrap}>
      {/* HUD */}
      <View style={styles.hudRow}>
        <View style={[styles.hudPill, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
          <Text style={[styles.hudText, { color: theme.rose || '#E11D48' }]}>
            {'❤️'.repeat(lives)}{'🤍'.repeat(Math.max(0, 3 - lives))}
          </Text>
        </View>
        <View
          style={[
            styles.hudPill,
            {
              backgroundColor: turboActive ? '#7C3AED' : theme.primarySoft,
              borderColor: turboActive ? '#22D3EE' : theme.border,
            },
          ]}
        >
          <Text style={[styles.hudText, { color: turboActive ? '#FFFFFF' : theme.primary }]}>
            {turboActive ? `تيربو x2 • سلسلة ${streak}` : `شحن التيربو ${turboPct}%`}
          </Text>
        </View>
        <Text style={[styles.counter, { color: theme.muted }]}>
          {idx + 1} / {rounds.length}
        </Text>
      </View>

      {/* Countdown Track */}
      <View style={[styles.timerTrack, { backgroundColor: theme.cardSoft }]}>
        <View
          style={[
            styles.timerFill,
            {
              width: `${timerPct}%`,
              backgroundColor: timerPct < 30 ? '#E11D48' : '#7C3AED',
            },
          ]}
        />
      </View>

      {/* Highway Question Banner */}
      <View style={[styles.qBanner, { backgroundColor: '#161838', borderColor: turboActive ? '#22D3EE' : '#7C3AED' }]}>
        <Text style={styles.qTag}>اختر البوابة الصح بأسرع وقت (1–4)</Text>
        <Text style={styles.qText}>{formatFormulaText(round.question)}</Text>
      </View>

      {/* 4 Highway Gates */}
      <View style={styles.gatesCol}>
        {round.options.map((opt, li) => {
          const isPicked = chosenLane === li;
          const isCorrect = li === round.correctIndex;
          let bg = theme.cardSoft;
          let border = theme.border;
          if (chosenLane !== null) {
            if (isCorrect) {
              bg = theme.successSoft;
              border = '#10B981';
            } else if (isPicked) {
              bg = theme.errorSoft;
              border = '#E11D48';
            }
          }
          return (
            <TouchableOpacity
              key={li}
              activeOpacity={0.85}
              disabled={chosenLane !== null}
              onPress={() => enterGate(li)}
              style={[styles.gateLane, { backgroundColor: bg, borderColor: border }]}
            >
              <View style={styles.mascotBox}>
                {isPicked && <Image source={MASCOT_IMG} style={styles.mascotMini} resizeMode="contain" />}
              </View>
              <Text style={[styles.gateOpt, { color: theme.text }]} numberOfLines={2}>
                {formatFormulaText(opt)}
              </Text>
              <View style={[styles.letterBadge, { backgroundColor: isCorrect && chosenLane !== null ? '#10B981' : '#7C3AED' }]}>
                <Text style={styles.letterTxt}>{GATE_LETTERS[li] || li + 1}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {chosenLane !== null && (
        <View
          style={[
            styles.fbBox,
            {
              backgroundColor: chosenLane === round.correctIndex ? theme.successSoft : theme.errorSoft,
              borderColor: chosenLane === round.correctIndex ? '#10B981' : '#E11D48',
            },
          ]}
        >
          <Text style={[styles.fbText, { color: theme.text }]} numberOfLines={2}>
            {formatFormulaText(round.hint)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  hudRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  hudPill: { borderRadius: 999, borderWidth: 1, paddingVertical: 5, paddingHorizontal: 10 },
  hudText: { fontSize: 12, fontWeight: '800' },
  counter: { fontSize: 12.5, fontWeight: '900' },
  timerTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  timerFill: { height: '100%', borderRadius: 999 },
  qBanner: { borderRadius: 18, borderWidth: 1.5, padding: 14, alignItems: 'center', gap: 5 },
  qTag: { fontSize: 12, fontWeight: '800', color: '#67E8F9' },
  qText: { fontSize: 15, fontWeight: '900', color: '#FFFFFF', textAlign: 'center', lineHeight: 24 },
  gatesCol: { gap: 8 },
  gateLane: {
    borderRadius: 14,
    borderWidth: 2,
    paddingVertical: 9,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 54,
  },
  mascotBox: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  mascotMini: { width: 34, height: 34 },
  gateOpt: { flex: 1, fontSize: 13.5, fontWeight: '800', textAlign: 'right', lineHeight: 20 },
  letterBadge: { width: 28, height: 28, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  letterTxt: { fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' },
  fbBox: { borderRadius: 12, borderWidth: 1.5, padding: 10 },
  fbText: { fontSize: 12, fontWeight: '700', textAlign: 'right', lineHeight: 19 },
});

export default React.memo(FourGatesGameView);
