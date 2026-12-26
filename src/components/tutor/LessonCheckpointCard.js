import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';
import { getPersonaReaction } from './TutorModePicker';

function LessonCheckpointCard({
  theme,
  segment,
  segIdx,
  tutorMode = 'calm',
  result = null,
  focusStats = { answered: 0, correct: 0 },
  hasNextSegment = false,
  onAnswer,
  onNextSegment,
  onSimplify,
  onSpeakFeedback,
}) {
  const checkpoint = segment?.checkpoint || null;
  const answered = result !== null && typeof result === 'object';
  const rowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';

  const handlePickOption = (optIdx) => {
    if (answered || !checkpoint) return;
    const isCorrect = optIdx === checkpoint.correctIndex;
    const feedback = isCorrect
      ? checkpoint.feedbackRight || getPersonaReaction(tutorMode, true)
      : checkpoint.feedbackWrong || getPersonaReaction(tutorMode, false);
    if (onAnswer) onAnswer(segIdx, { selectedIdx: optIdx, isCorrect, feedback });
    if (onSpeakFeedback) onSpeakFeedback(feedback);
  };

  const handleAcknowledge = () => {
    if (answered) return;
    const feedback = getPersonaReaction(tutorMode, true);
    if (onAnswer) onAnswer(segIdx, { selectedIdx: -1, isCorrect: true, feedback, ackOnly: true });
    if (onSpeakFeedback) onSpeakFeedback(feedback);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
      <View style={[styles.headerRow, { flexDirection: rowDir }]}>
        <Text style={[styles.title, { color: theme.text }]}>وقفة تركيز وتفاعل</Text>
        <View
          style={[
            styles.focusBadge,
            {
              backgroundColor: theme.primarySoft,
              borderColor: theme.primaryBright || theme.border,
            },
          ]}
        >
          <Text style={[styles.focusBadgeText, { color: theme.primary }]}>
            تركيزك: {focusStats.correct}/{Math.max(1, focusStats.answered)} ✓
          </Text>
        </View>
      </View>

      {checkpoint ? (
        <>
          <Text style={[styles.prompt, { color: theme.text }]}>
            {formatFormulaText(checkpoint.prompt)}
          </Text>
          <View style={styles.optionsCol}>
            {checkpoint.options.map((opt, idx) => {
              const isPicked = answered && result.selectedIdx === idx;
              const isCorrectOpt = idx === checkpoint.correctIndex;
              let bg = theme.card;
              let border = theme.border;
              if (answered) {
                if (isCorrectOpt) {
                  bg = theme.successSoft;
                  border = theme.emerald || '#10B981';
                } else if (isPicked) {
                  bg = theme.errorSoft;
                  border = theme.rose || '#E11D48';
                }
              }
              return (
                <TouchableOpacity
                  key={idx}
                  disabled={answered}
                  activeOpacity={0.85}
                  onPress={() => handlePickOption(idx)}
                  style={[styles.optionBtn, { backgroundColor: bg, borderColor: border }]}
                >
                  <Text style={[styles.optionText, { color: theme.text }]}>
                    {formatFormulaText(opt)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      ) : (
        <View style={styles.quickRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onSimplify && onSimplify()}
            style={[styles.quickBtn, { backgroundColor: theme.infoSoft, borderColor: theme.infoAccent || theme.border }]}
          >
            <Text style={[styles.quickBtnText, { color: theme.blue || theme.primary }]}>
              بسّطها بمثال تاني 🔄
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              handleAcknowledge();
              if (hasNextSegment && onNextSegment) onNextSegment();
            }}
            style={[styles.quickBtn, { backgroundColor: '#059669', borderColor: '#10B981' }]}
          >
            <Text style={[styles.quickBtnText, { color: '#FFFFFF' }]}>
              فهمت، كمّل 👍
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {answered && (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: result.isCorrect ? theme.successSoft : theme.errorSoft,
              borderColor: result.isCorrect ? (theme.emerald || '#10B981') : (theme.rose || '#E11D48'),
            },
          ]}
        >
          <Text
            style={[
              styles.feedbackText,
              { color: result.isCorrect ? (theme.emerald || '#047857') : (theme.rose || '#BE123C') },
            ]}
          >
            {formatFormulaText(result.feedback)}
          </Text>
          {checkpoint && (
            <View style={styles.afterRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => onSimplify && onSimplify()}
                style={[styles.miniBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <Text style={[styles.miniBtnText, { color: theme.text }]}>بسّطها بمثال تاني</Text>
              </TouchableOpacity>
              {hasNextSegment && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => onNextSegment && onNextSegment()}
                  style={[styles.miniBtn, { backgroundColor: theme.brand || '#7C3AED', borderColor: '#A78BFA' }]}
                >
                  <Text style={[styles.miniBtnText, { color: '#FFFFFF' }]}>الفقرة التالية ←</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    marginTop: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'right',
    flex: 1,
  },
  focusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  focusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  prompt: {
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 21,
  },
  optionsCol: {
    gap: 7,
  },
  optionBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  optionText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 20,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  feedbackBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 20,
  },
  afterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
  },
  miniBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  miniBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
});

export default React.memo(LessonCheckpointCard);
