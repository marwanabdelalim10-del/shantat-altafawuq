import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppIcon from '../AppIcon';
import MathSymbolsBar from './MathSymbolsBar';
import ScienceDiagramCard from './ScienceDiagramCard';
import { gradeEssayHybrid } from '../../utils/essayRubricGrader';
import { formatFormulaText } from '../../utils/formulaText';
import { fetchQuestionsFromSupabase } from '../../services/supabaseContentClient';
import { buildCampReadinessPdfHtml, exportBrandedPdf } from '../../services/pdfExportService';
import { build3x50Term1Bank } from '../../data/scie150BankHelper';
import { getCuratedBankQuestionsForCamp } from '../../data/masteryCampsRegistry';
import { pickMoatazFeedbackReaction } from '../../data/moatazVoiceReactions';
import { playStaticClipUrl } from '../../services/tutorVoice';

const LETTERS = ['أ', 'ب', 'ج', 'د'];

function getCampPalette(boardTheme = 'dark') {
  if (boardTheme === 'white') {
    return {
      isWhite: true,
      bg: '#FFFFFF',
      surface: '#F8FAFC',
      surfaceAlt: '#F1F5F9',
      border: '#CBD5E1',
      borderStrong: '#94A3B8',
      ink: '#0F172A',
      muted: '#475569',
      lavender: '#6D28D9',
      lavenderSoft: '#F5F3FF',
      lavenderBorder: '#C4B5FD',
      cyan: '#0284C7',
      cyanSoft: '#F0F9FF',
      cyanBorder: '#7DD3FC',
      emerald: '#059669',
      emeraldSoft: '#ECFDF5',
      emeraldBorder: '#6EE7B7',
      orange: '#EA580C',
      orangeSoft: '#FFF7ED',
      orangeBorder: '#FDBA74',
      rose: '#E11D48',
      roseSoft: '#FFF1F2',
      roseBorder: '#FDA4AF',
    };
  }
  return {
    isWhite: false,
    bg: '#0B1020',
    surface: '#131B33',
    surfaceAlt: '#1A2442',
    border: 'rgba(148, 163, 184, 0.24)',
    borderStrong: 'rgba(167, 139, 250, 0.45)',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    lavender: '#A78BFA',
    lavenderSoft: 'rgba(124, 58, 237, 0.16)',
    lavenderBorder: 'rgba(167, 139, 250, 0.45)',
    cyan: '#38BDF8',
    cyanSoft: 'rgba(14, 165, 233, 0.14)',
    cyanBorder: 'rgba(56, 189, 248, 0.42)',
    emerald: '#34D399',
    emeraldSoft: 'rgba(16, 185, 129, 0.14)',
    emeraldBorder: 'rgba(52, 211, 153, 0.45)',
    orange: '#FB923C',
    orangeSoft: 'rgba(249, 115, 22, 0.14)',
    orangeBorder: 'rgba(251, 146, 60, 0.45)',
    rose: '#FB7185',
    roseSoft: 'rgba(244, 63, 94, 0.14)',
    roseBorder: 'rgba(251, 113, 133, 0.45)',
  };
}

