import React, { useEffect, useState, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import AdminDashboardModal from '../components/admin/AdminDashboardModal';
import {
  syncRoomState,
  shareRoomInvite,
} from '../services/appBackend';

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
  const [copiedNotice, setCopiedNotice] = useState(false);
  const countdownStartedRef = useRef(false);

  const myId = currentUser?.id || currentUser?.identifier || 'host';
  const activeRoom = liveRoom?.code && room?.code && liveRoom?.code === room?.code ? liveRoom : room;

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
      const doneTimer = setTimeout(() => {
        countdownStartedRef.current = false;
        setCountdown(null);
        onStartRoomMatch(activeRoom);
      }, 0);
      return () => clearTimeout(doneTimer);
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 850);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  useEffect(() => {
    if (!copiedNotice) return undefined;
    const t = setTimeout(() => setCopiedNotice(false), 2200);
    return () => clearTimeout(t);
  }, [copiedNotice]);

  if (!activeRoom) return null;

  const playersList = activeRoom.players || [];
  const readyCount = playersList.filter((p) => p.ready !== false).length;

  const handleToggleReady = async () => {
    const next = !myReady;
    setMyReady(next);
    const updated = await syncRoomState(activeRoom.code, { playerReady: { id: myId, ready: next } });
    if (updated) setLiveRoom(updated);
  };

  const handleStartAllTogether = async () => {
    if (countdownStartedRef.current) return;
    countdownStartedRef.current = true;
    await syncRoomState(activeRoom.code, { status: 'playing' });
    setCountdown(3);
  };

  const handleLeaveLobby = () => {
    countdownStartedRef.current = false;
    setCountdown(null);
    setCopiedNotice(false);
    if (activeRoom.status === 'waiting') {
      syncRoomState(activeRoom.code, { leavePlayerId: myId }).catch(() => {});
    }
    onClose();
  };

  const handleShareCode = async () => {
    await shareRoomInvite(activeRoom);
    setCopiedNotice(true);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleLeaveLobby}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.rowBetween}>
            <TouchableOpacity onPress={handleLeaveLobby} style={[styles.closePill, { backgroundColor: theme.cardSoft }]}>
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
                <Text style={[styles.codeValue, { color: '#ffffff' }]}>{activeRoom.code}</Text>
                <Text style={[styles.codeMeta, { color: '#cbd5e1' }]}>
                  {activeRoom.subjName} • {GRADE_LABELS[activeRoom.grade] || activeRoom.grade}
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.shareBtn, { backgroundColor: copiedNotice ? '#ecfdf5' : theme.primarySoft, borderColor: copiedNotice ? '#10b981' : theme.primaryBright }]}
                onPress={handleShareCode}
              >
                <Text style={{ fontSize: 13, fontWeight: '900', color: copiedNotice ? '#059669' : theme.primary }}>
                  {copiedNotice ? 'تم نسخ كود الغرفة ومشاركته ✓' : 'نسخ ومشاركة كود الغرفة مع أصدقائك'}
                </Text>
                <AppIcon name={copiedNotice ? 'check' : 'share'} size={16} color={copiedNotice ? '#059669' : theme.primary} />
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
  return (
    <AdminDashboardModal
      theme={theme}
      visible={visible}
      currentUser={currentUser}
      onSwitchPreviewGrade={onSwitchPreviewGrade}
      onClose={onClose}
    />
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

