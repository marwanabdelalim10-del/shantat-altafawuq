import React, { useEffect, useState } from 'react';
import { View, Text, Image, Animated, StyleSheet, Platform } from 'react-native';
import AppIcon from './AppIcon';
import TutorMascot3D from './TutorMascot3D';

const MASCOT_PIXAR_3D = require('../../assets/mascot-3d.png');
const MASCOT_LANGUAGE = MASCOT_PIXAR_3D;
const MASCOT_EXPLORER = MASCOT_PIXAR_3D;

export const SUBJECT_PERSONAS = {
  physics: {
    image: MASCOT_EXPLORER,
    title: 'عالم الفيزياء',
    accent: '#38BDF8',
    icon: 'zap',
  },
  chemistry: {
    image: MASCOT_EXPLORER,
    title: 'خبير الكيمياء',
    accent: '#10B981',
    icon: 'flask',
  },
  biology: {
    image: MASCOT_EXPLORER,
    title: 'دكتور الأحياء',
    accent: '#22C55E',
    icon: 'atom',
  },
  integrated_science: {
    image: MASCOT_EXPLORER,
    title: 'مستكشف العلوم',
    accent: '#14B8A6',
    icon: 'flask',
  },
  science: {
    image: MASCOT_EXPLORER,
    title: 'مستكشف العلوم',
    accent: '#14B8A6',
    icon: 'flask',
  },
  math: {
    image: MASCOT_LANGUAGE,
    title: 'عبقري الرياضيات',
    accent: '#60A5FA',
    icon: 'target',
  },
  ict: {
    image: MASCOT_LANGUAGE,
    title: 'مهندس التكنولوجيا',
    accent: '#818CF8',
    icon: 'rocket',
  },
  arabic: {
    image: MASCOT_LANGUAGE,
    title: 'أديب اللغة العربية',
    accent: '#F59E0B',
    icon: 'book',
  },
  english: {
    image: MASCOT_LANGUAGE,
    title: 'مدرّب الإنجليزية',
    accent: '#F97316',
    icon: 'book',
  },
  philosophy: {
    image: MASCOT_LANGUAGE,
    title: 'فيلسوف الفكر',
    accent: '#A78BFA',
    icon: 'compass',
  },
  psychology: {
    image: MASCOT_LANGUAGE,
    title: 'خبير علم النفس',
    accent: '#C084FC',
    icon: 'award',
  },
  history: {
    image: MASCOT_EXPLORER,
    title: 'رحّالة التاريخ',
    accent: '#F59E0B',
    icon: 'compass',
  },
  geography: {
    image: MASCOT_EXPLORER,
    title: 'مستكشف الجغرافيا',
    accent: '#10B981',
    icon: 'compass',
  },
  social: {
    image: MASCOT_EXPLORER,
    title: 'رحّالة الدراسات',
    accent: '#10B981',
    icon: 'compass',
  },
};

