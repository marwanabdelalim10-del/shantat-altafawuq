import React, { useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { adminPortalLogin } from '../../services/authRecoveryApi';

/**
 * Dedicated separate Admin Portal login modal (completely isolated from student login).
 * Requires OWNER_EMAILS match, password, and timing-safe OWNER_VERIFY_CODE on the server.
 */
function AdminLoginModal({ visible, theme, onClose, onAdminSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async () => {
    setErrorMsg('');
    if (!identifier.trim() || !password || !code.trim()) {
      setErrorMsg('أدخل البريد الإلكتروني وكلمة المرور ورمز الإدارة.');
      return;
    }
    setLoading(true);
    const res = await adminPortalLogin({ identifier: identifier.trim(), password, code: code.trim() });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر تسجيل دخول الإدارة.');
      return;
    }
    setPassword('');
    setCode('');
    onAdminSuccess?.(res.user);
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>بوابة دخول الإدارة</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            صفحة مخصصة لمالك المنصة لمتابعة استهلاك AI/TTS والاشتراكات والكوبونات.
          </Text>

          <TextInput
            style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="بريد الإدارة"
            placeholderTextColor={theme.muted}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            keyboardType="email-address"
            textAlign="right"
          />
          <TextInput
            style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="كلمة المرور"
            placeholderTextColor={theme.muted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textAlign="right"
          />
          <TextInput
            style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="رمز التحقق الإداري"
            placeholderTextColor={theme.muted}
            value={code}
            onChangeText={setCode}
            secureTextEntry
            textAlign="right"
          />

          {errorMsg ? <Text style={[styles.error, { color: theme.rose || '#E11D48' }]}>{errorMsg}</Text> : null}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.btnPrimary, { backgroundColor: '#14122B' }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.btnPrimaryTxt}>دخول الإدارة</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btnSecondary, { borderColor: theme.border }]} onPress={onClose}>
              <Text style={[styles.btnSecondaryTxt, { color: theme.text }]}>إلغاء</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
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
  error: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  actions: { flexDirection: 'row-reverse', gap: 10, marginTop: 4 },
  btnPrimary: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnPrimaryTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  btnSecondary: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnSecondaryTxt: { fontSize: 14, fontWeight: '700' },
});

export default React.memo(AdminLoginModal);
