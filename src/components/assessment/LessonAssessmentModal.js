import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';
import SafeSvgView from '../shared/SafeSvgView';
import ReadingPassageCard from '../shared/ReadingPassageCard';
import { formatFormulaText } from '../../utils/formulaText';
import { getSafeHintText } from '../../utils/arabicText';
import { sortByDifficulty, getDifficultyLabelAr } from '../../services/questionClassifier';
import { analyzeAssessmentGaps, EXAM_PASS_PERCENT } from '../../services/lessonAssessmentEngine';
import {
  buildHomeworkBeforePdfHtml,
  buildExamPdfHtml,
  buildAssessmentAfterPdfHtml,
  exportBrandedPdf,
} from '../../services/pdfExportService';
import GapAnalysisView from './GapAnalysisView';

function modeTitle(mode) {
  if (mode === 'exam') return 'امتحان الانتقال للمستوى التالي';
  if (mode === 'gap_retry') return 'مراجعة وتدريب على أخطائي';
  return 'واجب الدرس التدريبي';
}

function LessonAssessmentModal({
  theme,
  visible,
  mode = 'homework',
  lesson = null,
  subjectName = '',
  gradeName = '',
  studentName = '',
  questions = [],
  onCompleteAssessment,
  onStartExam,
  onRetryExam,
  onExplainGap,
  onClose,
}) {
  const [activeMode, setActiveMode] = useState(mode);
  const [activeQuestions, setActiveQuestions] = useState(questions);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showHint, setShowHint] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [sessionToken, setSessionToken] = useState(null);

  const incomingToken = visible ? `${mode}|${lesson?.id || lesson?.lessonTitle || ''}|${questions.length}` : null;
  if (visible && incomingToken !== sessionToken) {
    setSessionToken(incomingToken);
    setActiveMode(mode);
    setActiveQuestions(sortByDifficulty(questions));
    setCurrentIdx(0);
    setAnswers({});
    setShowHint(false);
    setAnalysis(null);
  } else if (!visible && sessionToken !== null) {
    setSessionToken(null);
  }

  const lessonTitle = lesson?.lessonTitle || lesson?.title || subjectName;
  const currentQ = activeQuestions[currentIdx] || null;
  const chosenIdx = currentIdx in answers ? answers[currentIdx] : null;
  const isExam = activeMode === 'exam';
  const isLast = currentIdx + 1 >= activeQuestions.length;
  const progressPct = activeQuestions.length > 0 ? Math.round(((currentIdx + 1) / activeQuestions.length) * 100) : 0;

  const handleClose = () => {
    setAnalysis(null);
    setCurrentIdx(0);
    setAnswers({});
    if (onClose) onClose();
  };

  const handleSelectOption = (optIdx) => {
    if (!isExam && chosenIdx !== null) return;
    setAnswers((prev) => ({ ...prev, [currentIdx]: optIdx }));
  };

  const handleNext = () => {
    if (chosenIdx === null) return;
    if (!isLast) {
      setShowHint(false);
      setCurrentIdx((i) => i + 1);
      return;
    }
    const result = analyzeAssessmentGaps({
      mode: activeMode,
      questions: activeQuestions,
      answers,
      lessonTitle,
      passPercent: EXAM_PASS_PERCENT,
    });
    setAnalysis(result);
    if (onCompleteAssessment) onCompleteAssessment(result);
  };

  const handleRetryGaps = () => {
    const gapQs = (analysis?.weakGaps || []).map((g) => ({
      id: g.id,
      question: g.question,
      options: g.options,
      correctIndex: g.correctIndex,
      hint: g.hint,
      difficulty: g.difficulty,
      concept: g.concept,
      lessonTitle: g.lessonTitle,
      unitTitle: g.unitTitle,
    }));
    if (gapQs.length === 0) return;
    setActiveMode('gap_retry');
    setActiveQuestions(gapQs);
    setCurrentIdx(0);
    setAnswers({});
    setShowHint(false);
    setAnalysis(null);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity onPress={handleClose} style={[styles.closeBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <AppIcon name="close" size={16} color={theme.text} />
            </TouchableOpacity>
            {!analysis && activeQuestions.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  const html = isExam
                    ? buildExamPdfHtml({
                        studentName,
                        gradeName: gradeName || 'الثانوية العامة',
                        subjectName,
                        lessonTitle,
                        questions: activeQuestions,
                        passPercent: EXAM_PASS_PERCENT,
                      })
                    : buildHomeworkBeforePdfHtml({
                        studentName,
                        gradeName: gradeName || 'الثانوية العامة',
                        subjectName,
                        lessonTitle,
                        questions: activeQuestions,
                      });
                  exportBrandedPdf({ html, title: lessonTitle });
                }}
                style={[styles.pdfHeaderBtn, { backgroundColor: theme.brand || '#7C3AED' }]}
              >
                <Text style={styles.pdfHeaderText}>تحميل PDF</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
              {modeTitle(activeMode)}
            </Text>
            <Text style={[styles.headerSub, { color: theme.muted }]} numberOfLines={1}>
              {lessonTitle} • {subjectName}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {analysis ? (
            <GapAnalysisView
              theme={theme}
              analysis={analysis}
              onRetryGaps={handleRetryGaps}
              onExplainGap={(gap) => {
                handleClose();
                if (onExplainGap) onExplainGap(gap);
              }}
              onStartExam={onStartExam}
              onRetryExam={onRetryExam}
              onDownloadReportPdf={() => {
                const html = buildAssessmentAfterPdfHtml({
                  studentName,
                  gradeName: gradeName || 'الثانوية العامة',
                  subjectName,
                  lessonTitle,
                  questions: activeQuestions,
                  answers,
                  analysis,
                });
                exportBrandedPdf({ html, title: `تقرير ${lessonTitle}` });
              }}
              onClose={handleClose}
            />
          ) : currentQ ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.topRow}>
                <View style={[styles.diffPill, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}>
                  <Text style={[styles.diffText, { color: theme.primary }]}>
                    {isExam
                      ? `امتحان • ${getDifficultyLabelAr(currentQ.difficulty, currentQ)}`
                      : getDifficultyLabelAr(currentQ.difficulty, currentQ)}
                  </Text>
                </View>
                <Text style={[styles.counter, { color: theme.muted }]}>
                  سؤال {currentIdx + 1} من {activeQuestions.length}
                </Text>
              </View>

              <View style={[styles.track, { backgroundColor: theme.cardSoft }]}>
                <View
                  style={[
                    styles.fill,
                    { width: `${progressPct}%`, backgroundColor: isExam ? '#059669' : (theme.brand || '#7C3AED') },
                  ]}
                />
              </View>

              {currentQ.passage ? <ReadingPassageCard passage={currentQ.passage} theme={theme} /> : null}

              <Text style={[styles.questionText, { color: theme.text }]}>
                {formatFormulaText(currentQ.question)}
              </Text>

              {currentQ.svgCode ? <SafeSvgView svgCode={currentQ.svgCode} theme={theme} /> : null}

              {!isExam && chosenIdx === null && (
                showHint ? (
                  <View
                    style={[
                      styles.feedbackBox,
                      {
                        backgroundColor: theme.goldSoft || '#FEF7E6',
                        borderColor: theme.goldAccent || '#D97706',
                      },
                    ]}
                  >
                    <Text style={[styles.feedbackHint, { color: theme.text }]}>
                      فكرة الحل: {formatFormulaText(getSafeHintText(currentQ))}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setShowHint(true)}
                    style={{
                      flexDirection: 'row-reverse',
                      alignItems: 'center',
                      alignSelf: 'flex-end',
                      gap: 5,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: theme.goldAccent || '#D97706',
                      backgroundColor: theme.goldSoft || '#FEF7E6',
                    }}
                  >
                    <AppIcon name="zap" size={14} color={theme.goldAccent || '#D97706'} />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.gold || '#9A5508' }}>
                      فكرة الحل
                    </Text>
                  </TouchableOpacity>
                )
              )}

              <View style={{ gap: 9 }}>
                {currentQ.options.map((opt, idx) => {
                  const isPicked = chosenIdx === idx;
                  const isCorrect = idx === currentQ.correctIndex;
                  let bg = theme.cardSoft;
                  let border = theme.border;
                  if (isExam && isPicked) {
                    bg = theme.primarySoft;
                    border = theme.brand || '#7C3AED';
                  } else if (!isExam && chosenIdx !== null) {
                    if (isCorrect) {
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
                      activeOpacity={0.85}
                      disabled={!isExam && chosenIdx !== null}
                      onPress={() => handleSelectOption(idx)}
                      style={[styles.optionBtn, { backgroundColor: bg, borderColor: border }]}
                    >
                      <Text style={[styles.optionText, { color: theme.text }]}>
                        {formatFormulaText(opt)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {!isExam && chosenIdx !== null && (
                <View
                  style={[
                    styles.feedbackBox,
                    {
                      backgroundColor: chosenIdx === currentQ.correctIndex ? theme.successSoft : theme.errorSoft,
                      borderColor: chosenIdx === currentQ.correctIndex ? (theme.emerald || '#10B981') : (theme.rose || '#E11D48'),
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackTitle,
                      { color: chosenIdx === currentQ.correctIndex ? (theme.emerald || '#047857') : (theme.rose || '#BE123C') },
                    ]}
                  >
                    {chosenIdx === currentQ.correctIndex
                      ? 'إجابة صحيحة! عاش يا بطل'
                      : `الإجابة الصح: ${formatFormulaText(currentQ.options[currentQ.correctIndex])}`}
                  </Text>
                  <Text style={[styles.feedbackHint, { color: theme.text }]}>
                    {formatFormulaText(currentQ.explanation || currentQ.hint)}
                  </Text>
                  {currentQ.explanationSvgCode ? (
                    <SafeSvgView svgCode={currentQ.explanationSvgCode} caption="رسم توضيحي للشرح" maxHeight={180} theme={theme} />
                  ) : null}
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={chosenIdx === null}
                onPress={handleNext}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: chosenIdx === null ? theme.border : (isExam ? '#059669' : (theme.brand || '#7C3AED')),
                  },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: chosenIdx === null ? theme.muted : '#FFFFFF' }]}>
                  {isLast ? 'عرض تحليل مستواك والثغرات 📊' : 'السؤال التالي ←'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.emptyText, { color: theme.muted }]}>
                لا توجد أسئلة متاحة لهذا الدرس حاليًا — جرّب بعد قليل.
              </Text>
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
  closeBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pdfHeaderBtn: { borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  pdfHeaderText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  headerTitle: { fontSize: 15, fontWeight: '900', textAlign: 'right' },
  headerSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  scroll: { padding: 16, paddingBottom: 32, maxWidth: 680, width: '100%', alignSelf: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  diffPill: { borderRadius: 999, borderWidth: 1, paddingVertical: 4, paddingHorizontal: 10 },
  diffText: { fontSize: 12, fontWeight: '800' },
  counter: { fontSize: 12.5, fontWeight: '800' },
  track: { height: 8, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  questionText: { fontSize: 16, fontWeight: '900', textAlign: 'right', lineHeight: 27 },
  optionBtn: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 13, paddingHorizontal: 14 },
  optionText: { fontSize: 14, fontWeight: '700', textAlign: 'right', lineHeight: 22 },
  feedbackBox: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 4 },
  feedbackTitle: { fontSize: 13, fontWeight: '900', textAlign: 'right' },
  feedbackHint: { fontSize: 12.5, fontWeight: '600', textAlign: 'right', lineHeight: 20 },
  primaryBtn: { borderRadius: 14, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  primaryBtnText: { fontSize: 13.5, fontWeight: '900', textAlign: 'center' },
  emptyText: { fontSize: 13.5, fontWeight: '700', textAlign: 'center', paddingVertical: 18 },
});

export default React.memo(LessonAssessmentModal);
