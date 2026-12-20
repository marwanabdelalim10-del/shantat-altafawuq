import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { formatFormulaText } from '../../utils/formulaText';

function GapAnalysisView({
  theme,
  analysis,
  onRetryGaps,
  onExplainGap,
  onStartExam,
  onRetryExam,
  onDownloadReportPdf,
  onClose,
}) {
  if (!analysis) return null;
  const {
    mode,
    scorePercent,
    correctCount,
    totalCount,
    passed,
    passPercent,
    masteredConcepts = [],
    weakGaps = [],
    headline,
    supportiveNote,
    nextStepTip,
  } = analysis;

  const isExam = mode === 'exam';
  const heroBorder = isExam && !passed ? (theme.amber || '#F59E0B') : (theme.emerald || '#10B981');
  const heroBg = isExam && !passed ? (theme.goldSoft || '#FFFBEB') : (theme.successSoft || '#ECFDF5');

  return (
    <View style={styles.wrap}>
      <View style={[styles.heroCard, { backgroundColor: heroBg, borderColor: heroBorder }]}>
        <Text style={[styles.scoreText, { color: heroBorder }]}>{scorePercent}%</Text>
        <Text style={[styles.subScore, { color: theme.text }]}>
          {correctCount} إجابة صحيحة من {totalCount}
        </Text>
        {isExam && (
          <View style={[styles.gateBadge, { backgroundColor: heroBorder }]}>
            <Text style={styles.gateBadgeText}>
              {passed ? 'تم فتح المستوى التالي ✓' : `المطلوب ${passPercent}% للانتقال`}
            </Text>
          </View>
        )}
        <Text style={[styles.headline, { color: theme.text }]}>{headline}</Text>
        <Text style={[styles.supportiveNote, { color: theme.muted }]}>{supportiveNote}</Text>
      </View>

      {masteredConcepts.length > 0 && (
        <View style={[styles.box, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.boxTitle, { color: theme.emerald || '#059669' }]}>
            نقاط القوة المتقَنة ✓
          </Text>
          <View style={styles.chipsRow}>
            {masteredConcepts.map((c) => (
              <View
                key={c.label}
                style={[styles.chip, { backgroundColor: theme.successSoft, borderColor: theme.emerald || '#10B981' }]}
              >
                <Text style={[styles.chipText, { color: theme.emerald || '#047857' }]}>
                  {c.label}: {c.percent}%
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {weakGaps.length > 0 && (
        <View style={[styles.box, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.boxTitle, { color: theme.rose || '#BE123C' }]}>
            ثغرات بسيطة تراجعها دلوقتي ({weakGaps.length})
          </Text>
          <View style={{ gap: 10 }}>
            {weakGaps.slice(0, 10).map((gap) => (
              <View
                key={gap.id}
                style={[styles.gapCard, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              >
                <Text style={[styles.gapQ, { color: theme.text }]}>
                  {formatFormulaText(gap.question)}
                </Text>
                <Text style={[styles.gapAns, { color: theme.emerald || '#047857' }]}>
                  الصح: {formatFormulaText(gap.correctAnswer)}
                </Text>
                <Text style={[styles.gapHint, { color: theme.muted }]}>
                  التوضيح: {formatFormulaText(gap.hint)}
                </Text>
                {onExplainGap && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => onExplainGap(gap)}
                    style={[styles.explainBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright || theme.border }]}
                  >
                    <Text style={[styles.explainBtnText, { color: theme.primary }]}>
                      اشرحلي النقطة دي تاني مع سَند AI
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        </View>
      )}

      <Text style={[styles.nextTip, { color: theme.muted }]}>{nextStepTip}</Text>

      <View style={{ gap: 8 }}>
        {weakGaps.length > 0 && onRetryGaps && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onRetryGaps}
            style={[styles.primaryBtn, { backgroundColor: '#7C3AED' }]}
          >
            <Text style={styles.primaryBtnText}>
              اتدرّب على أخطائي الآن ({weakGaps.length} سؤال) 🎯
            </Text>
          </TouchableOpacity>
        )}

        {mode === 'homework' && onStartExam && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onStartExam}
            style={[styles.primaryBtn, { backgroundColor: '#059669' }]}
          >
            <Text style={styles.primaryBtnText}>ابدأ امتحان الانتقال (10 أسئلة) 🚀</Text>
          </TouchableOpacity>
        )}

        {isExam && !passed && onRetryExam && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onRetryExam}
            style={[styles.primaryBtn, { backgroundColor: '#0891B2' }]}
          >
            <Text style={styles.primaryBtnText}>إعادة امتحان الانتقال 🔄</Text>
          </TouchableOpacity>
        )}

        {onDownloadReportPdf && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onDownloadReportPdf}
            style={[styles.secondaryBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright || theme.border }]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.primary }]}>
              تحميل نموذج الإجابة والتحليل PDF 📄
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onClose}
          style={[styles.secondaryBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
        >
          <Text style={[styles.secondaryBtnText, { color: theme.text }]}>العودة لمسار المادة</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  heroCard: { borderRadius: 18, borderWidth: 1.5, padding: 16, alignItems: 'center', gap: 6 },
  scoreText: { fontSize: 36, fontWeight: '900' },
  subScore: { fontSize: 13, fontWeight: '800' },
  gateBadge: { borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12, marginVertical: 2 },
  gateBadgeText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  headline: { fontSize: 16, fontWeight: '900', textAlign: 'center', lineHeight: 24 },
  supportiveNote: { fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 21 },
  box: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  boxTitle: { fontSize: 14, fontWeight: '900', textAlign: 'right' },
  chipsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, paddingVertical: 5, paddingHorizontal: 12 },
  chipText: { fontSize: 12, fontWeight: '800' },
  gapCard: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 6 },
  gapQ: { fontSize: 13.5, fontWeight: '800', textAlign: 'right', lineHeight: 21 },
  gapAns: { fontSize: 12.5, fontWeight: '800', textAlign: 'right' },
  gapHint: { fontSize: 12, fontWeight: '600', textAlign: 'right', lineHeight: 19 },
  explainBtn: { alignSelf: 'flex-end', borderRadius: 10, borderWidth: 1, paddingVertical: 7, paddingHorizontal: 12, marginTop: 2 },
  explainBtnText: { fontSize: 12, fontWeight: '800' },
  nextTip: { fontSize: 12.5, fontWeight: '700', textAlign: 'center', lineHeight: 20 },
  primaryBtn: { borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  primaryBtnText: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF', textAlign: 'center' },
  secondaryBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  secondaryBtnText: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
});

export default React.memo(GapAnalysisView);
