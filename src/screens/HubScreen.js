import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
  useWindowDimensions,
} from 'react-native';
import AppIcon from '../components/AppIcon';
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
      title: 'أكمل درسًا واحدًا على خريطة العالم',
      desc: worldMap.nextTargetNode ? `المحطة القادمة: ${worldMap.nextTargetNode.title}` : 'افتح أول محطة على خريطتك',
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
      title: 'أكمل 3 دروس على خريطة العالم هذا الأسبوع',
      desc: 'تقدّم أسبوعي منتظم نحو القمة',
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

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {user.isGuest && (
          <TouchableOpacity
            style={[
              styles.card,
              {
                backgroundColor: theme.primarySoft,
                borderColor: theme.primaryBright,
                borderWidth: 1.5,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 12,
              },
            ]}
            onPress={onLogout}
          >
            <View style={[styles.startBadge, { backgroundColor: theme.primaryBright, paddingVertical: 5 }]}>
              <Text style={styles.startBadgeText}>تسجيل الدخول</Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end', marginLeft: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>وضع التصفح كزائر</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary, textAlign: 'right' }}>
                سجّل دخولك أو أنشئ حسابك لفتح الأسئلة والغرف الخاصة
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {bottomTab === 'home' && (
          <>
            {/* Top Welcome Card (Clean 2-Row Mobile-First Layout) */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.headerTop}>
                <View style={styles.headerLeftBtns}>
                  <TouchableOpacity
                    style={[styles.iconPill, { backgroundColor: theme.roseSoft }]}
                    onPress={onLogout}
                  >
                    <AppIcon name="logout" size={16} color={theme.rose} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.iconPill, { backgroundColor: theme.cardSoft }]}
                    onPress={onToggleTheme}
                  >
                    <AppIcon name={theme.mode === 'light' ? 'moon' : 'sun'} size={16} color={theme.text} />
                  </TouchableOpacity>
                </View>

                <View style={styles.headerBrand}>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.welcomeSub, { color: theme.muted }]}>
                      مرحباً، {user.name.split(' ')[0]}
                    </Text>
                    <Text style={[styles.appTitle, { color: theme.text }]}>شنطة التفوق</Text>
                  </View>
                  <View style={[styles.greenCircle, { backgroundColor: theme.primaryBright }, goldFrame && styles.goldRing]}>
                    <AppIcon name="vault" size={22} color="#29150a" />
                  </View>
                </View>
              </View>

              <View style={styles.headerActionBar}>
                <TouchableOpacity
                  style={[styles.headerActionBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                  onPress={onOpenFriends}
                >
                  <Text style={[styles.pillBtnText, { color: theme.text }]}>أصدقائي ({friendsCount})</Text>
                  <AppIcon name="student" size={14} color={theme.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.headerActionBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}
                  onPress={onShareApp}
                >
                  <Text style={[styles.pillBtnText, { color: theme.primary }]}>مشاركة التطبيق</Text>
                  <AppIcon name="share" size={14} color={theme.primary} />
                </TouchableOpacity>
                {(user.role === 'teacher' || isOwnerUser(user)) && (
                  <TouchableOpacity
                    style={[styles.headerActionBtn, { backgroundColor: theme.amberSoft, borderColor: theme.amber }]}
                    onPress={onOpenTeacher}
                  >
                    <Text style={[styles.pillBtnText, { color: theme.amber }]}>لوحة المعلم</Text>
                    <AppIcon name="teacher" size={14} color={theme.amber} />
                  </TouchableOpacity>
                )}
                {isOwnerUser(user) && (
                  <TouchableOpacity
                    style={[styles.headerActionBtn, { backgroundColor: '#0F172A', borderColor: theme.primaryBright }]}
                    onPress={onOpenAdmin}
                  >
                    <Text style={[styles.pillBtnText, { color: '#fb923c' }]}>لوحة الإدارة</Text>
                    <AppIcon name="barChart" size={14} color="#fb923c" />
                  </TouchableOpacity>
                )}
              </View>

              {/* 3 Soft Stat Pills */}
              <View style={styles.statPillsRow}>
                <TouchableOpacity
                  style={[styles.statPill, { backgroundColor: theme.cardSoft }]}
                  onPress={onOpenStreak}
                >
                  <Text style={[styles.statPillLbl, { color: theme.muted }]}>أيام الالتزام</Text>
                  <View style={styles.inlineVal}>
                    <AppIcon name="flame" size={15} color={theme.primary} />
                    <Text style={[styles.statPillVal, { color: theme.text }]}>
                      {streak?.currentStreak ?? 0}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={[styles.statPill, { backgroundColor: theme.cardSoft }]}>
                  <Text style={[styles.statPillLbl, { color: theme.muted }]}>الرصيد</Text>
                  <View style={styles.inlineVal}>
                    <AppIcon name="coin" size={15} color={theme.primary} />
                    <Text style={[styles.statPillVal, { color: theme.primary }]}>{coins}</Text>
                  </View>
                </View>
                <View style={[styles.statPill, { backgroundColor: theme.cardSoft }]}>
                  <Text style={[styles.statPillLbl, { color: theme.muted }]}>النقاط</Text>
                  <Text style={[styles.statPillVal, { color: theme.primary }]}>XP {xp.toLocaleString('en-US')}</Text>
                </View>
              </View>
            </View>

            {/* Big Primary "كمّل من حيث وقفت" Card + Mascot Placeholder ("الشنطة") */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.heroTopRow}>
                {/* MASCOT_PLACEHOLDER: "الشنطة" mascot art slot (final custom artwork is a HUMAN DECISION) */}
                <View
                  accessibilityLabel="مساحة شخصية الشنطة"
                  style={[
                    styles.rocketBox,
                    {
                      backgroundColor: '#0F172A',
                      borderWidth: 2,
                      borderColor: theme.brandAccent || '#F97316',
                    },
                  ]}
                >
                  <AppIcon name="vault" size={26} color="#F97316" />
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <View style={[styles.bluePill, { backgroundColor: theme.info }]}>
                    <Text style={styles.bluePillText}>
                      {gradeObj.name} • {trackObj.name}
                    </Text>
                  </View>
                  <Text style={[styles.heroTitle, { color: theme.text }]}>كمّل من حيث وقفت يا بطل!</Text>
                  <Text style={[styles.heroSub, { color: theme.muted }]}>
                    مادتك الحالية: {currentSubjName} — أكمل الدرس التالي على خريطة العالم واقرب من هدفك.
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryCtaRow, { backgroundColor: theme.brand }]}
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
                <AppIcon name="arrowLeft" size={18} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900' }}>
                  كمّل من حيث وقفت ({currentSubjName})
                </Text>
              </TouchableOpacity>

              {/* 3-Minute Daily Challenge Card */}
              <TouchableOpacity
                style={[
                  styles.dailyChallengeRow,
                  { backgroundColor: theme.goldSoft, borderColor: theme.goldAccent },
                ]}
                onPress={() => onStartMatch({ isDailyChallenge: true })}
              >
                <View style={{ backgroundColor: theme.gold, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>ابدأ الآن</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>
                    تحدّي اليوم السريع (5 دقايق)
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted }}>
                    10 أسئلة سريعة تحفظ سلسلة التزامك وتكسبك +200 XP!
                  </Text>
                </View>
                <AppIcon name="timer" size={22} color={theme.amber} />
              </TouchableOpacity>

              {/* AI Weekly Tutor Pilot Banner (المعلم الذكي بالصوت والشخصية المتحركة) */}
              {onOpenTutor ? (
                <TouchableOpacity
                  style={[
                    styles.dailyChallengeRow,
                    { backgroundColor: '#0F172A', borderColor: '#10B981', marginTop: 10 },
                  ]}
                  onPress={onOpenTutor}
                >
                  <View style={{ backgroundColor: '#10B981', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>جرّب الآن</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#FFFFFF' }}>
                      المعلّم الذكي (تجربة صوت + شخصية)
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#34D399' }}>
                      يشرحلك درس الأسبوع بالصوت والسبورة ويناقشك ويحل معاك الأسئلة!
                    </Text>
                  </View>
                  <AppIcon name="teacher" size={22} color="#34D399" />
                </TouchableOpacity>
              ) : null}

              <View style={styles.twoStatsRow}>
                <View style={[styles.softBox, { backgroundColor: theme.cardSoft }]}>
                  <Text style={[styles.softLbl, { color: theme.muted }]}>مواد غطّيتها</Text>
                  <Text style={[styles.softVal, { color: theme.text }]}>
                    {coveredCount} من {trackObj.subjects.length}
                  </Text>
                </View>
                <View style={[styles.softBox, { backgroundColor: theme.cardSoft }]}>
                  <Text style={[styles.softLbl, { color: theme.muted }]}>أسئلة حلّيتها</Text>
                  <Text style={[styles.softVal, { color: theme.text }]}>{totalQuestions} سؤال</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.yellowBtn, { backgroundColor: theme.infoSoft }]}
                onPress={onOpenMistakes}
              >
                <Text style={[styles.yellowBtnText, { color: theme.blue }]}>
                  دفتر أخطائي للمراجعة • {mistakesCount}
                </Text>
                <AppIcon name="bookmark" size={16} color={theme.blue} />
              </TouchableOpacity>
            </View>

            {/* Daily Study Reminder Banner (التذكير اليومي بالدروس) */}
            <TouchableOpacity
              style={[
                styles.card,
                {
                  backgroundColor: '#0F172A',
                  borderColor: theme.primaryBright,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 13,
                },
              ]}
              onPress={onOpenStudyPlan}
            >
              <View style={[styles.missionBadge, { backgroundColor: theme.primaryBright }]}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#fff' }}>تعديل الجدول</Text>
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#ffffff', textAlign: 'right' }}>
                  تذكيرك اليومي ({studyPlan?.reminderTime || '6:00 مساءً'})
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#fb923c', textAlign: 'right' }} numberOfLines={2}>
                  {studyPlan?.selectedLessonNames?.length
                    ? `دروس اليوم: ${studyPlan.selectedLessonNames.slice(0, 2).join(' • ')}`
                    : 'اضغط لاختيار مواد ودروس النهاردة (يمكنك اختيار أكثر من مادة)'}
                </Text>
              </View>
              <AppIcon name="calendar" size={22} color="#fb923c" />
            </TouchableOpacity>

            {/* Daily & Weekly Missions Card (المهام اليومية والأسبوعية) */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.sectionHead}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    style={[
                      styles.missionBadge,
                      { backgroundColor: missionTab === 'weekly' ? theme.primaryBright : theme.cardSoft },
                    ]}
                    onPress={() => setMissionTab('weekly')}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: missionTab === 'weekly' ? '#fff' : theme.muted }}>
                      الأسبوعية
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.missionBadge,
                      { backgroundColor: missionTab === 'daily' ? theme.primaryBright : theme.cardSoft },
                    ]}
                    onPress={() => setMissionTab('daily')}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: missionTab === 'daily' ? '#fff' : theme.muted }}>
                      اليومية
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {missionTab === 'daily' ? 'مهامك اليومية' : 'مهامك الأسبوعية'}
                  </Text>
                  <AppIcon name="target" size={18} color={theme.primary} />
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
                          backgroundColor: isClaimed ? '#ecfdf5' : theme.cardSoft,
                          borderColor: isDone && !isClaimed ? theme.primaryBright : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.missionTop}>
                        {isClaimed ? (
                          <View style={[styles.missionBadge, { backgroundColor: '#dcfce7' }]}>
                            <Text style={{ fontSize: 12, fontWeight: '900', color: '#15803d' }}>تم الاستلام ✓</Text>
                          </View>
                        ) : isDone ? (
                          <TouchableOpacity
                            style={[styles.missionBadge, { backgroundColor: theme.primaryBright }]}
                            onPress={() =>
                              missionTab === 'daily'
                                ? onClaimDailyMission && onClaimDailyMission(m)
                                : onClaimWeeklyMission && onClaimWeeklyMission(m)
                            }
                          >
                            <Text style={{ fontSize: 12, fontWeight: '900', color: '#fff' }}>
                              استلم +{m.rewardXp} XP
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={[styles.missionBadge, { backgroundColor: theme.primarySoft }]}
                            onPress={m.onGo}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>ابدأ الآن</Text>
                          </TouchableOpacity>
                        )}
                        <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 8 }}>
                          <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                            {m.title}
                          </Text>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right' }}>
                            {m.desc}
                          </Text>
                        </View>
                        <AppIcon name={m.icon} size={18} color={isClaimed ? '#059669' : theme.primary} />
                      </View>
                      <View style={styles.missionProgressRow}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>
                          {m.current} / {m.target}
                        </Text>
                        <View style={[styles.trackBar, { flex: 1, backgroundColor: theme.border, height: 6 }]}>
                          <View
                            style={[
                              styles.trackFill,
                              { width: `${pct}%`, backgroundColor: isDone ? '#10b981' : theme.primaryBright },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* 3-Column Quick Action Grid */}
            <View style={styles.threeGrid}>
              <TouchableOpacity
                style={[styles.gridTile, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={onOpenStory}
              >
                <AppIcon name="share" size={22} color={theme.primary} />
                <Text style={[styles.tileTitle, { color: theme.text }]}>شارك إنجازك</Text>
                <Text style={[styles.tileSub, { color: theme.muted }]}>كارت الستوري</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.gridTile, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={onOpenBoss}
              >
                <AppIcon name="zap" size={22} color={theme.primary} />
                <Text style={[styles.tileTitle, { color: theme.text }]}>الامتحان الشامل</Text>
                <Text style={[styles.tileSub, { color: theme.blue }]}>مباشر الآن</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.gridTile, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={onOpenStudyPlan}
              >
                <AppIcon name="calendar" size={22} color={theme.primary} />
                <Text style={[styles.tileTitle, { color: theme.text }]}>جدول مذاكرتي</Text>
                <Text style={[styles.tileSub, { color: theme.primary }]}>خطة الأسبوع</Text>
              </TouchableOpacity>
            </View>

            {/* Choose Subject & Launch */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.sectionHead}>
                <TouchableOpacity onPress={() => setBottomTab('learn')}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>كل المواد</Text>
                </TouchableOpacity>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>اختر مادتك وابدأ التحدّي</Text>
              </View>

              <View style={styles.subjGrid}>
                {trackObj.subjects.map((subj) => {
                  const count = subjectQuestions[subj.id] || 0;
                  const isActive = selectedSubject === subj.id;
                  return (
                    <TouchableOpacity
                      key={subj.id}
                      style={[
                        styles.subjCard,
                        {
                          width: isWide ? '32%' : '48%',
                          backgroundColor: theme.cardSoft,
                          borderColor: isActive ? theme.primaryBright : theme.border,
                        },
                        isActive && { borderWidth: 1.5 },
                      ]}
                      onPress={() => {
                        onSelectSubject(subj.id);
                        onStartMatch();
                      }}
                    >
                      <View style={styles.subjTop}>
                        {count > 0 ? (
                          <AppIcon name="checkCircle" size={18} color={theme.blue} />
                        ) : (
                          <View style={[styles.startBadge, { backgroundColor: theme.primaryBright }]}>
                            <Text style={styles.startBadgeText}>ابدأ</Text>
                          </View>
                        )}
                        <AppIcon name={getSubjectIcon(subj.id)} size={24} color={theme.primary} />
                      </View>
                      <Text style={[styles.subjName, { color: theme.text }]}>{subj.name}</Text>
                      <Text style={[styles.subjSub, { color: count > 0 ? theme.blue : theme.muted }]}>
                        {count > 0 ? `${count} سؤالاً مكتمل` : 'تحدّي جديد بانتظارك'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {bottomTab === 'learn' && (
          <>
            {onOpenTutor ? (
              <TouchableOpacity
                style={[styles.card, { backgroundColor: '#0F172A', borderColor: '#10B981', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}
                onPress={onOpenTutor}
              >
                <View style={{ backgroundColor: '#10B981', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>ابدأ الحصة</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFFFFF' }}>
                    حصة الأسبوع مع المعلّم الذكي ({currentSubjName})
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#34D399' }}>
                    شرح صوتي + سبورة ذكية + مناقشة وحل أسئلة الدرس
                  </Text>
                </View>
                <AppIcon name="teacher" size={24} color="#34D399" />
              </TouchableOpacity>
            ) : null}

            {/* Escape Room Launch Card */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 10 }]}>
                غرف الهروب والتنافس (4 طلاب)
              </Text>
              <TouchableOpacity
                style={[styles.primaryCta, { backgroundColor: theme.primaryBright }]}
                onPress={onStartMatch}
              >
                <AppIcon name="rocket" size={18} color="#fff" />
                <Text style={styles.primaryCtaText}>تحدي أونلاين الآن (20 سؤالاً • 20 دقيقة)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.secondaryCta,
                  { backgroundColor: theme.primarySoft, borderWidth: 1, borderColor: theme.primaryBright },
                ]}
                onPress={onCreateRoom}
              >
                <AppIcon name="share" size={16} color={theme.primary} />
                <Text style={[styles.secondaryCtaText, { color: theme.primary }]}>
                  إنشاء غرفة حية مع أصدقائك (توليد كود غرفة)
                </Text>
              </TouchableOpacity>

              <View style={styles.joinRow}>
                <TouchableOpacity
                  style={[styles.joinBtn, { backgroundColor: theme.primary }]}
                  onPress={handleJoinCode}
                >
                  <Text style={styles.joinBtnText}>انضمام</Text>
                </TouchableOpacity>
                <TextInput
                  style={[styles.codeInput, { backgroundColor: theme.cardSoft, color: theme.text, borderColor: theme.border }]}
                  placeholder="أو اكتب كود غرفة صديقك (EG-4821)..."
                  placeholderTextColor={theme.muted}
                  value={joinCode}
                  onChangeText={setJoinCode}
                  autoCapitalize="characters"
                  textAlign="right"
                />
              </View>
            </View>

            {/* Interactive World Map (خريطة العالم نحو القمة — دروس + امتحانات الوحدات) */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.sectionHead}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: theme.primary }}>
                  {worldMap.progressPercent}%
                </Text>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    خريطة العالم • {currentSubjName}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted }}>
                    كل درس ووحدة تكملها تقرّبك من الهدف النهائي ({worldMap.completedCount} من {worldMap.totalNodes} محطة)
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
                      <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: region.accent }}>
                          القارة {region.regionNumber} • {region.regionName}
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
                                  const msg = 'أكمل الدرس السابق أولاً يا بطل عشان تفتح المحطة دي!';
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
                                ? '#0F172A'
                                : theme.cardSoft,
                            borderColor:
                              region.unitExam.status === 'done'
                                ? '#10b981'
                                : region.unitExam.status === 'current'
                                ? '#f97316'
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
                              ? '#fb923c'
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
                              : 'اختبار شامل للانتقال للقارة التالية • +300 XP'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}

                {/* Final World Goal Monument */}
                <View style={[styles.goalBanner, { backgroundColor: '#0F172A', borderColor: theme.primaryBright }]}>
                  <AppIcon name="trophy" size={28} color="#fbbf24" />
                  <View style={{ flex: 1, alignItems: 'flex-end', marginHorizontal: 10 }}>
                    <Text style={{ fontSize: 15, fontWeight: '900', color: '#ffffff' }}>
                      الهدف النهائي: قمة التفوق والدرجة النهائية
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#cbd5e1', textAlign: 'right' }}>
                      {worldMap.progressPercent >= 100
                        ? 'مبروك يا بطل! أتممت خريطة المادة بالكامل!'
                        : `متبقي لك ${worldMap.totalNodes - worldMap.completedCount} محطات للوصول للقمة في ${currentSubjName}!`}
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
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>إنشاء غرفة خاصة</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryCtaRow, { flex: 1, backgroundColor: theme.info, marginTop: 0 }]}
                  onPress={onOpenFriends}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                    أصدقائي ({friendsCount})
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: theme.success,
                    borderRadius: 12,
                    paddingHorizontal: 16,
                    justifyContent: 'center',
                  }}
                  onPress={handleJoinCode}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>دخول</Text>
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
                    { backgroundColor: '#0F172A', borderWidth: 1, borderColor: theme.primaryBright },
                  ]}
                  onPress={onOpenAdmin}
                >
                  <AppIcon name="barChart" size={18} color="#f97316" />
                  <Text style={{ fontWeight: '900', color: '#ffffff' }}>
                    لوحة إحصائيات الإدارة (عدد المستخدمين والزوار)
                  </Text>
                </TouchableOpacity>
              )}
              {(user.role === 'teacher' || isOwnerUser(user)) && (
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
                style={[styles.actionRow, { backgroundColor: theme.primarySoft }]}
                onPress={onShareApp}
              >
                <AppIcon name="share" size={18} color={theme.primary} />
                <Text style={{ fontWeight: '900', color: theme.primary }}>مشاركة رابط التطبيق مع أصدقائك</Text>
              </TouchableOpacity>
              {!user.isGuest && (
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
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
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
        )}
      </ScrollView>

      {/* 5-Tab Bottom Navigation Bar (Phase 4) */}
      <View style={[styles.bottomNav, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
        <View style={styles.bottomNavInner}>
          {[
            { key: 'home', label: 'الرئيسية', icon: 'home' },
            { key: 'learn', label: 'تعلّم', icon: 'compass' },
            { key: 'community', label: 'المجتمع', icon: 'share' },
            { key: 'ranks', label: 'الترتيب', icon: 'trophy' },
            { key: 'me', label: 'أنا', icon: 'student' },
          ].map((tab) => {
            const active = bottomTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={styles.navItem}
                onPress={() => setBottomTab(tab.key)}
              >
                <AppIcon
                  name={tab.icon}
                  size={18}
                  color={active ? theme.primary : theme.muted}
                />
                <Text
                  style={[
                    styles.navLbl,
                    { color: active ? theme.primary : theme.muted, fontWeight: active ? '900' : '700' },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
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
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginTop: 12,
  },
  dailyChallengeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 10,
  },
  container: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 14, paddingBottom: 24, gap: 12 },
  card: {
    borderRadius: 20,
    padding: 16,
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
  iconPill: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  welcomeSub: { fontSize: 12, fontWeight: '600' },
  appTitle: { fontSize: 18, fontWeight: '900' },
  greenCircle: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
  goldRing: { borderWidth: 2.5, borderColor: '#f59e0b' },
  statPillsRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  statPill: { flex: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 6, alignItems: 'center' },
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
    flexDirection: 'row',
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
});
