import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Platform, useColorScheme } from 'react-native';
import { styles } from './src/styles/appStyles';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Cairo_500Medium,
  Cairo_600SemiBold,
  Cairo_700Bold,
  Cairo_800ExtraBold,
} from '@expo-google-fonts/cairo';
import { LIGHT_THEME, DARK_THEME } from './src/theme';
import AppErrorBoundary from './src/components/shared/AppErrorBoundary';
import { getTracksForGrade } from './src/data/curriculum';
import LandingScreen from './src/screens/LandingScreen';
import AuthScreen from './src/screens/AuthScreen';
import HubScreen from './src/screens/HubScreen';
import ArenaScreen from './src/screens/ArenaScreen';
import BossScreen from './src/screens/BossScreen';
import {
  VictoryModal,
  StreakModal,
  WheelModal,
  StoryModal,
  MistakesModal,
  ProfileModal,
  ShareInviteModal,
} from './src/screens/Modals';
import { AR_STRINGS } from './src/i18n/strings.ar';
import {
  createDefaultStreakState,
  normalizeStreakState,
  getLocalDateStr,
  reconcileStreakOnOpen,
  recordStreakActivity,
  buyStreakFreeze,
} from './src/services/streak';
import StudyPlanModal from './src/screens/StudyPlanModal';
import TeacherDashboardModal from './src/screens/TeacherDashboardModal';
import FriendsModal from './src/screens/FriendsModal';
import TutorModal from './src/screens/TutorModal';
import {
  LoginRequiredModal,
  PrivateRoomLobbyModal,
  AdminAnalyticsModal,
} from './src/screens/AdminRoomModals';
import {
  APK_INSTALL_URL,
  loadSavedSession,
  saveSession,
  updateCloudProfile,
  logoutAllDevices,
  deleteAccountPermanently,
  enterAsGuest,
  createPrivateRoom,
  joinPrivateRoom,
  shareAppWithFriends,
  syncUserXp,
} from './src/services/appBackend';

