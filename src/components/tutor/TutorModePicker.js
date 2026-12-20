import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export const TUTOR_MODE_OPTIONS = [
  {
    id: 'calm',
    label: 'هادي',
    icon: '🧘',
    caption: 'شرح رايق وخطوة بخطوة بدون أي توتر',
    activeBg: '#0891B2',
    activeBorder: '#22D3EE',
  },
  {
    id: 'fun',
    label: 'مرح',
    icon: '😄',
    caption: 'قلشات وإفيهات أفلام مصرية محترمة + دقة 100%',
    activeBg: '#7C3AED',
    activeBorder: '#A78BFA',
  },
  {
    id: 'strict',
    label: 'حازم',
    icon: '🔥',
    caption: 'جد وحازم لمصلحتك عشان تركّز وتقفّل اللجنة',
    activeBg: '#C2410C',
    activeBorder: '#FB923C',
  },
];

export function getPersonaWelcomeText(mode, studentFirst, lessonTitle, subjectName) {
  const first = studentFirst || 'صديقي';
  if (mode === 'fun') {
    return `يا مساء الروقان يا ${first}! اللي فات حمادة واللي جاي حمادة تاني. النهاردة هنظبّط درس «${lessonTitle}» في ${subjectName} على أصوله وبضحكة حلوة — مش محتاجة فقاقه، ركّز على السبورة ويلا بينا!`;
  }
  if (mode === 'strict') {
    return `أهلاً يا ${first} — سيب الموبايل وركّز معايا من أول ثانية! درس «${lessonTitle}» في ${subjectName} من الدروس اللي بتفرّق في اللجنة. هنخطّطه على السبورة ونقفل كل أفخاخه فورًا. يلا نبدأ!`;
  }
  return `أهلاً بك يا ${first}! عامل إيه النهاردة؟ يا رب تكون بخير وجاهز للمذاكرة براحة وتركيز. النهاردة هنتكلم مع بعض عن درس «${lessonTitle}» في مادة ${subjectName}، وهنخطّطه ونفهمه خطوة بخطوة على السبورة عشان تضمن كل درجاته في الامتحان. يلا نبدأ!`;
}

export function getPersonaReaction(mode, isRight) {
  if (mode === 'fun') {
    return isRight
      ? 'إيه الحلاوة دي يا فنان! اللي فات حمادة واللي جاي حمادة تاني — جبتها صح!'
      : 'على مهلك يا بطل، مش محتاجة فقاقه! المعلومة أهي قدامك عشان ما تلبسش فيها في اللجنة.';
  }
  if (mode === 'strict') {
    return isRight
      ? 'تمام كده! ده التركيز اللي أنا عايزه منك — كمّل بنفس الصحوة دي.'
      : 'لأ ركّز معايا هنا! دي بالظبط الغلطة اللي بتوقّع نص اللجنة. اقرأ الصح فورًا.';
  }
  return isRight
    ? 'ممتاز يا بطل! تركيزك هادي وواضح، كمّل بنفس الثقة.'
    : 'ولا يهمك خالص، خُد نفس وراجع الفكرة تاني بهدوء — الصح قدامك عشان تثبت.';
}

function TutorModePicker({ theme, mode = 'calm', onChange }) {
  const activeOpt = TUTOR_MODE_OPTIONS.find((o) => o.id === mode) || TUTOR_MODE_OPTIONS[0];

  return (
    <View style={[styles.wrap, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
      <Text style={[styles.heading, { color: theme.muted }]}>أسلوب شرح سَند AI</Text>
      <View style={styles.row}>
        {TUTOR_MODE_OPTIONS.map((opt) => {
          const isActive = opt.id === activeOpt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              activeOpacity={0.85}
              onPress={() => onChange && onChange(opt.id)}
              accessibilityRole="button"
              accessibilityLabel={`مود ${opt.label}`}
              style={[
                styles.pill,
                {
                  backgroundColor: isActive ? opt.activeBg : theme.card,
                  borderColor: isActive ? opt.activeBorder : theme.border,
                },
              ]}
            >
              <Text style={[styles.pillText, { color: isActive ? '#FFFFFF' : theme.text }]}>
                {opt.icon} {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={[styles.caption, { color: theme.muted }]} numberOfLines={2}>
        {activeOpt.caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 8,
  },
  heading: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'right',
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pill: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    lineHeight: 18,
  },
});

export default React.memo(TutorModePicker);
