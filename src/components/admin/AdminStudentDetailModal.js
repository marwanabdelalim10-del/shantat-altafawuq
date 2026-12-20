import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import {
  fetchAdminStudentProfile,
  updateAdminStudent,
  resetStudentPasswordByAdmin,
  revokeStudentSessionsByAdmin,
} from '../../services/adminDashboardApi';

function computePlanExpiryIso(days) {
  return new Date(Date.now() + Math.max(30, days) * 24 * 60 * 60 * 1000).toISOString();
}

const PLAN_OPTIONS = [
  { id: 'free', label: 'مجاني' },
  { id: 'monthly', label: 'شهري' },
  { id: 'term', label: 'ترم' },
  { id: 'yearly', label: 'سنوي' },
];

/**
 * Detailed student profile modal for Admin Dashboard Pro:
 * progress & level tracking, subscription management, AI bonus credits,
 * direct student password reset, and emergency session revocation.
 */
function AdminStudentDetailModal({ visible, theme, studentSummary, onClose, onUpdated }) {
  const [profile, setProfile] = useState(studentSummary || null);
  const [loading, setLoading] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const identifier = studentSummary?.identifier || '';

  useEffect(() => {
    if (!visible || !identifier) return undefined;
    let active = true;
    fetchAdminStudentProfile(identifier).then((res) => {
      if (!active) return;
      if (res?.ok && res.student) setProfile(res.student);
      else setProfile(studentSummary);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [visible, identifier, studentSummary]);

  if (!visible || !studentSummary) return null;

  const s = profile || studentSummary;
  const currentStreak = Number(s?.streak?.currentStreak || 0);
  const longestStreak = Number(s?.streak?.longestStreak || 0);

  const handlePlanChange = async (planTier, days = 0) => {
    setFeedback({ type: '', text: '' });
    setBusy(true);
    const planExpiresAt = planTier === 'free' ? null : computePlanExpiryIso(days);
    const res = await updateAdminStudent({ identifier: s.identifier, planTier, planExpiresAt });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر تحديث الباقة.' });
      return;
    }
    setProfile((prev) => ({ ...(prev || s), ...res.student }));
    setFeedback({ type: 'ok', text: 'تم تحديث باقة الطالب بنجاح.' });
    onUpdated?.();
  };

  const handleAddCredits = async (delta) => {
    setFeedback({ type: '', text: '' });
    setBusy(true);
    const res = await updateAdminStudent({ identifier: s.identifier, addAiBonusCredits: delta });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر تعديل الرصيد.' });
      return;
    }
    setProfile((prev) => ({ ...(prev || s), ...res.student }));
    setFeedback({ type: 'ok', text: `تم إضافة +${delta} أسئلة AI بنجاح.` });
    onUpdated?.();
  };

  const handleResetPassword = async () => {
    setFeedback({ type: '', text: '' });
    if (String(newPassword).length < 8) {
      setFeedback({ type: 'err', text: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' });
      return;
    }
    setBusy(true);
    const res = await resetStudentPasswordByAdmin({ identifier: s.identifier, newPassword });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر تغيير كلمة المرور.' });
      return;
    }
    setNewPassword('');
    setFeedback({ type: 'ok', text: res.message || 'تم تغيير كلمة مرور الطالب بنجاح.' });
    onUpdated?.();
  };

  const handleRevokeSessions = async () => {
    setFeedback({ type: '', text: '' });
    setBusy(true);
    const res = await revokeStudentSessionsByAdmin(s.identifier);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر إنهاء الجلسات.' });
      return;
    }
    setFeedback({ type: 'ok', text: res.message || 'تم إنهاء جميع جلسات الطالب.' });
    onUpdated?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeTxt, { color: theme.muted }]}>إغلاق</Text>
            </TouchableOpacity>
            <Text style={[styles.title, { color: theme.text }]}>ملف الطالب: {s.fullName || s.nickname}</Text>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {loading ? <ActivityIndicator color={theme.brand || '#6D28D9'} /> : null}

            <View style={[styles.section, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.secTitle, { color: theme.text }]}>المستوى والتقدم الدراسي</Text>
              <View style={styles.statGrid}>
                <Text style={[styles.statItem, { color: theme.text }]}>البريد: {s.identifier}</Text>
                <Text style={[styles.statItem, { color: theme.text }]}>الصف: {s.grade} • {s.gov}</Text>
                <Text style={[styles.statItem, { color: '#6D28D9' }]}>النقاط (XP): {Number(s.xp || 0).toLocaleString('en-US')}</Text>
                <Text style={[styles.statItem, { color: '#0891B2' }]}>أسئلة محلولة: {Number(s.questionsSolvedCount || 0)}</Text>
                <Text style={[styles.statItem, { color: '#D97706' }]}>السلسلة: {currentStreak} يوم (الأعلى: {longestStreak})</Text>
                <Text style={[styles.statItem, { color: s.emailVerified ? '#059669' : '#E11D48' }]}>
                  حالة البريد: {s.emailVerified ? 'مؤكّد ✓' : 'غير مؤكّد'}
                </Text>
                <Text style={[styles.statItem, { color: '#059669' }]}>رصيد AI الإضافي: {Number(s.aiBonusCredits || 0)}</Text>
                <Text style={[styles.statItem, { color: theme.muted }]}>
                  إحالات ناجحة: {Number(s.qualifiedReferralsCount || 0)}
                </Text>
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.secTitle, { color: theme.text }]}>
                الاشتراك والباقة ({s.planTier || 'free'})
              </Text>
              <Text style={[styles.subTxt, { color: theme.muted }]}>
                ينتهي في: {s.planExpiresAt ? String(s.planExpiresAt).slice(0, 10) : 'غير محدد'}
              </Text>
              <View style={styles.btnRow}>
                {PLAN_OPTIONS.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    disabled={busy}
                    style={[
                      styles.pillBtn,
                      {
                        backgroundColor: s.planTier === p.id ? theme.brand || '#6D28D9' : theme.card,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => handlePlanChange(p.id, p.id === 'yearly' ? 270 : p.id === 'term' ? 120 : 30)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: s.planTier === p.id ? '#FFF' : theme.text }}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={[styles.secTitle, { color: theme.text, marginTop: 6 }]}>إضافة رصيد أسئلة AI</Text>
              <View style={styles.btnRow}>
                {[5, 10, 25].map((delta) => (
                  <TouchableOpacity
                    key={delta}
                    disabled={busy}
                    style={[styles.pillBtn, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}
                    onPress={() => handleAddCredits(delta)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>+{delta} أسئلة</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.secTitle, { color: theme.text }]}>تغيير كلمة مرور الطالب (إدارة)</Text>
              <View style={styles.pwdRow}>
                <TouchableOpacity
                  disabled={busy}
                  style={[styles.pwdBtn, { backgroundColor: '#14122B' }]}
                  onPress={handleResetPassword}
                >
                  <Text style={styles.pwdBtnTxt}>تغيير</Text>
                </TouchableOpacity>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                  placeholder="كلمة مرور جديدة قوية (8+ أحرف)"
                  placeholderTextColor={theme.muted}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  textAlign="right"
                />
              </View>
              <TouchableOpacity
                disabled={busy}
                style={[styles.revokeBtn, { borderColor: '#E11D48' }]}
                onPress={handleRevokeSessions}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#E11D48' }}>
                  إنهاء جميع جلسات الطالب النشطة (طوارئ)
                </Text>
              </TouchableOpacity>
            </View>

            {feedback.text ? (
              <Text style={[styles.feedback, { color: feedback.type === 'err' ? '#E11D48' : '#059669' }]}>
                {feedback.text}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.62)', justifyContent: 'center', alignItems: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 560, maxHeight: '90%', borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 1 },
  title: { fontSize: 16, fontWeight: '800', textAlign: 'right', flex: 1 },
  closeBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  closeTxt: { fontSize: 13, fontWeight: '800' },
  body: { padding: 16, gap: 12 },
  section: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  secTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  subTxt: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  statGrid: { gap: 4 },
  statItem: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  btnRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  pillBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  pwdRow: { flexDirection: 'row', gap: 8 },
  pwdBtn: { borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
  pwdBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, textAlign: 'right' },
  revokeBtn: { borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center', marginTop: 4 },
  feedback: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
});

export default React.memo(AdminStudentDetailModal);
