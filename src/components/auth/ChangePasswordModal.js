import React, { useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { changePassword } from '../../services/authRecoveryApi';

/**
 * Authenticated Arabic RTL modal for changing the current user's password.
 * Server enforces current password check, strength policy, and rotates tokenVersion.
 */
function ChangePasswordModal({ visible, theme, onClose }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const handleClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFeedback({ type: '', text: '' });
    onClose?.();
  };

  const handleSubmit = async () => {
    setFeedback({ type: '', text: '' });
    if (!currentPassword || !newPassword || !confirmPassword) {
      setFeedback({ type: 'err', text: 'أكمل جميع الحقول أولاً.' });
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({ type: 'err', text: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'err', text: 'تأكيد كلمة المرور غير مطابق لكلمة المرور الجديدة.' });
      return;
    }

    setLoading(true);
    const res = await changePassword({ currentPassword, newPassword });
    setLoading(false);

    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر تغيير كلمة المرور.' });
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFeedback({
      type: 'ok',
      text: res.message || 'تم تغيير كلمة المرور وإنهاء أي جلسات قديمة بنجاح.',
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>تغيير كلمة المرور</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            عند التغيير سيتم تحديث الأمان وإنهاء جميع الجلسات القديمة تلقائيًا.
          </Text>

          <TextInput
            style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="كلمة المرور الحالية"
            placeholderTextColor={theme.muted}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            textAlign="right"
          />
          <TextInput
            style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)"
            placeholderTextColor={theme.muted}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            textAlign="right"
          />
          <TextInput
            style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="تأكيد كلمة المرور الجديدة"
            placeholderTextColor={theme.muted}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            textAlign="right"
          />

          {feedback.text ? (
            <Text
              style={[
                styles.feedback,
                { color: feedback.type === 'err' ? theme.rose || '#E11D48' : theme.teal || '#059669' },
              ]}
            >
              {feedback.text}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.btnPrimary, { backgroundColor: theme.brand || '#6D28D9' }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnPrimaryTxt}>حفظ كلمة المرور</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btnSecondary, { borderColor: theme.border }]} onPress={handleClose}>
              <Text style={[styles.btnSecondaryTxt, { color: theme.text }]}>إغلاق</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  subtitle: { fontSize: 13, fontWeight: '600', textAlign: 'right', lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    textAlign: 'right',
  },
  feedback: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  actions: { flexDirection: 'row-reverse', gap: 10, marginTop: 4 },
  btnPrimary: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnPrimaryTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  btnSecondary: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnSecondaryTxt: { fontSize: 14, fontWeight: '700' },
});

export default React.memo(ChangePasswordModal);
