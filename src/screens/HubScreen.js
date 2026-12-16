import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import TutorMascot3D from '../components/TutorMascot3D';
import { FEATURE_FLAGS } from '../config/featureFlags';
import {
  SYSTEM_CONFIG,
  GOV_LEAGUE,
  getTracksForGrade,
  getWorldMapFor,
  ensureSubjectBankLoaded,
} from '../data/curriculum';
import { isOwnerUser, fetchFriendsAndLeaders } from '../services/appBackend';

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
      if (onNotify) onNotify('اكتب كود الغرفة الخاصة (مثال: EG-4821) ثم اضغط دخول.', 'err');
      else Alert.alert('تنبيه', 'اكتب كود الغرفة الخاصة (مثال: EG-4821) ثم اضغط دخول.');
      return;
    }
    onJoinRoom(joinCode);
  };

  const getSubjectIcon = (id) => {
    if (id === 'physics') return 'atom';
    if (id === 'chemistry' || id === 'integrated_science' || id === 'science') return 'flask';
    return 'book';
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
                    { key: 'online', label: 'المعلّم الذكي', icon: 'teacher', special: true },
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
                      onPress={() => (onOpenTutor ? onOpenTutor() : setBottomTab('learn'))}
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

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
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
                سجّل دخولك أو أنشئ حسابك لفتح الأسئلة والغرف الخاصة
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {bottomTab === 'home' && (
          <>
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
                    مادتك الحالية: {currentSubjName} — كل دروس الترم الأول مفتوحة بشرح الذكاء الاصطناعي (AI) وصوت مصري واضح.
                  </Text>

                  <View style={[styles.heroBtnsRow, { flexDirection: isWide ? 'row-reverse' : 'column' }]}>
                    <TouchableOpacity
                      style={[
                        styles.heroMainCta,
                        { backgroundColor: theme.brand },
                        Platform.OS === 'web' ? { boxShadow: '0 6px 18px rgba(109, 40, 217, 0.28)' } : null,
                      ]}
                      onPress={() => {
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
                        كمّل من حيث وقفت ({currentSubjName})
                      </Text>
                    </TouchableOpacity>

                    {onOpenTutor ? (
                      <TouchableOpacity
                        style={[
                          styles.heroAltCta,
                          {
                            backgroundColor: theme.chalkboardBg || '#141736',
                            borderColor: theme.chalkboardBorder || 'rgba(167,139,250,0.45)',
                          },
                        ]}
                        onPress={onOpenTutor}
                      >
                        <AppIcon name="teacher" size={16} color="#C4B5FD" />
                        <Text style={{ color: '#F5F3FF', fontSize: 13.5, fontWeight: '700' }}>
                          افتح معلّمك الذكي (AI)
                        </Text>
                      </TouchableOpacity>
                    ) : null}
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
                    <TouchableOpacity
                      style={[styles.linkPill, { backgroundColor: theme.tealSoft || theme.cardSoft }]}
                      onPress={() => setBottomTab('learn')}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.teal || theme.primary }}>كل الوحدات ‹</Text>
                    </TouchableOpacity>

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

                  {/* Unit Heading + Progress */}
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
                          onPress={onOpenTutor}
                        >
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.teal || theme.primary }}>
                            اشرحلي الدرس بالـ AI ‹
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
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
                      <Text style={[styles.toolTitle, { color: theme.text }]}>جدول مذاكرتي</Text>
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
            {onOpenTutor ? (
              <TouchableOpacity
                style={[styles.card, cardWebShadow, { backgroundColor: theme.chalkboardBg || '#141736', borderColor: theme.chalkboardBorder || 'rgba(167,139,250,0.45)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}
                onPress={onOpenTutor}
              >
                <View style={{ backgroundColor: '#7C3AED', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>ابدأ الحصة</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#F5F3FF' }}>
                    حصة الأسبوع مع المعلّم الذكي ({currentSubjName})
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

            {/* Subject Units & Lessons Path */}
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
                                onStartMatch({
                                  nodeId: lesson.id,
                                  unitFilter: lesson.unitTitle,
                                  lessonFilter: lesson.lessonTitle,
                                  isUnitExam: false,
                                  stageTitle: lesson.fullTitle,
                                });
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
          </>
        )}

        {bottomTab === 'community' && (
          <View style={{ gap: 12 }}>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>غرف التحدّي والأصدقاء</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted, textAlign: 'right' }}>
                ادخل غرفة خاصة بكود (EG-XXXX) مع زمايلك في نفس الصف أو تابع أصدقاءك الحقيقيين!
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.brand, marginTop: 0 }]}
                  onPress={onCreateRoom}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>إنشاء غرفة خاصة</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.tealSoft || theme.cardSoft, borderWidth: 1, borderColor: theme.tealBorder || theme.border, marginTop: 0 }]}
                  onPress={onOpenFriends}
                >
                  <Text style={{ color: theme.teal || theme.primary, fontSize: 13.5, fontWeight: '700' }}>
                    أصدقائي ({friendsCount})
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.brand,
                    borderRadius: 12,
                    paddingHorizontal: 18,
                    justifyContent: 'center',
                  }}
                  onPress={handleJoinCode}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>دخول</Text>
                </TouchableOpacity>
                <TextInput
                  style={{
                    flex: 1,
                    backgroundColor: theme.cardSoft,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 14,
                    color: theme.text,
                  }}
                  placeholder="أدخل كود الغرفة مثل EG-4821"
                  placeholderTextColor={theme.muted}
                  value={joinCode}
                  onChangeText={setJoinCode}
                  autoCapitalize="characters"
                  textAlign="right"
                />
              </View>
            </View>

            {!FEATURE_FLAGS.COMMUNITY_FORUM ? (
              <View style={[styles.card, { backgroundColor: theme.purpleSoft, borderColor: theme.purpleAccent, gap: 6 }]}>
                <Text style={{ fontSize: 14, fontWeight: '900', color: theme.violet, textAlign: 'right' }}>
                  منتدى الأسئلة والمناقشات (قريبًا)
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text, textAlign: 'right', lineHeight: 20 }}>
                  سيُفتح قريبًا منتدى آمن لأسئلة الطلاب وإجابات المعلمين المعتمدين بإشراف كامل بدون رسائل خاصة.
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {bottomTab === 'me' && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>حسابي وإعداداتي</Text>
            <View style={{ gap: 10 }}>
              {isOwnerUser(user) && (
                <TouchableOpacity
                  style={[
                    styles.actionRow,
                    { backgroundColor: '#14122B', borderWidth: 1, borderColor: theme.primaryBright },
                  ]}
                  onPress={onOpenAdmin}
                >
                  <AppIcon name="barChart" size={18} color="#7C3AED" />
                  <Text style={{ fontWeight: '900', color: '#ffffff' }}>
                    لوحة إحصائيات الإدارة (عدد المستخدمين والزوار)
                  </Text>
                </TouchableOpacity>
              )}
              {((FEATURE_FLAGS.ENABLE_TEACHER_FLOW && user.role === 'teacher') || isOwnerUser(user)) && (
                <TouchableOpacity
                  style={[styles.actionRow, { backgroundColor: theme.amberSoft, borderWidth: 1, borderColor: theme.amber }]}
                  onPress={onOpenTeacher}
                >
                  <AppIcon name="teacher" size={18} color={theme.amber} />
                  <Text style={{ fontWeight: '900', color: theme.amber }}>
                    لوحة المعلم (الواجبات والغرف وتقارير الطلاب)
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.actionRow, { backgroundColor: theme.infoSoft }]}
                onPress={onOpenMistakes}
              >
                <AppIcon name="bookmark" size={18} color={theme.blue} />
                <Text style={{ fontWeight: '900', color: theme.blue }}>دفتر أخطائي للمراجعة ({mistakesCount})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionRow, { backgroundColor: theme.primarySoft }]}
                onPress={onShareApp}
              >
                <AppIcon name="share" size={18} color={theme.primary} />
                <Text style={{ fontWeight: '900', color: theme.primary }}>مشاركة رابط التطبيق مع أصدقائك</Text>
              </TouchableOpacity>
              {FEATURE_FLAGS.ENABLE_LEGACY_EXTRAS && !user.isGuest && (
                <TouchableOpacity
                  style={[styles.actionRow, { backgroundColor: theme.amberSoft }]}
                  onPress={onOpenWheel}
                >
                  <AppIcon name="target" size={18} color={theme.amber} />
                  <Text style={{ fontWeight: '900', color: theme.amber }}>عجلة التفوق اليومية ({spinsLeft} لفة متاحة)</Text>
                </TouchableOpacity>
              )}
              {!user.isGuest && (
                <TouchableOpacity
                  style={[styles.actionRow, { backgroundColor: theme.cardSoft }]}
                  onPress={onOpenProfile}
                >
                  <AppIcon name="settings" size={18} color={theme.text} />
                  <Text style={{ fontWeight: '800', color: theme.text }}>تعديل البيانات وحذف الحساب</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.actionRow, { backgroundColor: user.isGuest ? theme.brand || theme.primaryBright : theme.roseSoft }]}
                onPress={onLogout}
              >
                <AppIcon name={user.isGuest ? 'arrowLeft' : 'logout'} size={18} color={user.isGuest ? '#ffffff' : theme.rose} />
                <Text style={{ fontWeight: '800', color: user.isGuest ? '#ffffff' : theme.rose }}>
                  {user.isGuest ? 'تسجيل الدخول أو إنشاء حساب' : 'تسجيل الخروج'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {bottomTab === 'ranks' && (
          <View style={{ gap: 14 }}>
            {/* Integrated Private Challenge Rooms (EG-XXXX) inside التحدّي والترتيب */}
            <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border, gap: 12 }]}>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>غرف التحدّي المباشر مع أصدقائك</Text>
                <AppIcon name="rocket" size={18} color={theme.brand} />
              </View>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
                أنشئ غرفة خاصة بكود (EG-XXXX) وتنافس مع زمايلك في نفس الصف، أو ادخل بكود غرفة جاهزة.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.brand, marginTop: 0 }]}
                  onPress={onCreateRoom}
                >
                  <AppIcon name="share" size={15} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>إنشاء غرفة خاصة</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.tealSoft || theme.cardSoft, borderWidth: 1, borderColor: theme.tealBorder || theme.border, marginTop: 0 }]}
                  onPress={onOpenFriends}
                >
                  <AppIcon name="student" size={15} color={theme.teal || theme.primary} />
                  <Text style={{ color: theme.teal || theme.primary, fontSize: 13, fontWeight: '700' }}>
                    أصدقائي ({friendsCount})
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.brand,
                    borderRadius: 12,
                    paddingHorizontal: 18,
                    justifyContent: 'center',
                  }}
                  onPress={handleJoinCode}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>دخول</Text>
                </TouchableOpacity>
                <TextInput
                  style={{
                    flex: 1,
                    minWidth: 0,
                    backgroundColor: theme.cardSoft,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    fontSize: 14,
                    color: theme.text,
                  }}
                  placeholder="أدخل كود الغرفة مثل EG-4821"
                  placeholderTextColor={theme.muted}
                  value={joinCode}
                  onChangeText={setJoinCode}
                  autoCapitalize="characters"
                  textAlign="right"
                />
              </View>
            </View>

            <View style={[styles.card, cardWebShadow, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>لوحة الترتيب والمتصدرين</Text>
            <View style={[styles.segTabs, { backgroundColor: theme.cardSoft }]}>
              <TouchableOpacity
                style={[styles.segBtn, leaderTab === 'leaders' && { backgroundColor: theme.brand || theme.primaryBright }]}
                onPress={() => setLeaderTab('leaders')}
              >
                <Text style={[styles.segTxt, { color: leaderTab === 'leaders' ? '#fff' : theme.muted }]}>
                  أوائل الصف
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segBtn, leaderTab === 'govs' && { backgroundColor: theme.brand || theme.primaryBright }]}
                onPress={() => setLeaderTab('govs')}
              >
                <Text style={[styles.segTxt, { color: leaderTab === 'govs' ? '#fff' : theme.muted }]}>
                  دوري المحافظات
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              {(leaderTab === 'leaders'
                ? (realLeaders.length > 0
                    ? realLeaders.map((u, idx) => {
                        const isMeRow = Boolean(u.isMe || (u.identifier && u.identifier === user.identifier));
                        return {
                          id: idx + 1,
                          name: isMeRow ? `${u.name} (أنت)` : u.name,
                          pts: isMeRow ? Math.max(xp, u.xp || 0) : u.xp || 0,
                          me: isMeRow,
                        };
                      })
                    : [{ id: 1, name: `${user.name} (أنت)`, pts: xp, me: true }])
                : govList.map((g, i) => ({
                    id: i + 1,
                    name: `${g.name}${g.name === user.gov ? ' (محافظتك)' : ''}`,
                    pts: g.xp,
                    me: g.name === user.gov,
                  }))
              ).map((row) => (
                <View
                  key={row.id}
                  style={[
                    styles.leaderRow,
                    { backgroundColor: theme.cardSoft },
                    row.me && { borderColor: theme.primaryBright, borderWidth: 1.5, backgroundColor: theme.primarySoft },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <Text style={{ fontWeight: '900', color: theme.amber, minWidth: 28, textAlign: 'center' }}>#{row.id}</Text>
                    <Text style={{ fontWeight: '800', color: theme.text, textAlign: 'right', flex: 1 }}>
                      {row.name}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '900', color: theme.primary }}>
                    {row.pts.toLocaleString('en-US')} XP
                  </Text>
                </View>
              ))}
            </View>
          </View>
          </View>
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
                  { key: 'online', label: 'المعلّم الذكي', icon: 'teacher', special: true },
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  primaryCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    marginTop: 14,
  },
  dailyChallengeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
  },
  container: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 16, paddingBottom: 28, gap: 14 },
  card: {
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerActionBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  headerActionBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  headerLeftBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  pillBtnText: { fontSize: 12, fontWeight: '800' },
  iconPill: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  welcomeSub: { fontSize: 12, fontWeight: '600' },
  appTitle: { fontSize: 17.5, fontWeight: '800' },
  greenCircle: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  goldRing: { borderWidth: 2.5, borderColor: '#f59e0b' },
  statPillsRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  statPill: { flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 9, paddingHorizontal: 8, alignItems: 'center' },
  statPillLbl: { fontSize: 12, fontWeight: '700' },
  inlineVal: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  statPillVal: { fontSize: 13, fontWeight: '900' },
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rocketBox: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  bluePill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginBottom: 6 },
  bluePillText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  heroTitle: { fontSize: 19, fontWeight: '900', textAlign: 'right' },
  heroSub: { fontSize: 12, textAlign: 'right', marginTop: 2 },
  twoStatsRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  softBox: { flex: 1, borderRadius: 14, padding: 10, alignItems: 'flex-end' },
  softLbl: { fontSize: 12, fontWeight: '700' },
  softVal: { fontSize: 15, fontWeight: '900', marginTop: 2 },
  yellowBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 11,
    marginTop: 10,
  },
  yellowBtnText: { fontSize: 13, fontWeight: '900' },
  threeGrid: { flexDirection: 'row', gap: 8 },
  gridTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
  },
  tileTitle: { fontSize: 12, fontWeight: '900', marginTop: 8, textAlign: 'center' },
  tileSub: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '900', textAlign: 'right' },
  subjGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' },
  subjCard: { width: '48%', borderRadius: 16, padding: 12, borderWidth: 1, alignItems: 'flex-end' },
  subjTop: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  startBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  startBadgeText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  subjName: { fontSize: 14, fontWeight: '900' },
  subjSub: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  primaryCta: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 13,
  },
  primaryCtaText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  secondaryCta: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 8,
  },
  secondaryCtaText: { fontSize: 13, fontWeight: '900' },
  joinRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  codeInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' },
  joinBtn: { borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
  joinBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  trackBar: { height: 8, borderRadius: 999, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 999 },
  treasureNode: { flexDirection: 'row-reverse', alignItems: 'center', borderRadius: 16, padding: 12, borderWidth: 1 },
  actionRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16 },
  segTabs: { flexDirection: 'row', borderRadius: 999, padding: 4, marginBottom: 10 },
  segBtn: { flex: 1, paddingVertical: 7, borderRadius: 999, alignItems: 'center' },
  segTxt: { fontSize: 12, fontWeight: '800' },
  leaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  bottomNav: {
    borderTopWidth: 1,
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  bottomNavInner: {
    width: '100%',
    maxWidth: 720,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: { flex: 1, alignItems: 'center', gap: 3 },
  navLbl: { fontSize: 12 },
  missionRow: { borderRadius: 14, borderWidth: 1, padding: 11, gap: 8 },
  missionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  missionBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  missionProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mapSubjPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  continentCard: { borderRadius: 20, borderWidth: 1.5, padding: 14 },
  continentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  continentIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  continentBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  goalBanner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
  },
  topBarWrap: {
    borderBottomWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  topBarInner: {
    width: '100%',
    maxWidth: 1140,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  topStatChip: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  topStatVal: { fontSize: 12.5, fontWeight: '700' },
  topNavPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  topNavBtn: {
    height: 32,
    paddingHorizontal: 13,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topNavOnlineBtn: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerOnlineWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    paddingHorizontal: 6,
  },
  centerOnlineCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  centerOnlineLbl: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  topNavText: { fontSize: 13, fontWeight: '700' },
  heroBtnsRow: { gap: 10, marginTop: 10, width: '100%', flexWrap: 'wrap' },
  heroMainCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  heroAltCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  bentoLayout: { gap: 18, alignItems: 'flex-start' },
  bentoMain: { width: '100%', gap: 16 },
  bentoSide: { width: '100%', gap: 16 },
  linkPill: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  subjIconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  miniSeg: { flexDirection: 'row', padding: 3, borderRadius: 999, borderWidth: 1, gap: 3 },
  miniSegBtn: { paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 },
  ringCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  toolsGrid2x2: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  toolTile: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'flex-end',
    gap: 5,
  },
  toolIconBox: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  toolTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  toolSub: { fontSize: 12, fontWeight: '500', textAlign: 'right' },
  heroMascotWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  heroMascotHalo: { position: 'absolute', width: 150, height: 150, borderRadius: 75 },
  pathTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  subjPillsRow: { flexDirection: 'row-reverse', gap: 8, paddingVertical: 2 },
  homeSubjPill: { height: 36, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  homeSubjPillTxt: { fontSize: 13, fontWeight: '700' },
  pathDivider: { borderTopWidth: 1, paddingTop: 16, gap: 12 },
  timelineWrap: { gap: 4 },
  tlRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  tlCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
  },
  tlRailCol: { width: 26, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  tlRailTop: { position: 'absolute', top: 0, bottom: '50%', width: 2 },
  tlRailBottom: { position: 'absolute', top: '50%', bottom: 0, width: 2 },
  tlNodeCircle: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  pathFooter: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 4,
  },
  unitExamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
  },
});