function GradeAnatomyCard({ grading, palette }) {
  if (!grading) return null;
  const isFull = grading.status === 'full';
  const isPartial = grading.status === 'partial';
  const accentColor = isFull ? palette.emerald : isPartial ? palette.orange : palette.rose;
  const accentBg = isFull ? palette.emeraldSoft : isPartial ? palette.orangeSoft : palette.roseSoft;
  const accentBorder = isFull ? palette.emeraldBorder : isPartial ? palette.orangeBorder : palette.roseBorder;
  const rowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';

  return (
    <View style={[styles.anatomyWrap, { backgroundColor: palette.surface, borderColor: accentBorder }]}>
      <View style={[styles.anatomyHeader, { flexDirection: rowDir, backgroundColor: accentBg, borderColor: accentBorder }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.anatomyHeadline, { color: accentColor }]}>
            تشريح الدرجة بمعايير اللجنة الرسمية
          </Text>
          <Text style={[styles.anatomyCoach, { color: palette.ink }]}>
            {formatFormulaText(grading.coachFeedback || '')}
          </Text>
        </View>
        <View style={[styles.scoreBadgeBox, { borderColor: accentColor, backgroundColor: palette.bg }]}>
          <Text style={[styles.scoreBadgeNum, { color: accentColor }]}>
            {grading.earnedMarks} / {grading.maxMarks}
          </Text>
          <Text style={[styles.scoreBadgeLbl, { color: palette.muted }]}>الدرجة</Text>
        </View>
      </View>

      {/* Emerald: Matched Rubric Points */}
      {Array.isArray(grading.matchedPoints) && grading.matchedPoints.length > 0 && (
        <View style={[styles.anatomyBlock, { backgroundColor: palette.emeraldSoft, borderColor: palette.emeraldBorder }]}>
          <Text style={[styles.anatomyBlockTitle, { color: palette.emerald }]}>
            ✔ عناصر علمية أصبتها واستحققت درجتها:
          </Text>
          {grading.matchedPoints.map((pt, idx) => (
            <Text key={idx} style={[styles.anatomyPointTxt, { color: palette.ink }]}>
              • {formatFormulaText(pt)}
            </Text>
          ))}
        </View>
      )}

      {/* Warm Orange: Missing Details / Deductions */}
      {Array.isArray(grading.missingPoints) && grading.missingPoints.length > 0 && (
        <View style={[styles.anatomyBlock, { backgroundColor: palette.orangeSoft, borderColor: palette.orangeBorder }]}>
          <Text style={[styles.anatomyBlockTitle, { color: palette.orange }]}>
            ⚠ تفصيلة مطلوبة في نموذج التصحيح (انتبه حتى لا تخسر درجات في اللجنة):
          </Text>
          {grading.missingPoints.map((pt, idx) => (
            <Text key={idx} style={[styles.anatomyPointTxt, { color: palette.ink }]}>
              • {formatFormulaText(pt)}
            </Text>
          ))}
        </View>
      )}

      {/* Lavender: Official Ministry Model Answer */}
      {grading.modelAnswer ? (
        <View style={[styles.anatomyBlock, { backgroundColor: palette.lavenderSoft, borderColor: palette.lavenderBorder }]}>
          <Text style={[styles.anatomyBlockTitle, { color: palette.lavender }]}>
            📘 نموذج الإجابة الرسمي المعتمد:
          </Text>
          <Text style={[styles.anatomyPointTxt, { color: palette.ink, fontWeight: '700' }]}>
            {formatFormulaText(grading.modelAnswer)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default function MasteryReviewCampView({
  camp,
  userKey = 'guest',
  studentName = '',
  boardTheme = 'dark',
  apiUrl = '',
  renderMasterBoard,
  onActiveLessonChange,
  onSpeakFeedback,
}) {
  const { width } = useWindowDimensions();
  const isCompact = width < 680;
  const p = useMemo(() => getCampPalette(boardTheme), [boardTheme]);
  const rowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';
  const webRtl = Platform.OS === 'web' ? { direction: 'rtl' } : null;

  // Navigation state: station is 'part-1'..'part-4' or 'final-exam'
  const [activeStation, setActiveStation] = useState(camp?.parts?.[0]?.id || 'part-1');
  // Sub-view inside a Part: lesson index (0..N-1) or 'part-exam'
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [inPartExam, setInPartExam] = useState(false);

  // Persisted mastery state
  const storageKey = `@shantat_camp_v1:${userKey}:${camp?.campId || 'default'}`;
  const [masteredLessons, setMasteredLessons] = useState({});
  const [partExamScores, setPartExamScores] = useState({});
  const [finalExamBest, setFinalExamBest] = useState(null);
  const [missedTricks, setMissedTricks] = useState([]);

  // Lesson Twin Drill states (keyed by lesson.id)
  const [twinMcqPicked, setTwinMcqPicked] = useState({});
  const [rescueMcqPicked, setRescueMcqPicked] = useState({});
  const [twinEssayDrafts, setTwinEssayDrafts] = useState({});
  const [twinEssayGradings, setTwinEssayGradings] = useState({});
  const [gradingLessonEssay, setGradingLessonEssay] = useState(false);
  const [showEssayHint, setShowEssayHint] = useState({});
  const [showLessonSymbols, setShowLessonSymbols] = useState(false);
  const [showWorkedMcq, setShowWorkedMcq] = useState(true);
  const [showWorkedEssay, setShowWorkedEssay] = useState(true);

  // Voice dictation for Essay inputs (Web Speech API)
  const [dictatingTarget, setDictatingTarget] = useState(null);
  const dictationRecRef = useRef(null);

  // Rayan milestone voice reaction banner (welcome_camp, rescue_cheer, essay_full_mark, part_complete_cheer)
  const [milestoneToast, setMilestoneToast] = useState(null);
  const welcomedCampRef = useRef(false);

  const triggerMilestoneReaction = (kind) => {
    const clip = pickMoatazFeedbackReaction(kind, 0);
    if (!clip) return;
    setMilestoneToast({ badge: clip.badge, text: clip.text, kind, ts: Date.now() });
    playStaticClipUrl(clip.audioPath, { rate: 1 }).catch(() => {});
  };

  useEffect(() => {
    if (!milestoneToast) return undefined;
    const t = setTimeout(() => setMilestoneToast(null), 5200);
    return () => clearTimeout(t);
  }, [milestoneToast]);

  useEffect(() => {
    if (!camp?.campId || welcomedCampRef.current) return undefined;
    welcomedCampRef.current = true;
    const clip = pickMoatazFeedbackReaction('welcome_camp', 0);
    if (clip) {
      playStaticClipUrl(clip.audioPath, { rate: 1 }).catch(() => {});
    }
    return undefined;
  }, [camp?.campId]);

  // Exam state (shared engine for Part Mastery Exams & Final Official Simulator Exam)
  const [examMcqAnswers, setExamMcqAnswers] = useState({});
  const [examEssayAnswers, setExamEssayAnswers] = useState({});
  const [examEssayGradings, setExamEssayGradings] = useState({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [examSubmitting, setExamSubmitting] = useState(false);
  const [confirmUnanswered, setConfirmUnanswered] = useState(false);
  const [activeExamSymbolQ, setActiveExamSymbolQ] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [extraBankQuestions, setExtraBankQuestions] = useState([]);
  const [loadingExtraBank, setLoadingExtraBank] = useState(false);

  // 150-Question Non-Repeating Bank (3 Groups × 50) state
  const [bank150LivePool, setBank150LivePool] = useState([]);
  const [bank150Loading, setBank150Loading] = useState(false);
  const [bank150Loaded, setBank150Loaded] = useState(false);
  const [bank150GroupIdx, setBank150GroupIdx] = useState(0);
  const [bank150ShuffleSeed, setBank150ShuffleSeed] = useState(1);
  const [bank150Answers, setBank150Answers] = useState({});
  const [bank150SubmittedGroups, setBank150SubmittedGroups] = useState({});

  const activePart = useMemo(
    () => (camp?.parts || []).find((pt) => pt.id === activeStation) || camp?.parts?.[0] || null,
    [camp, activeStation]
  );

  const isFinalStation = activeStation === 'final-exam';
  const isBank150Station = activeStation === 'bank-150';
  const isExamMode = isFinalStation || inPartExam;
  const activeLesson = !isExamMode && !isBank150Station && activePart ? activePart.lessons?.[activeLessonIdx] || activePart.lessons?.[0] : null;

  const campExamMcqs = useMemo(() => {
    const partMcqs = (camp?.parts || []).flatMap((pt) =>
      (pt.partExam?.questions || []).filter((q) => q.type === 'mcq')
    );
    const finMcqs = (camp?.finalTermExam?.questions || []).filter((q) => q.type === 'mcq');
    return [...partMcqs, ...finMcqs];
  }, [camp]);

  const allowedTermUnits = useMemo(
    () => (Array.isArray(camp?.allowedTermUnits) && camp.allowedTermUnits.length > 0 ? camp.allowedTermUnits : ['U01', 'U02']),
    [camp]
  );

  const bank150Data = useMemo(
    () =>
      build3x50Term1Bank({
        liveQuestions: bank150LivePool,
        campQuestions: campExamMcqs,
        curatedQuestions: getCuratedBankQuestionsForCamp(camp?.campId),
        allowedUnits: allowedTermUnits,
        shuffleSeed: bank150ShuffleSeed,
      }),
    [bank150LivePool, campExamMcqs, camp?.campId, allowedTermUnits, bank150ShuffleSeed]
  );

  const totalCoveredLessonsCount = useMemo(() => {
    const slugSet = new Set();
    (camp?.parts || []).forEach((pt) => (pt.lessonSlugs || []).forEach((s) => slugSet.add(s)));
    return slugSet.size || (camp?.parts || []).reduce((acc, pt) => acc + (pt.lessons?.length || 0), 0);
  }, [camp]);

  const loadBank150Questions = async () => {
    if (bank150Loaded || bank150Loading) return;
    setBank150Loading(true);
    try {
      const perUnitLimit = allowedTermUnits.length > 2 ? 60 : 110;
      const responses = await Promise.all(
        allowedTermUnits.map((unitCode) =>
          fetchQuestionsFromSupabase({
            unitCode,
            grade: 'g10',
            subjectCode: camp?.subjectCode || 'SCIE',
            questionType: 'mcq',
            limit: perUnitLimit,
          })
        )
      );
      const combined = responses.flatMap((res) => (Array.isArray(res?.questions) ? res.questions : []));
      setBank150LivePool(combined);
      setBank150Loaded(true);
    } finally {
      setBank150Loading(false);
    }
  };

  const currentExamObj = useMemo(() => {
    if (isFinalStation) return camp?.finalTermExam || null;
    if (inPartExam && activePart) return activePart.partExam || null;
    return null;
  }, [isFinalStation, inPartExam, activePart, camp]);

  const effectiveExamQuestions = useMemo(() => {
    const base = Array.isArray(currentExamObj?.questions) ? currentExamObj.questions : [];
    if (!inPartExam || extraBankQuestions.length === 0) return base;
    return [...base, ...extraBankQuestions];
  }, [currentExamObj, inPartExam, extraBankQuestions]);

  // Restore persisted camp progress
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.masteredLessons) setMasteredLessons(parsed.masteredLessons);
        if (parsed?.partExamScores) setPartExamScores(parsed.partExamScores);
        if (parsed?.finalExamBest) setFinalExamBest(parsed.finalExamBest);
        if (Array.isArray(parsed?.missedTricks)) setMissedTricks(parsed.missedTricks);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [storageKey]);

  const persistProgress = (patch = {}) => {
    const nextPayload = {
      masteredLessons,
      partExamScores,
      finalExamBest,
      missedTricks,
      updatedAt: Date.now(),
      ...patch,
    };
    AsyncStorage.setItem(storageKey, JSON.stringify(nextPayload)).catch(() => {});
  };

  const recordMissedTrick = (tag) => {
    const clean = String(tag || '').trim();
    if (!clean) return;
    setMissedTricks((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [clean, ...prev].slice(0, 14);
      persistProgress({ missedTricks: next });
      return next;
    });
  };

  const markLessonMastered = (lessonId) => {
    if (!lessonId) return;
    setMasteredLessons((prev) => {
      if (prev[lessonId]) return prev;
      const next = { ...prev, [lessonId]: true };
      persistProgress({ masteredLessons: next });
      return next;
    });
  };

  // Notify parent TutorModal whenever active lesson module changes so voice & ContinuousMasterBoard sync!
  useEffect(() => {
    if (activeLesson && typeof onActiveLessonChange === 'function') {
      onActiveLessonChange(activeLesson);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id]);

  const resetExamSession = (targetExam) => {
    setExamMcqAnswers({});
    setExamEssayAnswers({});
    setExamEssayGradings({});
    setExamSubmitted(false);
    setConfirmUnanswered(false);
    setExtraBankQuestions([]);
    setSecondsLeft((Number(targetExam?.durationMinutes) || 15) * 60);
  };

  // Exam countdown timer
  useEffect(() => {
    if (!isExamMode || examSubmitted) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isExamMode, examSubmitted]);

  // Cleanup voice dictation on unmount
  useEffect(() => {
    return () => {
      if (dictationRecRef.current) {
        try {
          dictationRecRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const toggleVoiceDictation = (targetKey, onAppendText) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (dictatingTarget === targetKey && dictationRecRef.current) {
      try {
        dictationRecRef.current.stop();
      } catch {}
      setDictatingTarget(null);
      return;
    }

    try {
      if (dictationRecRef.current) dictationRecRef.current.stop();
    } catch {}

    const rec = new SpeechRec();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (ev) => {
      const spoken = ev?.results?.[0]?.[0]?.transcript || '';
      if (spoken) onAppendText(spoken);
    };
    rec.onerror = () => setDictatingTarget(null);
    rec.onend = () => setDictatingTarget(null);
    dictationRecRef.current = rec;
    setDictatingTarget(targetKey);
    try {
      rec.start();
    } catch {
      setDictatingTarget(null);
    }
  };

  // Compute overall camp mastery percentage
  const campStats = useMemo(() => {
    const allLessons = (camp?.parts || []).flatMap((pt) => pt.lessons || []);
    const totalStations = allLessons.length + (camp?.parts?.length || 0) + 1;
    const doneLessonsCount = allLessons.filter((l) => masteredLessons[l.id]).length;
    const donePartsCount = (camp?.parts || []).filter((pt) => partExamScores[pt.id]?.pct >= 50).length;
    const doneFinal = finalExamBest ? 1 : 0;
    const pct = totalStations > 0 ? Math.min(100, Math.round(((doneLessonsCount + donePartsCount + doneFinal) / totalStations) * 100)) : 0;
    return { doneLessonsCount, totalLessons: allLessons.length, donePartsCount, totalParts: camp?.parts?.length || 4, pct };
  }, [camp, masteredLessons, partExamScores, finalExamBest]);

  const handlePickTwinMcq = (lesson, optIdx) => {
    const lid = lesson.id;
    setTwinMcqPicked((prev) => ({ ...prev, [lid]: optIdx }));
    const twin = lesson.mcqDrill?.twinQuestion;
    if (!twin) return;
    if (optIdx === twin.correctIndex) {
      if (twinEssayGradings[lid]?.earnedMarks > 0) markLessonMastered(lid);
      if (onSpeakFeedback) onSpeakFeedback('إجابة ممتازة! أصبت الفكرة الامتحانية من أول مرة.');
    } else {
      recordMissedTrick(twin.conceptTag || lesson.title);
      if (onSpeakFeedback) onSpeakFeedback('ولا يهمك، اقرأ تحليل الفخ وحل سؤال الإنقاذ السريع بالأسفل لتثبيت الفكرة.');
    }
  };

  const handleGradeTwinEssay = async (lesson) => {
    const lid = lesson.id;
    const twin = lesson.essayDrill?.twinQuestion;
    if (!twin) return;
    const draft = String(twinEssayDrafts[lid] || '').trim();
    setGradingLessonEssay(true);
    try {
      const grading = await gradeEssayHybrid({
        questionText: twin.question,
        studentAnswer: draft,
        modelAnswer: twin.modelAnswer,
        rubricPoints: twin.rubricPoints,
        maxMarks: twin.maxMarks || 2,
        subjectName: camp.subjectName,
        gradeName: camp.gradeName,
        apiUrl,
      });
      setTwinEssayGradings((prev) => ({ ...prev, [lid]: grading }));
      if (grading.status === 'full' || grading.status === 'partial') {
        if (twinMcqPicked[lid] === lesson.mcqDrill?.twinQuestion?.correctIndex || rescueMcqPicked[lid] === lesson.mcqDrill?.twinQuestion?.rescueQuestion?.correctIndex) {
          markLessonMastered(lid);
        }
      }
      if (grading.status === 'full') {
        triggerMilestoneReaction('essay_full_mark');
      } else {
        recordMissedTrick(twin.conceptTag || lesson.title);
      }
      if (onSpeakFeedback && grading.coachFeedback && grading.status !== 'full') {
        onSpeakFeedback(grading.coachFeedback);
      }
    } finally {
      setGradingLessonEssay(false);
    }
  };

  // Optional strictly-scoped Term 1 live question pull from Supabase for extra Part practice
  const handleLoadExtraPartQuestions = async () => {
    if (!activePart || loadingExtraBank || extraBankQuestions.length > 0) return;
    setLoadingExtraBank(true);
    try {
      const targetSlug = activePart.lessonSlugs?.[0] || '';
      // Strictly ensure slug belongs to U01 or U02 (Term 1 ONLY — never U03/U04!)
      if (!targetSlug.includes('-u01-') && !targetSlug.includes('-u02-')) return;
      const [mcqRes, essayRes] = await Promise.all([
        fetchQuestionsFromSupabase({
          lessonSlug: targetSlug,
          grade: 'g10',
          subjectCode: camp.subjectCode || 'SCIE',
          questionType: 'mcq',
          limit: 3,
        }),
        fetchQuestionsFromSupabase({
          lessonSlug: targetSlug,
          grade: 'g10',
          subjectCode: camp.subjectCode || 'SCIE',
          questionType: 'essay',
          limit: 1,
        }),
      ]);
      const extraMcqs = (mcqRes?.questions || [])
        .filter((q) => (q.unitCode === 'U01' || q.unitCode === 'U02') && Array.isArray(q.options) && q.options.length >= 2)
        .slice(0, 2)
        .map((q, idx) => ({
          id: `live-mcq-${idx}-${q.id}`,
          type: 'mcq',
          marks: 1,
          lessonSlug: q.lessonSlug,
          conceptTag: q.skillTag || activePart.shortTitle,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation || q.hint,
        }));
      const extraEssays = (essayRes?.questions || [])
        .filter((q) => (q.unitCode === 'U01' || q.unitCode === 'U02') && q.modelAnswer)
        .slice(0, 1)
        .map((q, idx) => ({
          id: `live-essay-${idx}-${q.id}`,
          type: 'essay',
          marks: 2,
          lessonSlug: q.lessonSlug,
          conceptTag: q.skillTag || activePart.shortTitle,
          question: q.question,
          hint: q.hint,
          rubricPoints: [],
          modelAnswer: q.modelAnswer,
        }));
      setExtraBankQuestions([...extraMcqs, ...extraEssays]);
    } finally {
      setLoadingExtraBank(false);
    }
  };

  const unansweredExamCount = useMemo(() => {
    return effectiveExamQuestions.filter((q) => {
      if (q.type === 'essay') return !String(examEssayAnswers[q.id] || '').trim();
      return !(q.id in examMcqAnswers);
    }).length;
  }, [effectiveExamQuestions, examMcqAnswers, examEssayAnswers]);

  const executeExamSubmission = async () => {
    setConfirmUnanswered(false);
    setExamSubmitting(true);
    try {
      const essayQs = effectiveExamQuestions.filter((q) => q.type === 'essay');
      const gradedEntries = await Promise.all(
        essayQs.map(async (eq) => {
          const res = await gradeEssayHybrid({
            questionText: eq.question,
            studentAnswer: examEssayAnswers[eq.id] || '',
            modelAnswer: eq.modelAnswer,
            rubricPoints: eq.rubricPoints,
            maxMarks: eq.marks || 2,
            subjectName: camp.subjectName,
            gradeName: camp.gradeName,
            apiUrl,
          });
          return [eq.id, res];
        })
      );
      const gradingsMap = Object.fromEntries(gradedEntries);
      setExamEssayGradings(gradingsMap);
      setExamSubmitted(true);

      // Compute combined MCQ + Essay marks & capture missed tricks
      let mcqEarned = 0;
      let mcqMax = 0;
      let essayEarned = 0;
      let essayMax = 0;
      const newlyMissed = [...missedTricks];

      for (const q of effectiveExamQuestions) {
        if (q.type === 'essay') {
          const qMax = Number(q.marks) || 2;
          essayMax += qMax;
          const g = gradingsMap[q.id];
          const got = g ? Number(g.earnedMarks) || 0 : 0;
          essayEarned += got;
          if (got < qMax && q.conceptTag && !newlyMissed.includes(q.conceptTag)) {
            newlyMissed.unshift(q.conceptTag);
          }
        } else {
          const qMax = Number(q.marks) || 1;
          mcqMax += qMax;
          if (examMcqAnswers[q.id] === q.correctIndex) {
            mcqEarned += qMax;
          } else if (q.conceptTag && !newlyMissed.includes(q.conceptTag)) {
            newlyMissed.unshift(q.conceptTag);
          }
        }
      }

      const totalMax = mcqMax + essayMax;
      const totalEarned = Number((mcqEarned + essayEarned).toFixed(1));
      const pct = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
      const trimmedMissed = newlyMissed.slice(0, 14);
      setMissedTricks(trimmedMissed);

      if (isFinalStation) {
        const nextBest = !finalExamBest || totalEarned >= finalExamBest.earned ? { earned: totalEarned, max: totalMax, pct } : finalExamBest;
        setFinalExamBest(nextBest);
        persistProgress({ finalExamBest: nextBest, missedTricks: trimmedMissed });
      } else if (activePart) {
        const nextPartScores = {
          ...partExamScores,
          [activePart.id]: { earned: totalEarned, max: totalMax, pct },
        };
        setPartExamScores(nextPartScores);
        persistProgress({ partExamScores: nextPartScores, missedTricks: trimmedMissed });
        if (pct >= 50) {
          triggerMilestoneReaction('part_complete_cheer');
        }
      }

      if (onSpeakFeedback) {
        onSpeakFeedback(`تم تصحيح الاختياري والمقالي بالكامل! درجتك ${totalEarned} من ${totalMax} بنسبة ${pct} بالمئة.`);
      }
    } finally {
      setExamSubmitting(false);
    }
  };

  const examSummary = useMemo(() => {
    let mcqEarned = 0;
    let mcqMax = 0;
    let essayEarned = 0;
    let essayMax = 0;
    for (const q of effectiveExamQuestions) {
      if (q.type === 'essay') {
        const m = Number(q.marks) || 2;
        essayMax += m;
        essayEarned += Number(examEssayGradings[q.id]?.earnedMarks) || 0;
      } else {
        const m = Number(q.marks) || 1;
        mcqMax += m;
        if (examMcqAnswers[q.id] === q.correctIndex) mcqEarned += m;
      }
    }
    const totalMarks = mcqMax + essayMax;
    const earnedMarks = Number((mcqEarned + essayEarned).toFixed(1));
    const pct = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0;
    return { mcqEarned, mcqMax, essayEarned, essayMax, earnedMarks, totalMarks, pct };
  }, [effectiveExamQuestions, examMcqAnswers, examEssayGradings]);

  const formatClock = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (!camp) return null;

  return (
    <View style={[styles.root, webRtl]}>
      {/* ==================== TOP CAMP HERO & 5-STATION STEPPER MAP ==================== */}
      <View style={[styles.campHeroCard, { backgroundColor: p.surface, borderColor: p.lavenderBorder }]}>
        <View style={[styles.heroTopRow, { flexDirection: rowDir }]}>
          <View style={{ flex: 1 }}>
            <View style={[styles.badgeRow, { flexDirection: rowDir }]}>
              <View style={[styles.pillBadge, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}>
                <Text style={[styles.pillBadgeTxt, { color: p.lavender }]}>{camp.termLabel}</Text>
              </View>
              <View style={[styles.pillBadge, { backgroundColor: p.emeraldSoft, borderColor: p.emeraldBorder }]}>
                <Text style={[styles.pillBadgeTxt, { color: p.emerald }]}>
                  شامل الـ {totalCoveredLessonsCount} دروس (اختياري + مقالي مصحّح)
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => triggerMilestoneReaction('welcome_camp')}
                style={[styles.pillBadge, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}
              >
                <Text style={[styles.pillBadgeTxt, { color: p.cyan }]}>
                  🎙️ ترحيب ريان
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.campTitle, { color: p.ink }]}>{camp.title}</Text>
            <Text style={[styles.campSub, { color: p.muted }]}>{camp.subtitle}</Text>
            {milestoneToast && (
              <View
                style={{
                  marginTop: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  backgroundColor: p.emeraldSoft,
                  borderWidth: 1,
                  borderColor: p.emeraldBorder,
                  gap: 3,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: p.emerald, textAlign: 'right' }}>
                  🎙️ ريان • {milestoneToast.badge}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: p.ink, textAlign: 'right', lineHeight: 20 }}>
                  {milestoneToast.text}
                </Text>
              </View>
            )}
          </View>

          <View style={[styles.masteryMeterBox, { backgroundColor: p.bg, borderColor: p.lavenderBorder }]}>
            <Text style={[styles.masteryPctTxt, { color: p.lavender }]}>{campStats.pct}%</Text>
            <Text style={[styles.masteryLblTxt, { color: p.muted }]}>تمكّن المعسكر</Text>
          </View>
        </View>

        {/* 5 Stations Stepper: Part 1 -> Part 2 -> Part 3 -> Part 4 -> Final Official Simulator Exam */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.stepperRow, { flexDirection: rowDir }]}>
          {camp.parts.map((pt) => {
            const isSelected = activeStation === pt.id;
            const pScore = partExamScores[pt.id];
            return (
              <TouchableOpacity
                key={pt.id}
                activeOpacity={0.85}
                onPress={() => {
                  setActiveStation(pt.id);
                  setActiveLessonIdx(0);
                  setInPartExam(false);
                  resetExamSession(pt.partExam);
                }}
                style={[
                  styles.stationBtn,
                  {
                    backgroundColor: isSelected ? '#7C3AED' : p.bg,
                    borderColor: isSelected ? '#C4B5FD' : pScore ? p.emeraldBorder : p.border,
                  },
                ]}
              >
                <Text style={[styles.stationBtnTitle, { color: isSelected ? '#FFFFFF' : p.ink }]}>
                  {pt.shortTitle}
                </Text>
                <Text style={[styles.stationBtnMeta, { color: isSelected ? '#EDE9FE' : pScore ? p.emerald : p.muted }]}>
                  {pScore ? `✓ امتحان الجزء: ${pScore.earned}/${pScore.max}` : `${pt.lessons.length} محاور + امتحان`}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setActiveStation('final-exam');
              setInPartExam(false);
              resetExamSession(camp.finalTermExam);
            }}
            style={[
              styles.stationBtn,
              {
                backgroundColor: isFinalStation ? '#059669' : p.emeraldSoft,
                borderColor: isFinalStation ? '#A7F3D0' : p.emeraldBorder,
              },
            ]}
          >
            <Text style={[styles.stationBtnTitle, { color: isFinalStation ? '#FFFFFF' : p.emerald }]}>
              🏆 امتحان آخر الترم الشامل
            </Text>
            <Text style={[styles.stationBtnMeta, { color: isFinalStation ? '#ECFDF5' : p.ink }]}>
              {finalExamBest ? `أعلى درجة: ${finalExamBest.earned}/${finalExamBest.max}` : '16 اختياري + 4 مقالي (24 درجة)'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setActiveStation('bank-150');
              setInPartExam(false);
              loadBank150Questions();
            }}
            style={[
              styles.stationBtn,
              {
                backgroundColor: isBank150Station ? '#EA580C' : p.orangeSoft,
                borderColor: isBank150Station ? '#FDBA74' : p.orangeBorder,
              },
            ]}
          >
            <Text style={[styles.stationBtnTitle, { color: isBank150Station ? '#FFFFFF' : p.orange }]}>
              🔥 بنك الـ 150 سؤال (3 × 50)
            </Text>
            <Text style={[styles.stationBtnMeta, { color: isBank150Station ? '#FFF7ED' : p.ink }]}>
              {bank150Data.totalCount} سؤال فريد بلا تكرار
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Sub-navigation inside the active Part: Lesson Modules + Part Mastery Exam */}
        {!isFinalStation && !isBank150Station && activePart && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.subNavRow, { flexDirection: rowDir }]}>
            {activePart.lessons.map((les, idx) => {
              const isCurr = !inPartExam && activeLessonIdx === idx;
              const isDone = Boolean(masteredLessons[les.id]);
              return (
                <TouchableOpacity
                  key={les.id}
                  activeOpacity={0.85}
                  onPress={() => {
                    setInPartExam(false);
                    setActiveLessonIdx(idx);
                  }}
                  style={[
                    styles.subNavChip,
                    {
                      backgroundColor: isCurr ? p.cyanSoft : p.bg,
                      borderColor: isCurr ? p.cyan : isDone ? p.emeraldBorder : p.border,
                    },
                  ]}
                >
                  <Text style={[styles.subNavTxt, { color: isCurr ? p.cyan : p.ink }]}>
                    {isDone ? '✓ ' : ''}{les.badge}: {les.title}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                resetExamSession(activePart.partExam);
                setInPartExam(true);
              }}
              style={[
                styles.subNavChip,
                {
                  backgroundColor: inPartExam ? '#EA580C' : p.orangeSoft,
                  borderColor: inPartExam ? '#FDBA74' : p.orangeBorder,
                },
              ]}
            >
              <Text style={[styles.subNavTxt, { color: inPartExam ? '#FFFFFF' : p.orange, fontWeight: '900' }]}>
                📝 امتحان تمكّن الجزء {activePart.partNumber} (10 اختياري + 2 مقالي • 14 درجة)
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>

      {/* ==================== VIEW A: ACTIVE LESSON MODULE (WHITEBOARD + THINKING GUIDE + TWIN MCQ + TWIN ESSAY) ==================== */}
      {!isExamMode && activeLesson && (
        <View style={{ gap: 14 }}>
          {/* 1. Continuous Master Whiteboard rendered directly from TutorModal for 100% live pen/voice/highlight sync */}
          {typeof renderMasterBoard === 'function' ? renderMasterBoard(activeLesson) : null}

          {/* 1b. Original Crisp SVG Scientific Diagrams & Graphs (2027 Curriculum Visuals) */}
          {activeLesson.diagramId ? (
            <ScienceDiagramCard diagramId={activeLesson.diagramId} boardTheme={boardTheme} />
          ) : null}
          {activeLesson.secondaryDiagramId ? (
            <ScienceDiagramCard diagramId={activeLesson.secondaryDiagramId} boardTheme={boardTheme} />
          ) : null}

          {/* 2. "لو جالك في الامتحان.. تفكّر فيها إزاي؟" Thinking Algorithm Card */}
          {activeLesson.examThinkingGuide && (
            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.cyanBorder }]}>
              <View style={[styles.sectionHeaderRow, { flexDirection: rowDir, justifyContent: 'space-between' }]}>
                <View style={[{ flexDirection: rowDir, alignItems: 'center', gap: 10, flex: 1 }]}>
                  <View style={[styles.iconCircle, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}>
                    <AppIcon name="compass" size={16} color={p.cyan} />
                  </View>
                  <Text style={[styles.sectionTitle, { color: p.cyan, flex: 1 }]}>
                    {activeLesson.examThinkingGuide.title}
                  </Text>
                </View>
                {onSpeakFeedback ? (
                  <TouchableOpacity
                    onPress={() =>
                      onSpeakFeedback(
                        `${activeLesson.examThinkingGuide.title}. ${(activeLesson.examThinkingGuide.steps || []).join('. ')}. القاعدة الذهبية: ${activeLesson.examThinkingGuide.goldenRule || ''}`
                      )
                    }
                    style={[styles.miniToggleBtn, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: p.cyan }}>🔊 اسمع الخطوات</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={{ gap: 8 }}>
                {(activeLesson.examThinkingGuide.steps || []).map((stepTxt, sIdx) => (
                  <View
                    key={sIdx}
                    style={[
                      styles.thinkingStepRow,
                      { flexDirection: rowDir, backgroundColor: p.bg, borderColor: p.border },
                    ]}
                  >
                    <View style={[styles.stepNumberPill, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: p.cyan }}>{sIdx + 1}</Text>
                    </View>
                    <Text style={[styles.thinkingStepTxt, { color: p.ink }]}>
                      {formatFormulaText(stepTxt)}
                    </Text>
                  </View>
                ))}
              </View>

              {activeLesson.examThinkingGuide.goldenRule ? (
                <View style={[styles.goldenRuleBar, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}>
                  <Text style={[styles.goldenRuleTxt, { color: p.ink }]}>
                    💎 القاعدة الذهبية في اللجنة: {formatFormulaText(activeLesson.examThinkingGuide.goldenRule)}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {/* 3. STATION 1: TWIN MCQ DRILL (Worked Example -> Student Twin -> Rescue Question) */}
          {activeLesson.mcqDrill && (
            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.lavenderBorder }]}>
              <View style={[styles.sectionHeaderRow, { flexDirection: rowDir, justifyContent: 'space-between' }]}>
                <View style={[{ flexDirection: rowDir, alignItems: 'center', gap: 10, flex: 1 }]}>
                  <View style={[styles.iconCircle, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}>
                    <AppIcon name="zap" size={16} color={p.lavender} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: p.lavender }]}>
                      محطة التمكّن (1): الاختياري التوأم وتحليل الأفخاخ
                    </Text>
                    <Text style={[styles.sectionSub, { color: p.muted }]}>
                      افهم تشريح المثال المحلول أولًا، ثم طبّق بنفسك على السؤال التوأم بنفس الفكرة!
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setShowWorkedMcq((v) => !v)}
                  style={[styles.miniToggleBtn, { backgroundColor: p.bg, borderColor: p.border }]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: p.lavender }}>
                    {showWorkedMcq ? 'إخفاء المحلول' : 'عرض المحلول'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Worked MCQ Example */}
              {showWorkedMcq && activeLesson.mcqDrill.workedExample && (
                <View style={[styles.workedBox, { backgroundColor: p.bg, borderColor: p.border }]}>
                  <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }]}>
                    <View style={[styles.tagChip, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}>
                      <Text style={{ fontSize: 12, fontWeight: '900', color: p.lavender }}>
                        مثال امتحاني محلول بالتفصيل
                      </Text>
                    </View>
                    {onSpeakFeedback ? (
                      <TouchableOpacity
                        onPress={() => {
                          const w = activeLesson.mcqDrill.workedExample;
                          onSpeakFeedback(
                            `مفتاح الحل: ${w.clue || ''}. ${(w.solutionSteps || []).join('. ')}`
                          );
                        }}
                        style={[styles.miniToggleBtn, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: p.lavender }}>🔊 اسمع شرح الحل</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <Text style={[styles.questionTxt, { color: p.ink }]}>
                    {formatFormulaText(activeLesson.mcqDrill.workedExample.question)}
                  </Text>

                  <View style={isCompact ? { gap: 8 } : styles.optsGridTwo}>
                    {(activeLesson.mcqDrill.workedExample.options || []).map((opt, oi) => {
                      const isCorrect = oi === activeLesson.mcqDrill.workedExample.correctIndex;
                      return (
                        <View
                          key={oi}
                          style={[
                            styles.optCard,
                            {
                              flexDirection: rowDir,
                              backgroundColor: isCorrect ? p.emeraldSoft : p.surface,
                              borderColor: isCorrect ? p.emerald : p.border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.letterBubble,
                              {
                                backgroundColor: isCorrect ? p.emerald : p.bg,
                                borderColor: isCorrect ? p.emerald : p.borderStrong,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: '900', color: isCorrect ? '#FFFFFF' : p.ink }}>
                              {LETTERS[oi] || oi + 1}
                            </Text>
                          </View>
                          <Text style={[styles.optTxt, { color: p.ink }]}>{formatFormulaText(opt)}</Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={[styles.workedExplainBox, { backgroundColor: p.surface, borderColor: p.emeraldBorder }]}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: p.emerald }}>
                      🔑 مفتاح الحل: {formatFormulaText(activeLesson.mcqDrill.workedExample.clue)}
                    </Text>
                    {(activeLesson.mcqDrill.workedExample.solutionSteps || []).map((st, si) => (
                      <Text key={si} style={{ fontSize: 13, fontWeight: '600', color: p.ink, lineHeight: 21 }}>
                        {si + 1}) {formatFormulaText(st)}
                      </Text>
                    ))}
                    {(activeLesson.mcqDrill.workedExample.distractorsWhy || []).map((dw, di) => (
                      <Text key={di} style={{ fontSize: 12.5, fontWeight: '700', color: p.orange, lineHeight: 20 }}>
                        ⚠ ليه نستبعد الفخ؟ {formatFormulaText(dw)}
                      </Text>
                    ))}
                  </View>
                </View>
              )}

              {/* Student Twin MCQ */}
              {activeLesson.mcqDrill.twinQuestion && (() => {
                const twin = activeLesson.mcqDrill.twinQuestion;
                const picked = activeLesson.id in twinMcqPicked ? twinMcqPicked[activeLesson.id] : null;
                const hasAnswered = picked !== null;
                const isRight = picked === twin.correctIndex;
                const rescuePicked = activeLesson.id in rescueMcqPicked ? rescueMcqPicked[activeLesson.id] : null;

                return (
                  <View style={[styles.twinBox, { backgroundColor: p.bg, borderColor: p.cyanBorder }]}>
                    <View style={[styles.tagChip, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}>
                      <Text style={{ fontSize: 12, fontWeight: '900', color: p.cyan }}>
                        🎯 دورك الآن — حل السؤال التوأم بنفس الفكرة
                      </Text>
                    </View>
                    <Text style={[styles.questionTxt, { color: p.ink }]}>{formatFormulaText(twin.question)}</Text>

                    <View style={{ gap: 8 }}>
                      {(twin.options || []).map((opt, oi) => {
                        const isThisCorrect = hasAnswered && oi === twin.correctIndex;
                        const isThisWrongPick = hasAnswered && picked === oi && !isRight;
                        return (
                          <TouchableOpacity
                            key={oi}
                            activeOpacity={0.85}
                            onPress={() => handlePickTwinMcq(activeLesson, oi)}
                            style={[
                              styles.optCard,
                              {
                                flexDirection: rowDir,
                                backgroundColor: isThisCorrect
                                  ? p.emeraldSoft
                                  : isThisWrongPick
                                    ? p.roseSoft
                                    : p.surface,
                                borderColor: isThisCorrect
                                  ? p.emerald
                                  : isThisWrongPick
                                    ? p.rose
                                    : p.border,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.letterBubble,
                                {
                                  backgroundColor: isThisCorrect
                                    ? p.emerald
                                    : isThisWrongPick
                                      ? p.rose
                                      : p.bg,
                                  borderColor: isThisCorrect || isThisWrongPick ? 'transparent' : p.lavenderBorder,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: '900',
                                  color: isThisCorrect || isThisWrongPick ? '#FFFFFF' : p.ink,
                                }}
                              >
                                {LETTERS[oi] || oi + 1}
                              </Text>
                            </View>
                            <Text style={[styles.optTxt, { color: p.ink }]}>{formatFormulaText(opt)}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {hasAnswered && isRight && (
                      <View style={[styles.feedbackBanner, { backgroundColor: p.emeraldSoft, borderColor: p.emeraldBorder }]}>
                        <Text style={{ fontSize: 13.5, fontWeight: '900', color: p.emerald }}>
                          ✔ الله ينور يا بطل! إجابة صحيحة — لقطت الفكرة وتجنبت فخ السؤال ببراعة.
                        </Text>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: p.ink, lineHeight: 21 }}>
                          {formatFormulaText(twin.errorAnalysis)}
                        </Text>
                      </View>
                    )}

                    {hasAnswered && !isRight && (
                      <View style={{ gap: 10 }}>
                        <View style={[styles.feedbackBanner, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}>
                          <Text style={{ fontSize: 13.5, fontWeight: '900', color: p.orange }}>
                            🔍 تحليل الفخ عشان ما تتكررش في اللجنة:
                          </Text>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: p.ink, lineHeight: 21 }}>
                            {formatFormulaText(twin.errorAnalysis)}
                          </Text>
                        </View>

                        {/* 30-Second Rescue Question */}
                        {twin.rescueQuestion && (
                          <View style={[styles.rescueCard, { backgroundColor: p.surface, borderColor: p.orangeBorder }]}>
                            <Text style={{ fontSize: 13, fontWeight: '900', color: p.orange }}>
                              🛟 سؤال الإنقاذ السريع (ثبّت الفكرة في 30 ثانية قبل ما تكمل):
                            </Text>
                            <Text style={[styles.questionTxt, { color: p.ink, fontSize: 14 }]}>
                              {formatFormulaText(twin.rescueQuestion.question)}
                            </Text>
                            <View style={{ gap: 7 }}>
                              {(twin.rescueQuestion.options || []).map((ropt, ri) => {
                                const rDone = rescuePicked !== null;
                                const rOk = rDone && ri === twin.rescueQuestion.correctIndex;
                                const rErr = rDone && rescuePicked === ri && ri !== twin.rescueQuestion.correctIndex;
                                return (
                                  <TouchableOpacity
                                    key={ri}
                                    activeOpacity={0.85}
                                    onPress={() => {
                                      setRescueMcqPicked((prev) => ({ ...prev, [activeLesson.id]: ri }));
                                      if (ri === twin.rescueQuestion.correctIndex) {
                                        triggerMilestoneReaction('rescue_cheer');
                                        if (twinEssayGradings[activeLesson.id]?.earnedMarks > 0) {
                                          markLessonMastered(activeLesson.id);
                                        }
                                      }
                                    }}
                                    style={[
                                      styles.optCard,
                                      {
                                        flexDirection: rowDir,
                                        backgroundColor: rOk ? p.emeraldSoft : rErr ? p.roseSoft : p.bg,
                                        borderColor: rOk ? p.emerald : rErr ? p.rose : p.border,
                                      },
                                    ]}
                                  >
                                    <View style={[styles.letterBubble, { backgroundColor: rOk ? p.emerald : p.surface, borderColor: p.border }]}>
                                      <Text style={{ fontSize: 12, fontWeight: '900', color: rOk ? '#FFFFFF' : p.ink }}>
                                        {LETTERS[ri] || ri + 1}
                                      </Text>
                                    </View>
                                    <Text style={[styles.optTxt, { color: p.ink }]}>{formatFormulaText(ropt)}</Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                            {rescuePicked !== null && (
                              <Text style={{ fontSize: 13, fontWeight: '800', color: p.emerald, lineHeight: 20 }}>
                                💡 {formatFormulaText(twin.rescueQuestion.explanation)}
                              </Text>
                            )}
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })()}
            </View>
          )}

          {/* 4. STATION 2: TWIN ESSAY DRILL + HYBRID LIVE GRADING & GRADE ANATOMY CARD */}
          {activeLesson.essayDrill && (
            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.orangeBorder }]}>
              <View style={[styles.sectionHeaderRow, { flexDirection: rowDir, justifyContent: 'space-between' }]}>
                <View style={[{ flexDirection: rowDir, alignItems: 'center', gap: 10, flex: 1 }]}>
                  <View style={[styles.iconCircle, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}>
                    <AppIcon name="bookOpen" size={16} color={p.orange} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { color: p.orange }]}>
                      محطة التمكّن (2): المقالي التوأم وتصحيح ريان بمعايير اللجنة
                    </Text>
                    <Text style={[styles.sectionSub, { color: p.muted }]}>
                      شوف إزاي المصحح بيوزع الدرجتين، وبعدين اكتب أو أملي إجابتك بالصوت وخُد تشريح درجتك فورًا!
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setShowWorkedEssay((v) => !v)}
                  style={[styles.miniToggleBtn, { backgroundColor: p.bg, borderColor: p.border }]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: p.orange }}>
                    {showWorkedEssay ? 'إخفاء المحلول' : 'عرض المحلول'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Worked Essay Example */}
              {showWorkedEssay && activeLesson.essayDrill.workedExample && (
                <View style={[styles.workedBox, { backgroundColor: p.bg, borderColor: p.border }]}>
                  <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }]}>
                    <View style={[styles.tagChip, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}>
                      <Text style={{ fontSize: 12, fontWeight: '900', color: p.orange }}>
                        نموذج مقالي محلول ({activeLesson.essayDrill.workedExample.maxMarks || 2} درجات)
                      </Text>
                    </View>
                    {onSpeakFeedback ? (
                      <TouchableOpacity
                        onPress={() => {
                          const we = activeLesson.essayDrill.workedExample;
                          onSpeakFeedback(
                            `توزيعة الدرجات: ${(we.rubricBreakdown || []).join('. ')}. الإجابة النموذجية: ${we.modelAnswer || ''}`
                          );
                        }}
                        style={[styles.miniToggleBtn, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: p.orange }}>🔊 اسمع التوزيعة</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <Text style={[styles.questionTxt, { color: p.ink }]}>
                    {formatFormulaText(activeLesson.essayDrill.workedExample.question)}
                  </Text>

                  <View style={[styles.workedExplainBox, { backgroundColor: p.surface, borderColor: p.lavenderBorder }]}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: p.lavender }}>
                      📋 توزيعة الدرجات في نموذج التصحيح الرسمي:
                    </Text>
                    {(activeLesson.essayDrill.workedExample.rubricBreakdown || []).map((rb, ri) => (
                      <Text key={ri} style={{ fontSize: 13, fontWeight: '700', color: p.emerald, lineHeight: 21 }}>
                        ✔ {formatFormulaText(rb)}
                      </Text>
                    ))}
                    <Text style={{ fontSize: 13, fontWeight: '700', color: p.ink, lineHeight: 22, marginTop: 4 }}>
                      📘 الصياغة النموذجية الكاملة: {formatFormulaText(activeLesson.essayDrill.workedExample.modelAnswer)}
                    </Text>
                  </View>
                </View>
              )}

              {/* Student Interactive Twin Essay */}
              {activeLesson.essayDrill.twinQuestion && (() => {
                const twinE = activeLesson.essayDrill.twinQuestion;
                const lid = activeLesson.id;
                const draft = twinEssayDrafts[lid] || '';
                const grading = twinEssayGradings[lid] || null;
                const dictKey = `lesson-essay-${lid}`;

                return (
                  <View style={[styles.twinBox, { backgroundColor: p.bg, borderColor: p.lavenderBorder }]}>
                    <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }]}>
                      <View style={[styles.tagChip, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: p.lavender }}>
                          ✍️ سؤالك المقالي التوأم ({twinE.maxMarks || 2} درجات)
                        </Text>
                      </View>
                      {twinE.hint ? (
                        <TouchableOpacity
                          onPress={() => setShowEssayHint((prev) => ({ ...prev, [lid]: !prev[lid] }))}
                          style={[styles.miniToggleBtn, { backgroundColor: p.surface, borderColor: p.border }]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: p.cyan }}>
                            {showEssayHint[lid] ? 'إخفاء التلميح' : '💡 تلميح بدون حرق'}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <Text style={[styles.questionTxt, { color: p.ink }]}>{formatFormulaText(twinE.question)}</Text>

                    {showEssayHint[lid] && twinE.hint ? (
                      <View style={[styles.feedbackBanner, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: p.ink }}>
                          💡 مفتاح التفكير: {formatFormulaText(twinE.hint)}
                        </Text>
                      </View>
                    ) : null}

                    {/* Toolbar: Scientific Symbols Bar + Voice Dictation */}
                    <View style={[{ flexDirection: rowDir, alignItems: 'center', gap: 8, flexWrap: 'wrap' }]}>
                      <TouchableOpacity
                        onPress={() => setShowLessonSymbols((v) => !v)}
                        style={[styles.toolChipBtn, { backgroundColor: p.surface, borderColor: p.border }]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: p.ink }}>
                          {showLessonSymbols ? 'إخفاء الرموز العلمية' : '∑ رموز ومعادلات'}
                        </Text>
                      </TouchableOpacity>

                      {Platform.OS === 'web' && (
                        <TouchableOpacity
                          onPress={() =>
                            toggleVoiceDictation(dictKey, (spoken) =>
                              setTwinEssayDrafts((prev) => ({
                                ...prev,
                                [lid]: `${prev[lid] ? `${prev[lid]} ` : ''}${spoken}`,
                              }))
                            )
                          }
                          style={[
                            styles.toolChipBtn,
                            {
                              backgroundColor: dictatingTarget === dictKey ? p.roseSoft : p.surface,
                              borderColor: dictatingTarget === dictKey ? p.rose : p.border,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: dictatingTarget === dictKey ? p.rose : p.cyan }}>
                            {dictatingTarget === dictKey ? '🔴 جاري الاستماع... اضغط للإيقاف' : '🎤 أملي إجابتك بالصوت'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    <MathSymbolsBar
                      visible={showLessonSymbols}
                      onInsert={(sym) =>
                        setTwinEssayDrafts((prev) => ({ ...prev, [lid]: `${prev[lid] || ''}${sym}` }))
                      }
                    />

                    <TextInput
                      value={draft}
                      onChangeText={(txt) => setTwinEssayDrafts((prev) => ({ ...prev, [lid]: txt }))}
                      multiline
                      placeholder="اكتب إجابتك العلمية هنا (السبب العلمي + النتيجة أو القانون والتعويض والوحدة)..."
                      placeholderTextColor={p.muted}
                      style={[
                        styles.essayInput,
                        {
                          backgroundColor: p.surface,
                          borderColor: p.borderStrong,
                          color: p.ink,
                        },
                      ]}
                    />

                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={gradingLessonEssay}
                      onPress={() => handleGradeTwinEssay(activeLesson)}
                      style={[styles.gradePrimaryBtn, { backgroundColor: '#7C3AED' }]}
                    >
                      {gradingLessonEssay ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <AppIcon name="checkCircle" size={16} color="#FFFFFF" />
                      )}
                      <Text style={styles.gradePrimaryBtnTxt}>
                        {gradingLessonEssay
                          ? 'جاري تصحيح إجابتك بمعايير اللجنة...'
                          : grading
                            ? 'أعد تصحيح إجابتي بعد التعديل ✓'
                            : 'صحّح إجابتي المقالية بمعايير اللجنة ✓'}
                      </Text>
                    </TouchableOpacity>

                    <GradeAnatomyCard grading={grading} palette={p} />
                  </View>
                );
              })()}
            </View>
          )}

          {/* 5. BOTTOM PROGRESSION CTA BAR */}
          <View style={[styles.bottomNavCard, { flexDirection: rowDir, backgroundColor: p.surface, borderColor: p.border }]}>
            {activeLessonIdx > 0 && (
              <TouchableOpacity
                onPress={() => setActiveLessonIdx((i) => Math.max(0, i - 1))}
                style={[styles.secondaryNavBtn, { backgroundColor: p.bg, borderColor: p.border }]}
              >
                <Text style={{ fontSize: 13, fontWeight: '800', color: p.ink }}>المحور السابق</Text>
              </TouchableOpacity>
            )}

            {activePart && activeLessonIdx + 1 < activePart.lessons.length ? (
              <TouchableOpacity
                onPress={() => setActiveLessonIdx((i) => i + 1)}
                style={[styles.primaryNavBtn, { backgroundColor: '#7C3AED' }]}
              >
                <Text style={styles.primaryNavBtnTxt}>
                  انتقل إلى {activePart.lessons[activeLessonIdx + 1].badge} ←
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  resetExamSession(activePart?.partExam);
                  setInPartExam(true);
                }}
                style={[styles.primaryNavBtn, { backgroundColor: '#EA580C' }]}
              >
                <Text style={styles.primaryNavBtnTxt}>
                  🔥 جاهز! ابدأ امتحان تمكّن الجزء {activePart?.partNumber} (اختياري + مقالي) ←
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* ==================== VIEW C: 150-QUESTION NON-REPEATING BANK (3 GROUPS × 50) ==================== */}
      {isBank150Station && (() => {
        const activeGroup = bank150Data.groups[bank150GroupIdx] || bank150Data.groups[0];
        const gQuestions = activeGroup?.questions || [];
        const gSubmitted = Boolean(bank150SubmittedGroups[activeGroup?.id]);
        const gAnsweredCount = gQuestions.filter((q) => q.id in bank150Answers).length;
        const gCorrectCount = gQuestions.filter((q) => bank150Answers[q.id] === q.correctIndex).length;
        const gPct = gQuestions.length > 0 ? Math.round((gCorrectCount / gQuestions.length) * 100) : 0;

        return (
          <View style={{ gap: 14 }}>
            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.orangeBorder }]}>
              <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }]}>
                <View style={{ flex: 1, minWidth: 220 }}>
                  <Text style={[styles.campTitle, { color: p.orange, fontSize: 17 }]}>
                    🔥 بنك نهاية المراجعة الكبرى (3 مجموعات × 50 سؤال فريد)
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: p.muted, marginTop: 2 }}>
                    صفر تكرار (فلتر نصي + كود السؤال) • اختيارات مرتبة بذكاء • منهج الترم الأول فقط (U01 + U02)
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    setBank150ShuffleSeed((s) => s + 1);
                    setBank150SubmittedGroups((prev) => ({ ...prev, [activeGroup.id]: false }));
                  }}
                  style={[styles.miniToggleBtn, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: p.lavender }}>
                    🔄 إعادة ترتيب الاختيارات الذكي
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Group Selector Tabs: 1 / 2 / 3 */}
              <View style={[{ flexDirection: rowDir, flexWrap: 'wrap', gap: 8 }]}>
                {bank150Data.groups.map((grp, gi) => {
                  const isSel = gi === bank150GroupIdx;
                  const grpDone = Boolean(bank150SubmittedGroups[grp.id]);
                  return (
                    <TouchableOpacity
                      key={grp.id}
                      onPress={() => setBank150GroupIdx(gi)}
                      style={[
                        styles.subNavChip,
                        {
                          flex: 1,
                          minWidth: 160,
                          backgroundColor: isSel ? '#EA580C' : p.bg,
                          borderColor: isSel ? '#FDBA74' : grpDone ? p.emeraldBorder : p.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '900', color: isSel ? '#FFFFFF' : p.ink }}>
                        {grpDone ? '✓ ' : ''}{grp.title}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: isSel ? '#FFF7ED' : p.muted, marginTop: 2 }}>
                        {grp.subtitle}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Live Progress Indicator */}
              <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8 }]}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: p.ink }}>
                  تقدّم المجموعة: {gAnsweredCount} / {gQuestions.length} سؤال
                </Text>
                {gSubmitted && (
                  <Text style={{ fontSize: 13.5, fontWeight: '900', color: p.emerald }}>
                    النتيجة: {gCorrectCount} / {gQuestions.length} ({gPct}%)
                  </Text>
                )}
              </View>

              {bank150Loading && (
                <View style={[{ flexDirection: rowDir, alignItems: 'center', gap: 8, paddingVertical: 6 }]}>
                  <ActivityIndicator size="small" color={p.orange} />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: p.muted }}>
                    جاري استدعاء الأسئلة المعتمدة من بنك الأسئلة لإكمال الـ 150 سؤالًا بدون تكرار...
                  </Text>
                </View>
              )}
            </View>

            {/* Questions of the active 50-question group */}
            {gQuestions.map((q, qi) => {
              const picked = q.id in bank150Answers ? bank150Answers[q.id] : null;
              const isOk = gSubmitted && picked === q.correctIndex;
              return (
                <View
                  key={q.id}
                  style={[
                    styles.sectionCard,
                    {
                      backgroundColor: p.surface,
                      borderColor: gSubmitted ? (isOk ? p.emeraldBorder : p.roseBorder) : p.border,
                    },
                  ]}
                >
                  <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8 }]}>
                    <View style={[styles.tagChip, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}>
                      <Text style={{ fontSize: 12, fontWeight: '900', color: p.orange }}>
                        سؤال {qi + 1} من {gQuestions.length}
                      </Text>
                    </View>
                    {q.conceptTag ? (
                      <Text style={{ fontSize: 12, fontWeight: '700', color: p.muted }}>{q.conceptTag}</Text>
                    ) : null}
                  </View>

                  <Text style={[styles.questionTxt, { color: p.ink }]}>{formatFormulaText(q.question)}</Text>

                  <View style={{ gap: 7 }}>
                    {(q.options || []).map((opt, oi) => {
                      const isPicked = picked === oi;
                      const showRight = gSubmitted && oi === q.correctIndex;
                      const showWrong = gSubmitted && isPicked && oi !== q.correctIndex;
                      return (
                        <TouchableOpacity
                          key={oi}
                          disabled={gSubmitted}
                          activeOpacity={0.85}
                          onPress={() => setBank150Answers((prev) => ({ ...prev, [q.id]: oi }))}
                          style={[
                            styles.optCard,
                            {
                              flexDirection: rowDir,
                              backgroundColor: showRight
                                ? p.emeraldSoft
                                : showWrong
                                  ? p.roseSoft
                                  : isPicked
                                    ? p.lavenderSoft
                                    : p.bg,
                              borderColor: showRight
                                ? p.emerald
                                : showWrong
                                  ? p.rose
                                  : isPicked
                                    ? '#7C3AED'
                                    : p.border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.letterBubble,
                              {
                                backgroundColor: showRight ? p.emerald : showWrong ? p.rose : isPicked ? '#7C3AED' : p.surface,
                                borderColor: isPicked || showRight || showWrong ? 'transparent' : p.borderStrong,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: '900', color: isPicked || showRight || showWrong ? '#FFFFFF' : p.ink }}>
                              {LETTERS[oi] || oi + 1}
                            </Text>
                          </View>
                          <Text style={[styles.optTxt, { color: p.ink }]}>{formatFormulaText(opt)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {gSubmitted && q.explanation ? (
                    <View style={[styles.feedbackBanner, { backgroundColor: p.bg, borderColor: p.emeraldBorder }]}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: p.ink, lineHeight: 21 }}>
                        💡 التفسير العلمي: {formatFormulaText(q.explanation)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}

            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.orangeBorder }]}>
              {!gSubmitted ? (
                <TouchableOpacity
                  onPress={() => {
                    setBank150SubmittedGroups((prev) => ({ ...prev, [activeGroup.id]: true }));
                    const wrongTags = gQuestions
                      .filter((q) => bank150Answers[q.id] !== q.correctIndex && q.conceptTag)
                      .map((q) => q.conceptTag);
                    wrongTags.slice(0, 6).forEach((t) => recordMissedTrick(t));
                    if (onSpeakFeedback) {
                      onSpeakFeedback(`تم تصحيح المجموعة ${activeGroup.number}! نتيجتك ${gCorrectCount} من ${gQuestions.length}.`);
                    }
                  }}
                  style={[styles.gradePrimaryBtn, { backgroundColor: '#EA580C', height: 48 }]}
                >
                  <Text style={[styles.gradePrimaryBtnTxt, { fontSize: 14.5 }]}>
                    تصحيح المجموعة {activeGroup.number} وعرض الشرح ({gAnsweredCount}/{gQuestions.length}) ✓
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    setBank150SubmittedGroups((prev) => ({ ...prev, [activeGroup.id]: false }));
                    const cleared = { ...bank150Answers };
                    gQuestions.forEach((q) => {
                      delete cleared[q.id];
                    });
                    setBank150Answers(cleared);
                    setBank150ShuffleSeed((s) => s + 1);
                  }}
                  style={[styles.gradePrimaryBtn, { backgroundColor: '#7C3AED', height: 46 }]}
                >
                  <Text style={styles.gradePrimaryBtnTxt}>إعادة المجموعة بترتيب اختيارات جديد 🔄</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
      })()}

      {/* ==================== VIEW B: PART MASTERY EXAM OR FINAL OFFICIAL END-OF-TERM SIMULATOR EXAM ==================== */}
      {isExamMode && currentExamObj && (
        <View style={{ gap: 14 }}>
          {/* Personal Missed-Tricks Pre-Exam Filter ("خلاصة تريكاتك الشخصية قبل اللجنة") */}
          {missedTricks.length > 0 && (
            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.orangeBorder }]}>
              <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8 }]}>
                <Text style={{ fontSize: 14.5, fontWeight: '900', color: p.orange }}>
                  🎯 خلاصة تريكاتك الشخصية للمراجعة في 30 ثانية قبل الحل ({missedTricks.length})
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setMissedTricks([]);
                    persistProgress({ missedTricks: [] });
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: p.muted }}>تمت المراجعة ✓</Text>
                </TouchableOpacity>
              </View>
              <View style={[{ flexDirection: rowDir, flexWrap: 'wrap', gap: 8 }]}>
                {missedTricks.map((tr, ti) => (
                  <View
                    key={ti}
                    style={[styles.trickTagPill, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: p.ink }}>⚡ {tr}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Exam Header & Live Timer + Optional Live Term 1 Question Bank Augmentation */}
          <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.lavenderBorder }]}>
            <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }]}>
              <View style={{ flex: 1, minWidth: 220 }}>
                <Text style={[styles.campTitle, { color: p.ink, fontSize: 17 }]}>{currentExamObj.title}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: p.muted, marginTop: 2 }}>
                  {currentExamObj.subtitle ||
                    `الدرجة الكلية المحسوبة بدقة (اختياري + مقالي): ${examSummary.totalMarks} درجة • جميع الأسئلة من منهج الترم الأول فقط`}
                </Text>
              </View>

              <View style={[styles.timerPillBox, { backgroundColor: secondsLeft < 180 && !examSubmitted ? p.roseSoft : p.bg, borderColor: p.lavenderBorder }]}>
                <AppIcon name="clock" size={15} color={p.lavender} />
                <Text style={{ fontSize: 15, fontWeight: '900', color: p.ink }}>
                  {examSubmitted ? 'تم التسليم ✓' : formatClock(secondsLeft)}
                </Text>
              </View>
            </View>

            {inPartExam && !examSubmitted && extraBankQuestions.length === 0 && (
              <TouchableOpacity
                disabled={loadingExtraBank}
                onPress={handleLoadExtraPartQuestions}
                style={[styles.extraBankBtn, { backgroundColor: p.cyanSoft, borderColor: p.cyanBorder }]}
              >
                {loadingExtraBank ? (
                  <ActivityIndicator size="small" color={p.cyan} />
                ) : (
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: p.cyan }}>
                    + اسحب أسئلة تدريبية إضافية من بنك الأسئلة المعتمد لدروس هذا الجزء (ترم أول فقط)
                  </Text>
                )}
              </TouchableOpacity>
            )}

            {/* Post-Submission Score & Branded PDF Export Banner */}
            {examSubmitted && (
              <View style={[styles.resultHeroBox, { backgroundColor: p.emeraldSoft, borderColor: p.emeraldBorder }]}>
                <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 17, fontWeight: '900', color: p.emerald }}>
                      النتيجة الكلية الشاملة: {examSummary.earnedMarks} / {examSummary.totalMarks} ({examSummary.pct}%)
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: p.ink, marginTop: 4 }}>
                      درجة الاختياري: {examSummary.mcqEarned} / {examSummary.mcqMax}  •  درجة المقالي المصحّح: {examSummary.essayEarned} / {examSummary.essayMax}
                    </Text>
                  </View>

                  <View style={[{ flexDirection: rowDir, gap: 8, flexWrap: 'wrap' }]}>
                    <TouchableOpacity
                      onPress={() => {
                        const html = buildCampReadinessPdfHtml({
                          gradeName: camp.gradeName,
                          subjectName: camp.subjectName,
                          examTitle: currentExamObj.title,
                          studentName,
                          earnedMarks: examSummary.earnedMarks,
                          totalMarks: examSummary.totalMarks,
                          mcqEarned: examSummary.mcqEarned,
                          mcqMax: examSummary.mcqMax,
                          essayEarned: examSummary.essayEarned,
                          essayMax: examSummary.essayMax,
                          completedPartsCount: campStats.donePartsCount,
                          totalPartsCount: campStats.totalParts,
                          missedTricks,
                          questions: effectiveExamQuestions,
                          mcqAnswers: examMcqAnswers,
                          essayAnswers: examEssayAnswers,
                          essayGradings: examEssayGradings,
                        });
                        exportBrandedPdf({ html });
                      }}
                      style={[styles.pdfExportBtn, { backgroundColor: '#7C3AED' }]}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' }}>
                        📄 تحميل تقرير الجاهزية ونموذج الإجابة PDF
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        setExamMcqAnswers({});
                        setExamEssayAnswers({});
                        setExamEssayGradings({});
                        setExamSubmitted(false);
                        setConfirmUnanswered(false);
                        setSecondsLeft((Number(currentExamObj.durationMinutes) || 15) * 60);
                      }}
                      style={[styles.pdfExportBtn, { backgroundColor: p.bg, borderColor: p.border, borderWidth: 1 }]}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: p.ink }}>إعادة الامتحان</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Exam Questions List (MCQ + Essay seamlessly integrated!) */}
          {effectiveExamQuestions.map((q, qIdx) => {
            const isEssay = q.type === 'essay';
            const qMarks = Number(q.marks) || (isEssay ? 2 : 1);

            if (isEssay) {
              const draft = examEssayAnswers[q.id] || '';
              const grading = examSubmitted ? examEssayGradings[q.id] : null;
              const dictKey = `exam-essay-${q.id}`;

              return (
                <View
                  key={q.id}
                  style={[
                    styles.sectionCard,
                    {
                      backgroundColor: p.surface,
                      borderColor: examSubmitted
                        ? grading?.status === 'full'
                          ? p.emeraldBorder
                          : p.orangeBorder
                        : p.orangeBorder,
                    },
                  ]}
                >
                  <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8 }]}>
                    <View style={[styles.tagChip, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}>
                      <Text style={{ fontSize: 12, fontWeight: '900', color: p.orange }}>
                        السؤال {qIdx + 1} • مقالي ({qMarks} درجات)
                      </Text>
                    </View>
                    {q.conceptTag ? (
                      <Text style={{ fontSize: 12, fontWeight: '700', color: p.muted }}>{q.conceptTag}</Text>
                    ) : null}
                  </View>

                  <Text style={[styles.questionTxt, { color: p.ink }]}>{formatFormulaText(q.question)}</Text>

                  {!examSubmitted && (
                    <>
                      <View style={[{ flexDirection: rowDir, gap: 8, flexWrap: 'wrap' }]}>
                        <TouchableOpacity
                          onPress={() => setActiveExamSymbolQ((curr) => (curr === q.id ? null : q.id))}
                          style={[styles.toolChipBtn, { backgroundColor: p.bg, borderColor: p.border }]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: p.ink }}>∑ رموز ومعادلات</Text>
                        </TouchableOpacity>

                        {Platform.OS === 'web' && (
                          <TouchableOpacity
                            onPress={() =>
                              toggleVoiceDictation(dictKey, (spoken) =>
                                setExamEssayAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: `${prev[q.id] ? `${prev[q.id]} ` : ''}${spoken}`,
                                }))
                              )
                            }
                            style={[
                              styles.toolChipBtn,
                              {
                                backgroundColor: dictatingTarget === dictKey ? p.roseSoft : p.bg,
                                borderColor: dictatingTarget === dictKey ? p.rose : p.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: dictatingTarget === dictKey ? p.rose : p.cyan }}>
                              {dictatingTarget === dictKey ? '🔴 جاري الاستماع...' : '🎤 إملاء صوتي'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <MathSymbolsBar
                        visible={activeExamSymbolQ === q.id}
                        onInsert={(sym) =>
                          setExamEssayAnswers((prev) => ({ ...prev, [q.id]: `${prev[q.id] || ''}${sym}` }))
                        }
                      />
                    </>
                  )}

                  <TextInput
                    value={draft}
                    editable={!examSubmitted}
                    onChangeText={(txt) => setExamEssayAnswers((prev) => ({ ...prev, [q.id]: txt }))}
                    multiline
                    placeholder="اكتب إجابتك المقالية الكاملة هنا..."
                    placeholderTextColor={p.muted}
                    style={[
                      styles.essayInput,
                      {
                        backgroundColor: p.bg,
                        borderColor: p.borderStrong,
                        color: p.ink,
                      },
                    ]}
                  />

                  {examSubmitted && <GradeAnatomyCard grading={grading} palette={p} />}
                </View>
              );
            }

            // MCQ Exam Card
            const picked = q.id in examMcqAnswers ? examMcqAnswers[q.id] : null;
            const isCorrect = examSubmitted && picked === q.correctIndex;

            return (
              <View
                key={q.id}
                style={[
                  styles.sectionCard,
                  {
                    backgroundColor: p.surface,
                    borderColor: examSubmitted ? (isCorrect ? p.emeraldBorder : p.roseBorder) : p.border,
                  },
                ]}
              >
                <View style={[{ flexDirection: rowDir, justifyContent: 'space-between', alignItems: 'center', gap: 8 }]}>
                  <View style={[styles.tagChip, { backgroundColor: p.lavenderSoft, borderColor: p.lavenderBorder }]}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: p.lavender }}>
                      السؤال {qIdx + 1} • اختيار من متعدد ({qMarks} درجة)
                    </Text>
                  </View>
                  {examSubmitted && (
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: isCorrect ? p.emerald : p.rose }}>
                      {isCorrect ? `${qMarks} / ${qMarks} ✓` : `0 / ${qMarks}`}
                    </Text>
                  )}
                </View>

                <Text style={[styles.questionTxt, { color: p.ink }]}>{formatFormulaText(q.question)}</Text>

                <View style={{ gap: 8 }}>
                  {(q.options || []).map((opt, oi) => {
                    const isPicked = picked === oi;
                    const showRight = examSubmitted && oi === q.correctIndex;
                    const showWrong = examSubmitted && isPicked && oi !== q.correctIndex;

                    return (
                      <TouchableOpacity
                        key={oi}
                        activeOpacity={0.85}
                        disabled={examSubmitted}
                        onPress={() => setExamMcqAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                        style={[
                          styles.optCard,
                          {
                            flexDirection: rowDir,
                            backgroundColor: showRight
                              ? p.emeraldSoft
                              : showWrong
                                ? p.roseSoft
                                : isPicked
                                  ? p.lavenderSoft
                                  : p.bg,
                            borderColor: showRight
                              ? p.emerald
                              : showWrong
                                ? p.rose
                                : isPicked
                                  ? '#7C3AED'
                                  : p.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.letterBubble,
                            {
                              backgroundColor: showRight
                                ? p.emerald
                                : showWrong
                                  ? p.rose
                                  : isPicked
                                    ? '#7C3AED'
                                    : p.surface,
                              borderColor: isPicked || showRight || showWrong ? 'transparent' : p.borderStrong,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12.5,
                              fontWeight: '900',
                              color: isPicked || showRight || showWrong ? '#FFFFFF' : p.ink,
                            }}
                          >
                            {LETTERS[oi] || oi + 1}
                          </Text>
                        </View>
                        <Text style={[styles.optTxt, { color: p.ink }]}>{formatFormulaText(opt)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {examSubmitted && q.explanation ? (
                  <View style={[styles.feedbackBanner, { backgroundColor: p.bg, borderColor: p.emeraldBorder }]}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: p.ink, lineHeight: 21 }}>
                      💡 التفسير العلمي: {formatFormulaText(q.explanation)}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}

          {/* Safe Exam Submission Footer (with Unanswered Guard!) */}
          {!examSubmitted && (
            <View style={[styles.sectionCard, { backgroundColor: p.surface, borderColor: p.lavenderBorder }]}>
              {confirmUnanswered && unansweredExamCount > 0 ? (
                <View style={[styles.confirmGuardBox, { backgroundColor: p.orangeSoft, borderColor: p.orangeBorder }]}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: p.orange }}>
                    ⚠ تنبيه قبل التسليم: لديك ({unansweredExamCount}) سؤال بدون إجابة من إجمالي ({effectiveExamQuestions.length}) سؤال.
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: p.ink }}>
                    هل تفضل مراجعة الأسئلة الفارغة أولًا أم تأكيد تسليم الامتحان وتصحيحه الآن؟
                  </Text>
                  <View style={[{ flexDirection: rowDir, gap: 10, flexWrap: 'wrap', marginTop: 6 }]}>
                    <TouchableOpacity
                      onPress={() => setConfirmUnanswered(false)}
                      style={[styles.secondaryNavBtn, { backgroundColor: p.bg, borderColor: p.border }]}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '800', color: p.ink }}>مراجعة الأسئلة المتبقية</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={examSubmitting}
                      onPress={executeExamSubmission}
                      style={[styles.primaryNavBtn, { backgroundColor: '#EA580C' }]}
                    >
                      <Text style={styles.primaryNavBtnTxt}>تأكيد التسليم والتصحيح الآن ✓</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={examSubmitting}
                  onPress={() => {
                    if (unansweredExamCount > 0) {
                      setConfirmUnanswered(true);
                    } else {
                      executeExamSubmission();
                    }
                  }}
                  style={[styles.gradePrimaryBtn, { backgroundColor: '#059669', height: 48 }]}
                >
                  {examSubmitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <AppIcon name="award" size={18} color="#FFFFFF" />
                  )}
                  <Text style={[styles.gradePrimaryBtnTxt, { fontSize: 14.5 }]}>
                    {examSubmitting
                      ? 'جاري تصحيح الاختياري والمقالي وحساب الدرجة الكلية...'
                      : `تسليم الامتحان وتصحيح الاختياري والمقالي (من ${examSummary.totalMarks} درجة)`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Next Part / Final Exam Transition Button after finishing a Part Exam */}
          {examSubmitted && !isFinalStation && activePart && (
            <TouchableOpacity
              onPress={() => {
                const currIdx = camp.parts.findIndex((pt) => pt.id === activePart.id);
                if (currIdx >= 0 && currIdx + 1 < camp.parts.length) {
                  const nextPart = camp.parts[currIdx + 1];
                  setActiveStation(nextPart.id);
                  setActiveLessonIdx(0);
                  setInPartExam(false);
                  resetExamSession(nextPart.partExam);
                } else {
                  setActiveStation('final-exam');
                  setInPartExam(false);
                  resetExamSession(camp.finalTermExam);
                }
              }}
              style={[styles.gradePrimaryBtn, { backgroundColor: '#7C3AED', height: 48 }]}
            >
              <Text style={[styles.gradePrimaryBtnTxt, { fontSize: 14.5 }]}>
                {activePart.partNumber < camp.parts.length
                  ? `🚀 ممتاز! انتقل إلى الجزء ${activePart.partNumber + 1} من المعسكر ←`
                  : '🏆 أكملت الأجزاء الأربعة! ادخل محاكي امتحان آخر الترم الرسمي (24 درجة) ←'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 14,
  },
  campHeroCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
  },
  heroTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  badgeRow: {
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  pillBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillBadgeTxt: {
    fontSize: 12,
    fontWeight: '800',
  },
  campTitle: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 27,
  },
  campSub: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 20,
    marginTop: 2,
  },
  masteryMeterBox: {
    minWidth: 86,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  masteryPctTxt: {
    fontSize: 20,
    fontWeight: '900',
  },
  masteryLblTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepperRow: {
    gap: 8,
    paddingVertical: 2,
  },
  stationBtn: {
    minWidth: 168,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 3,
  },
  stationBtnTitle: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  stationBtnMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
  subNavRow: {
    gap: 8,
    paddingTop: 4,
  },
  subNavChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  subNavTxt: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    lineHeight: 23,
  },
  sectionSub: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  thinkingStepRow: {
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
  },
  stepNumberPill: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  thinkingStepTxt: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 22,
  },
  goldenRuleBar: {
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  goldenRuleTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    lineHeight: 22,
  },
  miniToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  workedBox: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  twinBox: {
    borderRadius: 15,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  tagChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  questionTxt: {
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 24,
  },
  optsGridTwo: {
    gap: 8,
  },
  optCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  letterBubble: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optTxt: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 21,
  },
  workedExplainBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  feedbackBanner: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 4,
  },
  rescueCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 9,
  },
  toolChipBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  essayInput: {
    minHeight: 92,
    borderRadius: 13,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
    textAlignVertical: 'top',
  },
  gradePrimaryBtn: {
    minHeight: 44,
    borderRadius: 13,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  gradePrimaryBtnTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  anatomyWrap: {
    borderRadius: 15,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  anatomyHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  anatomyHeadline: {
    fontSize: 14,
    fontWeight: '900',
  },
  anatomyCoach: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 20,
    marginTop: 2,
  },
  scoreBadgeBox: {
    minWidth: 74,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBadgeNum: {
    fontSize: 17,
    fontWeight: '900',
  },
  scoreBadgeLbl: {
    fontSize: 12,
    fontWeight: '700',
  },
  anatomyBlock: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  anatomyBlockTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    marginBottom: 2,
  },
  anatomyPointTxt: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 21,
  },
  bottomNavCard: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  secondaryNavBtn: {
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  primaryNavBtn: {
    flex: 1,
    minWidth: 220,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryNavBtnTxt: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  trickTagPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  timerPillBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  extraBankBtn: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultHeroBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 13,
  },
  pdfExportBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmGuardBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 6,
  },
});
