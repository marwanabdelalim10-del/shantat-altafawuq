import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';
import { getSmartInsightVariant, formatSmartInsightBody } from '../../utils/tutorBoardInteractions';

/**
 * Live Mid-Explanation Chalkboard Interaction ("كمّل معايا على السبورة!")
 *  - Shows a chalk sentence with a glowing blank [ ...... ]
 *  - 5-second live countdown pill
 *  - Mode-specific wake-up alert (هادي / مرح / حازم) if 5s pass without a click,
 *    auto-filling the word in gold chalk before continuing!
 */
export function BoardLiveCheckCard({
  liveInteraction = null,
  tutorMode = 'calm',
  boardTheme = 'dark',
  isLtr = false,
  onSelectOption,
  onConfirmFocused,
}) {
  if (!liveInteraction) return null;
  const isWhite = boardTheme === 'white';
  const rowDir = Platform.OS === 'web' ? 'row' : isLtr ? 'row' : 'row-reverse';
  const textDir = isLtr ? 'left' : 'right';
  const webDirStyle = Platform.OS === 'web' ? { direction: isLtr ? 'ltr' : 'rtl' } : null;

  const {
    status, // 'waiting' | 'answered' | 'timeout_alert'
    countdownSec = 5,
    sentencePrefix = '',
    options = [],
    filledWord = '',
    isCorrect = null,
    bannerTitle = '',
    bannerText = '',
    confirmedFocus = false,
  } = liveInteraction;

  const isStrictAlert = status === 'timeout_alert' && tutorMode === 'strict';
  const isFunAlert = status === 'timeout_alert' && tutorMode === 'fun';

  const borderColor =
    status === 'timeout_alert'
      ? isStrictAlert
        ? '#FB7185'
        : isFunAlert
          ? '#A78BFA'
          : '#38BDF8'
      : status === 'answered'
        ? isCorrect
          ? '#34D399'
          : '#F59E0B'
        : '#FDE047';

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: isWhite ? '#C4B5FD' : borderColor,
          backgroundColor: isWhite ? '#F8F7FC' : 'rgba(21, 26, 48, 0.92)',
        },
        webDirStyle,
      ]}
    >
      {/* Header Row: Title + 5-Second Countdown */}
      <View style={[styles.headerRow, { flexDirection: rowDir }]}>
        <Text style={[styles.headerTag, { textAlign: textDir }, isWhite && { color: '#5B21B6' }]}>
          {status === 'waiting'
            ? 'كمّل الكلمة معايا على السبورة (+10 XP)'
            : bannerTitle || 'تفاعل السبورة الحيّ'}
        </Text>

        {status === 'waiting' && (
          <View style={[styles.timerPill, isWhite && { backgroundColor: '#EDE9FE', borderColor: '#C4B5FD' }]}>
            <Text style={[styles.timerTxt, isWhite && { color: '#4C1D95' }]}>باقي {countdownSec} ث</Text>
          </View>
        )}
      </View>

      {/* Chalk Sentence with Live Fill-in-the-Blank */}
      <View style={[styles.sentenceBox, isWhite && { backgroundColor: '#FFFFFF', borderColor: '#DDD6FE' }]}>
        <Text style={[styles.sentenceTxt, { textAlign: textDir }, isWhite && { color: '#1E1B4B' }]}>
          {formatFormulaText(sentencePrefix)}{' '}
          <Text
            style={[
              styles.blankSlot,
              filledWord
                ? [styles.blankFilled, isWhite && { color: '#047857' }]
                : [styles.blankWaiting, isWhite && { color: '#6D28D9' }],
            ]}
          >
            {filledWord ? ` « ${formatFormulaText(filledWord)} » ` : ' [ ...... اضغط لتكملتها ...... ] '}
          </Text>
        </Text>
      </View>

      {/* Interactive Choice Pills while Waiting */}
      {status === 'waiting' && (
        <View style={[styles.optionsRow, { flexDirection: rowDir }]}>
          {options.map((opt, idx) => (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.85}
              onPress={() => onSelectOption && onSelectOption(idx)}
              style={[
                styles.optionBtn,
                isWhite && { backgroundColor: '#FFFFFF', borderColor: '#A78BFA' },
              ]}
            >
              <Text style={[styles.optionTxt, isWhite && { color: '#1E1B4B' }]}>{formatFormulaText(opt)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Feedback or Mode-Specific Focus Wake-Up Banner */}
      {(status === 'answered' || status === 'timeout_alert') && bannerText ? (
        <View
          style={[
            styles.feedbackBanner,
            { flexDirection: rowDir },
            isWhite && { backgroundColor: '#EDE9FE', borderColor: '#C4B5FD' },
            status === 'timeout_alert' && isStrictAlert && { backgroundColor: isWhite ? '#FFF1F2' : 'rgba(244, 63, 94, 0.18)' },
            status === 'timeout_alert' && isFunAlert && { backgroundColor: isWhite ? '#F5F3FF' : 'rgba(124, 58, 237, 0.22)' },
          ]}
        >
          <Text style={[styles.feedbackTxt, { textAlign: textDir }, isWhite && { color: '#1E1B4B' }]}>{formatFormulaText(bannerText)}</Text>

          {status === 'timeout_alert' && !confirmedFocus && onConfirmFocused ? (
            <TouchableOpacity onPress={onConfirmFocused} style={styles.focusConfirmBtn}>
              <Text style={styles.focusConfirmTxt}>أنا مركز معاك يا سَند!</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Rotating Positive Exam Insight Card (replaces repetitive "فخ الامتحان"):
 * Cycles between:
 *  1) 💎 لمحة المتفوقين (سرّ الدرجة النهائية)
 *  2) 🔑 مفتاح الحل الذكي في الامتحان
 *  3) 🎯 تفرقة في 10 ثواني (خلي عينك لماحة)
 */
export function BoardSmartInsightCard({ segment, segIdx = 0, lessonTitle = '', active = false, boardTheme = 'dark', isLtr = false }) {
  const body = formatSmartInsightBody(segment);
  if (!body) return null;

  const variant = getSmartInsightVariant(segIdx, lessonTitle);
  const isWhite = boardTheme === 'white';
  const textDir = isLtr ? 'left' : 'right';
  const webDirStyle = Platform.OS === 'web' ? { direction: isLtr ? 'ltr' : 'rtl' } : null;

  return (
    <View
      style={[
        styles.insightCard,
        {
          backgroundColor: isWhite ? '#F5F3FF' : variant.bg,
          borderColor: active ? (isWhite ? '#6D28D9' : '#A78BFA') : (isWhite ? '#C4B5FD' : variant.border),
          borderWidth: active ? 2 : 1.5,
        },
        webDirStyle,
      ]}
    >
      <Text style={[styles.insightTitle, { color: isWhite ? '#5B21B6' : variant.accent, textAlign: textDir }]}>{variant.title}</Text>
      <Text style={[styles.insightBody, { textAlign: textDir }, isWhite && { color: '#1E1B4B' }]}>{formatFormulaText(body)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    padding: 13,
    borderRadius: 15,
    borderWidth: 1.5,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    gap: 10,
    marginVertical: 4,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerTag: {
    color: '#FEF08A',
    fontSize: 13.5,
    fontWeight: '900',
    textAlign: 'right',
  },
  timerPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(250, 204, 21, 0.18)',
    borderWidth: 1,
    borderColor: '#FDE047',
  },
  timerTxt: {
    color: '#FEF08A',
    fontSize: 12,
    fontWeight: '900',
  },
  sentenceBox: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.12)',
  },
  sentenceTxt: {
    color: '#F8FAFC',
    fontSize: 15.5,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 26,
  },
  blankSlot: {
    fontWeight: '900',
  },
  blankWaiting: {
    color: '#67E8F9',
  },
  blankFilled: {
    color: '#FDE047',
  },
  optionsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionBtn: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(124, 58, 237, 0.28)',
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
  },
  optionTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  feedbackBanner: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
  },
  feedbackTxt: {
    flex: 1,
    minWidth: 180,
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 21,
  },
  focusConfirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#7C3AED',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  focusConfirmTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  insightCard: {
    width: '100%',
    marginTop: 6,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    gap: 5,
  },
  insightTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    textAlign: 'right',
  },
  insightBody: {
    color: '#F8FAFC',
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 23,
  },
});