export default function App() {
  const systemScheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    Cairo_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
    Cairo_800ExtraBold,
  });
  const [user, setUser] = useState(null);
  const [screen, setScreen] = useState(() => {
    if (Platform.OS !== 'web') return 'auth';
    if (typeof window !== 'undefined') {
      const search = String(window.location?.search || '');
      const pathname = String(window.location?.pathname || '').replace(/\/+$/, '');
      if (search.includes('portal=admin') || pathname === '/admin-portal' || pathname === '/admin') {
        return 'auth';
      }
    }
    return 'landing';
  }); // 'landing' | 'auth' | 'hub' | 'arena' | 'boss'
  const [authInitialTab, setAuthInitialTab] = useState('login');
  const [authInitialRole, setAuthInitialRole] = useState('student');
  const [themePref, setThemePref] = useState('system'); // 'system' | 'light' | 'dark'
  const [fxSettings, setFxSettings] = useState({ haptics: true, sound: true, confetti: true });
  const [isBlitz, setIsBlitz] = useState(false);

  const effectiveMode = themePref === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themePref;
  const theme = effectiveMode === 'light' ? LIGHT_THEME : DARK_THEME;
  const toggleThemeMode = () => setThemePref(effectiveMode === 'light' ? 'dark' : 'light');

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', 'ar');
      document.documentElement.setAttribute('dir', 'rtl');
      document.title = 'شنطة التفوق';
      if (!document.getElementById('shantat-google-fonts')) {
        const link = document.createElement('link');
        link.id = 'shantat-google-fonts';
        link.rel = 'stylesheet';
        link.href =
          'https://fonts.googleapis.com/css2?family=Cairo:wght@600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=STIX+Two+Text:ital,wght@0,600;1,600;1,700&display=swap';
        document.head.appendChild(link);
      }
      if (!document.getElementById('cairo-font-style')) {
        const style = document.createElement('style');
        style.id = 'cairo-font-style';
        style.textContent = `
          html {
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }
          body, input, textarea, button {
            font-family: 'Cairo', 'IBM Plex Sans Arabic', 'Cairo_600SemiBold', system-ui, -apple-system, sans-serif;
            font-feature-settings: "tnum" on;
          }
          [dir="auto"]:not([style*="font-family"]),
          .css-text-146c3p1:not([style*="font-family"]) {
            font-family: 'Cairo', 'IBM Plex Sans Arabic', 'Cairo_600SemiBold', system-ui, -apple-system, sans-serif !important;
            font-feature-settings: "tnum" on;
          }
          [role="button"], button {
            transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease, border-color 0.18s ease !important;
          }
          [role="button"]:hover {
            filter: brightness(0.985);
          }
          ::-webkit-scrollbar { width: 8px; height: 8px; }
          ::-webkit-scrollbar-track { background: transparent; }
          ::-webkit-scrollbar-thumb { background: rgba(109, 40, 217, 0.28); border-radius: 999px; }
          ::-webkit-scrollbar-thumb:hover { background: rgba(109, 40, 217, 0.5); }
        `;
        document.head.appendChild(style);
      }
    }
  }, [fontsLoaded]);

  const [xp, setXp] = useState(100);
  const [coins, setCoins] = useState(0);
  const [streak, setStreak] = useState(createDefaultStreakState);
  const [showStreak, setShowStreak] = useState(false);
  const [spinsLeft, setSpinsLeft] = useState(1);
  const [goldFrame, setGoldFrame] = useState(false);
  const [bonusHints, setBonusHints] = useState(0);
  const [bonusFreezes, setBonusFreezes] = useState(0);
  const [seasonPercent, setSeasonPercent] = useState(0);
  const [bossHp, setBossHp] = useState(850);

  const [selectedSubject, setSelectedSubject] = useState('physics');
  const [subjectQuestions, setSubjectQuestions] = useState({});
  const [mistakes, setMistakes] = useState([]);

  // Cross-platform toast banner (works reliably on Web & Mobile where Alert.alert is silent on Web)
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const showToast = (text, tone = 'info') => {
    if (!text) return;
    setToast({ text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3600);
  };

  // Modals visibility
  const [victoryInfo, setVictoryInfo] = useState(null);
  const [showWheel, setShowWheel] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [showMistakes, setShowMistakes] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [arenaFilter, setArenaFilter] = useState(null);
  const [showLoginGate, setShowLoginGate] = useState(false);
  const [lobbyRoom, setLobbyRoom] = useState(null);
  const [activeRoom, setActiveRoom] = useState(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showStudyPlan, setShowStudyPlan] = useState(false);
  const [studyPlanOnboarding, setStudyPlanOnboarding] = useState(false);
  const [showTeacher, setShowTeacher] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [showTutor, setShowTutor] = useState(false);
  const [tutorInitialQuestion, setTutorInitialQuestion] = useState('');
  const [tutorInitialLesson, setTutorInitialLesson] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    let active = true;
    loadSavedSession().then((saved) => {
      if (!active || !saved) return;
      setUser(saved);
      const trs = getTracksForGrade(saved.system, saved.grade);
      const tr = trs.find((t) => t.id === saved.track) || trs[0];
      setSelectedSubject(tr.subjects[0].id);
      setScreen('hub');
      if (saved.isNewSignup && !saved.isGuest) {
        setStudyPlanOnboarding(true);
        setShowStudyPlan(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [studyPlan, setStudyPlan] = useState(null);
  const [completedNodes, setCompletedNodes] = useState([]);
  const stateHydratedForRef = useRef(null);
  const todayStr = new Date().toISOString().slice(0, 10);
  const weekKey = `${new Date().getFullYear()}-W${Math.ceil(new Date().getDate() / 7)}-${new Date().getMonth() + 1}`;
  const defaultDaily = () => ({
    date: todayStr,
    questionsToday: 0,
    lessonsToday: 0,
    unitExamsToday: 0,
    claimedIds: [],
  });
  const defaultWeekly = () => ({
    week: weekKey,
    questionsWeek: 0,
    lessonsWeek: 0,
    unitExamsWeek: 0,
    claimedIds: [],
  });
  const [dailyStats, setDailyStats] = useState(defaultDaily);
  const [weeklyStats, setWeeklyStats] = useState(defaultWeekly);

  const userStorageKey = user ? `@shantat_user_state_v2_${user.identifier || user.id || 'guest'}` : null;

  // Load per-user progress cleanly whenever user switches (zero cross-account leakage)
  useEffect(() => {
    if (!userStorageKey) {
      stateHydratedForRef.current = null;
      return;
    }
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(userStorageKey);
        if (!active) return;
        if (raw) {
          const saved = JSON.parse(raw);
          setXp(typeof saved.xp === 'number' ? Math.max(saved.xp, user.xp || 0) : (user.xp ?? 100));
          setCoins(typeof saved.coins === 'number' ? saved.coins : 0);
          setSpinsLeft(typeof saved.spinsLeft === 'number' ? saved.spinsLeft : 1);
          setGoldFrame(Boolean(saved.goldFrame));
          setSeasonPercent(typeof saved.seasonPercent === 'number' ? saved.seasonPercent : 0);
          setSubjectQuestions(saved.subjectQuestions && typeof saved.subjectQuestions === 'object' ? saved.subjectQuestions : {});
          setMistakes(Array.isArray(saved.mistakes) ? saved.mistakes : []);
          setCompletedNodes(Array.isArray(saved.completedNodes) ? saved.completedNodes : []);
          setStudyPlan(saved.studyPlan || null);
          if (saved.fxSettings && typeof saved.fxSettings === 'object') {
            setFxSettings({
              haptics: saved.fxSettings.haptics !== false,
              sound: saved.fxSettings.sound !== false,
              confetti: saved.fxSettings.confetti !== false,
            });
          }
          setDailyStats(saved.dailyStats && saved.dailyStats.date === todayStr ? saved.dailyStats : defaultDaily());
          setWeeklyStats(saved.weeklyStats && saved.weeklyStats.week === weekKey ? saved.weeklyStats : defaultWeekly());
          const baseStreak = normalizeStreakState(saved.streak || user.streak);
          const reconciled = reconcileStreakOnOpen(baseStreak, getLocalDateStr());
          setStreak(reconciled.state);
          if (reconciled.freezeUsed) {
            showToast(AR_STRINGS.streak.freezeSavedToast, 'ok');
          }
        } else {
          setXp(user.isGuest ? 0 : (user.xp ?? 100));
          setCoins(0);
          setSpinsLeft(1);
          setGoldFrame(false);
          setSeasonPercent(0);
          setSubjectQuestions({});
          setMistakes([]);
          setCompletedNodes([]);
          setStudyPlan(null);
          setDailyStats(defaultDaily());
          setWeeklyStats(defaultWeekly());
          const baseStreak = normalizeStreakState(user.streak);
          const reconciled = reconcileStreakOnOpen(baseStreak, getLocalDateStr());
          setStreak(reconciled.state);
        }
      } catch {
        // fallback cleanly
      } finally {
        if (active) stateHydratedForRef.current = userStorageKey;
      }
    })();
    return () => { active = false; };
  }, [userStorageKey]);

  // Auto-persist per-user progress
  useEffect(() => {
    if (!userStorageKey || stateHydratedForRef.current !== userStorageKey) return;
    const snapshot = {
      xp,
      coins,
      streak,
      spinsLeft,
      goldFrame,
      seasonPercent,
      subjectQuestions,
      mistakes,
      completedNodes,
      dailyStats,
      weeklyStats,
      studyPlan,
      fxSettings,
    };
    AsyncStorage.setItem(userStorageKey, JSON.stringify(snapshot)).catch(() => {});
  }, [
    userStorageKey,
    xp,
    coins,
    streak,
    spinsLeft,
    goldFrame,
    seasonPercent,
    subjectQuestions,
    mistakes,
    completedNodes,
    dailyStats,
    weeklyStats,
    studyPlan,
    fxSettings,
  ]);

  const addXp = (delta, streakOverride) => {
    if (!delta || delta <= 0) return;
    setXp((x) => {
      const nextXp = x + delta;
      syncUserXp(user, nextXp, streakOverride || streak);
      return nextXp;
    });
  };

  const bumpDailyStreak = () => {
    setStreak((prev) => {
      const res = recordStreakActivity(prev, getLocalDateStr());
      if (res.freezeUsed) {
        showToast(AR_STRINGS.streak.freezeSavedToast, 'ok');
      }
      if (res.newlyUnlockedMilestones.length > 0) {
        let bonusXp = 0;
        let bonusCoins = 0;
        for (const m of res.newlyUnlockedMilestones) {
          bonusXp += m.rewardXp;
          bonusCoins += m.rewardCoins;
          showToast(AR_STRINGS.streak.milestoneUnlockedToast(m.badge, m.rewardXp, m.rewardCoins), 'ok');
        }
        if (bonusXp > 0) addXp(bonusXp, res.state);
        if (bonusCoins > 0) setCoins((c) => c + bonusCoins);
      } else if (res.incremented) {
        syncUserXp(user, xp, res.state);
      }
      return res.state;
    });
  };

  const handleBuyStreakFreeze = () => {
    const res = buyStreakFreeze(streak, coins);
    if (!res.ok) {
      showToast(res.error, 'err');
      return;
    }
    setStreak(res.state);
    setCoins(res.coins);
    syncUserXp(user, xp, res.state);
    showToast('تم شراء بطاقة حماية الالتزام بنجاح! سلسلتك في أمان.', 'ok');
  };

  const persistDaily = (updater) => {
    setDailyStats((prev) => {
      const base = prev.date === todayStr ? prev : defaultDaily();
      return updater(base);
    });
  };

  const persistWeekly = (updater) => {
    setWeeklyStats((prev) => {
      const base = prev.week === weekKey ? prev : defaultWeekly();
      return updater(base);
    });
  };

  const handleSaveStudyPlan = (plan, priorCompletedIds = []) => {
    setStudyPlan(plan);
    setStudyPlanOnboarding(false);
    if (Array.isArray(priorCompletedIds) && priorCompletedIds.length > 0) {
      setCompletedNodes((prev) => Array.from(new Set([...prev, ...priorCompletedIds])));
    }
    if (plan?.startSubjectId) {
      setSelectedSubject(plan.startSubjectId);
    }
    showToast('تم حفظ خطة المذاكرة الخاصة بك بنجاح!', 'ok');
  };

  const handleClaimDailyMission = (mission) => {
    if (!requireAuth()) return;
    if (!mission) return;
    if ((dailyStats.claimedIds || []).includes(mission.id)) return;
    addXp(mission.rewardXp);
    setCoins((c) => c + mission.rewardCoins);
    persistDaily((prev) => ({
      ...prev,
      claimedIds: [...(prev.claimedIds || []), mission.id],
    }));
    showToast(`عااااش يا بطل! استلمت +${mission.rewardXp} XP و +${mission.rewardCoins} رصيد`, 'ok');
  };

  const handleClaimWeeklyMission = (mission) => {
    if (!requireAuth()) return;
    if (!mission) return;
    if ((weeklyStats.claimedIds || []).includes(mission.id)) return;
    addXp(mission.rewardXp);
    setCoins((c) => c + mission.rewardCoins);
    persistWeekly((prev) => ({
      ...prev,
      claimedIds: [...(prev.claimedIds || []), mission.id],
    }));
    showToast(`مكافأة أسبوعية! +${mission.rewardXp} XP و +${mission.rewardCoins} رصيد`, 'ok');
  };

  const requireAuth = () => {
    if (!user || user.isGuest) {
      setShowLoginGate(true);
      return false;
    }
    return true;
  };

  const handleShareApp = () => {
    setShowShareModal(true);
  };

  const handleNativeShareFallback = async () => {
    const res = await shareAppWithFriends(APK_INSTALL_URL);
    if (res?.copied) {
      showToast('تم نسخ رابط «شنطة التفوق» للحافظة — أرسله لأصدقائك الآن!', 'ok');
    }
  };

  const handleCreateRoom = async () => {
    if (!requireAuth()) return;
    const trsAll = getTracksForGrade(user.system, user.grade);
    const trCur = trsAll.find((t) => t.id === user.track) || trsAll[0];
    const subjName = trCur.subjects.find((s) => s.id === selectedSubject)?.name || selectedSubject;
    const res = await createPrivateRoom({
      hostUser: user,
      subject: selectedSubject,
      subjName,
      isBlitz: false,
    });
    if (!res.ok) {
      if (res.requiresAuth) setShowLoginGate(true);
      else showToast(res.error || 'تعذر إنشاء الغرفة، حاول مرة أخرى.', 'err');
      return;
    }
    setLobbyRoom(res.room);
  };

  const handleJoinRoom = async (rawCode) => {
    if (!requireAuth()) return;
    const res = await joinPrivateRoom({ rawCode, user });
    if (!res.ok) {
      if (res.requiresAuth) setShowLoginGate(true);
      else showToast(res.error || 'تعذر الانضمام للغرفة.', 'err');
      return;
    }
    if (res.room.subject) {
      setSelectedSubject(res.room.subject);
    }
    setLobbyRoom(res.room);
  };

  const handleLogin = (loggedUser) => {
    setUser(loggedUser);
    const trs = getTracksForGrade(loggedUser.system, loggedUser.grade);
    const tr = trs.find((t) => t.id === loggedUser.track) || trs[0];
    setSelectedSubject(tr.subjects[0].id);
    setScreen('hub');
    if (loggedUser.isNewSignup && !loggedUser.isGuest) {
      setStudyPlanOnboarding(true);
      setShowStudyPlan(true);
    }
  };

  const handleSolvedQuestion = (rewardXp = 0, rewardCoins = 0) => {
    setSubjectQuestions((prev) => ({
      ...prev,
      [selectedSubject]: (prev[selectedSubject] || 0) + 1,
    }));
    if (rewardXp > 0) addXp(rewardXp);
    if (rewardCoins > 0) setCoins((c) => c + rewardCoins);
    bumpDailyStreak();
    persistDaily((prev) => ({ ...prev, questionsToday: (prev.questionsToday || 0) + 1 }));
    persistWeekly((prev) => ({ ...prev, questionsWeek: (prev.questionsWeek || 0) + 1 }));
  };

  const handleWrongQuestion = (mistakeObj) => {
    setMistakes((prev) => {
      if (prev.some((m) => m.question === mistakeObj.question)) return prev;
      return [mistakeObj, ...prev];
    });
  };

  const handleWin = (winTime, standings = []) => {
    const earned = arenaFilter?.isUnitExam ? 300 : isBlitz ? 200 : 350;
    addXp(earned);
    setCoins((c) => c + 60);
    setSpinsLeft((s) => s + 1);
    setSeasonPercent((p) => Math.min(100, p + 8));
    setBonusHints(0);
    setBonusFreezes(0);

    // Mark completed World Map Lesson / Unit Exam & update Daily/Weekly Missions!
    if (arenaFilter?.nodeId) {
      setCompletedNodes((prev) => (prev.includes(arenaFilter.nodeId) ? prev : [...prev, arenaFilter.nodeId]));
      if (arenaFilter.isUnitExam) {
        persistDaily((prev) => ({ ...prev, unitExamsToday: (prev.unitExamsToday || 0) + 1 }));
        persistWeekly((prev) => ({ ...prev, unitExamsWeek: (prev.unitExamsWeek || 0) + 1 }));
      } else {
        persistDaily((prev) => ({ ...prev, lessonsToday: (prev.lessonsToday || 0) + 1 }));
        persistWeekly((prev) => ({ ...prev, lessonsWeek: (prev.lessonsWeek || 0) + 1 }));
      }
    } else {
      persistDaily((prev) => ({ ...prev, lessonsToday: (prev.lessonsToday || 0) + 1 }));
      persistWeekly((prev) => ({ ...prev, lessonsWeek: (prev.lessonsWeek || 0) + 1 }));
    }

    setVictoryInfo({ winTime, earnedXp: earned, standings });
  };

  const handleSpinReward = (picked) => {
    setSpinsLeft((s) => Math.max(0, s - 1));
    if (picked.key === 'xp150') addXp(150);
    if (picked.key === 'xp300') addXp(300);
    if (picked.key === 'coins100') setCoins((c) => c + 100);
    if (picked.key === 'hint') setBonusHints((h) => h + 1);
    if (picked.key === 'freeze') setBonusFreezes((f) => f + 1);
    if (picked.key === 'goldFrame') setGoldFrame(true);
  };

  const handleHitBoss = (isHit) => {
    if (isHit) {
      const nextHp = Math.max(0, bossHp - 150);
      addXp(60);
      setCoins((c) => c + 40);
      handleSolvedQuestion();
      if (nextHp === 0) {
        setCoins((c) => c + 150);
        setBossHp(1000);
        showToast('عااااش يا بطل! أنهيت الامتحان الشامل وكسبت +150 رصيد إضافي!', 'ok');
      } else {
        setBossHp(nextHp);
      }
    }
  };

  const trs = user ? getTracksForGrade(user.system, user.grade) : getTracksForGrade('thanawiya', '3sec');
  const trackObj = user ? trs.find((t) => t.id === user.track) || trs[0] : trs[0];
  let covered = 0;
  let totalQuestions = 0;
  trackObj.subjects.forEach((s) => {
    const c = subjectQuestions[s.id] || 0;
    if (c > 0) covered++;
    totalQuestions += c;
  });

  const isWebAppScreen = Platform.OS === 'web' && screen !== 'landing';

  const content = (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.bg },
        isWebAppScreen && styles.webFixedViewport,
      ]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar style={theme.mode === 'light' ? 'dark' : 'light'} backgroundColor={theme.bg} />

      {screen === 'landing' && (
        <LandingScreen
          theme={theme}
          onToggleTheme={toggleThemeMode}
          onGoLogin={() => {
            setAuthInitialTab('login');
            setAuthInitialRole('student');
            setScreen('auth');
          }}
          onGoSignup={() => {
            setAuthInitialTab('signup');
            setAuthInitialRole('student');
            setScreen('auth');
          }}
          onGoSignupTeacher={() => {
            setAuthInitialTab('signup');
            setAuthInitialRole('teacher');
            setScreen('auth');
          }}
          onEnterGuest={async () => {
            const guest = await enterAsGuest();
            handleLogin(guest);
          }}
        />
      )}

      {screen === 'auth' && (
        <View style={styles.webAppContainer}>
          <AuthScreen
            theme={theme}
            onLogin={handleLogin}
            initialTab={authInitialTab}
            initialRole={authInitialRole}
            onBack={Platform.OS === 'web' ? () => setScreen('landing') : undefined}
          />
        </View>
      )}

      {screen === 'hub' && user && (
        <View style={styles.webAppContainer}>
          <HubScreen
          theme={theme}
          onToggleTheme={toggleThemeMode}
          user={user}
          xp={xp}
          coins={coins}
          streak={streak}
          spinsLeft={spinsLeft}
          mistakesCount={mistakes.length}
          selectedSubject={selectedSubject}
          subjectQuestions={subjectQuestions}
          seasonPercent={seasonPercent}
          goldFrame={goldFrame}
          completedNodes={completedNodes}
          dailyStats={dailyStats}
          weeklyStats={weeklyStats}
          studyPlan={studyPlan}
          onClaimDailyMission={handleClaimDailyMission}
          onClaimWeeklyMission={handleClaimWeeklyMission}
          onSelectSubject={setSelectedSubject}
          onStartMatch={(filterObj) => {
            if (!requireAuth()) return;
            setIsBlitz(Boolean(filterObj?.isDailyChallenge));
            setActiveRoom(null);
            setArenaFilter(
              filterObj && (filterObj.unitFilter || filterObj.lessonFilter || filterObj.difficultyFilter || filterObj.nodeId)
                ? filterObj
                : null
            );
            setScreen('arena');
          }}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onShareApp={handleShareApp}
          onOpenAdmin={() => setShowAdmin(true)}
          onOpenTeacher={() => setShowTeacher(true)}
          onOpenStudyPlan={() => {
            if (!requireAuth()) return;
            setStudyPlanOnboarding(false);
            setShowStudyPlan(true);
          }}
          onOpenTutor={(lessonArg, questionArg) => {
            if (!requireAuth()) return;
            setTutorInitialLesson(
              lessonArg && (lessonArg.lessonTitle || lessonArg.openReviewCamp) ? lessonArg : null
            );
            setTutorInitialQuestion(typeof questionArg === 'string' ? questionArg : '');
            setShowTutor(true);
          }}
          onCompleteLessonNode={(nodeId) => {
            if (!nodeId) return;
            setCompletedNodes((prev) => (prev.includes(nodeId) ? prev : [...prev, nodeId]));
            persistDaily((prev) => ({ ...prev, lessonsToday: (prev.lessonsToday || 0) + 1 }));
            persistWeekly((prev) => ({ ...prev, lessonsWeek: (prev.lessonsWeek || 0) + 1 }));
            addXp(150);
          }}
          onRewardGameXp={(earnedXp) => {
            if (earnedXp > 0) addXp(Math.min(120, earnedXp));
          }}
          onOpenFriends={() => {
            if (!requireAuth()) return;
            setShowFriends(true);
          }}
          onOpenWheel={() => {
            if (!requireAuth()) return;
            setShowWheel(true);
          }}
          onOpenStory={() => {
            if (!requireAuth()) return;
            setShowStory(true);
          }}
          onOpenBoss={() => {
            if (!requireAuth()) return;
            setScreen('boss');
          }}
          onOpenMistakes={() => {
            if (!requireAuth()) return;
            setShowMistakes(true);
          }}
          onOpenProfile={() => {
            if (!requireAuth()) return;
            setShowProfile(true);
          }}
          onOpenStreak={() => {
            if (!requireAuth()) return;
            setShowStreak(true);
          }}
          onNotify={showToast}
          onLogout={() => {
            saveSession(null);
            setUser(null);
            setActiveRoom(null);
            setLobbyRoom(null);
            setScreen(Platform.OS === 'web' ? 'landing' : 'auth');
          }}
        />
        </View>
      )}

      {screen === 'boss' && user && (
        <View style={styles.webAppContainer}>
          <BossScreen
            theme={theme}
            user={user}
            subject={selectedSubject}
            xp={xp}
            coins={coins}
            bossHp={bossHp}
            onHitBoss={handleHitBoss}
            onBack={() => setScreen('hub')}
          />
        </View>
      )}

      {screen === 'arena' && user && (
        <View style={styles.webAppContainer}>
          <ArenaScreen
            theme={theme}
            user={user}
            subject={selectedSubject}
            isBlitz={isBlitz}
            stageFilter={arenaFilter}
            activeRoom={activeRoom}
            bonusHints={bonusHints}
            bonusFreezes={bonusFreezes}
            fxSettings={fxSettings}
            onChangeFxSettings={setFxSettings}
            onSolvedQuestion={handleSolvedQuestion}
            onWrongQuestion={handleWrongQuestion}
            onWin={handleWin}
            onExit={() => {
              setActiveRoom(null);
              setScreen('hub');
            }}
          />
        </View>
      )}

      {/* Modals */}
      <VictoryModal
        theme={theme}
        visible={Boolean(victoryInfo)}
        winTime={victoryInfo?.winTime || '00:00'}
        earnedXp={victoryInfo?.earnedXp || 350}
        standings={victoryInfo?.standings || []}
        onBack={() => {
          setVictoryInfo(null);
          setScreen('hub');
        }}
      />

      <WheelModal
        theme={theme}
        visible={showWheel}
        spinsLeft={spinsLeft}
        onSpinReward={handleSpinReward}
        onClose={() => setShowWheel(false)}
      />

      {user && (
        <StoryModal
          theme={theme}
          visible={showStory}
          user={user}
          xp={xp}
          covered={covered}
          totalSubjects={trackObj.subjects.length}
          totalQuestions={totalQuestions}
          streakDays={streak.currentStreak}
          onClose={() => setShowStory(false)}
        />
      )}

      <StreakModal
        theme={theme}
        visible={showStreak}
        streak={streak}
        coins={coins}
        onBuyFreeze={handleBuyStreakFreeze}
        onClose={() => setShowStreak(false)}
      />

      {user && showTutor && (
        <TutorModal
          key={`${selectedSubject}::${tutorInitialLesson?.openReviewCamp ? 'review-camp' : tutorInitialLesson?.lessonTitle || tutorInitialLesson?.title || 'default'}`}
          theme={theme}
          visible={showTutor}
          user={user}
          selectedSubject={selectedSubject}
          onSelectSubject={(nextSubjId) => {
            if (!nextSubjId) return;
            setSelectedSubject(nextSubjId);
            setTutorInitialLesson(null);
          }}
          initialLesson={tutorInitialLesson}
          initialQuestion={tutorInitialQuestion}
          onRecordCampActivity={({ questionsCount = 0, xpDelta = 0, wrongQuestions = [] } = {}) => {
            if (xpDelta > 0) addXp(xpDelta);
            if (Array.isArray(wrongQuestions) && wrongQuestions.length > 0) {
              setMistakes((prev) => {
                const seen = new Set(prev.map((m) => m.q));
                const additions = wrongQuestions.filter((w) => w && w.q && !seen.has(w.q));
                return additions.length > 0 ? [...additions, ...prev].slice(0, 120) : prev;
              });
            }
            if (questionsCount > 0) {
              setUser((prev) =>
                prev
                  ? { ...prev, questionsSolvedCount: Number(prev.questionsSolvedCount || 0) + questionsCount }
                  : prev
              );
              if (selectedSubject) {
                setSubjectQuestions((prev) => ({
                  ...prev,
                  [selectedSubject]: (prev[selectedSubject] || 0) + questionsCount,
                }));
              }
              bumpDailyStreak();
              persistDaily((prev) => ({
                ...prev,
                questionsToday: (prev.questionsToday || 0) + questionsCount,
              }));
              persistWeekly((prev) => ({
                ...prev,
                questionsWeek: (prev.questionsWeek || 0) + questionsCount,
              }));
            }
          }}
          onClose={() => {
            setShowTutor(false);
            setTutorInitialQuestion('');
            setTutorInitialLesson(null);
          }}
        />
      )}

      {user && (
        <StudyPlanModal
          theme={theme}
          visible={showStudyPlan}
          user={user}
          studyPlan={studyPlan}
          isOnboarding={studyPlanOnboarding}
          onSavePlan={handleSaveStudyPlan}
          onStartLesson={(ls) => {
            if (!requireAuth()) return;
            if (ls.subjectId) setSelectedSubject(ls.subjectId);
            setIsBlitz(false);
            setActiveRoom(null);
            setArenaFilter({
              nodeId: ls.id,
              unitFilter: ls.unitTitle,
              lessonFilter: ls.lessonTitle,
              isUnitExam: false,
              stageTitle: ls.title,
            });
            setScreen('arena');
          }}
          onClose={() => setShowStudyPlan(false)}
        />
      )}

      {user && (
        <TeacherDashboardModal
          theme={theme}
          visible={showTeacher}
          user={user}
          onCreateTeacherRoom={async ({ system, grade, subject }) => {
            const updated = { ...user, system, grade };
            setUser(updated);
            setSelectedSubject(subject);
            const trsAll = getTracksForGrade(system, grade);
            const subjName = trsAll.flatMap((t) => t.subjects).find((s) => s.id === subject)?.name || subject;
            const res = await createPrivateRoom({ hostUser: updated, subject, subjName, isBlitz: false });
            if (res.ok) setLobbyRoom(res.room);
          }}
          onClose={() => setShowTeacher(false)}
        />
      )}

      {user && (
        <FriendsModal
          theme={theme}
          visible={showFriends}
          user={user}
          onChallengeFriend={() => handleCreateRoom()}
          onShareApp={handleShareApp}
          onClose={() => setShowFriends(false)}
        />
      )}

      <MistakesModal
        theme={theme}
        visible={showMistakes}
        mistakes={mistakes}
        onRemove={(idx) => setMistakes((prev) => prev.filter((_, i) => i !== idx))}
        onExplainMistake={(m) => {
          setShowMistakes(false);
          setTutorInitialQuestion(`اشرحلي سبب الخطأ في السؤال ده خطوة بخطوة: ${m.question}`);
          setShowTutor(true);
        }}
        onClose={() => setShowMistakes(false)}
      />

      {user && (
        <ProfileModal
          theme={theme}
          visible={showProfile}
          user={user}
          onSave={(updated) => {
            setUser(updated);
            saveSession(updated);
            if (!updated.isGuest) updateCloudProfile(updated);
            const uTrs = getTracksForGrade(updated.system, updated.grade);
            const uTr = uTrs.find((t) => t.id === updated.track) || uTrs[0];
            setSelectedSubject(uTr.subjects[0].id);
            setShowProfile(false);
            showToast('تم حفظ وتحديث بياناتك بنجاح!', 'ok');
          }}
          onLogoutAll={async () => {
            await logoutAllDevices();
            setShowProfile(false);
            setUser(null);
            setActiveRoom(null);
            setLobbyRoom(null);
            setScreen(Platform.OS === 'web' ? 'landing' : 'auth');
            showToast('تم تسجيل الخروج من جميع أجهزتك بنجاح.', 'ok');
          }}
          onDeleteAccount={async () => {
            await deleteAccountPermanently(user);
            setShowProfile(false);
            setUser(null);
            setActiveRoom(null);
            setLobbyRoom(null);
            setScreen(Platform.OS === 'web' ? 'landing' : 'auth');
            showToast('تم حذف حسابك وجميع بياناتك نهائيًا.', 'ok');
          }}
          onClose={() => setShowProfile(false)}
        />
      )}

      <ShareInviteModal
        theme={theme}
        visible={showShareModal}
        shareUrl={APK_INSTALL_URL}
        onNativeShare={handleNativeShareFallback}
        onClose={() => setShowShareModal(false)}
      />

      <LoginRequiredModal
        theme={theme}
        visible={showLoginGate}
        onGoToLogin={() => {
          setShowLoginGate(false);
          saveSession(null);
          setUser(null);
          setScreen('auth');
        }}
        onClose={() => setShowLoginGate(false)}
      />

      <PrivateRoomLobbyModal
        theme={theme}
        visible={Boolean(lobbyRoom)}
        room={lobbyRoom}
        currentUser={user}
        onStartRoomMatch={(rm) => {
          setLobbyRoom(null);
          setActiveRoom(rm);
          setIsBlitz(Boolean(rm?.isBlitz));
          setArenaFilter(null);
          if (rm?.subject) setSelectedSubject(rm.subject);
          setScreen('arena');
        }}
        onClose={() => setLobbyRoom(null)}
      />

      <AdminAnalyticsModal
        theme={theme}
        visible={showAdmin}
        currentUser={user}
        onSwitchPreviewGrade={(preset) => {
          if (!user) return;
          const updated = {
            ...user,
            system: preset.system,
            grade: preset.grade,
            track: preset.track,
          };
          setUser(updated);
          saveSession(updated);
          const uTrs = getTracksForGrade(updated.system, updated.grade);
          const uTr = uTrs.find((t) => t.id === updated.track) || uTrs[0];
          setSelectedSubject(uTr.subjects[0].id);
        }}
        onClose={() => setShowAdmin(false)}
      />

      {toast ? (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setToast(null)}
          style={[
            styles.toastBanner,
            {
              backgroundColor: toast.tone === 'err' ? '#9f1239' : toast.tone === 'ok' ? '#065f46' : '#0F172A',
              borderColor: toast.tone === 'err' ? '#fb7185' : toast.tone === 'ok' ? '#34d399' : '#f97316',
            },
          ]}
        >
          <Text style={styles.toastText}>{toast.text}</Text>
        </TouchableOpacity>
      ) : null}
    </SafeAreaView>
  );

  return (
    <AppErrorBoundary
      onReset={() => {
        setShowTutor(false);
        setScreen(user ? 'hub' : 'landing');
      }}
    >
      <SafeAreaProvider>{content}</SafeAreaProvider>
    </AppErrorBoundary>
  );
}
