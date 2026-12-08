import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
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

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: theme.bg }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            style={{
              alignSelf: 'flex-end',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 10,
              backgroundColor: theme.cardSoft,
              marginBottom: 8,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>العودة للموقع</Text>
            <AppIcon name="arrowRight" size={14} color={theme.text} />
          </TouchableOpacity>
        ) : null}
        <View style={styles.brandBox}>
          <View style={[styles.logoBadge, { backgroundColor: '#0F172A' }]}>
            <AppIcon name="vault" size={28} color="#f97316" />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>شنطة التفوق</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            مذاكرتك لعبة.. وتحدّيك للمجموع النهائي • المنهج المصري
          </Text>
        </View>

        <View style={[styles.tabs, { backgroundColor: theme.cardSoft }]}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'login' && { backgroundColor: theme.primaryBright }]}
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
            style={[styles.tabBtn, tab === 'signup' && { backgroundColor: theme.primaryBright }]}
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
            <Text style={[styles.errText, { color: theme.rose }]}>{errorMsg}</Text>
            <AppIcon name="xCircle" size={16} color={theme.rose} />
          </View>
        ) : null}

        {tab === 'login' ? (
          <View style={styles.form}>
            <Text style={[styles.label, { color: theme.text }]}>رقم الموبايل أو البريد الإلكتروني</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="010xxxxxxxx أو example@mail.com"
              placeholderTextColor={theme.muted}
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              textAlign="right"
            />
            <Text style={[styles.label, { color: theme.text }]}>كلمة المرور</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="••••••••"
              placeholderTextColor={theme.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              textAlign="right"
            />
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.primaryBright }]}
              onPress={handleSubmitLogin}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <AppIcon name="arrowLeft" size={16} color="#fff" />
                  <Text style={styles.primaryBtnText}>تسجيل الدخول</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.demoBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
              onPress={handleGuestEntry}
              disabled={submitting}
            >
              <Text style={[styles.demoBtnText, { color: theme.text }]}>
                الدخول كزائر لتصفح التطبيق (الأسئلة تتطلب تسجيل دخول)
              </Text>
              <AppIcon name="compass" size={15} color={theme.primary} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.form}>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[
                  styles.roleBtn,
                  { backgroundColor: theme.cardSoft, borderColor: theme.border },
                  role === 'student' && { borderColor: theme.primaryBright, backgroundColor: theme.primarySoft },
                ]}
                onPress={() => setRole('student')}
              >
                <Text style={[styles.roleText, { color: role === 'student' ? theme.primary : theme.muted }]}>
                  طالب
                </Text>
                <AppIcon name="student" size={16} color={role === 'student' ? theme.primary : theme.muted} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.roleBtn,
                  { backgroundColor: theme.cardSoft, borderColor: theme.border },
                  role === 'teacher' && { borderColor: theme.primaryBright, backgroundColor: theme.primarySoft },
                ]}
                onPress={() => setRole('teacher')}
              >
                <Text style={[styles.roleText, { color: role === 'teacher' ? theme.primary : theme.muted }]}>
                  معلم
                </Text>
                <AppIcon name="teacher" size={16} color={role === 'teacher' ? theme.primary : theme.muted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: theme.text }]}>الاسم الكامل</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="مثال: يوسف أحمد"
              placeholderTextColor={theme.muted}
              value={name}
              onChangeText={setName}
              textAlign="right"
            />

            <Text style={[styles.label, { color: theme.text }]}>رقم الموبايل أو البريد الإلكتروني</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="010xxxxxxxx أو example@mail.com"
              placeholderTextColor={theme.muted}
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              textAlign="right"
            />

            <Text style={[styles.label, { color: theme.text }]}>كلمة المرور (4 أحرف أو أرقام على الأقل)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              placeholder="••••••••"
              placeholderTextColor={theme.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              textAlign="right"
            />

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
  container: { flexGrow: 1, justifyContent: 'center', padding: 16, paddingBottom: 40 },
  card: {
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  brandBox: { alignItems: 'center', marginBottom: 18 },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 24, fontWeight: '900' },
  subtitle: { fontSize: 12, fontWeight: '700', marginTop: 2, textAlign: 'center' },
  tabs: { flexDirection: 'row', borderRadius: 999, padding: 4, marginBottom: 14 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '800' },
  errBox: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  errText: { flex: 1, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  form: { gap: 10 },
  label: { fontSize: 12, fontWeight: '800', textAlign: 'right', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  primaryBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 10,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '900', color: '#fff' },
  demoBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    marginTop: 4,
  },
  demoBtnText: { fontSize: 12, fontWeight: '800' },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  roleText: { fontWeight: '800', fontSize: 13 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  hScroll: { gap: 6, paddingVertical: 2 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '700' },
  infoBox: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
  },
  infoText: { flex: 1, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  avatarBox: {
    width: '30%',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
  },
  avatarLabel: { fontSize: 12, fontWeight: '800' },
});
