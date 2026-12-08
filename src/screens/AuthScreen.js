import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { SYSTEM_CONFIG, CATEGORY_AVATARS, GOVERNORATES, getTracksForGrade } from '../data/curriculum';
import { registerAccount, loginAccount, enterAsGuest } from '../services/appBackend';

export default function AuthScreen({ theme, onLogin, initialTab = 'login', initialRole = 'student', onBack }) {
  const [tab, setTab] = useState(initialTab);
  const [role, setRole] = useState(initialRole);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [system, setSystem] = useState('thanawiya');
  const [grade, setGrade] = useState('3sec');
  const [track, setTrack] = useState('sci_bio');
  const [gov, setGov] = useState('القاهرة');
  const [avatarType, setAvatarType] = useState('science');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const activeSys = SYSTEM_CONFIG[system];
  const availableTracks = getTracksForGrade(system, grade);
  const isNoSplit = availableTracks.length === 1 && availableTracks[0].noSplit;

  const handleSystemChange = (sysKey) => {
    setSystem(sysKey);
    const s = SYSTEM_CONFIG[sysKey];
    const firstGrade = s.grades[0].id;
    setGrade(firstGrade);
    const trs = getTracksForGrade(sysKey, firstGrade);
    setTrack(trs[0].id);
    setAvatarType(trs[0].defaultAvatar);
  };

  const handleGradeChange = (gradeId) => {
    setGrade(gradeId);
    const trs = getTracksForGrade(system, gradeId);
    setTrack(trs[0].id);
    setAvatarType(trs[0].defaultAvatar);
  };

  const handleTrackChange = (tr) => {
    setTrack(tr.id);
    setAvatarType(tr.defaultAvatar);
  };

  const handleGuestEntry = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const guest = await enterAsGuest({ system, grade, track });
    setSubmitting(false);
    onLogin(guest);
  };

  const handleSubmitLogin = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const res = await loginAccount({ identifier, password });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    onLogin(res.user);
  };

  const handleSubmitSignup = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const res = await registerAccount({
      name,
      identifier,
      password,
      role,
      system,
      grade,
      track,
      gov,
      avatarType,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    onLogin({ ...res.user, isNewSignup: true });
  };

  const inputStyle = (field) => [
    styles.input,
    {
      backgroundColor: theme.cardSoft,
      borderColor: focusedField === field ? theme.brand || theme.primaryBright : theme.border,
      color: theme.text,
    },
    Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={[styles.container, { backgroundColor: theme.bg }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.card,
          {
            maxWidth: tab === 'signup' ? 520 : 440,
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
      >
        {onBack ? (
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={onBack}
              style={[styles.backBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
            >
              <AppIcon name="arrowRight" size={14} color={theme.text} />
              <Text style={[styles.backBtnText, { color: theme.text }]}>العودة للموقع</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.brandBox}>
          <View style={[styles.logoBadge, { backgroundColor: '#0F172A', borderColor: theme.brandAccent || '#F97316' }]}>
            <AppIcon name="vault" size={30} color="#F97316" />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>شنطة التفوق</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            مذاكرتك لعبة.. وتحدّيك للمجموع النهائي • المنهج المصري
          </Text>
        </View>

        <View style={[styles.tabs, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'login' && { backgroundColor: theme.brand || theme.primaryBright }]}
            onPress={() => {
              setTab('login');
              setErrorMsg('');
            }}
          >
            <Text style={[styles.tabText, { color: tab === 'login' ? '#fff' : theme.muted }]}>
              تسجيل الدخول
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'signup' && { backgroundColor: theme.brand || theme.primaryBright }]}
            onPress={() => {
              setTab('signup');
              setErrorMsg('');
            }}
          >
            <Text style={[styles.tabText, { color: tab === 'signup' ? '#fff' : theme.muted }]}>
              إنشاء حساب جديد
            </Text>
          </TouchableOpacity>
        </View>

        {errorMsg ? (
          <View style={[styles.errBox, { backgroundColor: theme.roseSoft, borderColor: theme.rose }]}>
            <AppIcon name="xCircle" size={18} color={theme.rose} />
            <Text style={[styles.errText, { color: theme.rose }]}>{errorMsg}</Text>
          </View>
        ) : null}

        {tab === 'login' ? (
          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.text }]}>رقم الموبايل أو البريد الإلكتروني</Text>
              <TextInput
                style={inputStyle('identifier')}
                placeholder="010xxxxxxxx أو example@mail.com"
                placeholderTextColor={theme.muted}
                value={identifier}
                onChangeText={setIdentifier}
                onFocus={() => setFocusedField('identifier')}
                onBlur={() => setFocusedField(null)}
                autoCapitalize="none"
                textAlign="right"
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: theme.text }]}>كلمة المرور</Text>
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  <Text style={[styles.togglePassText, { color: theme.brandAccent || theme.primary }]}>
                    {showPassword ? 'إخفاء' : 'إظهار'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={inputStyle('password')}
                placeholder="••••••••"
                placeholderTextColor={theme.muted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.brand || theme.primaryBright }]}
              onPress={handleSubmitLogin}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.primaryBtnText}>تسجيل الدخول</Text>
                  <AppIcon name="arrowLeft" size={17} color="#fff" />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              <Text style={[styles.dividerText, { color: theme.muted }]}>أو</Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            </View>

            <TouchableOpacity
              style={[styles.demoBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              onPress={handleGuestEntry}
              disabled={submitting}
            >
              <AppIcon name="compass" size={16} color={theme.brandAccent || theme.primary} />
              <Text style={[styles.demoBtnText, { color: theme.text }]}>
                الدخول كزائر لتصفح التطبيق
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.form}>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[
                  styles.roleBtn,
                  { backgroundColor: theme.cardSoft, borderColor: theme.border },
                  role === 'student' && { borderColor: theme.brand || theme.primaryBright, backgroundColor: theme.primarySoft },
                ]}
                onPress={() => setRole('student')}
              >
                <AppIcon name="student" size={17} color={role === 'student' ? theme.primary : theme.muted} />
                <Text style={[styles.roleText, { color: role === 'student' ? theme.primary : theme.muted }]}>
                  طالب
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.roleBtn,
                  { backgroundColor: theme.cardSoft, borderColor: theme.border },
                  role === 'teacher' && { borderColor: theme.brand || theme.primaryBright, backgroundColor: theme.primarySoft },
                ]}
                onPress={() => setRole('teacher')}
              >
                <AppIcon name="teacher" size={17} color={role === 'teacher' ? theme.primary : theme.muted} />
                <Text style={[styles.roleText, { color: role === 'teacher' ? theme.primary : theme.muted }]}>
                  معلم
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.text }]}>الاسم الكامل</Text>
              <TextInput
                style={inputStyle('name')}
                placeholder="مثال: يوسف أحمد"
                placeholderTextColor={theme.muted}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.text }]}>رقم الموبايل أو البريد الإلكتروني</Text>
              <TextInput
                style={inputStyle('signup_id')}
                placeholder="010xxxxxxxx أو example@mail.com"
                placeholderTextColor={theme.muted}
                value={identifier}
                onChangeText={setIdentifier}
                onFocus={() => setFocusedField('signup_id')}
                onBlur={() => setFocusedField(null)}
                autoCapitalize="none"
                textAlign="right"
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: theme.text }]}>كلمة المرور (8 أحرف أو أرقام على الأقل)</Text>
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  <Text style={[styles.togglePassText, { color: theme.brandAccent || theme.primary }]}>
                    {showPassword ? 'إخفاء' : 'إظهار'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={inputStyle('signup_pass')}
                placeholder="••••••••"
                placeholderTextColor={theme.muted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('signup_pass')}
                onBlur={() => setFocusedField(null)}
                textAlign="right"
              />
            </View>

            {role === 'student' && (
              <>
                <Text style={[styles.label, { color: theme.text }]}>النظام الدراسي</Text>
                <View style={styles.chipRow}>
                  {Object.keys(SYSTEM_CONFIG).map((key) => {
                    const active = system === key;
                    return (
                      <TouchableOpacity
                        key={key}
                        style={[
                          styles.chip,
                          { backgroundColor: theme.cardSoft, borderColor: theme.border },
                          active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                        ]}
                        onPress={() => handleSystemChange(key)}
                      >
                        <Text style={[styles.chipText, { color: active ? theme.primary : theme.muted }]}>
                          {SYSTEM_CONFIG[key].label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: theme.text }]}>الصف الدراسي</Text>
                <View style={styles.chipRow}>
                  {activeSys.grades.map((g) => {
                    const active = grade === g.id;
                    return (
                      <TouchableOpacity
                        key={g.id}
                        style={[
                          styles.chip,
                          { backgroundColor: theme.cardSoft, borderColor: theme.border },
                          active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                        ]}
                        onPress={() => handleGradeChange(g.id)}
                      >
                        <Text style={[styles.chipText, { color: active ? theme.primary : theme.muted }]}>
                          {g.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: theme.text }]}>المسار / الشعبة</Text>
                {isNoSplit ? (
                  <View style={[styles.infoBox, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}>
                    <Text style={[styles.infoText, { color: theme.primary }]}>
                      {availableTracks[0].name} — جميع المواد الأساسية مقررة بدون تشعيب
                    </Text>
                    <AppIcon name="info" size={16} color={theme.primary} />
                  </View>
                ) : (
                  <View style={styles.chipRow}>
                    {availableTracks.map((tr) => {
                      const active = track === tr.id;
                      return (
                        <TouchableOpacity
                          key={tr.id}
                          style={[
                            styles.chip,
                            { backgroundColor: theme.cardSoft, borderColor: theme.border },
                            active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                          ]}
                          onPress={() => handleTrackChange(tr)}
                        >
                          <Text style={[styles.chipText, { color: active ? theme.primary : theme.muted }]}>
                            {tr.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <Text style={[styles.label, { color: theme.text }]}>المحافظة</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
                  {GOVERNORATES.map((gName) => {
                    const active = gov === gName;
                    return (
                      <TouchableOpacity
                        key={gName}
                        style={[
                          styles.chip,
                          { backgroundColor: theme.cardSoft, borderColor: theme.border },
                          active && { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright },
                        ]}
                        onPress={() => setGov(gName)}
                      >
                        <Text style={[styles.chipText, { color: active ? theme.primary : theme.muted }]}>{gName}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <Text style={[styles.label, { color: theme.text }]}>أيقونة الفئة الدراسية</Text>
                <View style={styles.avatarGrid}>
                  {['science', 'math', 'arts', 'bac', 'prep'].map((k) => {
                    const av = CATEGORY_AVATARS[k];
                    const selected = avatarType === k;
                    return (
                      <TouchableOpacity
                        key={k}
                        style={[
                          styles.avatarBox,
                          { backgroundColor: theme.cardSoft, borderColor: theme.border },
                          selected && { borderColor: theme.primaryBright, backgroundColor: theme.primarySoft },
                        ]}
                        onPress={() => setAvatarType(k)}
                      >
                        <AppIcon name={av.iconName} size={22} color={selected ? theme.primary : theme.muted} />
                        <Text style={[styles.avatarLabel, { color: theme.text }]}>{av.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]}
              onPress={handleSubmitSignup}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <AppIcon name="rocket" size={16} color="#fff" />
                  <Text style={styles.primaryBtnText}>إنشاء الحساب وبدء التفوق</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.demoBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              onPress={handleGuestEntry}
              disabled={submitting}
            >
              <Text style={[styles.demoBtnText, { color: theme.text }]}>
                أو تصفّح التطبيق كزائر أولاً
              </Text>
              <AppIcon name="compass" size={15} color={theme.primary} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 28,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 24,
    padding: 26,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 6,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  backBtnText: { fontSize: 12, fontWeight: '800' },
  brandBox: { alignItems: 'center', marginBottom: 22 },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 26, fontWeight: '900' },
  subtitle: { fontSize: 13, fontWeight: '700', marginTop: 4, textAlign: 'center', lineHeight: 20 },
  tabs: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginBottom: 18,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  tabText: { fontSize: 14, fontWeight: '800' },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  errText: { flex: 1, fontSize: 13, fontWeight: '800', textAlign: 'right', lineHeight: 19 },
  form: { gap: 14 },
  fieldGroup: { gap: 6 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  togglePassText: { fontSize: 12, fontWeight: '800' },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  primaryBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 6,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '900', color: '#fff' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12, fontWeight: '700' },
  demoBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  demoBtnText: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 1.5,
  },
  roleText: { fontWeight: '800', fontSize: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start' },
  hScroll: { gap: 6, paddingVertical: 2 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  chipText: { fontSize: 12, fontWeight: '700' },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  infoText: { flex: 1, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  avatarBox: {
    width: '31%',
    borderWidth: 1.5,
    borderRadius: 13,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 5,
  },
  avatarLabel: { fontSize: 12, fontWeight: '800' },
});
