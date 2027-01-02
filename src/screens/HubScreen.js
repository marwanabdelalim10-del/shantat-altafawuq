import React, { useState, useEffect, useRef, Suspense } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { getMasteryCampForSubject } from '../data/masteryCampsRegistry';
import AppIcon from '../components/AppIcon';
import TutorMascot3D from '../components/TutorMascot3D';
import { FEATURE_FLAGS } from '../config/featureFlags';
import {
  SYSTEM_CONFIG,
  GOV_LEAGUE,
  getTracksForGrade,
  getWorldMapFor,
  getQuestionsFor,
  ensureSubjectBankLoaded,
} from '../data/curriculum';
import {
  PLACEMENT_QUESTION_COUNT,
  buildPlacementStorageKey,
  buildPlacementQuestions,
} from '../services/placementEngine';
import PlacementBannerCard from '../components/placement/PlacementBannerCard';
import PlacementTestModal from '../components/placement/PlacementTestModal';
import OfficialExamsModal from '../components/hub/OfficialExamsModal';
import StudentPowerPackCard from '../components/hub/StudentPowerPackCard';
import {
  fetchQuestionsFromSupabase,
  fetchSubjectArrowMaps,
  mapSubjectToSupabase,
} from '../services/supabaseContentClient';
import { buildGradedSet } from '../services/questionClassifier';
import {
  HOMEWORK_MIN_QUESTIONS,
  EXAM_MIN_QUESTIONS,
  buildLessonProgressKey,
  buildHomeworkQuestions,
  buildMasteryExamQuestions,
  normalizeQuestionKey,
} from '../services/lessonAssessmentEngine';
import LessonActionSheetModal from '../components/assessment/LessonActionSheetModal';
import LessonAssessmentModal from '../components/assessment/LessonAssessmentModal';
import {
  buildHomeworkBeforePdfHtml,
  buildExamPdfHtml,
  exportBrandedPdf,
} from '../services/pdfExportService';
import {
  buildFlipShiftCards,
  buildFourGatesRounds,
} from '../services/studyGamesEngine';
import { isOwnerUser, fetchFriendsAndLeaders } from '../services/appBackend';
import HubCommunityTab from '../components/hub/HubCommunityTab';
import HubMeTab from '../components/hub/HubMeTab';
import HubRanksTab from '../components/hub/HubRanksTab';
import UpgradePlansBanner from '../components/hub/UpgradePlansBanner';
import SubscriptionPlansModal from '../components/hub/SubscriptionPlansModal';
import { styles } from '../styles/hubScreenStyles';

const StudyArcadeModal = React.lazy(() => import('../components/games/StudyArcadeModal'));