// Expressive Pixar-style Animated Mascot for Shantat Al-Tafawuq
// Adapts outfit & persona badge to the student's current subject
// States: 'idle' | 'talking' | 'thinking' | 'celebrating'
export default function TutorMascot({ state = 'idle', mood = 'calm', subjectId = 'arabic', theme, size = 1 }) {
  const persona = SUBJECT_PERSONAS[subjectId] || SUBJECT_PERSONAS.arabic;

  const [floatAnim] = useState(() => new Animated.Value(0));
  const [talkAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(0.4));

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
      talkAnim.setValue(0);
      return undefined;
    }
    const talkLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(talkAnim, { toValue: 1, duration: 180, useNativeDriver: false }),
        Animated.timing(talkAnim, { toValue: 0.25, duration: 150, useNativeDriver: false }),
        Animated.timing(talkAnim, { toValue: 0.9, duration: 170, useNativeDriver: false }),
        Animated.timing(talkAnim, { toValue: 0, duration: 180, useNativeDriver: false }),
      ])
    );
    talkLoop.start();
    return () => talkLoop.stop();
  }, [state, talkAnim]);

  useEffect(() => {
    if (state !== 'thinking' && state !== 'celebrating') {
      pulseAnim.setValue(0.4);
      return undefined;
    }
    const pLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 420, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 0.3, duration: 420, useNativeDriver: false }),
      ])
    );
    pLoop.start();
    return () => pLoop.stop();
  }, [state, pulseAnim]);

  const talkScale = talkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });
  const talkTilt = talkAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '-2.5deg', '2.5deg'],
  });

  const stateBadge =
    state === 'listening'
      ? { text: 'سامعك — اتكلم الآن', color: '#22D3EE' }
      : state === 'talking'
        ? mood === 'strict'
          ? { text: 'ركّز كويس وأنا بشرح!', color: '#FB7185' }
          : mood === 'fun'
            ? { text: 'يلا نفهمها بضحكة!', color: '#F59E0B' }
            : { text: 'بيشرحلك الآن...', color: '#8B5CF6' }
        : state === 'thinking'
          ? { text: 'بيجهّز الإجابة...', color: '#F59E0B' }
          : state === 'celebrating' || state === 'happy'
            ? { text: 'ممتاز!', color: '#10B981' }
            : state === 'sad'
              ? { text: 'لا تقلق، نجرب تاني', color: '#60A5FA' }
              : state === 'angry' || state === 'strict' || mood === 'strict'
                ? { text: 'ركّز معايا كويس!', color: '#FB7185' }
                : mood === 'fun'
                  ? { text: 'مود مرح ورايق', color: '#F59E0B' }
                  : { text: persona.title, color: theme?.teal || '#6D28D9' };

  const WAVE_BARS = [16, 26, 40, 28, 52, 68, 44, 78, 86, 58, 72, 46, 46, 72, 86, 76, 52, 64, 42, 28, 38, 24, 18, 14];
  const isWaveActive = state === 'talking' || state === 'listening';

  return (
    <View style={[styles.wrap, { transform: [{ scale: size }] }]}>
      <View style={styles.stage3D}>
        {Platform.OS === 'web' ? (
          <TutorMascot3D
            state={state === 'listening' ? 'thinking' : state}
            mood={mood}
            subjectId={subjectId}
            size={156}
          />
        ) : (
          <>
            <Animated.View
              style={[
                styles.pixarGlow,
                {
                  backgroundColor: stateBadge.color || '#8B5CF6',
                  opacity: isWaveActive ? 0.34 : 0.2,
                  transform: [{ scale: isWaveActive ? talkScale : 1 }],
                },
              ]}
            />
            <Animated.View
              style={[
                { alignItems: 'center', justifyContent: 'center' },
                {
                  transform: [
                    { translateY: floatAnim },
                    { scale: isWaveActive ? talkScale : state === 'celebrating' || state === 'happy' ? 1.07 : 1 },
                    { rotate: state === 'talking' ? talkTilt : '0deg' },
                  ],
                },
              ]}
            >
              <Image source={MASCOT_PIXAR_3D} style={styles.pixarImg} resizeMode="contain" />
            </Animated.View>
          </>
        )}

        {/* Reactive Status Bubble */}
        {state === 'thinking' && (
          <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#FEF3C7', borderColor: '#F59E0B', top: 4, right: 6 }]}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400E' }}>•••</Text>
          </Animated.View>
        )}
        {state === 'listening' && (
          <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#ECFEFF', borderColor: '#06B6D4', top: 4, right: 6 }]}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0E7490' }}>🎙️</Text>
          </Animated.View>
        )}
        {state === 'celebrating' && (
          <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#ECFDF5', borderColor: '#10B981', top: 4, right: 6 }]}>
            <AppIcon name="award" size={14} color="#059669" />
          </Animated.View>
        )}
      </View>

      {/* 24-Bar Glowing Violet-to-Cyan Audio Waveform */}
      <View style={styles.waveRow}>
        {WAVE_BARS.map((h, i) => {
          const isLeft = i < 12;
          const barColor = state === 'listening' ? '#06B6D4' : isLeft ? '#8B5CF6' : '#22D3EE';
          return (
            <Animated.View
              key={i}
              style={[
                styles.waveBar,
                {
                  backgroundColor: barColor,
                  opacity: isWaveActive ? 0.95 : 0.38,
                  height: isWaveActive
                    ? talkAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [Math.max(4, Math.round(h * 0.2)), Math.max(8, Math.round(h * 0.42))],
                      })
                    : Math.max(4, Math.round(h * 0.22)),
                },
              ]}
            />
          );
        })}
      </View>

      {/* Live Audio Equalizer Bars when Talking */}
      {state === 'talking' ? (
        <View style={styles.eqRow}>
          {[0.55, 1, 0.45, 0.9, 0.65].map((mult, idx) => (
            <Animated.View
              key={idx}
              style={[
                styles.eqBar,
                {
                  height: talkAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [5, Math.round(18 * mult)],
                  }),
                },
              ]}
            />
          ))}
        </View>
      ) : null}

      <View
        style={[
          styles.pill,
          {
            backgroundColor: theme?.tealSoft || theme?.cardSoft || '#F3EEFF',
            borderColor: theme?.tealBorder || '#A78BFA',
          },
        ]}
      >
        <Text style={[styles.pillText, { color: theme?.teal || '#6D28D9' }]}>{stateBadge.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 5 },
  pixarStage: {
    width: 152,
    height: 168,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pixarGlow: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
    opacity: 0.22,
  },
  pixarImg: {
    width: 138,
    height: 160,
    zIndex: 2,
  },
  stage3D: {
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hint3D: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    textAlign: 'center',
  },
  avatarFrame: {
    width: 112,
    height: 112,
    borderRadius: 28,
    borderWidth: 3,
    backgroundColor: '#0F172A',
    overflow: 'visible',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
    position: 'relative',
  },
  mascotImg: {
    width: 106,
    height: 106,
    borderRadius: 25,
  },
  subjectChip: {
    position: 'absolute',
    bottom: -6,
    left: -6,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    position: 'absolute',
    top: -8,
    right: -10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1.5,
    zIndex: 10,
  },
  eqRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 18 },
  eqBar: { width: 4, borderRadius: 2, backgroundColor: '#10B981' },
  waveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, height: 38, marginVertical: 2 },
  waveBar: { width: 3.5, borderRadius: 99 },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: '900' },
});
