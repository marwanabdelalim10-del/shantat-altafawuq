import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import AppIcon from '../AppIcon';
import { formatFormulaText } from '../../utils/formulaText';
import { evaluatePlacement } from '../../services/placementEngine';

function PlacementTestModal({
  theme,
  visible,
  subjectName,
  gradeName,
  questions = [],
  worldMap = null,
  existingResult = null,
  onComplete,
  onStartRecommendedTutor,
  onPracticeRecommendedLesson,
  onClose,
}) {
  const [stage, setStage] = useState('intro'); // 'intro' | 'quiz' | 'result'
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);

  const resetAndClose = () => {
    setStage('intro');
    setCurrentIdx(0);
    setAnswers({});
    setResult(null);
    if (onClose) onClose();
  };

  const handleStartQuiz = () => {
    setAnswers({});
    setCurrentIdx(0);
    setResult(null);
    setStage('quiz');
  };

  const handleShowExistingResult = () => {
    if (!existingResult) return;
    setResult(existingResult);
    setStage('result');
  };

  const currentQ = questions[currentIdx] || null;
  const selectedOpt = currentIdx in answers ? answers[currentIdx] : null;
  const isLast = currentIdx + 1 >= questions.length;
  const progressPct = questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

  const handleSelectOption = (optIdx) => {
    setAnswers((prev) => ({ ...prev, [currentIdx]: optIdx }));
  };

  const handleNext = () => {
    if (selectedOpt === null) return;
    if (!isLast) {
      setCurrentIdx((i) => i + 1);
      return;
    }
    const evaluated = evaluatePlacement({ questions, answers, worldMap });
    setResult(evaluated);
    setStage('result');
    if (onComplete) onComplete(evaluated);
  };

  const activeResult = result || existingResult;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={resetAndClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={resetAndClose} style={[styles.closeBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
            <AppIcon name="close" size={16} color={theme.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
              اختبار تحديد المستوى — {subjectName}
            </Text>
            <Text style={[styles.headerSub, { color: theme.muted }]} numberOfLines={1}>
              {gradeName} • بوصلة البداية الذكية
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {stage === 'intro' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={[styles.heroIconWrap, { backgroundColor: theme.primarySoft }]}>
                <AppIcon name="compass" size={32} color={theme.primary} />
              </View>
              <Text style={[styles.introTitle, { color: theme.text }]}>
                اعرف تبدأ من أي درس في «{subjectName}»
              </Text>
              <Text style={[styles.introDesc, { color: theme.muted }]}>
                ده مش امتحان درجات — ده بوصلة ذكية من {questions.length} سؤال سريع تحددلك نقاط قوتك والوحدات اللي محتاجة تقوية عشان تبدأ صح بدون ما تضيع وقتك.
              </Text>

              <View style={[styles.tipsBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                <Text style={[styles.tipLine, { color: theme.text }]}>• الأسئلة موزّعة على وحدات المنهج من السهل للمتقدم.</Text>
                <Text style={[styles.tipLine, { color: theme.text }]}>• مفيش ضغط وقت — جاوب بهدوء عشان التشخيص يكون دقيق.</Text>
                <Text style={[styles.tipLine, { color: theme.text }]}>• في الآخر هنرشّحلك الدرس الأنسب تبدأ بيه مع سَند AI.</Text>
              </View>

              {questions.length > 0 ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleStartQuiz}
                  style={[styles.primaryBtn, { backgroundColor: theme.brand || '#7C3AED' }]}
                >
                  <Text style={styles.primaryBtnText}>ابدأ الاختبار الآن ({questions.length} سؤال)</Text>
                </TouchableOpacity>
              ) : (
                <Text style={[styles.emptyText, { color: theme.muted }]}>
                  جاري تجهيز أسئلة المادة... أغلق النافذة وحاول بعد لحظات.
                </Text>
              )}

              {existingResult && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleShowExistingResult}
                  style={[styles.secondaryBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                    عرض آخر نتيجة ({existingResult.scorePercent}% • {existingResult.levelTitle})
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {stage === 'quiz' && currentQ && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.quizTopRow}>
                <View style={[styles.unitPill, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}>
                  <Text style={[styles.unitPillText, { color: theme.primary }]} numberOfLines={1}>
                    {currentQ.unitTitle}
                  </Text>
                </View>
                <Text style={[styles.counterText, { color: theme.muted }]}>
                  سؤال {currentIdx + 1} من {questions.length}
                </Text>
              </View>

              <View style={[styles.progressTrack, { backgroundColor: theme.cardSoft }]}>
                <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: theme.brand || '#7C3AED' }]} />
              </View>

              <Text style={[styles.questionText, { color: theme.text }]}>
                {formatFormulaText(currentQ.question)}
              </Text>

              <View style={styles.optionsCol}>
                {currentQ.options.map((opt, idx) => {
                  const isSelected = selectedOpt === idx;
                  return (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.85}
                      onPress={() => handleSelectOption(idx)}
                      style={[
                        styles.optionBtn,
                        {
                          backgroundColor: isSelected ? theme.primarySoft : theme.cardSoft,
                          borderColor: isSelected ? (theme.brand || '#7C3AED') : theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.optionText, { color: theme.text }]}>
                        {formatFormulaText(opt)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={selectedOpt === null}
                onPress={handleNext}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: selectedOpt === null ? theme.border : (theme.brand || '#7C3AED'),
                  },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: selectedOpt === null ? theme.muted : '#FFFFFF' }]}>
                  {isLast ? 'عرض تحليل مستواك 🎯' : 'السؤال التالي ←'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {stage === 'result' && activeResult && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={[styles.resultHero, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright || theme.border }]}>
                <Text style={[styles.resultScore, { color: theme.primary }]}>
                  {activeResult.scorePercent}%
                </Text>
                <Text style={[styles.resultLevel, { color: theme.text }]}>
                  {activeResult.levelTitle}
                </Text>
                <Text style={[styles.resultMsg, { color: theme.muted }]}>
                  {activeResult.supportiveMessage}
                </Text>
              </View>

              <Text style={[styles.sectionHeading, { color: theme.text }]}>تحليل مستواك حسب الوحدات</Text>
              <View style={{ gap: 8 }}>
                {(activeResult.unitBreakdown || []).map((u) => {
                  const barColor =
                    u.status === 'strong' ? '#10B981' : u.status === 'review' ? '#F59E0B' : '#E11D48';
                  const label =
                    u.status === 'strong' ? 'ممتاز' : u.status === 'review' ? 'مراجعة سريعة' : 'ابدأ بها';
                  return (
                    <View
                      key={u.unitTitle}
                      style={[styles.unitRow, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                    >
                      <View style={styles.unitRowHead}>
                        <Text style={[styles.unitStatusText, { color: barColor }]}>
                          {u.percent}% • {label}
                        </Text>
                        <Text style={[styles.unitNameText, { color: theme.text }]} numberOfLines={1}>
                          {u.unitTitle}
                        </Text>
                      </View>
                      <View style={[styles.unitBarTrack, { backgroundColor: theme.border }]}>
                        <View style={[styles.unitBarFill, { width: `${Math.max(6, u.percent)}%`, backgroundColor: barColor }]} />
                      </View>
                    </View>
                  );
                })}
              </View>

              {activeResult.recommendedLesson && (
                <View style={[styles.recBox, { backgroundColor: theme.successSoft, borderColor: theme.emerald || '#10B981' }]}>
                  <Text style={[styles.recLabel, { color: theme.emerald || '#047857' }]}>
                    نقطة البداية المقترحة لك
                  </Text>
                  <Text style={[styles.recTitle, { color: theme.text }]}>
                    {activeResult.recommendedLesson.lessonTitle || activeResult.recommendedLesson.title}
                  </Text>
                  {activeResult.recommendedLesson.unitTitle ? (
                    <Text style={[styles.recUnit, { color: theme.muted }]}>
                      {activeResult.recommendedLesson.unitTitle}
                    </Text>
                  ) : null}
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  const rec = activeResult.recommendedLesson;
                  resetAndClose();
                  if (onStartRecommendedTutor) onStartRecommendedTutor(rec);
                }}
                style={[styles.primaryBtn, { backgroundColor: theme.brand || '#7C3AED' }]}
              >
                <Text style={styles.primaryBtnText}>ابدأ شرح الدرس مع سَند AI 🚀</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  const rec = activeResult.recommendedLesson;
                  resetAndClose();
                  if (onPracticeRecommendedLesson) onPracticeRecommendedLesson(rec);
                }}
                style={[styles.secondaryBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              >
                <Text style={[styles.secondaryBtnText, { color: theme.text }]}>تدرّب على الدرس الآن</Text>
              </TouchableOpacity>

              <TouchableOpacity activeOpacity={0.85} onPress={resetAndClose} style={styles.linkBtn}>
                <Text style={[styles.linkBtnText, { color: theme.muted }]}>العودة لمسار المادة</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '900', textAlign: 'right' },
  headerSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  scroll: { padding: 16, paddingBottom: 32, maxWidth: 680, width: '100%', alignSelf: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 14 },
  heroIconWrap: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  introTitle: { fontSize: 18, fontWeight: '900', textAlign: 'center', lineHeight: 28 },
  introDesc: { fontSize: 13.5, fontWeight: '600', textAlign: 'center', lineHeight: 22 },
  tipsBox: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 6 },
  tipLine: { fontSize: 12.5, fontWeight: '700', textAlign: 'right', lineHeight: 20 },
  quizTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  unitPill: { borderRadius: 999, borderWidth: 1, paddingVertical: 4, paddingHorizontal: 10, maxWidth: '65%' },
  unitPillText: { fontSize: 12, fontWeight: '800' },
  counterText: { fontSize: 12.5, fontWeight: '800' },
  progressTrack: { height: 8, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  questionText: { fontSize: 16, fontWeight: '900', textAlign: 'right', lineHeight: 27, marginVertical: 4 },
  optionsCol: { gap: 9 },
  optionBtn: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 13, paddingHorizontal: 14 },
  optionText: { fontSize: 14, fontWeight: '700', textAlign: 'right', lineHeight: 22 },
  resultHero: { borderRadius: 16, borderWidth: 1, padding: 16, alignItems: 'center', gap: 6 },
  resultScore: { fontSize: 34, fontWeight: '900' },
  resultLevel: { fontSize: 17, fontWeight: '900', textAlign: 'center' },
  resultMsg: { fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 21 },
  sectionHeading: { fontSize: 14, fontWeight: '900', textAlign: 'right' },
  unitRow: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 6 },
  unitRowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  unitNameText: { fontSize: 13, fontWeight: '800', flex: 1, textAlign: 'right' },
  unitStatusText: { fontSize: 12, fontWeight: '800' },
  unitBarTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  unitBarFill: { height: '100%', borderRadius: 999 },
  recBox: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 4, alignItems: 'flex-end' },
  recLabel: { fontSize: 12, fontWeight: '900' },
  recTitle: { fontSize: 15, fontWeight: '900', textAlign: 'right' },
  recUnit: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  primaryBtn: { borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontSize: 13.5, fontWeight: '900', color: '#FFFFFF', textAlign: 'center' },
  secondaryBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  linkBtn: { paddingVertical: 6, alignItems: 'center' },
  linkBtnText: { fontSize: 12.5, fontWeight: '700' },
  emptyText: { fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
});

export default React.memo(PlacementTestModal);