export default function HubScreen({
  theme,
  onToggleTheme,
  user,
  xp,
  coins,
  streak,
  spinsLeft,
  mistakesCount,
  selectedSubject,
  subjectQuestions,
  seasonPercent,
  goldFrame,
  completedNodes = [],
  dailyStats = { questionsToday: 0, lessonsToday: 0, unitExamsToday: 0, claimedIds: [] },
  weeklyStats = { questionsWeek: 0, lessonsWeek: 0, unitExamsWeek: 0, claimedIds: [] },
  studyPlan = null,
  onClaimDailyMission,
  onClaimWeeklyMission,
  onSelectSubject,
  onStartMatch,
  onCreateRoom,
  onJoinRoom,
  onShareApp,
  onOpenAdmin,
  onOpenTeacher,
  onOpenStudyPlan,
  onOpenTutor,
  onCompleteLessonNode,
  onRewardGameXp,
  onOpenFriends,
  onOpenWheel,
  onOpenStory,
  onOpenBoss,
  onOpenMistakes,
  onOpenProfile,
  onOpenStreak,
  onNotify,
  onLogout,
}) {
  const [bottomTab, setBottomTab] = useState('home'); // 'home' | 'learn' | 'community' | 'ranks' | 'me'
  const [showPlansModal, setShowPlansModal] = useState(false);
  const [showOfficialExams, setShowOfficialExams] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current && typeof scrollRef.current.scrollTo === 'function') {
      scrollRef.current.scrollTo({ y: 0, animated: false });
    }
  }, [bottomTab]);
  const [showPlacementModal, setShowPlacementModal] = useState(false);
  const [placementQuestions, setPlacementQuestions] = useState([]);
  const [placementResult, setPlacementResult] = useState(null);
  const [lessonProgressMap, setLessonProgressMap] = useState({});
  const [activeLessonSheet, setActiveLessonSheet] = useState(null);
  const [assessmentSession, setAssessmentSession] = useState({ visible: false, mode: 'homework', lesson: null, questions: [] });
  const [arcadeSession, setArcadeSession] = useState({ visible: false, gameId: 'flipshift', items: [] });
  const [joinCode, setJoinCode] = useState('');
  const [leaderTab, setLeaderTab] = useState('leaders');
  const [missionTab, setMissionTab] = useState('daily'); // 'daily' | 'weekly'
  const [realLeaders, setRealLeaders] = useState([]);
  const [friendsCount, setFriendsCount] = useState(0);
  const [, setBankTick] = useState(0);
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  useEffect(() => {
    let active = true;
    ensureSubjectBankLoaded(user.system, user.grade, selectedSubject).then(() => {
      if (active) setBankTick((t) => t + 1);
    });
    return () => { active = false; };
  }, [user.system, user.grade, selectedSubject]);

  useEffect(() => {
    if (user && !user.isGuest) {
      fetchFriendsAndLeaders({ myUser: user }).then((res) => {
        setRealLeaders(res.gradeLeaders || []);
        setFriendsCount((res.friends || []).length);
      });
    }
  }, [user?.identifier, user?.grade, xp]);

  const sys = SYSTEM_CONFIG[user.system] || SYSTEM_CONFIG.thanawiya;
  const gradeObj = sys.grades.find((g) => g.id === user.grade) || sys.grades[0];
  const tracksList = getTracksForGrade(user.system, gradeObj.id);
  const trackObj = tracksList.find((t) => t.id === user.track) || tracksList[0];

  let coveredCount = 0;
  let totalQuestions = 0;
  trackObj.subjects.forEach((s) => {
    const c = subjectQuestions[s.id] || 0;
    if (c > 0) coveredCount++;
    totalQuestions += c;
  });

  const worldMap = getWorldMapFor(user.system, gradeObj.id, selectedSubject, completedNodes);
  const currentSubjName = trackObj.subjects.find((s) => s.id === selectedSubject)?.name || trackObj.subjects[0].name;
  const placementKey = buildPlacementStorageKey(user?.id || user?.identifier || 'guest', gradeObj.id, selectedSubject);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(placementKey)
      .then((raw) => {
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          setPlacementResult(parsed && typeof parsed.scorePercent === 'number' ? parsed : null);
        } else {
          setPlacementResult(null);
        }
      })
      .catch(() => {
        if (active) setPlacementResult(null);
      });
    return () => {
      active = false;
    };
  }, [placementKey]);

  const handleOpenPlacement = () => {
    const rawPool = getQuestionsFor(user.system, gradeObj.id, selectedSubject, { count: 40 });
    setPlacementQuestions(buildPlacementQuestions(rawPool, worldMap, PLACEMENT_QUESTION_COUNT));
    setShowPlacementModal(true);
  };

  const handleCompletePlacement = (evaluated) => {
    setPlacementResult(evaluated);
    AsyncStorage.setItem(placementKey, JSON.stringify(evaluated)).catch(() => {});
  };

  const lessonProgressKey = buildLessonProgressKey(user?.id || user?.identifier || 'guest', gradeObj.id, selectedSubject);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(lessonProgressKey)
      .then((raw) => {
        if (!active) return;
        const parsed = raw ? JSON.parse(raw) : {};
        setLessonProgressMap(parsed && typeof parsed === 'object' ? parsed : {});
      })
      .catch(() => {
        if (active) setLessonProgressMap({});
      });
    return () => {
      active = false;
    };
  }, [lessonProgressKey]);

  const buildLessonAssessmentPool = (lesson, mode) => {
    const lessonPool = getQuestionsFor(user.system, gradeObj.id, selectedSubject, {
      unitFilter: lesson.unitTitle || null,
      lessonFilter: lesson.lessonTitle || null,
      count: 40,
    });
    const unitPool = getQuestionsFor(user.system, gradeObj.id, selectedSubject, {
      unitFilter: lesson.unitTitle || null,
      count: 40,
    });
    const subjectPool = getQuestionsFor(user.system, gradeObj.id, selectedSubject, { count: 50 });

    if (mode === 'exam') {
      const lessonKey = lesson.id || lesson.lessonTitle || lesson.title;
      const hwKeys = lessonProgressMap[lessonKey]?.hwQuestionKeys || [];
      return buildMasteryExamQuestions({
        lessonQuestions: lessonPool,
        unitQuestions: unitPool,
        subjectQuestions: subjectPool,
        excludeKeys: hwKeys,
        targetCount: EXAM_MIN_QUESTIONS,
      });
    }
    return buildHomeworkQuestions({
      lessonQuestions: lessonPool,
      unitQuestions: unitPool,
      subjectQuestions: subjectPool,
      targetCount: HOMEWORK_MIN_QUESTIONS,
    });
  };

  const resolveLessonSlugFor = async (lesson) => {
    const direct = lesson?.lessonSlug || lesson?.lesson_slug || '';
    if (direct) return direct;
    const subjCode = mapSubjectToSupabase(selectedSubject);
    const mapsRes = await fetchSubjectArrowMaps({ grade: gradeObj.id, subjectCode: subjCode });
    if (!mapsRes?.ok || !Array.isArray(mapsRes.maps) || mapsRes.maps.length === 0) return '';
    const norm = (s) =>
      String(s || '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const target = norm(lesson?.lessonTitle || lesson?.title || '');
    const words = target.split(' ').filter((w) => w.length >= 3);
    let best = null;
    let bestScore = 0;
    for (const m of mapsRes.maps) {
      const mt = norm(m.lesson_title);
      if (target && mt && (mt.includes(target) || target.includes(mt))) return m.lesson_slug;
      const hits = words.filter((w) => mt.includes(w)).length;
      if (hits > bestScore) {
        bestScore = hits;
        best = m;
      }
    }
    return best?.lesson_slug || '';
  };

  const launchLessonAssessment = async (lesson, mode) => {
    if (!lesson) return;
    const targetCount = mode === 'exam' ? EXAM_MIN_QUESTIONS : HOMEWORK_MIN_QUESTIONS;
    try {
      const slug = await resolveLessonSlugFor(lesson);
      if (slug) {
        const liveRes = await fetchQuestionsFromSupabase({
          lessonSlug: slug,
          grade: gradeObj.id,
          subjectCode: mapSubjectToSupabase(selectedSubject),
          questionType: 'mcq',
          limit: Math.max(targetCount + 10, 35),
        });
        if (liveRes?.ok && Array.isArray(liveRes.questions) && liveRes.questions.length >= 5) {
          const graded = buildGradedSet(liveRes.questions, { targetCount });
          setAssessmentSession({ visible: true, mode, lesson: { ...lesson, lessonSlug: slug }, questions: graded });
          return;
        }
      }
    } catch {
      // Fall back gracefully to local bank when offline
    }
    const qs = buildLessonAssessmentPool(lesson, mode);
    setAssessmentSession({ visible: true, mode, lesson, questions: qs });
  };

  const handleDownloadBlankAssessmentPdf = (lesson, mode) => {
    if (!lesson) return;
    const qs = buildLessonAssessmentPool(lesson, mode);
    const lessonTitle = lesson.lessonTitle || lesson.title || currentSubjName;
    const html = mode === 'exam'
      ? buildExamPdfHtml({
          studentName: user?.name || '',
          gradeName: gradeObj.name,
          subjectName: currentSubjName,
          lessonTitle,
          questions: qs,
        })
      : buildHomeworkBeforePdfHtml({
          studentName: user?.name || '',
          gradeName: gradeObj.name,
          subjectName: currentSubjName,
          lessonTitle,
          questions: qs,
        });
    exportBrandedPdf({ html, title: lessonTitle });
  };

  const handleOpenStudyGame = (gameId) => {
    const rawPool = getQuestionsFor(user.system, gradeObj.id, selectedSubject, { count: 30 });
    const items =
      gameId === 'fourgates' || gameId === 'turbolanes'
        ? buildFourGatesRounds(rawPool, 12)
        : buildFlipShiftCards(rawPool, 14);
    setArcadeSession({ visible: true, gameId, items });
  };

  const handleCompleteAssessment = (analysis) => {
    const lesson = assessmentSession.lesson;
    if (!lesson) return;
    const lessonKey = lesson.id || lesson.lessonTitle || lesson.title;
    const prev = lessonProgressMap[lessonKey] || {};
    const nextEntry = { ...prev };
    if (analysis.mode === 'homework') {
      nextEntry.homeworkDone = true;
      nextEntry.homeworkScore = analysis.scorePercent;
      nextEntry.hwQuestionKeys = assessmentSession.questions.map((q) => normalizeQuestionKey(q.question));
    } else if (analysis.mode === 'exam') {
      nextEntry.examScore = Math.max(prev.examScore || 0, analysis.scorePercent);
      if (analysis.passed) {
        nextEntry.examPassed = true;
      }
    }
    const nextMap = { ...lessonProgressMap, [lessonKey]: nextEntry };
    setLessonProgressMap(nextMap);
    AsyncStorage.setItem(lessonProgressKey, JSON.stringify(nextMap)).catch(() => {});

    if (analysis.mode === 'exam' && analysis.passed) {
      if (onCompleteLessonNode && lesson.id) onCompleteLessonNode(lesson.id);
      if (onNotify) onNotify(`مبروك! اجتزت امتحان «${lesson.lessonTitle || lesson.title}» وتم فتح المستوى التالي 🎉`, 'ok');
    }
  };

  const dailyMissions = [
    {
      id: 'daily_q5',
      title: 'حلّ 5 أسئلة من دروس النهاردة',
      desc: 'تدرّب على أسئلة صفّك الموثّقة بدون تكرار',
      current: Math.min(5, dailyStats.questionsToday || 0),
      target: 5,
      rewardXp: 100,
      rewardCoins: 30,
      icon: 'zap',
      onGo: () => {
        const nxt = worldMap.nextTargetNode;
        if (nxt) {
          onStartMatch({
            nodeId: nxt.id,
            unitFilter: nxt.unitTitle,
            lessonFilter: nxt.lessonTitle || null,
            isUnitExam: Boolean(nxt.isUnitExam),
            stageTitle: nxt.title,
          });
        } else {
          onStartMatch();
        }
      },
    },
    {
      id: 'daily_lesson1',
      title: 'أكمل درسًا واحدًا من مسار المادة',
      desc: worldMap.nextTargetNode ? `الدرس القادم: ${worldMap.nextTargetNode.title}` : 'ابدأ أول درس في مادتك',
      current: Math.min(1, dailyStats.lessonsToday || 0),
      target: 1,
      rewardXp: 150,
      rewardCoins: 40,
      icon: 'compass',
      onGo: () => setBottomTab('learn'),
    },
    {
      id: 'daily_unit1',
      title: 'اجتز امتحان شامل على وحدة دراسية',
      desc: 'أكمل دروس الوحدة وافتح الامتحان الشامل لها',
      current: Math.min(1, dailyStats.unitExamsToday || 0),
      target: 1,
      rewardXp: 250,
      rewardCoins: 60,
      icon: 'award',
      onGo: () => setBottomTab('learn'),
    },
  ];

  const weeklyMissions = [
    {
      id: 'weekly_q30',
      title: 'حلّ 30 سؤالاً خلال هذا الأسبوع',
      desc: 'مراجعة أسبوعية شاملة على كل مواد صفّك',
      current: Math.min(30, weeklyStats.questionsWeek || 0),
      target: 30,
      rewardXp: 400,
      rewardCoins: 100,
      icon: 'zap',
      onGo: () => onStartMatch(),
    },
    {
      id: 'weekly_l3',
      title: 'أكمل 3 دروس هذا الأسبوع',
      desc: 'تقدّم أسبوعي منتظم نحو الدرجة النهائية',
      current: Math.min(3, weeklyStats.lessonsWeek || 0),
      target: 3,
      rewardXp: 500,
      rewardCoins: 120,
      icon: 'compass',
      onGo: () => setBottomTab('learn'),
    },
    {
      id: 'weekly_u2',
      title: 'اجتز امتحانين شاملين على الوحدات',
      desc: 'اختبر إتقانك الكامل لوحدات الأسبوع',
      current: Math.min(2, weeklyStats.unitExamsWeek || 0),
      target: 2,
      rewardXp: 700,
      rewardCoins: 150,
      icon: 'trophy',
      onGo: () => setBottomTab('learn'),
    },
  ];

  const govList = GOV_LEAGUE.map((g) => ({
    ...g,
    xp: g.name === user.gov ? g.xp + xp : g.xp,
  })).sort((a, b) => b.xp - a.xp);

  const handleJoinCode = () => {
    if (!joinCode.trim()) {
      if (onNotify) onNotify('اكتب كود الغرفة الخاصة (4 أرقام مثل: 4821) ثم اضغط دخول.', 'err');
      else Alert.alert('تنبيه', 'اكتب كود الغرفة الخاصة (4 أرقام مثل: 4821) ثم اضغط دخول.');
      return;
    }
    onJoinRoom(joinCode);
  };

  const isLight = theme.mode === 'light';
  const cardWebShadow =
    Platform.OS === 'web'
      ? {
          boxShadow: isLight
            ? '0 10px 30px rgba(45, 27, 105, 0.055), 0 1px 2px rgba(45, 27, 105, 0.03)'
            : '0 18px 44px rgba(0, 0, 0, 0.45)',
        }
      : null;
  const heroWebBg =
    Platform.OS === 'web'
      ? {
          backgroundImage: isLight
            ? 'linear-gradient(248deg, #F5EEFF 0%, #E4E7FF 52%, #C9F3FA 100%)'
            : 'linear-gradient(248deg, #1E1342 0%, #261A59 55%, #14324E 100%)',
          boxShadow: isLight
            ? '0 16px 40px rgba(109, 40, 217, 0.11), inset 0 1px 0 rgba(255,255,255,0.75)'
            : '0 20px 46px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(167,139,250,0.18)',
        }
      : null;

  const primaryRegion = (worldMap?.regions && worldMap.regions[0]) || null;
  const previewLessons = (primaryRegion?.lessons || []).slice(0, 4);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg },
        Platform.OS === 'web'
          ? {
              backgroundImage: isLight
                ? 'radial-gradient(circle at 86% 6%, rgba(139, 92, 246, 0.09), transparent 34%), radial-gradient(circle at 10% 18%, rgba(6, 182, 212, 0.08), transparent 32%)'
                : 'radial-gradient(circle at 84% 10%, rgba(124, 58, 237, 0.18), transparent 38%), radial-gradient(circle at 12% 85%, rgba(6, 182, 212, 0.13), transparent 42%)',
            }
          : null,
      ]}
    >
      {/* Slim Unified Sticky Top Bar (Zero Multi-Row Clutter!) */}
      <View
        style={[
          styles.topBarWrap,
          {
            backgroundColor: isLight ? 'rgba(255,255,255,0.88)' : 'rgba(18,15,36,0.88)',
            borderBottomColor: theme.border,
          },
          Platform.OS === 'web' ? { backdropFilter: 'blur(16px)' } : null,
        ]}
      >
        <View style={styles.topBarInner}>
          {/* Left: Compact Stats + Admin/Teacher + Theme + Logout */}
          <View style={styles.topBarLeft}>
            <TouchableOpacity
              style={[styles.iconPill, { backgroundColor: theme.roseSoft, borderColor: theme.border }]}
              onPress={onLogout}
              accessibilityLabel="تسجيل الخروج"
            >
              <AppIcon name="logout" size={15} color={theme.rose} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.iconPill, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              onPress={onToggleTheme}
              accessibilityLabel="تبديل المظهر"
            >
              <AppIcon name={isLight ? 'moon' : 'sun'} size={15} color={theme.text} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.topStatChip, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              onPress={onOpenStreak}
            >
              <Text style={[styles.topStatVal, { color: theme.text }]}>{streak?.currentStreak ?? 0}</Text>
              <AppIcon name="flame" size={14} color={theme.brandAccent || theme.primary} />
            </TouchableOpacity>

            <View style={[styles.topStatChip, { backgroundColor: theme.tealSoft || theme.cardSoft, borderColor: theme.tealBorder || theme.border }]}>
              <Text style={[styles.topStatVal, { color: theme.teal || theme.primary }]}>
                {xp.toLocaleString('en-US')} XP
              </Text>
            </View>

            {FEATURE_FLAGS.ENABLE_SUBSCRIPTION_PLANS && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="باقات الاشتراك والترقية"
                style={[
                  styles.topStatChip,
                  {
                    backgroundColor: theme.brand || '#6D28D9',
                    borderColor: theme.brand || '#6D28D9',
                  },
                ]}
                onPress={() => setShowPlansModal(true)}
              >
                <Text style={[styles.topStatVal, { color: '#FFFFFF' }]}>الباقات</Text>
                <AppIcon name="crown" size={13} color="#FFFFFF" />
              </TouchableOpacity>
            )}

            {isWide && (
              <View style={[styles.topStatChip, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                <Text style={[styles.topStatVal, { color: theme.text }]}>{coins}</Text>
                <AppIcon name="coin" size={14} color={theme.goldAccent || theme.primary} />
              </View>
            )}

            {isWide && ((FEATURE_FLAGS.ENABLE_TEACHER_FLOW && user.role === 'teacher') || isOwnerUser(user)) && (
              <TouchableOpacity
                style={[styles.topStatChip, { backgroundColor: theme.amberSoft, borderColor: theme.amber }]}
                onPress={onOpenTeacher}
              >
                <Text style={[styles.topStatVal, { color: theme.amber }]}>المعلم</Text>
                <AppIcon name="teacher" size={13} color={theme.amber} />
              </TouchableOpacity>
            )}
            {isWide && isOwnerUser(user) && (
              <TouchableOpacity
                style={[styles.topStatChip, { backgroundColor: '#082922', borderColor: 'rgba(52,211,153,0.45)' }]}
                onPress={onOpenAdmin}
              >
                <Text style={[styles.topStatVal, { color: '#6EE7B7' }]}>الإدارة</Text>
                <AppIcon name="barChart" size={13} color="#6EE7B7" />
              </TouchableOpacity>
            )}
          </View>

          {/* Center: Clean 4-Tab Pill Switcher with Highlighted Center "المعلّم الذكي" */}
          {isWide && (
            <View style={[styles.topNavPill, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              {(FEATURE_FLAGS.ENABLE_LEGACY_EXTRAS
                ? [
                    { key: 'home', label: 'الرئيسية', icon: 'home' },
                    { key: 'learn', label: 'تعلّم', icon: 'compass' },
                    { key: 'online', label: 'المعلّم الذكي', icon: 'teacher', special: true },
                    { key: 'community', label: 'المجتمع', icon: 'share' },
                    { key: 'ranks', label: 'الترتيب', icon: 'trophy' },
                    { key: 'me', label: 'أنا', icon: 'student' },
                  ]
                : [
                    { key: 'home', label: 'مذاكرتي', icon: 'home' },
                    { key: 'online', label: 'ريان AI', icon: 'teacher', special: true },
                    { key: 'ranks', label: 'التحدّي والترتيب', icon: 'trophy' },
                    { key: 'me', label: 'حسابي', icon: 'student' },
                  ]
              ).map((t) => {
                const active = bottomTab === t.key || (t.key === 'home' && bottomTab === 'learn' && !FEATURE_FLAGS.ENABLE_LEGACY_EXTRAS);
                if (t.special) {
                  return (
                    <TouchableOpacity
                      key={t.key}
                      style={[
                        styles.topNavOnlineBtn,
                        { backgroundColor: theme.brand },
                        Platform.OS === 'web'
                          ? {
                              backgroundImage: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 55%, #0891B2 100%)',
                              boxShadow: '0 4px 16px rgba(124, 58, 237, 0.38)',
                            }
                          : null,
                      ]}
                      onPress={() => {
                        if (['3sec', '3bac'].includes(String(user?.grade || '').toLowerCase())) {
                          const msg = '🚀 أبطال تالتة ثانوي.. محتوى وشرح ريان في الطريق وسيتم توفيره في أقرب وقت ممكن! جرّب بنك الأسئلة والألعاب دلوقتي 💪';
                          if (onNotify) onNotify(msg, 'ok');
                          else Alert.alert('قريبًا لتالتة ثانوي 🚀', msg);
                          return;
                        }
                        if (onOpenTutor) onOpenTutor();
                        else setBottomTab('learn');
                      }}
                    >
                      <AppIcon name="teacher" size={14} color="#FFFFFF" />
                      <Text style={[styles.topNavText, { color: '#FFFFFF' }]}>{t.label}</Text>
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[
                      styles.topNavBtn,
                      active && { backgroundColor: theme.tealSolid || theme.brand },
                    ]}
                    onPress={() => setBottomTab(t.key)}
                  >
                    <AppIcon name={t.icon} size={13} color={active ? '#FFFFFF' : theme.muted} />
                    <Text style={[styles.topNavText, { color: active ? '#FFFFFF' : theme.muted }]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Right: Unified Brand Logo + Greeting */}
          <View style={styles.headerBrand}>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.appTitle, { color: theme.text }]}>شنطة التفوق</Text>
              <Text style={[styles.welcomeSub, { color: theme.muted }]}>
                مرحباً، {user.name.split(' ')[0]}
              </Text>
            </View>
            <Image
              source={require('../../assets/icon.png')}
              style={[styles.greenCircle, goldFrame && styles.goldRing]}
              resizeMode="cover"
            />
          </View>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {user.isGuest && (
          <TouchableOpacity
            style={[
              styles.card,
              cardWebShadow,
              {
                backgroundColor: theme.tealSoft || theme.primarySoft,
                borderColor: theme.tealBorder || theme.primaryBright,
                borderWidth: 1.5,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 12,
              },
            ]}
            onPress={onLogout}
          >
            <View style={[styles.startBadge, { backgroundColor: theme.tealSolid || theme.primaryBright, paddingVertical: 6 }]}>
              <Text style={styles.startBadgeText}>تسجيل الدخول</Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end', marginLeft: 10 }}>
              <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>وضع التصفح كزائر</Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.teal || theme.primary, textAlign: 'right' }}>
                تصفّح مجاني للمعاينة فقط — سجّل دخولك لفتح ريان AI والدروس والأسئلة والغرف
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {bottomTab === 'home' && (
          <>
            {FEATURE_FLAGS.ENABLE_SUBSCRIPTION_PLANS && (
              <UpgradePlansBanner
                theme={theme}
                user={user}
                onOpenPlans={() => setShowPlansModal(true)}
              />
            )}
            {/* 1. Serene Sage-Mint Hero Banner with Seamless Pixar 3D Mascot */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.heroBg || theme.card,
                  borderColor: theme.heroBorder || theme.border,
                  padding: isWide ? 28 : 20,
                },
                heroWebBg,
              ]}
            >
              <View style={[styles.heroTopRow, { flexDirection: width < 600 ? 'column' : 'row', alignItems: 'center', gap: isWide ? 28 : 14 }]}>
                {/* MASCOT_PLACEHOLDER: restored original 60 FPS animated 3D Canvas Mascot */}
                <View style={styles.heroMascotWrap}>
                  <View
                    style={[
                      styles.heroMascotHalo,
                      { backgroundColor: isLight ? 'rgba(255,255,255,0.45)' : 'rgba(139,92,246,0.22)' },
                      Platform.OS === 'web' ? { filter: 'blur(26px)' } : null,
                    ]}
                  />
                  {Platform.OS === 'web' ? (
                    <TutorMascot3D
                      state="idle"
                      subjectId={selectedSubject}
                      size={isWide ? 168 : 108}
                    />
                  ) : (
                    <Image
                      source={require('../../assets/icon.png')}
                      accessibilityLabel="شخصية معلّم شنطة التفوق 3D"
                      style={{ width: isWide ? 140 : 92, height: isWide ? 140 : 92, borderRadius: 28, zIndex: 2 }}
                      resizeMode="cover"
                    />
                  )}
                </View>
                <View style={{ flex: 1, width: width < 600 ? '100%' : undefined, minWidth: 0, alignItems: width < 600 ? 'center' : 'flex-end', gap: 8 }}>
                  <View
                    style={[
                      styles.bluePill,
                      {
                        backgroundColor: isLight ? 'rgba(255,255,255,0.78)' : 'rgba(20,184,166,0.18)',
                        borderWidth: 1,
                        borderColor: theme.tealBorder || theme.border,
                        marginBottom: 2,
                      },
                    ]}
                  >
                    <Text style={[styles.bluePillText, { color: theme.teal || theme.text }]}>
                      {gradeObj.name} • {trackObj.name}
                    </Text>
                  </View>
                  <Text style={[styles.heroTitle, { color: theme.text, fontSize: isWide ? 30 : 21, lineHeight: isWide ? 42 : 30 }]}>
                    رحلتك للتفوق تبدأ بهدوء وثقة
                  </Text>
                  <Text style={[styles.heroSub, { color: isLight ? '#243B42' : '#CBD5E1', fontSize: 14, lineHeight: 24 }]}>
                    {(user?.grade === '3sec' || user?.grade === '3bac')
                      ? `مادتك الحالية: ${currentSubjName} — نجهّز لك الآن أقوى محتوى ومعسكرات مراجعة، وحتى الإطلاق تدرّب عبر الألعاب التعليمية وتحدّي الـ 5 دقايق.`
                      : `مادتك الحالية: ${currentSubjName} — معسكرات المراجعة النهائية الشاملة للترم الأول مفتوحة الآن بصوت ريان المصري.`}
                  </Text>

                  <View style={[styles.heroBtnsRow, { flexDirection: isWide ? 'row-reverse' : 'column' }]}>
                    {(() => {
                      const isGrade12 = ['3sec', '3bac'].includes(String(user?.grade || '').toLowerCase());
                      const reviewOnlyCamp =
                        ['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase()) &&
                        getMasteryCampForSubject(user?.grade, selectedSubject);
                      if (isGrade12 && !FEATURE_FLAGS.ENABLE_GRADE12_QUESTION_BANK) {
                        return (
                          <>
                            <TouchableOpacity
                              style={[
                                styles.heroMainCta,
                                { backgroundColor: '#EA580C' },
                                Platform.OS === 'web' ? { boxShadow: '0 6px 18px rgba(234, 88, 12, 0.28)' } : null,
                              ]}
                              onPress={() => setBottomTab('ranks')}
                            >
                              <AppIcon name="zap" size={16} color="#FFFFFF" />
                              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                                🎮 الألعاب التعليمية
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.heroAltCta,
                                { backgroundColor: '#059669', borderColor: '#34D399' },
                              ]}
                              onPress={() => onStartMatch({ isDailyChallenge: true })}
                            >
                              <AppIcon name="trophy" size={16} color="#FFFFFF" />
                              <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' }}>
                                ⚡ تحدّي الـ 5 دقايق
                              </Text>
                            </TouchableOpacity>
                          </>
                        );
                      }
                      return (
                        <>
                          <TouchableOpacity
                            style={[
                              styles.heroMainCta,
                              { backgroundColor: theme.brand },
                              Platform.OS === 'web' ? { boxShadow: '0 6px 18px rgba(109, 40, 217, 0.28)' } : null,
                            ]}
                            onPress={() => {
                              if (reviewOnlyCamp && onOpenTutor) {
                                onOpenTutor({
                                  openReviewCamp: true,
                                  lessonTitle: `معسكر مراجعة ${currentSubjName}`,
                                  title: `معسكر مراجعة ${currentSubjName}`,
                                });
                                return;
                              }
                              const nextLesson = (worldMap?.regions || [])
                                .flatMap((r) => r.lessons || [])
                                .find((l) => l.status === 'current' || l.status === 'unlocked');
                              if (nextLesson) {
                                onStartMatch({
                                  nodeId: nextLesson.id,
                                  unitFilter: nextLesson.unitTitle,
                                  lessonFilter: nextLesson.lessonTitle,
                                  isUnitExam: false,
                                  stageTitle: nextLesson.title,
                                });
                              } else {
                                onStartMatch();
                              }
                            }}
                          >
                            <AppIcon name="arrowLeft" size={16} color="#FFFFFF" />
                            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                              {reviewOnlyCamp
                                ? `ابدأ معسكر المراجعة (${currentSubjName})`
                                : `كمّل من حيث وقفت (${currentSubjName})`}
                            </Text>
                          </TouchableOpacity>

                          {reviewOnlyCamp ? (
                            <TouchableOpacity
                              style={[
                                styles.heroAltCta,
                                {
                                  backgroundColor: '#1E1145',
                                  borderColor: '#A78BFA',
                                },
                              ]}
                              onPress={() => setBottomTab('learn')}
                            >
                              <AppIcon name="calendar" size={16} color="#34D399" />
                              <Text style={{ color: '#F5F3FF', fontSize: 13.5, fontWeight: '800' }}>
                                خطة المراجعة النهائية
                              </Text>
                            </TouchableOpacity>
                          ) : (
                            <>
                              {onOpenTutor && getMasteryCampForSubject(user?.grade, selectedSubject) ? (
                                <TouchableOpacity
                                  style={[
                                    styles.heroAltCta,
                                    {
                                      backgroundColor: '#1E1145',
                                      borderColor: '#A78BFA',
                                    },
                                  ]}
                                  onPress={() => onOpenTutor({ openReviewCamp: true, lessonTitle: `معسكر مراجعة ${currentSubjName}`, title: `معسكر مراجعة ${currentSubjName}` })}
                                >
                                  <AppIcon name="trophy" size={16} color="#34D399" />
                                  <Text style={{ color: '#F5F3FF', fontSize: 13.5, fontWeight: '800' }}>
                                    معسكر المراجعة الشامل
                                  </Text>
                                </TouchableOpacity>
                              ) : null}
                              {onOpenTutor && FEATURE_FLAGS.ENABLE_REGULAR_LESSONS_TUTOR ? (
                                <TouchableOpacity
                                  style={[
                                    styles.heroAltCta,
                                    {
                                      backgroundColor: theme.chalkboardBg || '#141736',
                                      borderColor: theme.chalkboardBorder || 'rgba(167,139,250,0.45)',
                                    },
                                  ]}
                                  onPress={() => onOpenTutor()}
                                >
                                  <AppIcon name="teacher" size={16} color="#C4B5FD" />
                                  <Text style={{ color: '#F5F3FF', fontSize: 13.5, fontWeight: '700' }}>
                                    ريان AI • شرح تفاعلي
                                  </Text>
                                </TouchableOpacity>
                              ) : null}
                            </>
                          )}
                        </>
                      );
                    })()}
                  </View>
                </View>
              </View>
            </View>

            {/* 2. Balanced 2-Column Bento Workspace (8 cols Main + 4 cols Utility Sidebar) */}
            <View style={[styles.bentoLayout, { flexDirection: isWide ? 'row-reverse' : 'column' }]}>
              {/* RIGHT MAIN COLUMN (Subjects + Missions) */}
              <View style={[styles.bentoMain, isWide && { flex: 8 }]}>
                {/* Serene Connected Term-1 Study Path (Subject Pills + Live Lesson Timeline!) */}
                <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, padding: isWide ? 24 : 18, gap: 16 }]}>
                  {/* Subject Pill Bar */}
                  <View style={styles.pathTopRow}>
                    {(['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase()) ||
                      FEATURE_FLAGS.ENABLE_GRADE12_QUESTION_BANK) ? (
                      <TouchableOpacity
                        style={[styles.linkPill, { backgroundColor: theme.tealSoft || theme.cardSoft }]}
                        onPress={() => setBottomTab('learn')}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: theme.teal || theme.primary }}>
                          {['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase()) ? 'خطة المراجعة ‹' : 'كل الوحدات ‹'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.subjPillsRow}
                    >
                      {trackObj.subjects.map((subj) => {
                        const isActive = selectedSubject === subj.id;
                        return (
                          <TouchableOpacity
                            key={subj.id}
                            style={[
                              styles.homeSubjPill,
                              {
                                backgroundColor: isActive ? (theme.tealSolid || theme.brand) : theme.cardSoft,
                                borderColor: isActive ? (theme.tealSolid || theme.brand) : theme.border,
                              },
                            ]}
                            onPress={() => onSelectSubject(subj.id)}
                          >
                            <Text style={[styles.homeSubjPillTxt, { color: isActive ? '#FFFFFF' : theme.text }]}>
                              {subj.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* 1st/2nd Sec & Bac: Clean Review-Only Dashboard when a Mastery Camp exists for this subject */}
                  {['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase()) &&
                  getMasteryCampForSubject(user?.grade, selectedSubject) ? (() => {
                    const camp = getMasteryCampForSubject(user?.grade, selectedSubject);
                    const totalLessonsInCamp = (camp.parts || []).reduce(
                      (acc, pt) => acc + (pt.lessons?.length || 0),
                      0
                    );
                    return (
                      <View style={[styles.pathDivider, { borderTopColor: theme.border, gap: 14 }]}>
                        <View style={styles.sectionHead}>
                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#34D399' }}>
                            {camp.parts.length} أجزاء + امتحان شامل (24 درجة)
                          </Text>
                          <Text style={[styles.sectionTitle, { color: theme.text }]}>
                            مراجعة {camp.subjectName} الشاملة — الترم الأول 2027
                          </Text>
                        </View>

                        <Text style={{ fontSize: 13, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 21 }}>
                          تشمل المراجعة {camp.parts.length} أجزاء متدرجة تغطي {totalLessonsInCamp} محاور رئيسية + ~20 سؤالًا امتحانيًا قويًا ومقاليًا لكل جزء + امتحان آخر الترم المطابق للمواصفات (يمكنك تخطي الشرح لكن يجب إتمام أسئلة كل جزء لفتح الجزء التالي).
                        </Text>

                        {/* Parts & Lessons Outline */}
                        <View style={{ gap: 10 }}>
                          {camp.parts.map((pt, pIdx) => {
                            const pNum = pt.partNumber ?? pt.number ?? pIdx + 1;
                            return (
                              <TouchableOpacity
                                key={pt.id}
                                activeOpacity={0.86}
                                onPress={() =>
                                  onOpenTutor &&
                                  onOpenTutor({
                                    openReviewCamp: true,
                                    lessonTitle: `معسكر مراجعة ${camp.subjectName}`,
                                    title: `معسكر مراجعة ${camp.subjectName}`,
                                  })
                                }
                                style={{
                                  borderRadius: 14,
                                  borderWidth: 1.2,
                                  borderColor: pIdx === 0 ? (theme.tealBorder || '#7C3AED') : theme.border,
                                  backgroundColor: pIdx === 0 ? (theme.tealSoft || theme.primarySoft) : theme.cardSoft,
                                  paddingVertical: 13,
                                  paddingHorizontal: 15,
                                  gap: 6,
                                  overflow: 'hidden',
                                }}
                              >
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: pIdx === 0 ? '#10B981' : theme.muted, flexShrink: 0 }}>
                                    {pIdx === 0 ? '🔓 متاح للبدء الآن' : `🔒 يفتح بعد أسئلة الجزء ${pNum - 1}`}
                                  </Text>
                                  <Text style={{ fontSize: 14.5, fontWeight: '900', color: theme.text, textAlign: 'right', flex: 1, minWidth: 180, flexShrink: 1 }}>
                                    الجزء {pNum}: {pt.shortTitle}
                                  </Text>
                                </View>
                                <View style={{ gap: 4 }}>
                                  {(pt.lessons || []).map((les, lIdx) => (
                                    <Text
                                      key={les.id || lIdx}
                                      style={{ fontSize: 12.5, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 20, flexShrink: 1 }}
                                    >
                                      • {les.title}
                                    </Text>
                                  ))}
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        {/* Primary Launch CTA */}
                        {onOpenTutor ? (
                          <TouchableOpacity
                            activeOpacity={0.9}
                            onPress={() =>
                              onOpenTutor({
                                openReviewCamp: true,
                                lessonTitle: `معسكر مراجعة ${camp.subjectName}`,
                                title: `معسكر مراجعة ${camp.subjectName}`,
                              })
                            }
                            style={{
                              backgroundColor: '#7C3AED',
                              borderRadius: 14,
                              paddingVertical: 14,
                              paddingHorizontal: 18,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' }}>
                              🚀 ابدأ مراجعة {camp.subjectName} الآن (السبورة الحية + أسئلة الامتحان) ←
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    );
                  })() : ['3sec', '3bac'].includes(String(user?.grade || '').toLowerCase()) ? (
                    /* 3rd Secondary & 3rd Baccalaureate: Engaging Coming Soon Card + Games & Questions Only */
                    <View
                      style={[
                        styles.pathDivider,
                        {
                          borderTopColor: theme.border,
                          gap: 14,
                        },
                      ]}
                    >
                      <View
                        style={{
                          borderRadius: 16,
                          borderWidth: 1.5,
                          borderColor: '#A78BFA',
                          backgroundColor: theme.mode === 'dark' ? '#1E1145' : '#F5F3FF',
                          padding: 18,
                          gap: 10,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 16.5,
                            fontWeight: '900',
                            color: theme.mode === 'dark' ? '#F5F3FF' : '#4C1D95',
                            textAlign: 'right',
                            lineHeight: 25,
                          }}
                        >
                          🚀 {user?.grade === '3bac' ? 'أبطال البكالوريا (السنة الثالثة).. المفاجأة الكبيرة في الطريق!' : 'أبطال تالتة ثانوي.. المفاجأة الكبيرة في الطريق!'}
                        </Text>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '700',
                            color: theme.mode === 'dark' ? '#DDD6FE' : '#3B0764',
                            textAlign: 'right',
                            lineHeight: 23,
                          }}
                        >
                          بنحضّرلكم دلوقتي أقوى محتوى ومعسكرات مراجعة تليق بسنتكم المصيرية — سيتم توفير المحتوى بالكامل في أقرب وقت ممكن.
                        </Text>
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '700',
                            color: theme.mode === 'dark' ? '#FDE68A' : '#92400E',
                            textAlign: 'right',
                            lineHeight: 20,
                          }}
                        >
                          نطاق الإطلاق الحالي: المعسكرات الكاملة متاحة حاليًا للصف الأول والثاني الثانوي. الصف الثالث الثانوي/البكالوريا قيد التجهيز (يمكنك التدرب الآن عبر الألعاب التعليمية وتحدّي الـ 5 دقايق).
                        </Text>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '700',
                            color: theme.mode === 'dark' ? '#A7F3D0' : '#065F46',
                            textAlign: 'right',
                            lineHeight: 23,
                          }}
                        >
                          لحد ما ينزل، ما توقّفش تسخين! 💪 ادخل دلوقتي على الألعاب التعليمية وتحدّى نفسك في تحدّي الـ 5 دقايق عشان تكون جاهز من أول لحظة!
                        </Text>

                        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                          {FEATURE_FLAGS.ENABLE_GRADE12_QUESTION_BANK ? (
                            <TouchableOpacity
                              activeOpacity={0.88}
                              onPress={() =>
                                onStartMatch({
                                  unitFilter: null,
                                  lessonFilter: null,
                                  isUnitExam: false,
                                  stageTitle: `بنك أسئلة ${currentSubjName}`,
                                })
                              }
                              style={{
                                flex: 1,
                                minWidth: 160,
                                backgroundColor: '#7C3AED',
                                borderRadius: 12,
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                                🎯 جرّب بنك الأسئلة ({currentSubjName})
                              </Text>
                            </TouchableOpacity>
                          ) : null}

                          <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={() => onStartMatch({ isDailyChallenge: true })}
                            style={{
                              flex: 1,
                              minWidth: 150,
                              backgroundColor: '#059669',
                              borderRadius: 12,
                              paddingVertical: 12,
                              paddingHorizontal: 14,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                              ⚡ تحدّي الـ 5 دقايق
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={() => setBottomTab('ranks')}
                            style={{
                              flex: 1,
                              minWidth: 150,
                              backgroundColor: '#EA580C',
                              borderRadius: 12,
                              paddingVertical: 12,
                              paddingHorizontal: 14,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                              🎮 الألعاب التعليمية
                            </Text>
                          </TouchableOpacity>

                          {FEATURE_FLAGS.ENABLE_OFFICIAL_EXAMS ? (
                            <TouchableOpacity
                              activeOpacity={0.88}
                              onPress={() => setShowOfficialExams(true)}
                              style={{
                                flex: 1,
                                minWidth: 180,
                                backgroundColor: '#4F46E5',
                                borderRadius: 12,
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                                📄 41 امتحانًا رسميًا (2026–2027)
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    </View>
                  ) : (
                  /* Unit Heading + Progress (3sec / 2sec / 2bac / 3bac standard curriculum path) */
                  <View style={[styles.pathDivider, { borderTopColor: theme.border }]}>
                    <View style={styles.sectionHead}>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.teal || theme.primary }}>
                        {worldMap.progressPercent}% مكتمل
                      </Text>
                      <Text style={[styles.sectionTitle, { color: theme.text }]}>
                        الفصل الدراسي الأول — {primaryRegion?.unitTitle || currentSubjName}
                      </Text>
                    </View>

                    {/* Connected Vertical Lesson Timeline */}
                    <View style={styles.timelineWrap}>
                      {previewLessons.map((lesson, idx) => {
                        const isDone = lesson.status === 'done';
                        const isCurrent = lesson.status === 'current' || (!previewLessons.some((l) => l.status === 'current') && idx === 0);
                        return (
                          <TouchableOpacity
                            key={lesson.id}
                            style={styles.tlRow}
                            onPress={() =>
                              onStartMatch({
                                nodeId: lesson.id,
                                unitFilter: lesson.unitTitle,
                                lessonFilter: lesson.lessonTitle,
                                isUnitExam: false,
                                stageTitle: lesson.fullTitle || lesson.title,
                              })
                            }
                          >
                            {/* Lesson Card Body */}
                            <View
                              style={[
                                styles.tlCard,
                                isCurrent
                                  ? {
                                      backgroundColor: theme.tealSoft || theme.primarySoft,
                                      borderColor: theme.tealBorder || theme.primaryBright,
                                      borderWidth: 1.5,
                                      paddingVertical: 14,
                                    }
                                  : {
                                      backgroundColor: 'transparent',
                                      borderColor: 'transparent',
                                    },
                              ]}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                {isCurrent ? (
                                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.teal || theme.primary }}>
                                    تابع الدرس ‹
                                  </Text>
                                ) : (
                                  <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted }}>
                                    {isDone ? 'مكتمل' : 'متاح الآن'}
                                  </Text>
                                )}
                              </View>
                              <View style={{ flex: 1, alignItems: 'flex-end', marginLeft: 10 }}>
                                <Text
                                  style={{
                                    fontSize: isCurrent ? 15 : 14,
                                    fontWeight: isCurrent ? '800' : '700',
                                    color: theme.text,
                                    textAlign: 'right',
                                  }}
                                >
                                  {lesson.title}
                                </Text>
                                {isCurrent && (
                                  <Text style={{ fontSize: 12, fontWeight: '500', color: theme.muted, textAlign: 'right', marginTop: 2 }}>
                                    شرح 5 فقرات بالـ AI + سبورة رموز تفاعلية + تدريبات فورية
                                  </Text>
                                )}
                              </View>
                            </View>

                            {/* Right Vertical Rail & Node Circle */}
                            <View style={styles.tlRailCol}>
                              {idx > 0 && <View style={[styles.tlRailTop, { backgroundColor: theme.tealBorder || theme.border }]} />}
                              <View
                                style={[
                                  styles.tlNodeCircle,
                                  isDone || isCurrent
                                    ? { backgroundColor: theme.tealSolid || theme.brand }
                                    : { backgroundColor: theme.cardSoft, borderWidth: 1.5, borderColor: theme.border },
                                ]}
                              >
                                {isDone ? (
                                  <AppIcon name="check" size={12} color="#FFFFFF" />
                                ) : isCurrent ? (
                                  <AppIcon name="play" size={10} color="#FFFFFF" />
                                ) : (
                                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted }}>{idx + 1}</Text>
                                )}
                              </View>
                              {idx < previewLessons.length - 1 && (
                                <View style={[styles.tlRailBottom, { backgroundColor: theme.tealBorder || theme.border }]} />
                              )}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {/* Bottom Unit Exam Pill + AI Study Shortcut */}
                    <View style={[styles.pathFooter, { borderTopColor: theme.border }]}>
                      <TouchableOpacity
                        style={[styles.unitExamPill, { backgroundColor: theme.goldSoft, borderColor: theme.goldAccent }]}
                        onPress={() =>
                          onStartMatch({
                            unitFilter: primaryRegion?.unitTitle || null,
                            isUnitExam: true,
                            stageTitle: `امتحان الوحدة — ${currentSubjName}`,
                          })
                        }
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.amber }}>
                          امتحان الوحدة (20 سؤال بالشرح)
                        </Text>
                        <AppIcon name="trophy" size={15} color={theme.amber} />
                      </TouchableOpacity>

                      {onOpenTutor ? (
                        <TouchableOpacity
                          style={[styles.linkPill, { backgroundColor: theme.tealSoft, paddingHorizontal: 14, paddingVertical: 8 }]}
                          onPress={() => onOpenTutor()}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.teal || theme.primary }}>
                            اسأل ريان AI ‹
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                  )}
                </View>

                {/* Clean Daily & Weekly Missions Card */}
                <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.sectionHead}>
                    <View style={[styles.miniSeg, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
                      <TouchableOpacity
                        style={[
                          styles.miniSegBtn,
                          missionTab === 'weekly' && { backgroundColor: theme.tealSolid || theme.brand },
                        ]}
                        onPress={() => setMissionTab('weekly')}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: missionTab === 'weekly' ? '#fff' : theme.muted }}>
                          الأسبوعية
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.miniSegBtn,
                          missionTab === 'daily' && { backgroundColor: theme.tealSolid || theme.brand },
                        ]}
                        onPress={() => setMissionTab('daily')}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: missionTab === 'daily' ? '#fff' : theme.muted }}>
                          اليومية
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <Text style={[styles.sectionTitle, { color: theme.text }]}>
                        {missionTab === 'daily' ? 'مهام اليوم' : 'مهام الأسبوع'}
                      </Text>
                      <AppIcon name="target" size={18} color={theme.teal || theme.primary} />
                    </View>
                  </View>

                  <View style={{ gap: 10 }}>
                    {(missionTab === 'daily' ? dailyMissions : weeklyMissions).map((m) => {
                      const pct = Math.min(100, Math.round((m.current / m.target) * 100));
                      const isDone = m.current >= m.target;
                      const claimedArr = missionTab === 'daily' ? (dailyStats.claimedIds || []) : (weeklyStats.claimedIds || []);
                      const isClaimed = claimedArr.includes(m.id);
                      return (
                        <View
                          key={m.id}
                          style={[
                            styles.missionRow,
                            {
                              backgroundColor: isClaimed ? (theme.tealSoft || '#ecfdf5') : theme.cardSoft,
                              borderColor: isDone && !isClaimed ? (theme.teal || theme.primaryBright) : theme.border,
                            },
                          ]}
                        >
                          <View style={styles.missionTop}>
                            {isClaimed ? (
                              <View style={[styles.missionBadge, { backgroundColor: theme.tealSoft || '#dcfce7' }]}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.teal || '#15803d' }}>مكتملة ✓</Text>
                              </View>
                            ) : isDone ? (
                              <TouchableOpacity
                                style={[styles.missionBadge, { backgroundColor: theme.brand }]}
                                onPress={() =>
                                  missionTab === 'daily'
                                    ? onClaimDailyMission && onClaimDailyMission(m)
                                    : onClaimWeeklyMission && onClaimWeeklyMission(m)
                                }
                              >
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>
                                  استلم +{m.rewardXp} XP
                                </Text>
                              </TouchableOpacity>
                            ) : (
                              <TouchableOpacity
                                style={[styles.missionBadge, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}
                                onPress={m.onGo}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>ابدأ</Text>
                              </TouchableOpacity>
                            )}
                            <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                              <Text style={{ fontSize: 13.5, fontWeight: '700', color: theme.text, textAlign: 'right' }}>
                                {m.title}
                              </Text>
                              <Text style={{ fontSize: 12, fontWeight: '500', color: theme.muted, textAlign: 'right' }}>
                                {m.desc}
                              </Text>
                            </View>
                            <AppIcon name={m.icon} size={17} color={theme.teal || theme.primary} />
                          </View>
                          <View style={styles.missionProgressRow}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.teal || theme.primary }}>
                              {m.current} / {m.target}
                            </Text>
                            <View style={[styles.trackBar, { flex: 1, backgroundColor: theme.border, height: 6 }]}>
                              <View
                                style={[
                                  styles.trackFill,
                                  { width: `${pct}%`, backgroundColor: isDone ? '#10B981' : (theme.tealSolid || theme.primaryBright) },
                                ]}
                              />
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* LEFT UTILITY SIDEBAR (5-Min Challenge + Unified Quick Tools + Progress & Trust) */}
              <View style={[styles.bentoSide, isWide && { flex: 4 }]}>
                {/* 5-Minute Challenge Ring Card */}
                <TouchableOpacity
                  style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, alignItems: 'center', gap: 12 }]}
                  onPress={() => onStartMatch({ isDailyChallenge: true })}
                >
                  <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={[styles.linkPill, { backgroundColor: theme.goldSoft }]}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.amber }}>+200 XP</Text>
                    </View>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>تحدّي اليوم السريع (5 دقايق)</Text>
                  </View>

                  <View style={[styles.ringCircle, { borderColor: theme.teal || '#0F766E', backgroundColor: theme.tealSoft || theme.cardSoft }]}>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text }}>05:00</Text>
                    <AppIcon name="play" size={14} color={theme.teal || '#0F766E'} />
                  </View>

                  <Text style={{ fontSize: 12.5, fontWeight: '500', color: theme.muted, textAlign: 'center' }}>
                    10 أسئلة سريعة تحفظ سلسلة التزامك بالشرح الفوري
                  </Text>
                </TouchableOpacity>

                {/* Unified 2x2 Study Tools Card (Replaces 4 cluttered separate strips!) */}
                <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>أدوات المذاكرة</Text>
                  <View style={styles.toolsGrid2x2}>
                    <TouchableOpacity
                      style={[styles.toolTile, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                      onPress={onOpenMistakes}
                    >
                      <View style={[styles.toolIconBox, { backgroundColor: theme.infoSoft }]}>
                        <AppIcon name="bookmark" size={17} color={theme.blue} />
                      </View>
                      <Text style={[styles.toolTitle, { color: theme.text }]}>دفتر أخطائي</Text>
                      <Text style={[styles.toolSub, { color: theme.muted }]}>{mistakesCount} للمراجعة</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.toolTile, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                      onPress={onOpenStudyPlan}
                    >
                      <View style={[styles.toolIconBox, { backgroundColor: theme.tealSoft }]}>
                        <AppIcon name="calendar" size={17} color={theme.teal || theme.primary} />
                      </View>
                      <Text style={[styles.toolTitle, { color: theme.text }]}>خطة المراجعة</Text>
                      <Text style={[styles.toolSub, { color: theme.muted }]}>{studyPlan?.reminderTime || '6:00 مساءً'}</Text>
                    </TouchableOpacity>

                    {FEATURE_FLAGS.ENABLE_LEGACY_EXTRAS && (
                      <>
                        <TouchableOpacity
                          style={[styles.toolTile, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                          onPress={onOpenBoss}
                        >
                          <View style={[styles.toolIconBox, { backgroundColor: theme.goldSoft }]}>
                            <AppIcon name="zap" size={17} color={theme.amber} />
                          </View>
                          <Text style={[styles.toolTitle, { color: theme.text }]}>الامتحان الشامل</Text>
                          <Text style={[styles.toolSub, { color: theme.muted }]}>تحدّي مباشر</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.toolTile, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                          onPress={onOpenStory}
                        >
                          <View style={[styles.toolIconBox, { backgroundColor: theme.primarySoft }]}>
                            <AppIcon name="share" size={17} color={theme.primary} />
                          </View>
                          <Text style={[styles.toolTitle, { color: theme.text }]}>شارك إنجازك</Text>
                          <Text style={[styles.toolSub, { color: theme.muted }]}>كارت الستوري</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>

                {/* Progress Summary + Friends/Share + Safe Environment Card */}
                <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
                  <View style={styles.twoStatsRow}>
                    <View style={[styles.softBox, { backgroundColor: theme.cardSoft }]}>
                      <Text style={[styles.softLbl, { color: theme.muted }]}>مواد غطّيتها</Text>
                      <Text style={[styles.softVal, { color: theme.text }]}>
                        {coveredCount} من {trackObj.subjects.length}
                      </Text>
                    </View>
                    <View style={[styles.softBox, { backgroundColor: theme.cardSoft }]}>
                      <Text style={[styles.softLbl, { color: theme.muted }]}>أسئلة حلّيتها</Text>
                      <Text style={[styles.softVal, { color: theme.teal || theme.text }]}>{totalQuestions} سؤال</Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.headerActionBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                      onPress={onOpenFriends}
                    >
                      <Text style={[styles.pillBtnText, { color: theme.text }]}>أصدقائي ({friendsCount})</Text>
                      <AppIcon name="student" size={14} color={theme.teal || theme.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.headerActionBtn, { backgroundColor: theme.tealSoft || theme.primarySoft, borderColor: theme.tealBorder || theme.border }]}
                      onPress={onShareApp}
                    >
                      <Text style={[styles.pillBtnText, { color: theme.teal || theme.primary }]}>دعوة صديق</Text>
                      <AppIcon name="share" size={14} color={theme.teal || theme.primary} />
                    </TouchableOpacity>
                  </View>

                  {!isWide && ((FEATURE_FLAGS.ENABLE_TEACHER_FLOW && user.role === 'teacher') || isOwnerUser(user)) && (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.headerActionBtn, { backgroundColor: theme.amberSoft, borderColor: theme.amber }]}
                        onPress={onOpenTeacher}
                      >
                        <Text style={[styles.pillBtnText, { color: theme.amber }]}>لوحة المعلم</Text>
                        <AppIcon name="teacher" size={14} color={theme.amber} />
                      </TouchableOpacity>
                      {isOwnerUser(user) && (
                        <TouchableOpacity
                          style={[styles.headerActionBtn, { backgroundColor: '#082922', borderColor: 'rgba(52,211,153,0.45)' }]}
                          onPress={onOpenAdmin}
                        >
                          <Text style={[styles.pillBtnText, { color: '#6EE7B7' }]}>لوحة الإدارة</Text>
                          <AppIcon name="barChart" size={14} color="#6EE7B7" />
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: theme.border }}>
                    <View style={[styles.toolIconBox, { backgroundColor: theme.tealSoft, width: 32, height: 32 }]}>
                      <AppIcon name="shield" size={15} color={theme.teal || theme.primary} />
                    </View>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.muted }}>
                      بيئة آمنة للطلاب • المنهج المصري المعتمد
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </>
        )}

        {bottomTab === 'learn' && (
          <>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <TouchableOpacity
                onPress={() => setBottomTab('home')}
                style={{
                  flexDirection: 'row-reverse',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: theme.card,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>رجوع لمذاكرتي ←</Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>
                {['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase())
                  ? `خطة المراجعة النهائية (${currentSubjName})`
                  : `كل الوحدات والدروس (${currentSubjName})`}
              </Text>
            </View>

            {FEATURE_FLAGS.ENABLE_OFFICIAL_EXAMS && (user?.grade === '3sec' || user?.grade === '3bac') ? (
              <TouchableOpacity
                style={[
                  styles.card,
                  cardWebShadow,
                  {
                    backgroundColor: theme.tealSoft || '#F3EEFF',
                    borderColor: theme.tealBorder || 'rgba(109,40,217,0.32)',
                    borderWidth: 1.5,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  },
                ]}
                onPress={() => setShowOfficialExams(true)}
              >
                <View style={{ backgroundColor: theme.tealSolid || '#6D28D9', paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>افتح الامتحانات</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: theme.teal || '#6D28D9' }}>
                    📄 الامتحانات الرسمية 2026 ومواصفات 2027
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted }}>
                    41 امتحاناً موقوتاً رسمياً ومواصفات 2027 بشارة وزارة التربية والتعليم
                  </Text>
                </View>
              </TouchableOpacity>
            ) : null}
            {onOpenTutor && getMasteryCampForSubject(user?.grade, selectedSubject) ? (
              <TouchableOpacity
                style={[
                  styles.card,
                  cardWebShadow,
                  {
                    backgroundColor: '#1E1145',
                    borderColor: '#A78BFA',
                    borderWidth: 1.5,
                    flexDirection: Platform.OS === 'web' ? 'row' : 'row-reverse',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  },
                ]}
                onPress={() => onOpenTutor({ openReviewCamp: true, lessonTitle: `معسكر مراجعة ${currentSubjName}`, title: `معسكر مراجعة ${currentSubjName}` })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#F5F3FF' }}>
                    🏆 معسكر التمكّن الشامل — {currentSubjName} (ترم أول)
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#C4B5FD', marginTop: 2 }}>
                    4 أجزاء شاملة كل دروس الترم الأول + أسئلة توأم وتصحيح المقالي + محاكي امتحان آخر الترم (24 درجة)
                  </Text>
                </View>
                <View style={{ backgroundColor: '#059669', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>ادخل المعسكر ←</Text>
                </View>
              </TouchableOpacity>
            ) : null}
            {onOpenTutor && FEATURE_FLAGS.ENABLE_REGULAR_LESSONS_TUTOR && !(['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase()) && getMasteryCampForSubject(user?.grade, selectedSubject)) ? (
              <TouchableOpacity
                style={[styles.card, cardWebShadow, { backgroundColor: theme.chalkboardBg || '#141736', borderColor: theme.chalkboardBorder || 'rgba(167,139,250,0.45)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}
                onPress={() => onOpenTutor()}
              >
                <View style={{ backgroundColor: '#7C3AED', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>ابدأ الحصة</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#F5F3FF' }}>
                    حصة الأسبوع مع ريان AI ({currentSubjName})
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#C4B5FD' }}>
                    شرح صوتي + سبورة ذكية + مناقشة وحل أسئلة الدرس
                  </Text>
                </View>
                <AppIcon name="teacher" size={24} color="#C4B5FD" />
              </TouchableOpacity>
            ) : null}

            {/* Quick Exam & Challenge Card */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 10 }]}>
                تدريب وتحدّي مباشر ({currentSubjName})
              </Text>
              <TouchableOpacity
                style={[styles.primaryCta, { backgroundColor: theme.primaryBright }]}
                onPress={onStartMatch}
              >
                <AppIcon name="rocket" size={18} color="#fff" />
                <Text style={styles.primaryCtaText}>تحدّي أونلاين الآن (20 سؤالاً • 20 دقيقة)</Text>
              </TouchableOpacity>
            </View>

            {/* Diagnostic Placement Test Banner */}
            <StudentPowerPackCard
              theme={theme}
              subjectName={currentSubjName}
              mistakesCount={mistakesCount || 0}
              completedNodesCount={(completedNodes || []).length}
              totalNodesCount={(worldMap?.units || []).reduce((sum, u) => sum + ((u.lessons || u.nodes || []).length || 1), 0) || 8}
              onQuickThreeWin={() =>
                onStartMatch({
                  unitFilter: null,
                  lessonFilter: null,
                  isUnitExam: false,
                  stageTitle: `مهمّة سريعة: 3 أسئلة (${currentSubjName})`,
                  questionLimit: 3,
                })
              }
              onStartHardTraps={() =>
                onStartMatch({
                  unitFilter: null,
                  lessonFilter: null,
                  isUnitExam: false,
                  difficultyFilter: 'hard',
                  stageTitle: `وضع المتفوقين والتريكات (${currentSubjName})`,
                })
              }
              onRetryAllMistakes={() => (onOpenMistakes ? onOpenMistakes() : null)}
              onStartDailyFocus={() => (onOpenStudyPlan ? onOpenStudyPlan() : null)}
            />

            <PlacementBannerCard
              theme={theme}
              subjectName={currentSubjName}
              placementResult={placementResult}
              onStartTest={handleOpenPlacement}
              onOpenRecommendedLesson={(rec) => onOpenTutor && onOpenTutor(rec)}
            />

            {/* Subject Review Plan (1st & 2nd Sec) OR Units & Lessons Path (3rd Sec) */}
            {['1sec', '1bac', '2sec', '2bac'].includes(String(user?.grade || '').toLowerCase()) &&
            getMasteryCampForSubject(user?.grade, selectedSubject) ? (() => {
              const planCamp = getMasteryCampForSubject(user?.grade, selectedSubject);
              return (
                <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
                  <View style={styles.sectionHead}>
                    <View style={{ backgroundColor: '#1E1145', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#C4B5FD' }}>
                        {(planCamp.parts || []).length} أجزاء + امتحان شامل
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                      <Text style={[styles.sectionTitle, { color: theme.text }]}>
                        📅 خطة المراجعة النهائية • {currentSubjName}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'right' }}>
                        ابدأ بالترتيب من الجزء 1 حتى الامتحان النهائي المطابق للمواصفات (24 درجة)
                      </Text>
                    </View>
                  </View>

                  <View style={{ gap: 10 }}>
                    {(planCamp.parts || []).map((pt, idx) => (
                      <TouchableOpacity
                        key={pt.id || idx}
                        activeOpacity={0.86}
                        onPress={() =>
                          onOpenTutor &&
                          onOpenTutor({
                            openReviewCamp: true,
                            lessonTitle: pt.title || `الجزء ${idx + 1}`,
                            title: `معسكر مراجعة ${currentSubjName}`,
                          })
                        }
                        style={{
                          flexDirection: Platform.OS === 'web' ? 'row' : 'row-reverse',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: 13,
                          borderRadius: 14,
                          borderWidth: 1.5,
                          borderColor: theme.border,
                          backgroundColor: theme.cardSoft,
                        }}
                      >
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                            اليوم {idx + 1} — {pt.title || pt.shortTitle}
                          </Text>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right', lineHeight: 18 }}>
                            {pt.summary || `${(pt.lessons || []).length} محاور مركزة + ~20 سؤال امتحاني + 2 مقالي`}
                          </Text>
                        </View>
                        <View style={{ backgroundColor: '#7C3AED', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 }}>
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>ابدأ ←</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              );
            })() : (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.sectionHead}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: theme.primary }}>
                  {worldMap.progressPercent}%
                </Text>
                <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    مسار المادة • {currentSubjName}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'right' }}>
                    {worldMap.completedCount} من {worldMap.totalNodes} درس وامتحان وحدة مكتمل
                  </Text>
                </View>
              </View>

              <View style={[styles.trackBar, { backgroundColor: theme.cardSoft, height: 10 }]}>
                <View
                  style={[
                    styles.trackFill,
                    {
                      width: worldMap.progressPercent > 0 ? `${Math.max(4, worldMap.progressPercent)}%` : '0%',
                      backgroundColor: theme.primaryBright,
                    },
                  ]}
                />
              </View>

              {/* Subject Switcher inside World Map */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ flexDirection: 'row-reverse', gap: 6, marginTop: 12, paddingBottom: 2 }}
              >
                {trackObj.subjects.map((s) => {
                  const active = selectedSubject === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[
                        styles.mapSubjPill,
                        {
                          backgroundColor: active ? theme.primaryBright : theme.cardSoft,
                          borderColor: active ? theme.primaryBright : theme.border,
                        },
                      ]}
                      onPress={() => onSelectSubject(s.id)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                        {s.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Continents / Units with Lesson Stepping Stones + Unit Comprehensive Exam Gate */}
              <View style={{ gap: 16, marginTop: 16 }}>
                {worldMap.regions.map((region) => (
                  <View
                    key={region.id}
                    style={[
                      styles.continentCard,
                      {
                        backgroundColor: theme.mode === 'dark' ? theme.cardSoft : region.bg,
                        borderColor: region.accent,
                      },
                    ]}
                  >
                    <View style={styles.continentHeader}>
                      <View style={[styles.continentBadge, { backgroundColor: region.accent }]}>
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>
                          {region.lessonsDone}/{region.lessonsTotal} دروس
                        </Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end', marginHorizontal: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: region.accent }}>
                          الوحدة {region.regionNumber}
                        </Text>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                          {region.unitTitle}
                        </Text>
                      </View>
                      <View style={[styles.continentIcon, { backgroundColor: region.accent }]}>
                        <AppIcon name={region.icon} size={18} color="#fff" />
                      </View>
                    </View>

                    {/* Winding Lesson Stepping Stones */}
                    <View style={{ gap: 8, marginTop: 12 }}>
                      {region.lessons.map((lesson, lIdx) => {
                        const offsetStyle =
                          lIdx % 3 === 0
                            ? { alignSelf: 'flex-end', width: '90%' }
                            : lIdx % 3 === 1
                            ? { alignSelf: 'center', width: '90%' }
                            : { alignSelf: 'flex-start', width: '90%' };
                        return (
                          <View key={lesson.id}>
                            {lIdx > 0 && (
                              <Text style={{ textAlign: 'center', color: region.accent, fontWeight: '900', marginBottom: 4 }}>
                                • • •
                              </Text>
                            )}
                            <TouchableOpacity
                              style={[
                                styles.treasureNode,
                                offsetStyle,
                                {
                                  backgroundColor: theme.card,
                                  borderColor:
                                    lesson.status === 'done'
                                      ? '#10b981'
                                      : lesson.status === 'current'
                                      ? region.accent
                                      : theme.border,
                                  borderWidth: lesson.status === 'current' ? 2 : 1,
                                  opacity: lesson.status === 'locked' ? 0.65 : 1,
                                },
                              ]}
                              onPress={() => {
                                if (lesson.status === 'locked') {
                                  const msg = 'أكمل الدرس السابق أولاً لفتح هذا الدرس.';
                                  if (onNotify) onNotify(msg, 'err');
                                  else Alert.alert('درس مقفول', msg);
                                  return;
                                }
                                setActiveLessonSheet(lesson);
                              }}
                            >
                              <AppIcon
                                name={
                                  lesson.status === 'done'
                                    ? 'checkCircle'
                                    : lesson.status === 'locked'
                                    ? 'lock'
                                    : 'play'
                                }
                                size={20}
                                color={
                                  lesson.status === 'done'
                                    ? '#059669'
                                    : lesson.status === 'current'
                                    ? region.accent
                                    : lesson.status === 'unlocked'
                                    ? theme.primary
                                    : theme.muted
                                }
                              />
                              <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                                <Text style={[styles.subjName, { color: theme.text, textAlign: 'right' }]}>
                                  الدرس {lesson.index}: {lesson.title}
                                </Text>
                                <Text style={[styles.subjSub, { color: theme.muted }]}>
                                  أسئلة مخصصة لهذا الدرس • {lesson.xp}
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.statusPill,
                                  {
                                    backgroundColor:
                                      lesson.status === 'done'
                                        ? '#dcfce7'
                                        : lesson.status === 'current'
                                        ? theme.primarySoft
                                        : theme.cardSoft,
                                  },
                                ]}
                              >
                                <Text
                                  style={{
                                    fontSize: 12,
                                    fontWeight: '900',
                                    color:
                                      lesson.status === 'done'
                                        ? '#15803d'
                                        : lesson.status === 'current' || lesson.status === 'unlocked'
                                        ? theme.primary
                                        : theme.muted,
                                  }}
                                >
                                  {lesson.status === 'done'
                                    ? 'مكتمل'
                                    : lesson.status === 'current'
                                    ? 'ابدأ الآن'
                                    : lesson.status === 'unlocked'
                                    ? 'مفتوح'
                                    : 'مقفول'}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          </View>
                        );
                      })}

                      {/* Connector to Unit Comprehensive Exam */}
                      <Text style={{ textAlign: 'center', color: theme.amber, fontWeight: '900', marginVertical: 2 }}>
                        ▼
                      </Text>

                      {/* Unit Comprehensive Exam Castle Gate */}
                      <TouchableOpacity
                        style={[
                          styles.treasureNode,
                          {
                            backgroundColor:
                              region.unitExam.status === 'done'
                                ? '#ecfdf5'
                                : region.unitExam.status === 'current'
                                ? (theme.chalkboardBg || '#141736')
                                : theme.cardSoft,
                            borderColor:
                              region.unitExam.status === 'done'
                                ? '#10b981'
                                : region.unitExam.status === 'current'
                                ? (theme.brandAccent || '#8B5CF6')
                                : theme.border,
                            borderWidth: 2,
                          },
                        ]}
                        onPress={() => {
                          if (region.unitExam.status === 'locked') {
                            const msg = `أكمل دروس «${region.unitTitle}» أولاً ليُفتح لك الامتحان الشامل على الوحدة!`;
                            if (onNotify) onNotify(msg, 'err');
                            else Alert.alert('امتحان الوحدة مقفول', msg);
                            return;
                          }
                          onStartMatch({
                            nodeId: region.unitExam.id,
                            unitFilter: region.unitExam.unitTitle,
                            lessonFilter: null,
                            isUnitExam: true,
                            stageTitle: region.unitExam.title,
                          });
                        }}
                      >
                        <AppIcon
                          name={region.unitExam.status === 'done' ? 'trophy' : region.unitExam.status === 'current' ? 'award' : 'lock'}
                          size={22}
                          color={
                            region.unitExam.status === 'done'
                              ? '#059669'
                              : region.unitExam.status === 'current'
                              ? '#C4B5FD'
                              : theme.muted
                          }
                        />
                        <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                          <Text
                            style={[
                              styles.subjName,
                              {
                                color: region.unitExam.status === 'current' ? '#ffffff' : theme.text,
                                textAlign: 'right',
                              },
                            ]}
                          >
                            {region.unitExam.title}
                          </Text>
                          <Text
                            style={[
                              styles.subjSub,
                              {
                                color: region.unitExam.status === 'current' ? '#cbd5e1' : theme.muted,
                              },
                            ]}
                          >
                            {region.unitExam.status === 'locked'
                              ? 'يُفتح تلقائيًا بعد إكمال دروس الوحدة'
                              : 'امتحان شامل على الوحدة • +300 XP'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}

                {/* Final World Goal Monument */}
                <View style={[styles.goalBanner, { backgroundColor: theme.chalkboardBg || '#141736', borderColor: theme.chalkboardBorder || theme.primaryBright }]}>
                  <AppIcon name="trophy" size={28} color="#fbbf24" />
                  <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                    <Text style={{ fontSize: 15, fontWeight: '900', color: '#ffffff' }}>
                      الهدف النهائي: قمة التفوق والدرجة النهائية
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#cbd5e1', textAlign: 'right' }}>
                      {worldMap.progressPercent >= 100
                        ? 'ممتاز! أتممت مسار المادة بالكامل.'
                        : `متبقي لك ${worldMap.totalNodes - worldMap.completedCount} درس وامتحان لإتمام ${currentSubjName}.`}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
            )}
          </>
        )}

        {bottomTab === 'community' && (
          <HubCommunityTab
            theme={theme}
            friendsCount={friendsCount}
            joinCode={joinCode}
            setJoinCode={setJoinCode}
            handleJoinCode={handleJoinCode}
            onCreateRoom={onCreateRoom}
            onOpenFriends={onOpenFriends}
          />
        )}

        {bottomTab === 'me' && (
          <HubMeTab
            theme={theme}
            user={user}
            mistakesCount={mistakesCount}
            spinsLeft={spinsLeft}
            onOpenAdmin={onOpenAdmin}
            onOpenTeacher={onOpenTeacher}
            onOpenMistakes={onOpenMistakes}
            onOpenPlans={() => setShowPlansModal(true)}
            onShareApp={onShareApp}
            onOpenWheel={onOpenWheel}
            onOpenProfile={onOpenProfile}
            onLogout={onLogout}
          />
        )}

        {bottomTab === 'ranks' && (
          <HubRanksTab
            theme={theme}
            cardWebShadow={cardWebShadow}
            user={user}
            xp={xp}
            friendsCount={friendsCount}
            joinCode={joinCode}
            setJoinCode={setJoinCode}
            handleJoinCode={handleJoinCode}
            leaderTab={leaderTab}
            setLeaderTab={setLeaderTab}
            realLeaders={realLeaders}
            govList={govList}
            onCreateRoom={onCreateRoom}
            onOpenFriends={onOpenFriends}
            currentSubjName={currentSubjName}
            onOpenStudyGame={handleOpenStudyGame}
          />
        )}
      </ScrollView>

      {/* Bottom Navigation Bar: 4 Clean High-School Tabs with Highlighted Center "المعلّم الذكي" */}
      {!isWide && (
        <View style={[styles.bottomNav, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
          <View style={styles.bottomNavInner}>
            {(FEATURE_FLAGS.ENABLE_LEGACY_EXTRAS
              ? [
                  { key: 'home', label: 'الرئيسية', icon: 'home' },
                  { key: 'learn', label: 'تعلّم', icon: 'compass' },
                  { key: 'online', label: 'المعلّم الذكي', icon: 'teacher', special: true },
                  { key: 'community', label: 'المجتمع', icon: 'share' },
                  { key: 'ranks', label: 'الترتيب', icon: 'trophy' },
                  { key: 'me', label: 'أنا', icon: 'student' },
                ]
              : [
                  { key: 'home', label: 'مذاكرتي', icon: 'home' },
                  { key: 'online', label: 'ريان AI', icon: 'teacher', special: true },
                  { key: 'ranks', label: 'التحدّي', icon: 'trophy' },
                  { key: 'me', label: 'حسابي', icon: 'student' },
                ]
            ).map((tab) => {
              if (tab.special) {
                return (
                  <TouchableOpacity
                    key={tab.key}
                    accessibilityRole="button"
                    accessibilityLabel="دروس أونلاين مع المعلّم الذكي"
                    style={styles.centerOnlineWrap}
                    onPress={() => (onOpenTutor ? onOpenTutor() : setBottomTab('learn'))}
                  >
                    <View
                      style={[
                        styles.centerOnlineCircle,
                        { backgroundColor: theme.brand, borderColor: theme.card },
                        Platform.OS === 'web'
                          ? {
                              backgroundImage: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 55%, #0891B2 100%)',
                              boxShadow: '0 8px 22px rgba(124, 58, 237, 0.48)',
                            }
                          : null,
                      ]}
                    >
                      <AppIcon name="teacher" size={20} color="#FFFFFF" />
                    </View>
                    <Text style={[styles.centerOnlineLbl, { color: theme.teal || theme.brand }]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              }
              const active = bottomTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.navItem,
                    active && {
                      backgroundColor: theme.tealSoft || theme.primarySoft,
                      borderRadius: 999,
                      paddingVertical: 6,
                    },
                  ]}
                  onPress={() => setBottomTab(tab.key)}
                >
                  <AppIcon
                    name={tab.icon}
                    size={17}
                    color={active ? (theme.teal || theme.primary) : theme.muted}
                  />
                  <Text
                    style={[
                      styles.navLbl,
                      { color: active ? (theme.teal || theme.primary) : theme.muted, fontWeight: active ? '800' : '600' },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <SubscriptionPlansModal
        visible={FEATURE_FLAGS.ENABLE_SUBSCRIPTION_PLANS && showPlansModal}
        theme={theme}
        user={user}
        onClose={() => setShowPlansModal(false)}
      />

      {FEATURE_FLAGS.ENABLE_OFFICIAL_EXAMS ? (
        <OfficialExamsModal
          visible={showOfficialExams}
          theme={theme}
          gradeId={gradeObj.id}
          onClose={() => setShowOfficialExams(false)}
        />
      ) : null}

      <PlacementTestModal
        theme={theme}
        visible={showPlacementModal}
        subjectName={currentSubjName}
        gradeName={gradeObj.name}
        questions={placementQuestions}
        worldMap={worldMap}
        existingResult={placementResult}
        onComplete={handleCompletePlacement}
        onStartRecommendedTutor={(rec) => onOpenTutor && onOpenTutor(rec)}
        onPracticeRecommendedLesson={(rec) =>
          onStartMatch({
            nodeId: rec?.id || null,
            unitFilter: rec?.unitTitle || null,
            lessonFilter: rec?.lessonTitle || null,
            isUnitExam: false,
            stageTitle: rec?.title || rec?.lessonTitle || currentSubjName,
          })
        }
        onClose={() => setShowPlacementModal(false)}
      />

      <LessonActionSheetModal
        theme={theme}
        visible={Boolean(activeLessonSheet)}
        lesson={activeLessonSheet}
        subjectName={currentSubjName}
        progress={
          activeLessonSheet
            ? lessonProgressMap[activeLessonSheet.id || activeLessonSheet.lessonTitle || activeLessonSheet.title] || null
            : null
        }
        homeworkCount={HOMEWORK_MIN_QUESTIONS}
        examCount={EXAM_MIN_QUESTIONS}
        onOpenTutor={(lesson) => onOpenTutor && onOpenTutor(lesson)}
        onStartHomework={(lesson) => launchLessonAssessment(lesson, 'homework')}
        onStartExam={(lesson) => launchLessonAssessment(lesson, 'exam')}
        onDownloadHomeworkPdf={(lesson) => handleDownloadBlankAssessmentPdf(lesson, 'homework')}
        onDownloadExamPdf={(lesson) => handleDownloadBlankAssessmentPdf(lesson, 'exam')}
        onClose={() => setActiveLessonSheet(null)}
      />

      <LessonAssessmentModal
        theme={theme}
        visible={assessmentSession.visible}
        mode={assessmentSession.mode}
        lesson={assessmentSession.lesson}
        subjectName={currentSubjName}
        gradeName={gradeObj.name}
        studentName={user?.name || ''}
        questions={assessmentSession.questions}
        onCompleteAssessment={handleCompleteAssessment}
        onStartExam={() => launchLessonAssessment(assessmentSession.lesson, 'exam')}
        onRetryExam={() => launchLessonAssessment(assessmentSession.lesson, 'exam')}
        onExplainGap={(gap) => {
          const targetLesson = assessmentSession.lesson;
          setAssessmentSession((s) => ({ ...s, visible: false }));
          if (onOpenTutor) {
            onOpenTutor(
              targetLesson,
              `اشرحلي النقطة دي ببساطة وليه الإجابة الصح هي «${gap.correctAnswer}»: ${gap.question}`
            );
          }
        }}
        onClose={() => setAssessmentSession((s) => ({ ...s, visible: false }))}
      />

      {arcadeSession.visible && (
        <Suspense fallback={null}>
          <StudyArcadeModal
            theme={theme}
            visible={arcadeSession.visible}
            gameId={arcadeSession.gameId}
            subjectName={currentSubjName}
            items={arcadeSession.items}
            onRewardXp={(earned) => onRewardGameXp && onRewardGameXp(earned)}
            onClose={() => setArcadeSession((s) => ({ ...s, visible: false }))}
          />
        </Suspense>
      )}
    </View>
  );
}
