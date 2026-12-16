import React, { useEffect, useState, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { ListSkeleton } from '../components/Skeleton';
import {
  fetchOwnerAnalytics,
  syncRoomState,
  shareRoomInvite,
  fetchAdminTutorLessons,
  saveAdminTutorLesson,
  deleteAdminTutorLesson,
} from '../services/appBackend';
import { MOE_CATALOG } from '../data/questionBank';

const GRADE_LABELS = {
  '1prep': 'أولى إعدادي',
  '2prep': 'تانية إعدادي',
  '3prep': 'تالتة إعدادي',
  '1sec': 'أولى ثانوي',
  '2sec': 'تانية ثانوي',
  '3sec': 'تالتة ثانوي',
  '1bac': 'أولى بكالوريا',
  '2bac': 'تانية بكالوريا',
  '3bac': 'تالتة بكالوريا',
};

const ALL_GRADE_PRESETS = [
  { system: 'prep', grade: '1prep', track: 'prep_gen', label: 'أولى إعدادي (6 مواد)' },
  { system: 'prep', grade: '2prep', track: 'prep_gen', label: 'تانية إعدادي (6 مواد)' },
  { system: 'prep', grade: '3prep', track: 'prep_gen', label: 'تالتة إعدادي (6 مواد)' },
  { system: 'thanawiya', grade: '1sec', track: 'general_1sec', label: 'أولى ثانوي • عام موحد' },
  { system: 'thanawiya', grade: '2sec', track: 'sci_2', label: 'تانية ثانوي • علمي' },
  { system: 'thanawiya', grade: '2sec', track: 'arts_2', label: 'تانية ثانوي • أدبي' },
  { system: 'thanawiya', grade: '3sec', track: 'sci_bio', label: 'تالتة ثانوي • علمي علوم' },
  { system: 'thanawiya', grade: '3sec', track: 'sci_math', label: 'تالتة ثانوي • علمي رياضة' },
  { system: 'thanawiya', grade: '3sec', track: 'arts', label: 'تالتة ثانوي • أدبي' },
  { system: 'baccalaureate', grade: '1bac', track: 'bac_1', label: 'أولى بكالوريا مصرية' },
  { system: 'baccalaureate', grade: '2bac', track: 'bac_med', label: 'تانية بكالوريا مصرية' },
  { system: 'baccalaureate', grade: '3bac', track: 'bac_med3', label: 'تالتة بكالوريا مصرية' },
];

export function LoginRequiredModal({ theme, visible, onGoToLogin, onClose }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
            <AppIcon name="lock" size={28} color={theme.primary} />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>سجّل دخولك لاستخدام المنصة بالكامل</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            أنت تتصفّح «شنطة التفوق» الآن كزائر للمعاينة فقط. لفتح «سَند AI» والسبورة التفاعلية والدروس والأسئلة والغرف الخاصة، سجّل دخولك أو أنشئ حسابك المجاني في ثوانٍ.
          </Text>

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]}
            onPress={onGoToLogin}
          >
            <AppIcon name="arrowLeft" size={16} color="#fff" />
            <Text style={styles.primaryBtnText}>تسجيل الدخول أو إنشاء حساب</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, { backgroundColor: theme.cardSoft }]}
            onPress={onClose}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.muted }]}>متابعة التصفح كزائر</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function PrivateRoomLobbyModal({ theme, visible, room, currentUser, onStartRoomMatch, onClose }) {
  const [liveRoom, setLiveRoom] = useState(room);
  const [myReady, setMyReady] = useState(true);
  const [countdown, setCountdown] = useState(null);
  const countdownStartedRef = useRef(false);

  const myId = currentUser?.id || currentUser?.identifier || 'host';
  const activeRoom = liveRoom?.code === room?.code ? liveRoom : room;

  useEffect(() => {
    countdownStartedRef.current = false;
    if (!visible || !room?.code) return undefined;

    let mounted = true;
    const interval = setInterval(async () => {
      const updated = await syncRoomState(room.code, {});
      if (mounted && updated) {
        setLiveRoom(updated);
        if (updated.status === 'playing' && !countdownStartedRef.current) {
          countdownStartedRef.current = true;
          setCountdown(3);
        }
      }
    }, 2000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [visible, room?.code]);

  useEffect(() => {
    if (countdown === null) return undefined;
    if (countdown <= 0) {
      onStartRoomMatch(activeRoom);
      return undefined;
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 850);
    return () => clearTimeout(t);
  }, [countdown]);

  if (!activeRoom) return null;

  const playersList = activeRoom.players || [];
  const readyCount = playersList.filter((p) => p.ready !== false).length;

  const handleToggleReady = async () => {
    const next = !myReady;
    setMyReady(next);
    const updated = await syncRoomState(liveRoom.code, { playerReady: { id: myId, ready: next } });
    if (updated) setLiveRoom(updated);
  };

  const handleStartAllTogether = async () => {
    if (countdownStartedRef.current) return;
    countdownStartedRef.current = true;
    await syncRoomState(liveRoom.code, { status: 'playing' });
    setCountdown(3);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.rowBetween}>
            <TouchableOpacity onPress={onClose} style={[styles.closePill, { backgroundColor: theme.cardSoft }]}>
              <AppIcon name="close" size={16} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.title, { color: theme.text, marginBottom: 0 }]}>صالة الانتظار — هل أنت مستعد يا بطل؟</Text>
          </View>

          {countdown !== null ? (
            <View style={styles.countdownBox}>
              <View style={[styles.countdownCircle, { backgroundColor: theme.primaryBright }]}>
                <Text style={styles.countdownNum}>{countdown === 0 ? 'انطلق!' : countdown}</Text>
              </View>
              <Text style={[styles.title, { color: theme.text, marginTop: 12 }]}>
                استعدوا يا أبطال.. كلنا هندخل مع بعض دلوقتي!
              </Text>
              <Text style={[styles.sub, { color: theme.muted, marginBottom: 0 }]}>
                نفس الأسئلة • نفس التوقيت • يلا نشوف مين هيكسب المركز الأول!
              </Text>
            </View>
          ) : (
            <>
              <View style={[styles.codeBanner, { backgroundColor: '#14122B', borderColor: theme.primaryBright }]}>
                <Text style={[styles.codeLabel, { color: '#C4B5FD' }]}>كود الغرفة الخاصة — شاركه مع زمايلك</Text>
                <Text style={[styles.codeValue, { color: '#ffffff' }]}>{liveRoom.code}</Text>
                <Text style={[styles.codeMeta, { color: '#cbd5e1' }]}>
                  {liveRoom.subjName} • {GRADE_LABELS[liveRoom.grade] || liveRoom.grade}
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.shareBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}
                onPress={() => shareRoomInvite(liveRoom)}
              >
                <Text style={{ fontSize: 13, fontWeight: '900', color: theme.primary }}>
                  نسخ ومشاركة كود الغرفة مع أصدقائك
                </Text>
                <AppIcon name="share" size={16} color={theme.primary} />
              </TouchableOpacity>

              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>
                  {readyCount} / {playersList.length} مستعدين للدخول
                </Text>
                <Text style={[styles.sectionHead, { color: theme.text, width: 'auto', marginBottom: 0 }]}>
                  الأبطال في الغرفة ({playersList.length} من 4)
                </Text>
              </View>

              <View style={{ gap: 8, width: '100%', marginTop: 8 }}>
                {playersList.map((p, idx) => {
                  const isReady = p.ready !== false;
                  return (
                    <View
                      key={p.id || idx}
                      style={[
                        styles.playerRow,
                        {
                          backgroundColor: isReady ? '#ecfdf5' : theme.cardSoft,
                          borderColor: isReady ? '#10b981' : theme.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: isReady ? '#059669' : theme.muted }}>
                        {isReady ? 'مستعد ✓' : 'ينتظر...'}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                          {p.name} {p.isHost ? '(المنشئ)' : ''}
                        </Text>
                        <AppIcon name="student" size={16} color={theme.primary} />
                      </View>
                    </View>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', gap: 8, width: '100%', marginTop: 14 }}>
                <TouchableOpacity
                  style={[
                    styles.secondaryBtn,
                    {
                      flex: 0.45,
                      marginTop: 0,
                      backgroundColor: myReady ? '#ecfdf5' : theme.cardSoft,
                      borderWidth: 1,
                      borderColor: myReady ? '#10b981' : theme.border,
                    },
                  ]}
                  onPress={handleToggleReady}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: myReady ? '#059669' : theme.text }}>
                    {myReady ? 'جاهز ✓' : 'أنا مستعد'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, backgroundColor: theme.primaryBright }]}
                  onPress={handleStartAllTogether}
                >
                  <AppIcon name="rocket" size={16} color="#fff" />
                  <Text style={styles.primaryBtnText}>يلا ندخل كلنا مع بعض!</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function AdminAnalyticsModal({ theme, visible, currentUser, onSwitchPreviewGrade, onClose }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [adminTab, setAdminTab] = useState('overview'); // 'overview' | 'users' | 'rooms' | 'grades' | 'lessons'
  const [savedLessons, setSavedLessons] = useState([]);
  const [editingLesson, setEditingLesson] = useState(null);
  const [editSegIdx, setEditSegIdx] = useState(0);
  const [savingLesson, setSavingLesson] = useState(false);
  const [lessonNotice, setLessonNotice] = useState('');

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    const [data, lessons] = await Promise.all([fetchOwnerAnalytics(), fetchAdminTutorLessons(60)]);
    setStats(data);
    setSavedLessons(lessons);
    setLastUpdated(new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    if (!visible) return undefined;
    const initTimer = setTimeout(() => load(false), 0);
    const poll = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      load(true);
    }, 60000);
    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        load(true);
      }
    };
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      clearTimeout(initTimer);
      clearInterval(poll);
      if (typeof document !== 'undefined' && document.removeEventListener) {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [visible]);

  const ADMIN_TABS = [
    { key: 'lessons', label: `الشروحات (${savedLessons.length})` },
    { key: 'grades', label: 'كل الصفوف' },
    { key: 'rooms', label: `الغرف (${stats?.activeRoomsCount ?? 0})` },
    { key: 'users', label: `المستخدمون (${stats?.registeredCount ?? 0})` },
    { key: 'overview', label: 'نظرة عامة' },
  ];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        {/* Executive Dark Navy Header */}
        <View
          style={{
            backgroundColor: '#14122B',
            paddingTop: 16,
            paddingBottom: 14,
            paddingHorizontal: 16,
            borderBottomWidth: 1,
            borderBottomColor: '#1e293b',
          }}
        >
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closePill, { backgroundColor: 'rgba(255,255,255,0.12)' }]}
              >
                <AppIcon name="close" size={16} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => load(false)}
                disabled={loading}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: 'rgba(249,115,22,0.2)',
                  borderWidth: 1,
                  borderColor: '#7C3AED',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#C4B5FD' }}>
                  {loading ? 'جاري التحديث...' : 'تحديث'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 17, fontWeight: '900', color: '#ffffff' }}>
                لوحة تحكم الإدارة — شنطة التفوق
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#34d399' }}>
                {stats?.source === 'supabase-postgres'
                  ? `بث مباشر 🟢 Supabase Postgres${lastUpdated ? ` • ${lastUpdated}` : ''}`
                  : stats?.source === 'upstash-redis'
                    ? 'قاعدة بيانات سحابية'
                    : 'وضع محلي مؤقت'}
              </Text>
            </View>
          </View>

          {/* Executive Tabs */}
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }}>
            {ADMIN_TABS.map((t) => {
              const active = adminTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: active ? theme.primaryBright : 'rgba(255,255,255,0.08)',
                    alignItems: 'center',
                  }}
                  onPress={() => setAdminTab(t.key)}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: active ? '#fff' : '#cbd5e1' }}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {loading && !stats ? (
          <View style={{ flex: 1, padding: 16 }}>
            <ListSkeleton theme={theme} rows={5} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 820, alignSelf: 'center', padding: 14, gap: 12, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
            {stats?.cloudError ? (
              <View style={{ backgroundColor: theme.roseSoft, borderColor: theme.rose, borderWidth: 1, borderRadius: 14, padding: 12 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.rose, textAlign: 'right', lineHeight: 20 }}>
                  {stats.cloudError}
                </Text>
              </View>
            ) : null}
            {adminTab === 'overview' && (
              <>
                <View style={styles.kpiGrid}>
                  <View style={[styles.kpiBox, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}>
                    <Text style={[styles.kpiVal, { color: theme.primary }]}>{stats?.totalUsersAndVisitors ?? 0}</Text>
                    <Text style={[styles.kpiLbl, { color: theme.text }]}>إجمالي المستخدمين والزوار</Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' }]}>
                    <Text style={[styles.kpiVal, { color: '#059669' }]}>{stats?.onlineNowCount ?? 1}</Text>
                    <Text style={[styles.kpiLbl, { color: '#065f46' }]}>متصلون الآن</Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}>
                    <Text style={[styles.kpiVal, { color: theme.text }]}>{stats?.registeredCount ?? 0}</Text>
                    <Text style={[styles.kpiLbl, { color: theme.muted }]}>حسابات مسجّلة</Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}>
                    <Text style={[styles.kpiVal, { color: theme.text }]}>{stats?.visitorsCount ?? 0}</Text>
                    <Text style={[styles.kpiLbl, { color: theme.muted }]}>زوّار (بدون حساب)</Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: '#14122B' }]}>
                    <Text style={[styles.kpiVal, { color: '#C4B5FD' }]}>{stats?.activeRoomsCount ?? 0}</Text>
                    <Text style={[styles.kpiLbl, { color: '#e2e8f0' }]}>غرف حية شغّالة الآن</Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: theme.amberSoft }]}>
                    <Text style={[styles.kpiVal, { color: '#b45309' }]}>
                      {(MOE_CATALOG?.totalQuestions || 14768).toLocaleString('en-US')}
                    </Text>
                    <Text style={[styles.kpiLbl, { color: '#78350f' }]}>
                      سؤال ({MOE_CATALOG?.totalBooks || 40} كتاباً رسمياً)
                    </Text>
                  </View>
                </View>

                <View style={{ backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 8 }}>
                  <Text style={[styles.sectionHead, { color: theme.text }]}>توزيع الطلاب حسب الصف الدراسي</Text>
                  {stats?.byGrade && Object.keys(stats.byGrade).length > 0 ? (
                    Object.entries(stats.byGrade).map(([gKey, cnt]) => {
                      const pct = Math.max(8, Math.round((cnt / Math.max(1, stats.registeredCount)) * 100));
                      return (
                        <View key={gKey} style={{ gap: 4 }}>
                          <View style={styles.rowBetween}>
                            <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>{cnt} طالب ({pct}%)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                              {GRADE_LABELS[gKey] || gKey}
                            </Text>
                          </View>
                          <View style={{ height: 7, borderRadius: 999, backgroundColor: theme.cardSoft, overflow: 'hidden' }}>
                            <View style={{ height: '100%', width: `${pct}%`, backgroundColor: theme.primaryBright, borderRadius: 999 }} />
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'right' }}>
                      سيظهر التوزيع تلقائيًا مع تسجيل الطلاب في الصفوف المختلفة.
                    </Text>
                  )}
                </View>
              </>
            )}

            {adminTab === 'users' && (
              <View style={{ backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 8 }}>
                <Text style={[styles.sectionHead, { color: theme.text }]}>
                  أحدث الحسابات المسجّلة ({stats?.registeredCount ?? 0})
                </Text>
                {(stats?.recentUsers || []).length === 0 ? (
                  <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'right' }}>
                    لا توجد حسابات مسجلة بعد.
                  </Text>
                ) : (
                  stats.recentUsers.map((u, i) => (
                    <View
                      key={u.identifier || i}
                      style={[styles.playerRow, { backgroundColor: theme.cardSoft, borderColor: u.isOnline ? '#10b981' : theme.border }]}
                    >
                      <View style={{ alignItems: 'flex-start', gap: 3 }}>
                        <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary }}>
                          {GRADE_LABELS[u.grade] || u.grade} • {u.gov}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: u.isOnline ? '#10b981' : theme.muted }}>
                          {u.isOnline ? 'متصل الآن 🟢' : 'غير متصل'} • {u.xp || 0} XP
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>
                          {u.name} {u.role === 'teacher' ? '(معلم)' : ''}
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.muted }}>{u.identifier}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {adminTab === 'rooms' && (
              <View style={{ backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 8 }}>
                <Text style={[styles.sectionHead, { color: theme.text }]}>
                  الغرف الحية الشغّالة الآن ({stats?.activeRoomsCount ?? 0})
                </Text>
                {(stats?.activeRoomsList || []).length === 0 ? (
                  <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'right' }}>
                    لا توجد غرف خاصة نشطة في هذه اللحظة.
                  </Text>
                ) : (
                  stats.activeRoomsList.map((rm, idx) => (
                    <View
                      key={rm.code || idx}
                      style={[styles.playerRow, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '900', color: '#059669' }}>
                        {rm.playersCount}/4 طلاب • {rm.status === 'playing' ? 'يلعبون الآن' : 'في الانتظار'}
                      </Text>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>
                          {rm.code} • {rm.subjName}
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.muted }}>
                          {GRADE_LABELS[rm.grade] || rm.grade} • المنشئ: {rm.hostName}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {adminTab === 'grades' && (
              <View style={{ backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 }}>
                <Text style={[styles.sectionHead, { color: theme.text }]}>
                  معاينة واختبار كل الصفوف والسنين الدراسية (12 مساراً)
                </Text>
                <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'right' }}>
                  اضغط على أي صف أدناه للانتقال فورًا لمعاينة مواده وأسئلته وخريطة العالم الخاصة به:
                </Text>
                <View style={styles.gradeSwitchGrid}>
                  {ALL_GRADE_PRESETS.map((preset) => {
                    const isCurrent =
                      currentUser?.system === preset.system &&
                      currentUser?.grade === preset.grade &&
                      currentUser?.track === preset.track;
                    return (
                      <TouchableOpacity
                        key={`${preset.system}_${preset.grade}_${preset.track}`}
                        style={[
                          styles.gradeChip,
                          {
                            backgroundColor: isCurrent ? theme.primaryBright : theme.cardSoft,
                            borderColor: isCurrent ? theme.primaryBright : theme.border,
                          },
                        ]}
                        onPress={() => {
                          if (onSwitchPreviewGrade) {
                            onSwitchPreviewGrade(preset);
                          }
                          onClose();
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '800',
                            color: isCurrent ? '#ffffff' : theme.text,
                            textAlign: 'center',
                          }}
                        >
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {adminTab === 'lessons' && (
              <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Text style={[styles.secTitle, { color: theme.text }]}>
                  إدارة واعتماد شروحات الدروس والمراجعات (Supabase)
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted, textAlign: 'right', lineHeight: 20 }}>
                  كل درس هنا محفوظ بشكل دائم وموحّد لكل الطلاب. يمكنك مراجعة أي فقرة وتعديلها واعتمادها، أو حذفها لإعادة التوليد بأحدث نسخة.
                </Text>

                {lessonNotice ? (
                  <View style={{ backgroundColor: theme.successSoft || '#ecfdf5', borderColor: '#10b981', borderWidth: 1, borderRadius: 10, padding: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669', textAlign: 'right' }}>{lessonNotice}</Text>
                  </View>
                ) : null}

                {editingLesson ? (
                  <View style={{ gap: 10, marginTop: 6 }}>
                    <View style={styles.rowBetween}>
                      <TouchableOpacity
                        onPress={() => {
                          setEditingLesson(null);
                          setLessonNotice('');
                        }}
                        style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: theme.cardSoft }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: theme.text }}>عودة للقائمة</Text>
                      </TouchableOpacity>
                      <Text style={{ fontSize: 14, fontWeight: '900', color: theme.primary, textAlign: 'right', flex: 1 }}>
                        تعديل: {editingLesson.lesson_title}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row-reverse', gap: 6 }}>
                      {(editingLesson.segments || []).map((s, idx) => (
                        <TouchableOpacity
                          key={idx}
                          onPress={() => setEditSegIdx(idx)}
                          style={{
                            flex: 1,
                            paddingVertical: 7,
                            borderRadius: 8,
                            backgroundColor: editSegIdx === idx ? theme.primaryBright : theme.cardSoft,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '900', color: editSegIdx === idx ? '#fff' : theme.text }}>
                            فقرة {idx + 1}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    {editingLesson.segments?.[editSegIdx] && (
                      <View style={{ gap: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.muted, textAlign: 'right' }}>عنوان السبورة:</Text>
                        <TextInput
                          style={[styles.adminInput, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                          value={editingLesson.segments[editSegIdx].boardTitle || ''}
                          onChangeText={(val) => {
                            const next = editingLesson.segments.map((s, i) => (i === editSegIdx ? { ...s, boardTitle: val } : s));
                            setEditingLesson({ ...editingLesson, segments: next });
                          }}
                          textAlign="right"
                        />

                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.muted, textAlign: 'right' }}>نقاط السبورة (كل سطر نقطة):</Text>
                        <TextInput
                          multiline
                          style={[styles.adminInput, { minHeight: 84, backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                          value={(editingLesson.segments[editSegIdx].boardPoints || []).join('\n')}
                          onChangeText={(val) => {
                            const pts = val.split('\n').map((x) => x.trim()).filter(Boolean);
                            const next = editingLesson.segments.map((s, i) => (i === editSegIdx ? { ...s, boardPoints: pts } : s));
                            setEditingLesson({ ...editingLesson, segments: next });
                          }}
                          textAlign="right"
                        />

                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.muted, textAlign: 'right' }}>الشرح الصوتي للمعلّم:</Text>
                        <TextInput
                          multiline
                          style={[styles.adminInput, { minHeight: 96, backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                          value={editingLesson.segments[editSegIdx].speechText || ''}
                          onChangeText={(val) => {
                            const next = editingLesson.segments.map((s, i) => (i === editSegIdx ? { ...s, speechText: val } : s));
                            setEditingLesson({ ...editingLesson, segments: next });
                          }}
                          textAlign="right"
                        />

                        <TouchableOpacity
                          disabled={savingLesson}
                          style={[styles.primaryBtn, { backgroundColor: '#059669' }]}
                          onPress={async () => {
                            setSavingLesson(true);
                            const res = await saveAdminTutorLesson(editingLesson);
                            setSavingLesson(false);
                            if (res?.ok) {
                              setLessonNotice('تم حفظ واعتماد تعديلات الدرس بنجاح في Supabase ✓');
                              load(true);
                            } else {
                              setLessonNotice(res?.error || 'تعذر حفظ التعديلات.');
                            }
                          }}
                        >
                          <Text style={styles.primaryBtnText}>{savingLesson ? 'جاري الحفظ...' : 'حفظ واعتماد الشرح للجميع ✓'}</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ) : savedLessons.length === 0 ? (
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted, textAlign: 'center', padding: 16 }}>
                    لا توجد دروس محفوظة بعد — بمجرد فتح أي درس في «معلمك الذكي» سيُحفظ هنا تلقائيًا لمراجعته واعتماده.
                  </Text>
                ) : (
                  <View style={{ gap: 8, marginTop: 6 }}>
                    {savedLessons.map((item) => (
                      <View
                        key={item.lesson_key}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: theme.border,
                          backgroundColor: theme.cardSoft,
                          gap: 6,
                        }}
                      >
                        <View style={styles.rowBetween}>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => {
                                setEditSegIdx(0);
                                setLessonNotice('');
                                setEditingLesson(item);
                              }}
                              style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: theme.primaryBright }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '900', color: '#fff' }}>تعديل</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={async () => {
                                await deleteAdminTutorLesson(item.lesson_key);
                                setLessonNotice(`تم حذف «${item.lesson_title}» — سيعاد توليده تلقائيًا عند الفتح القادم.`);
                                load(true);
                              }}
                              style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#fee2e2' }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '900', color: '#dc2626' }}>تحديث</Text>
                            </TouchableOpacity>
                          </View>
                          <View style={{ flex: 1, alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text, textAlign: 'right' }}>
                              {item.lesson_title}
                            </Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.muted }}>
                              {GRADE_LABELS[item.grade_id] || item.grade_id} • {item.subject_id} • v{item.version || 1} ({(item.segments || []).length} فقرات)
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        )}

        <View style={{ padding: 14, backgroundColor: theme.card, borderTopWidth: 1, borderTopColor: theme.border }}>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]}
            onPress={load}
          >
            <AppIcon name="pulse" size={16} color="#fff" />
            <Text style={styles.primaryBtnText}>تحديث البيانات الحية الآن</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  rowBetween: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  closePill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 16, fontWeight: '900', textAlign: 'center', marginBottom: 8 },
  sub: { fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 21, marginBottom: 16 },
  adminInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  secondaryBtn: {
    width: '100%',
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '800' },
  codeBanner: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  codeLabel: { fontSize: 12, fontWeight: '800' },
  codeValue: { fontSize: 26, fontWeight: '900', letterSpacing: 2, marginVertical: 4 },
  codeMeta: { fontSize: 12, fontWeight: '700' },
  shareBtn: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    marginTop: 10,
    marginBottom: 12,
  },
  sectionHead: { width: '100%', fontSize: 13, fontWeight: '900', textAlign: 'right', marginBottom: 6 },
  playerRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  kpiBox: { width: '48%', borderRadius: 14, padding: 12, alignItems: 'center' },
  kpiVal: { fontSize: 20, fontWeight: '900' },
  kpiLbl: { fontSize: 12, fontWeight: '800', marginTop: 2, textAlign: 'center' },
  gradeSwitchGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' },
  gradeChip: {
    width: '48.5%',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  countdownBox: { alignItems: 'center', paddingVertical: 24, width: '100%' },
  countdownCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownNum: { color: '#fff', fontSize: 34, fontWeight: '900' },
});
