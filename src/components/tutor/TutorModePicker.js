import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  adaptSpokenBeatToPersona,
  getPersonaSpeechRateMultiplier,
} from '../../utils/tutorPersonaAndDeck';

export { adaptSpokenBeatToPersona, getPersonaSpeechRateMultiplier };

export const TUTOR_MODE_OPTIONS = [
  {
    id: 'calm',
    label: 'هادي',
    featherIcon: 'feather',
    caption: 'صوت دافئ مطمئن وشرح هادئ خطوة بخطوة بدون أي استعجال',
    voiceTag: 'إيقاع متأنّي ومريح',
    activeBg: '#0891B2',
    activeBorder: '#22D3EE',
  },
  {
    id: 'fun',
    label: 'مرح',
    featherIcon: 'smile',
    caption: 'روح مصرية خفيفة وتشجيع مبهج مع دقة علمية ولغوية كاملة',
    voiceTag: 'طاقة مبهجة وممتعة',
    activeBg: '#7C3AED',
    activeBorder: '#A78BFA',
  },
  {
    id: 'strict',
    label: 'حازم',
    featherIcon: 'zap',
    caption: 'تركيز امتحاني حاسم وتنبيهات مباشرة لمواضع الدرجات في اللجنة',
    voiceTag: 'حزم وتركيز للامتحان',
    activeBg: '#C2410C',
    activeBorder: '#FB923C',
  },
];

export function getPersonaWelcomeText(mode, studentFirst, lessonTitle, subjectName) {
  const first = studentFirst || 'صديقي';
  if (mode === 'fun') {
    return `يا مساء الروقان يا ${first}! النهاردة هنظبّط درس «${lessonTitle}» في ${subjectName} على أصوله وبروح حلوة تفتح النفس للمذاكرة — عينك على السبورة ويلا نبدأ الحكاية!`;
  }
  if (mode === 'strict') {
    return `أهلاً يا ${first} — سيب أي تشتيت وركّز معايا من أول ثانية! درس «${lessonTitle}» في ${subjectName} من الدروس الحاسمة في الامتحان. هنخطّط كل موضع سؤال على السبورة فورًا. يلا نبدأ!`;
  }
  return `أهلاً بك يا ${first}! يا رب تكون بخير وجاهز للمذاكرة بهدوء واطمئنان. النهاردة هنفهم مع بعض درس «${lessonTitle}» في مادة ${subjectName} خطوة بخطوة على السبورة عشان تثبت كل أفكاره بثقة. يلا نبدأ!`;
}

export function getPersonaReaction(mode, isRight) {
  if (mode === 'fun') {
    return isRight
      ? 'إيه الحلاوة دي يا فنان! جبتها صح من أول لمحة — كمّل على الروقان ده!'
      : 'ولا يهمك يا بطل! المعلومة أهي قدامك ببساطة عشان تضمنها في جيبك يوم الامتحان.';
  }
  if (mode === 'strict') {
    return isRight
      ? 'أحسنت! ده التركيز الحاسم اللي بيقفّل اللجنة — استمر بنفس القوة.'
      : 'انتبه هنا كويس! دي الغلطة اللي بيقع فيها المتسرع. ثبّت الصواب قدامك فورًا.';
  }
  return isRight
    ? 'ممتاز يا بطل! تركيزك هادي وواضح، كمّل بنفس الثقة.'
    : 'ولا يهمك خالص، خُد نفس وراجع الفكرة تاني بهدوء — الصح قدامك عشان تثبت.';
}

function TutorModePicker({ theme, mode = 'calm', onChange }) {
  const activeOpt = TUTOR_MODE_OPTIONS.find((o) => o.id === mode) || TUTOR_MODE_OPTIONS[0];
  const rowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: theme.cardSoft,
          borderColor: activeOpt.activeBorder || theme.border,
        },
        Platform.OS === 'web' ? { direction: 'rtl' } : null,
      ]}
    >
      <View style={[styles.headerRow, { flexDirection: rowDir }]}>
        <Text style={[styles.heading, { color: theme.text }]}>شخصية وأسلوب المتحدث</Text>
        <View style={[styles.voiceTagPill, { backgroundColor: activeOpt.activeBg }]}>
          <Text style={styles.voiceTagTxt}>{activeOpt.voiceTag}</Text>
        </View>
      </View>

      <View style={[styles.row, { flexDirection: rowDir }]}>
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
                  flexDirection: rowDir,
                  backgroundColor: isActive ? opt.activeBg : theme.card,
                  borderColor: isActive ? opt.activeBorder : theme.border,
                },
              ]}
            >
              <Feather
                name={opt.featherIcon}
                size={13}
                color={isActive ? '#FFFFFF' : theme.muted}
              />
              <Text style={[styles.pillText, { color: isActive ? '#FFFFFF' : theme.text }]}>
                {opt.label}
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
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  heading: {
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'right',
  },
  voiceTagPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  voiceTagTxt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  row: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pill: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 11,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  caption: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 18,
  },
});

export default React.memo(TutorModePicker);
