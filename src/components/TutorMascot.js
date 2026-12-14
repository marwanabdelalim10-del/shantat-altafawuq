import React, { useEffect, useState } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import AppIcon from './AppIcon';

// Lightweight Animated Mascot for Shantat Al-Tafawuq ("الشنطة الذكية")
// States: 'idle' | 'talking' | 'thinking' | 'celebrating'
export default function TutorMascot({ state = 'idle', theme, size = 1 }) {
  const [floatAnim] = useState(() => new Animated.Value(0));
  const [mouthAnim] = useState(() => new Animated.Value(0));
  const [waveAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const idleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -5, duration: 1100, useNativeDriver: false }),
        Animated.timing(floatAnim, { toValue: 0, duration: 1100, useNativeDriver: false }),
      ])
    );
    idleLoop.start();
    return () => idleLoop.stop();
  }, [floatAnim]);

  useEffect(() => {
    if (state !== 'talking') {
      mouthAnim.setValue(0);
      waveAnim.setValue(0);
      return undefined;
    }
    const talkLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(mouthAnim, { toValue: 1, duration: 150, useNativeDriver: false }),
        Animated.timing(mouthAnim, { toValue: 0.2, duration: 130, useNativeDriver: false }),
        Animated.timing(mouthAnim, { toValue: 0.85, duration: 140, useNativeDriver: false }),
        Animated.timing(mouthAnim, { toValue: 0, duration: 160, useNativeDriver: false }),
      ])
    );
    const waveLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, { toValue: 1, duration: 420, useNativeDriver: false }),
        Animated.timing(waveAnim, { toValue: 0, duration: 420, useNativeDriver: false }),
      ])
    );
    talkLoop.start();
    waveLoop.start();
    return () => {
      talkLoop.stop();
      waveLoop.stop();
    };
  }, [state, mouthAnim, waveAnim]);

  useEffect(() => {
    if (state !== 'thinking' && state !== 'celebrating') {
      pulseAnim.setValue(0);
      return undefined;
    }
    const pLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 450, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 0.2, duration: 450, useNativeDriver: false }),
      ])
    );
    pLoop.start();
    return () => pLoop.stop();
  }, [state, pulseAnim]);

  const mouthHeight = mouthAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 15],
  });
  const handRotate = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-22deg'],
  });
  const bounceY = state === 'celebrating' ? -8 : 0;

  const stateBadge =
    state === 'talking'
      ? { text: 'يشرح الآن...', color: '#10B981' }
      : state === 'thinking'
        ? { text: 'يفكّر في إجابتك...', color: '#F59E0B' }
        : state === 'celebrating'
          ? { text: 'عاااش يا بطل!', color: '#F97316' }
          : { text: 'جاهز للشرح', color: theme?.muted || '#94A3B8' };

  return (
    <View style={[styles.wrap, { transform: [{ scale: size }] }]}>
      <Animated.View
        style={[
          styles.avatarStage,
          {
            transform: [{ translateY: floatAnim }, { translateY: bounceY }],
          },
        ]}
      >
        {/* Status Bubble */}
        {state === 'thinking' && (
          <Animated.View style={[styles.thoughtBubble, { opacity: pulseAnim, backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
            <Text style={{ fontSize: 12, fontWeight: '900', color: '#92400E' }}>•••</Text>
          </Animated.View>
        )}
        {state === 'celebrating' && (
          <Animated.View style={[styles.thoughtBubble, { opacity: pulseAnim, backgroundColor: '#ECFDF5', borderColor: '#10B981' }]}>
            <AppIcon name="award" size={14} color="#059669" />
          </Animated.View>
        )}

        {/* Graduation Cap */}
        <View style={styles.capTop} />
        <View style={styles.capBase} />

        {/* Backpack / Character Body */}
        <View style={[styles.bodyBox, { borderColor: state === 'talking' ? '#10B981' : '#F97316' }]}>
          {/* Animated Pointer Hand */}
          <Animated.View
            style={[
              styles.pointerHand,
              { transform: [{ rotate: state === 'talking' ? handRotate : '0deg' }] },
            ]}
          >
            <View style={styles.handPalm} />
          </Animated.View>

          {/* Eyes */}
          <View style={styles.eyesRow}>
            <View style={styles.eye}>
              <View style={styles.pupil} />
            </View>
            <View style={styles.eye}>
              <View style={styles.pupil} />
            </View>
          </View>

          {/* Mouth (Syncs with Speech) */}
          {state === 'celebrating' ? (
            <View style={styles.smileArc} />
          ) : (
            <Animated.View
              style={[
                styles.mouth,
                {
                  height: state === 'talking' ? mouthHeight : 4,
                  backgroundColor: state === 'talking' ? '#FB923C' : '#F8FAFC',
                },
              ]}
            />
          )}

          {/* Backpack Pocket Emblem */}
          <View style={styles.pocket}>
            <AppIcon name="vault" size={13} color="#F97316" />
          </View>
        </View>
      </Animated.View>

      {/* Equalizer Bars when Talking */}
      {state === 'talking' ? (
        <View style={styles.eqRow}>
          {[0.6, 1, 0.45, 0.9].map((mult, idx) => (
            <Animated.View
              key={idx}
              style={[
                styles.eqBar,
                {
                  height: mouthAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [5, Math.round(18 * mult)],
                  }),
                },
              ]}
            />
          ))}
        </View>
      ) : null}

      <View style={[styles.pill, { backgroundColor: theme?.cardSoft || '#1E293B', borderColor: stateBadge.color }]}>
        <Text style={[styles.pillText, { color: stateBadge.color }]}>{stateBadge.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  avatarStage: { alignItems: 'center', justifyContent: 'center', paddingTop: 14, position: 'relative' },
  thoughtBubble: {
    position: 'absolute',
    top: -4,
    right: -18,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1.5,
    zIndex: 10,
  },
  capTop: {
    width: 48,
    height: 8,
    backgroundColor: '#F97316',
    borderRadius: 4,
    marginBottom: -2,
    zIndex: 3,
  },
  capBase: {
    width: 30,
    height: 8,
    backgroundColor: '#C2410C',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    zIndex: 2,
  },
  bodyBox: {
    width: 82,
    height: 86,
    borderRadius: 24,
    backgroundColor: '#0F172A',
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    position: 'relative',
  },
  pointerHand: {
    position: 'absolute',
    left: -14,
    top: 34,
    width: 16,
    height: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  handPalm: {
    width: 14,
    height: 10,
    borderRadius: 6,
    backgroundColor: '#FDBA74',
    borderWidth: 1.5,
    borderColor: '#C2410C',
  },
  eyesRow: { flexDirection: 'row', gap: 14, marginTop: 2 },
  eye: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pupil: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0F172A' },
  mouth: { width: 20, borderRadius: 8 },
  smileArc: {
    width: 22,
    height: 10,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: 3,
    borderTopWidth: 0,
    borderColor: '#34D399',
  },
  pocket: {
    width: 38,
    height: 20,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eqRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 20 },
  eqBar: { width: 4, borderRadius: 2, backgroundColor: '#10B981' },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: '900' },
});
