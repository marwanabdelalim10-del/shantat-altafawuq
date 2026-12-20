import React, { useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { requestPasswordReset, resetPassword, requestVerificationOtp, verifyContactOtp } from '../../services/authRecoveryApi';

const { FEATURE_FLAGS } = require('../../config/featureFlags');

/**
 * Arabic RTL modal supporting Forgot/Reset Password (OTP) and Email Verification OTP.
 * Phone OTP UI remains gated behind FEATURE_FLAGS.ENABLE_PHONE_OTP.
 */
function PasswordResetModal({ visible, theme, mode = 'reset', defaultEmail = '', onClose, onVerified }) {
  const [step, setStep] = useState('request'); // 'request' | 'verify' | 'done'
  const [email, setEmail] = useState(defaultEmail);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const isVerifyMode = mode === 'verify';

  const handleClose = () => {
    setStep('request');
    setCode('');
    setNewPassword('');
    setFeedback({ type: '', text: '' });
    onClose?.();
  };

  const handleRequestOtp = async () => {
    setFeedback({ type: '', text: '' });
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFeedback({ type: 'err', text: 'أدخل بريدًا إلكترونيًا صالحًا.' });
      return;
    }
    setLoading(true);
    const res = isVerifyMode
      ? await requestVerificationOtp({ identifier: cleanEmail, channel: 'email' })
      : await requestPasswordReset({ identifier: cleanEmail });
    setLoading(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر إرسال الرمز.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text: res.message || 'إذا كان البريد صالحًا فسيصلك رمز من 6 أرقام صالح لمدة 10 دقائق.',
    });
    setStep('verify');
  };

  const handleConfirm = async () => {
    setFeedback({ type: '', text: '' });
    setLoading(true);
    const res = isVerifyMode
      ? await verifyContactOtp({ identifier: email.trim().toLowerCase(), channel: 'email', code: code.trim() })
      : await resetPassword({ identifier: email.trim().toLowerCase(), code: code.trim(), newPassword });
    setLoading(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر إتمام العملية.' });
      return;
    }
    setFeedback({ type: 'ok', text: res.message || 'تم تأكيد البريد الإلكتروني بنجاح!' });
    setStep('done');
    if (isVerifyMode && res.user && onVerified) {
      onVerified(res.user);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>
            {isVerifyMode ? 'تأكيد البريد الإلكتروني' : 'استعادة كلمة المرور'}
          </Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            {isVerifyMode
              ? 'أرسل رمزًا مكوّنًا من 6 أرقام لتفعيل بريدك وتأمين حسابك.'
              : 'أدخل بريدك المؤكّد وسنرسل لك رمز استعادة صالحًا لمدة 10 دقائق.'}
          </Text>

          {step !== 'done' && (
            <>
              <TextInput
                style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                placeholder="البريد الإلكتروني"
                placeholderTextColor={theme.muted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                textAlign="right"
                editable={step === 'request'}
              />

              {step === 'verify' && (
                <>
                  <TextInput
                    style={[
                      styles.input,
                      { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text, textAlign: 'center' },
                    ]}
                    placeholder="رمز التحقق (6 أرقام)"
                    placeholderTextColor={theme.muted}
                    value={code}
                    onChangeText={setCode}
                    keyboardType="number-pad"
                    maxLength={6}
                    textAlign="center"
                  />
                  {!isVerifyMode && (
                    <TextInput
                      style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                      placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)"
                      placeholderTextColor={theme.muted}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      secureTextEntry
                      textAlign="right"
                    />
                  )}
                </>
              )}
            </>
          )}

          {!FEATURE_FLAGS.ENABLE_PHONE_OTP && isVerifyMode ? (
            <Text style={[styles.hint, { color: theme.muted }]}>
              تأكيد رقم الهاتف عبر SMS جاهز للتفعيل مستقبلًا عند ربط مزوّد الرسائل.
            </Text>
          ) : null}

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
            {step === 'request' && (
              <TouchableOpacity
                style={[styles.btnPrimary, { backgroundColor: theme.brand || '#6D28D9' }]}
                onPress={handleRequestOtp}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnPrimaryTxt}>إرسال الرمز</Text>}
              </TouchableOpacity>
            )}
            {step === 'verify' && (
              <TouchableOpacity
                style={[styles.btnPrimary, { backgroundColor: theme.brand || '#6D28D9' }]}
                onPress={handleConfirm}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.btnPrimaryTxt}>{isVerifyMode ? 'تأكيد البريد' : 'تغيير كلمة المرور'}</Text>
                )}
              </TouchableOpacity>
            )}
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
  hint: { fontSize: 12, textAlign: 'right', lineHeight: 18 },
  feedback: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  actions: { flexDirection: 'row-reverse', gap: 10, marginTop: 4 },
  btnPrimary: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnPrimaryTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  btnSecondary: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnSecondaryTxt: { fontSize: 14, fontWeight: '700' },
});

export default React.memo(PasswordResetModal);
