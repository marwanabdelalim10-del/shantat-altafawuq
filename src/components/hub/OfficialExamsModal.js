import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import AppIcon from '../AppIcon';
import SafeSvgView from '../shared/SafeSvgView';
import ReadingPassageCard from '../shared/ReadingPassageCard';
import { TYPE_SCALE } from '../../design/tokens';
import { formatFormulaText } from '../../utils/formulaText';
import { formatArabicQuestionCount, getSafeHintText } from '../../utils/arabicText';
import {
  fetchOfficialExams,
  fetchOfficialExamById,
  normalizeSupabaseQuestion,
} from '../../services/supabaseContentClient';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function getExamBadge(exam) {
  if (exam?.exam_category === 'official_moe_2026') {
    return '📄 نموذج الوزارة الرسمي 2026 | المصدر: وزارة التربية والتعليم';
  }
  return '✨ امتحان بمواصفات 2027';
}

export default function OfficialExamsModal({ visible, onClose, theme, gradeId = '3sec', subjectCode = '' }) {
  const [exams, setExams] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all'); // 'all' | 'official_moe_2026' | 'spec_2027'
  const [activeExam, setActiveExam] = useState(null);
  const [loadingExam, setLoadingExam] = useState(false);
  const [answers, setAnswers] = useState({});
  const [revealedHints, setRevealedHints] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);
  const [totalExamSec, setTotalExamSec] = useState(0);
  const [hasTimeLeft, setHasTimeLeft] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!visible) return undefined;
    let alive = true;
    fetchOfficialExams({ grade: gradeId, subjectCode })
      .then((res) => {
        if (!alive) return;
        setExams(res.ok ? res.exams : []);
        setLoadingList(false);
      })
      .catch(() => {
        if (alive) setLoadingList(false);
      });
    return () => {
      alive = false;
    };
  }, [visible, gradeId, subjectCode]);

  useEffect(() => {
    if (!activeExam || submitted || !hasTimeLeft) {
      if (timerRef.current) clearInterval(timerRef.current);
      return undefined;
    }
    timerRef.current = setInterval(() => {
      setRemainingSec((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current);
          setHasTimeLeft(false);
          setSubmitted(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeExam, submitted, hasTimeLeft]);

  const filteredExams = useMemo(() => {
    if (activeCategory === 'all') return exams;
    return exams.filter((e) => e.exam_category === activeCategory);
  }, [exams, activeCategory]);

  const activeQuestions = useMemo(() => {
    if (!activeExam || !Array.isArray(activeExam.questions)) return [];
    return activeExam.questions.map((q, idx) => {
      if (q && q.question_code) return normalizeSupabaseQuestion(q);
      return {
        id: q?.id || `ex-q-${idx}`,
        type: Array.isArray(q?.options) && q.options.length >= 2 ? 'mcq' : 'essay',
        question: q?.question || q?.question_text || '',
        options: Array.isArray(q?.options) ? q.options : [],
        correctIndex: typeof q?.correctIndex === 'number' ? q.correctIndex : Number(q?.correct_index) || 0,
        hint: q?.hint_egyptian || q?.hint || '',
        explanation: q?.explanation_egyptian || q?.explanation || '',
        svgCode: q?.svg_code || q?.svgCode || null,
        explanationSvgCode: q?.explanation_svg_code || q?.explanationSvgCode || null,
        passage: q?.passage || null,
      };
    }).filter(Boolean);
  }, [activeExam]);

  const scoreInfo = useMemo(() => {
    let correct = 0;
    let totalMcq = 0;
    activeQuestions.forEach((q, idx) => {
      if (q.type === 'mcq') {
        totalMcq += 1;
        if (answers[idx] === q.correctIndex) correct += 1;
      }
    });
    return { correct, totalMcq };
  }, [activeQuestions, answers]);

  const handleOpenExam = async (examMeta) => {
    setLoadingExam(true);
    const res = await fetchOfficialExamById(examMeta.exam_id);
    setLoadingExam(false);
    const full = res.ok && res.exam ? res.exam : examMeta;
    setActiveExam(full);
    setAnswers({});
    setRevealedHints({});
    setSubmitted(false);
    const totalSec = (Number(full.duration_minutes) || 60) * 60;
    setTotalExamSec(totalSec);
    setRemainingSec(totalSec);
    setHasTimeLeft(totalSec > 0);
  };

  const confirmExitExam = () => {
    if (!activeExam || submitted) {
      setActiveExam(null);
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm('هل أنت متأكد من الخروج من الامتحان الموقوت قبل التسليم؟')) {
        setActiveExam(null);
      }
      return;
    }
    Alert.alert('تأكيد الخروج', 'هل أنت متأكد من الخروج من الامتحان الموقوت قبل التسليم؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'خروج', style: 'destructive', onPress: () => setActiveExam(null) },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: theme?.bg || '#F7F6FC' }]}>
        <View style={[styles.header, { backgroundColor: theme?.card || '#FFFFFF', borderBottomColor: theme?.border || '#E5E0F5' }]}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: theme?.cardSoft || '#F2EFFA', borderColor: theme?.border || '#E5E0F5' }]}
            onPress={activeExam ? confirmExitExam : onClose}
          >
            <Text style={[styles.backText, { color: theme?.text || '#17132B' }]}>رجوع</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme?.text || '#17132B' }]} numberOfLines={1}>
            {activeExam ? activeExam.exam_meta?.title || activeExam.exam_id : 'الامتحانات الرسمية الموقوتة'}
          </Text>
          {activeExam ? (
            <View style={[styles.timerPill, { backgroundColor: remainingSec < 300 ? '#FFF1F2' : theme?.tealSoft || '#F3EEFF' }]}>
              <Text style={[styles.timerText, { color: remainingSec < 300 ? '#BE123C' : theme?.teal || '#6D28D9' }]}>
                {formatClock(remainingSec)}
              </Text>
            </View>
          ) : (
            <View style={{ width: 64 }} />
          )}
        </View>

        {!activeExam ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.filterRow}>
              {[
                { key: 'all', label: `الكل (${exams.length})` },
                { key: 'official_moe_2026', label: 'نماذج الوزارة 2026' },
                { key: 'spec_2027', label: 'مواصفات 2027' },
              ].map((tab) => {
                const selected = activeCategory === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => setActiveCategory(tab.key)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: selected ? theme?.teal || '#6D28D9' : theme?.card || '#FFFFFF',
                        borderColor: selected ? theme?.teal || '#6D28D9' : theme?.border || '#E5E0F5',
                      },
                    ]}
                  >
                    <Text style={[styles.filterText, { color: selected ? '#FFFFFF' : theme?.text || '#17132B' }]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {loadingList || loadingExam ? (
              <ActivityIndicator size="large" color={theme?.teal || '#6D28D9'} style={{ marginTop: 40 }} />
            ) : filteredExams.length === 0 ? (
              <View style={[styles.emptyBox, { backgroundColor: theme?.card || '#FFFFFF', borderColor: theme?.border || '#E5E0F5' }]}>
                <Text style={[styles.emptyText, { color: theme?.muted || '#5D5775' }]}>
                  لا توجد امتحانات متاحة لهذا الفلتر حاليًا.
                </Text>
              </View>
            ) : (
              filteredExams.map((ex) => (
                <TouchableOpacity
                  key={ex.exam_id}
                  onPress={() => handleOpenExam(ex)}
                  style={[styles.examCard, { backgroundColor: theme?.card || '#FFFFFF', borderColor: theme?.border || '#E5E0F5' }]}
                  activeOpacity={0.85}
                >
                  <View style={[styles.badgePill, { backgroundColor: ex.exam_category === 'official_moe_2026' ? '#ECFDF5' : theme?.tealSoft || '#F3EEFF' }]}>
                    <Text style={[styles.badgeText, { color: ex.exam_category === 'official_moe_2026' ? '#047857' : theme?.teal || '#6D28D9' }]}>
                      {getExamBadge(ex)}
                    </Text>
                  </View>
                  <Text style={[styles.examTitle, { color: theme?.text || '#17132B' }]}>
                    {ex.exam_meta?.title || `${ex.subject_code} — ${ex.exam_id}`}
                  </Text>
                  <Text style={[styles.examMeta, { color: theme?.muted || '#5D5775' }]}>
                    {formatArabicQuestionCount(ex.questions_count)} • {ex.duration_minutes || 60} دقيقة • {ex.total_marks || 60} درجة
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 140 }]}>
            <View style={[styles.badgePill, { backgroundColor: activeExam.exam_category === 'official_moe_2026' ? '#ECFDF5' : theme?.tealSoft || '#F3EEFF', alignSelf: 'flex-end' }]}>
              <Text style={[styles.badgeText, { color: activeExam.exam_category === 'official_moe_2026' ? '#047857' : theme?.teal || '#6D28D9' }]}>
                {getExamBadge(activeExam)}
              </Text>
            </View>

            {submitted ? (
              <View style={[styles.resultBox, { backgroundColor: '#ECFDF5', borderColor: '#10B981' }]}>
                <Text style={styles.resultTitle}>
                  نتيجتك: {scoreInfo.correct} / {scoreInfo.totalMcq}
                </Text>
                <Text style={styles.resultSub}>
                  متوسط زمن السؤال:{' '}
                  {activeQuestions.length > 0
                    ? `${Math.max(1, Math.round(Math.max(0, totalExamSec - remainingSec) / activeQuestions.length))} ثانية`
                    : '—'}{' '}
                  • راجع الشروحات والرسومات التوضيحية أسفل كل سؤال.
                </Text>
              </View>
            ) : null}

            {activeQuestions.map((q, idx) => (
              <View key={q.id || idx} style={[styles.qCard, { backgroundColor: theme?.card || '#FFFFFF', borderColor: theme?.border || '#E5E0F5' }]}>
                {q.passage ? <ReadingPassageCard passage={q.passage} theme={theme} /> : null}
                <Text style={[styles.qTitle, { color: theme?.text || '#17132B' }]}>
                  {idx + 1}. {formatFormulaText(q.question)}
                </Text>
                {q.svgCode ? <SafeSvgView svgCode={q.svgCode} theme={theme} /> : null}

                {q.options.map((opt, oi) => {
                  const chosen = answers[idx] === oi;
                  const isCorrect = submitted && oi === q.correctIndex;
                  const isWrong = submitted && chosen && oi !== q.correctIndex;
                  return (
                    <TouchableOpacity
                      key={oi}
                      disabled={submitted}
                      onPress={() => setAnswers((prev) => ({ ...prev, [idx]: oi }))}
                      style={[
                        styles.optRow,
                        {
                          backgroundColor: isCorrect
                            ? '#ECFDF5'
                            : isWrong
                              ? '#FFF1F2'
                              : chosen
                                ? theme?.tealSoft || '#F3EEFF'
                                : theme?.cardSoft || '#F2EFFA',
                          borderColor: isCorrect
                            ? '#10B981'
                            : isWrong
                              ? '#E11D48'
                              : chosen
                                ? theme?.teal || '#6D28D9'
                                : theme?.border || '#E5E0F5',
                        },
                      ]}
                    >
                      <Text style={[styles.optText, { color: theme?.text || '#17132B' }]}>
                        {formatFormulaText(String(opt))}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                {!submitted ? (
                  revealedHints[idx] ? (
                    <View style={[styles.hintBox, { backgroundColor: theme?.goldSoft || '#FEF7E6', borderColor: theme?.goldAccent || '#D97706' }]}>
                      <Text style={[styles.hintText, { color: theme?.text || '#17132B' }]}>
                        تلميح: {formatFormulaText(getSafeHintText(q))}
                      </Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.hintBtn, { borderColor: theme?.goldAccent || '#D97706' }]}
                      onPress={() => setRevealedHints((prev) => ({ ...prev, [idx]: true }))}
                    >
                      <AppIcon name="zap" size={14} color={theme?.goldAccent || '#D97706'} />
                      <Text style={[styles.hintBtnText, { color: theme?.gold || '#9A5508' }]}>فكرة الحل</Text>
                    </TouchableOpacity>
                  )
                ) : (
                  <View style={[styles.expBox, { backgroundColor: theme?.cardSoft || '#F2EFFA' }]}>
                    {q.explanation ? (
                      <Text style={[styles.expText, { color: theme?.text || '#17132B' }]}>
                        الشرح: {formatFormulaText(q.explanation)}
                      </Text>
                    ) : null}
                    {q.explanationSvgCode ? (
                      <SafeSvgView svgCode={q.explanationSvgCode} caption="رسم توضيحي للشرح" theme={theme} />
                    ) : null}
                  </View>
                )}
              </View>
            ))}

            {!submitted && activeQuestions.length > 0 ? (
              <TouchableOpacity
                style={[styles.submitBtn, { backgroundColor: theme?.teal || '#6D28D9' }]}
                onPress={() => setSubmitted(true)}
              >
                <Text style={styles.submitText}>تسليم الامتحان وعرض النتيجة</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  backBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  backText: { fontSize: TYPE_SCALE.secondary, fontWeight: '800' },
  headerTitle: { flex: 1, fontSize: TYPE_SCALE.heading, fontWeight: '900', textAlign: 'center' },
  timerPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  timerText: { fontSize: TYPE_SCALE.secondary, fontWeight: '900' },
  content: { padding: 14, gap: 12 },
  filterRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  filterText: { fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  emptyBox: { padding: 24, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  emptyText: { fontSize: TYPE_SCALE.bodySm, fontWeight: '700' },
  examCard: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 6 },
  badgePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-end' },
  badgeText: { fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  examTitle: { fontSize: TYPE_SCALE.body, fontWeight: '900', textAlign: 'right' },
  examMeta: { fontSize: TYPE_SCALE.caption, fontWeight: '700', textAlign: 'right' },
  resultBox: { padding: 14, borderRadius: 14, borderWidth: 1.5, gap: 4, alignItems: 'center' },
  resultTitle: { fontSize: TYPE_SCALE.title, fontWeight: '900', color: '#047857' },
  resultSub: { fontSize: TYPE_SCALE.secondary, fontWeight: '700', color: '#065F46' },
  qCard: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 8 },
  qTitle: { fontSize: TYPE_SCALE.bodySm, fontWeight: '800', textAlign: 'right', lineHeight: 24 },
  optRow: { padding: 11, borderRadius: 12, borderWidth: 1 },
  optText: { fontSize: TYPE_SCALE.bodySm, fontWeight: '700', textAlign: 'right' },
  hintBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, alignSelf: 'flex-end', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  hintBtnText: { fontSize: TYPE_SCALE.caption, fontWeight: '800' },
  hintBox: { padding: 10, borderRadius: 10, borderWidth: 1 },
  hintText: { fontSize: TYPE_SCALE.caption, fontWeight: '700', textAlign: 'right', lineHeight: 20 },
  expBox: { padding: 10, borderRadius: 10, gap: 6 },
  expText: { fontSize: TYPE_SCALE.caption, fontWeight: '700', textAlign: 'right', lineHeight: 20 },
  submitBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 8 },
  submitText: { color: '#FFFFFF', fontSize: TYPE_SCALE.body, fontWeight: '900' },
});
