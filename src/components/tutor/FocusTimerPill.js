import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const DEFAULT_MINUTES = 25;

export default function FocusTimerPill({ minutes = DEFAULT_MINUTES }) {
  const initialSec = Math.max(60, Number(minutes || DEFAULT_MINUTES) * 60);
  const [secondsLeft, setSecondsLeft] = useState(initialSec);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return initialSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, initialSec]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isAlmostDone = running && secondsLeft <= 60;

  return (
    <View style={[styles.pill, running && styles.pillActive]}>
      <View
        style={[
          styles.dot,
          { backgroundColor: isAlmostDone ? '#FB7185' : running ? '#34D399' : '#94A3B8' },
        ]}
      />
      <TouchableOpacity
        onPress={() => setRunning((v) => !v)}
        activeOpacity={0.82}
        accessibilityLabel="مؤقت التركيز بومودورو"
      >
        <Text style={styles.timeText}>
          {mm}:{ss}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => {
          setRunning(false);
          setSecondsLeft(initialSec);
        }}
        activeOpacity={0.82}
        accessibilityLabel="إعادة ضبط المؤقت"
        style={styles.resetBtn}
      >
        <Text style={styles.resetTxt}>↺</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  pillActive: {
    borderColor: '#34D399',
    backgroundColor: 'rgba(6, 78, 59, 0.45)',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  timeText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#F8FAFC',
    fontVariant: ['tabular-nums'],
  },
  resetBtn: {
    paddingHorizontal: 3,
  },
  resetTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#CBD5E1',
  },
});
