import React, { useEffect, useState } from 'react';
import { View, Text, Image, Animated, StyleSheet, Platform } from 'react-native';
import AppIcon from './AppIcon';
import TutorMascot3D from './TutorMascot3D';

const MASCOT_LANGUAGE = require('../../assets/mascot-language.jpg');
const MASCOT_EXPLORER = require('../../assets/mascot-explorer.jpg');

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
export default function TutorMascot({ state = 'idle', subjectId = 'arabic', theme, size = 1 }) {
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
  const ringColor =
    state === 'talking'
      ? '#10B981'
      : state === 'celebrating'
        ? '#F97316'
        : state === 'thinking'
          ? '#F59E0B'
          : persona.accent;

  const stateBadge =
    state === 'talking'
      ? { text: 'يشرح بالصوت الآن...', color: '#10B981' }
      : state === 'thinking'
        ? { text: 'يفكّر في سؤالك...', color: '#F59E0B' }
        : state === 'celebrating'
          ? { text: 'عاااش يا بطل! 🌟', color: '#F97316' }
          : { text: persona.title, color: persona.accent };

  const isWeb = Platform.OS === 'web';

  return (
    <View style={[styles.wrap, { transform: [{ scale: size }] }]}>
      {isWeb ? (
        <View style={styles.stage3D}>
          <TutorMascot3D state={state} subjectId={subjectId} size={156} />
          {/* Reactive Status Bubble */}
          {state === 'thinking' && (
            <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#FEF3C7', borderColor: '#F59E0B', top: 4, right: 6 }]}>
              <Text style={{ fontSize: 12, fontWeight: '900', color: '#92400E' }}>•••</Text>
            </Animated.View>
          )}
          {state === 'celebrating' && (
            <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#ECFDF5', borderColor: '#10B981', top: 4, right: 6 }]}>
              <AppIcon name="award" size={14} color="#059669" />
            </Animated.View>
          )}
        </View>
      ) : (
        <Animated.View
          style={[
            styles.avatarFrame,
            {
              borderColor: ringColor,
              shadowColor: ringColor,
              transform: [
                { translateY: floatAnim },
                { scale: state === 'talking' ? talkScale : state === 'celebrating' ? 1.07 : 1 },
                { rotate: state === 'talking' ? talkTilt : '0deg' },
              ],
            },
          ]}
        >
          <Image source={persona.image} style={styles.mascotImg} resizeMode="cover" />

          {/* Subject Accessory Floating Pill */}
          <View style={[styles.subjectChip, { backgroundColor: '#0F172A', borderColor: persona.accent }]}>
            <AppIcon name={persona.icon} size={13} color={persona.accent} />
          </View>

          {/* Reactive Status Bubble */}
          {state === 'thinking' && (
            <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
              <Text style={{ fontSize: 12, fontWeight: '900', color: '#92400E' }}>•••</Text>
            </Animated.View>
          )}
          {state === 'celebrating' && (
            <Animated.View style={[styles.bubble, { opacity: pulseAnim, backgroundColor: '#ECFDF5', borderColor: '#10B981' }]}>
              <AppIcon name="award" size={14} color="#059669" />
            </Animated.View>
          )}
        </Animated.View>
      )}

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

      <View style={[styles.pill, { backgroundColor: theme?.cardSoft || '#1E293B', borderColor: stateBadge.color }]}>
        <Text style={[styles.pillText, { color: stateBadge.color }]}>{stateBadge.text}</Text>
      </View>
      {isWeb && (
        <Text style={styles.hint3D}>حرّك الماوس أو اضغط عليه ليلوّح لك 👋</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 5 },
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
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: '900' },
});
