import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import PasswordResetModal from '../components/auth/PasswordResetModal';
import AdminLoginModal from '../components/auth/AdminLoginModal';
import { SYSTEM_CONFIG, CATEGORY_AVATARS, GOVERNORATES, getTracksForGrade } from '../data/curriculum';
import { FEATURE_FLAGS } from '../config/featureFlags';
import {
  registerAccount,
  loginAccount,
  authenticateWithGoogle,
  completeGoogleProfile,
  verifyGoogleActivationOtp,
} from '../services/appBackend';

const GOOGLE_WEB_CLIENT_ID = String(process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '').trim();

const COUNTRY_CODES = [
  { code: '+20', label: 'مصر', short: 'EG' },
  { code: '+966', label: 'السعودية', short: 'SA' },
  { code: '+971', label: 'الإمارات', short: 'AE' },
  { code: '+965', label: 'الكويت', short: 'KW' },
  { code: '+974', label: 'قطر', short: 'QA' },
  { code: '+962', label: 'الأردن', short: 'JO' },
  { code: '+973', label: 'البحرين', short: 'BH' },
  { code: '+968', label: 'عُمان', short: 'OM' },
  { code: '+964', label: 'العراق', short: 'IQ' },
  { code: '+212', label: 'المغرب', short: 'MA' },
  { code: '+213', label: 'الجزائر', short: 'DZ' },
  { code: '+216', label: 'تونس', short: 'TN' },
  { code: '+249', label: 'السودان', short: 'SD' },
  { code: '+218', label: 'ليبيا', short: 'LY' },
];

export default function AuthScreen({ theme, onLogin, initialTab = 'login', initialRole = 'student', onBack }) {
  const [tab, setTab] = useState(initialTab);
  const [role, setRole] = useState(initialRole);
  const [identifier, setIdentifier] = useState('');
  const [countryCode, setCountryCode] = useState('+20');
  const [showCountryMenu, setShowCountryMenu] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [system, setSystem] = useState('thanawiya');
  const [grade, setGrade] = useState('3sec');
  const [track, setTrack] = useState('sci_bio');
  const [gov, setGov] = useState('القاهرة');
  const [showGovMenu, setShowGovMenu] = useState(false);
  const [avatarType, setAvatarType] = useState('science');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);
  // Google Sign-In 2-step onboarding state ('profile' -> 'otp')
  const [googleStep, setGoogleStep] = useState(null);
  const [googleTicket, setGoogleTicket] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleOtpCode, setGoogleOtpCode] = useState('');
  const [googleInfoMsg, setGoogleInfoMsg] = useState('');
  const googleBtnHostRef = useRef(null);
  const [showAdminModal, setShowAdminModal] = useState(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const search = String(window.location?.search || '');
      const pathname = String(window.location?.pathname || '').replace(/\/+$/, '');
      return search.includes('portal=admin') || pathname === '/admin-portal' || pathname === '/admin';
    }
    return false;
  });

  const activeSys = SYSTEM_CONFIG[system];
  const availableTracks = getTracksForGrade(system, grade);
  const isNoSplit = availableTracks.length === 1 && availableTracks[0].noSplit;
  const activeCountry = COUNTRY_CODES.find((c) => c.code === countryCode) || COUNTRY_CODES[0];
  const autoAvatarKey = role === 'teacher' ? 'teacher' : avatarType;
  const autoAvatar = CATEGORY_AVATARS[autoAvatarKey] || CATEGORY_AVATARS.science;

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

  const handleGoogleCredential = async (credential) => {
    if (!credential) return;
    setErrorMsg('');
    setGoogleInfoMsg('');
    setSubmitting(true);
    const res = await authenticateWithGoogle(credential);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (res.needsProfileCompletion) {
      setGoogleTicket(res.googleTicket || '');
      setGoogleEmail(res.googleUser?.email || '');
      setName('');
      setGoogleStep('profile');
      return;
    }
    if (res.user) onLogin(res.user);
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !GOOGLE_WEB_CLIENT_ID || googleStep) {
      return undefined;
    }
    let cancelled = false;
    const initGsi = () => {
      if (cancelled || !window.google?.accounts?.id) return;
      try {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_WEB_CLIENT_ID,
          callback: (resp) => {
            if (resp?.credential) handleGoogleCredential(resp.credential);
          },
          ux_mode: 'popup',
        });
        if (googleBtnHostRef.current) {
          googleBtnHostRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnHostRef.current, {
            type: 'standard',
            theme: theme.mode === 'light' ? 'outline' : 'filled_black',
            size: 'large',
            text: 'continue_with',
            shape: 'pill',
            locale: 'ar',
            width: 320,
          });
        }
      } catch {}
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener('load', initGsi);
      } else {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.defer = true;
        s.onload = initGsi;
        document.head.appendChild(s);
      }
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleStep, tab, theme.mode]);

  const handleGoogleSignInClick = () => {
    setErrorMsg('');
    if (!GOOGLE_WEB_CLIENT_ID) {
      setErrorMsg('تسجيل الدخول بحساب جوجل جاهز برمجيًا — أضف مفتاح Google Client ID في إعدادات المنصة لتفعيله فورًا، أو سجّل الآن بالبريد الإلكتروني.');
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt();
      } catch {
        setErrorMsg('تعذر فتح نافذة جوجل — تأكد من السماح بالنوافذ المنبثقة.');
      }
    }
  };

  const handleSubmitGoogleProfile = async () => {
    setErrorMsg('');
    setGoogleInfoMsg('');
    if (!String(name || '').trim() || String(name || '').trim().length < 2) {
      setErrorMsg('يرجى كتابة اسمك الكامل لاستكمال بيانات حسابك.');
      return;
    }
    setSubmitting(true);
    const res = await completeGoogleProfile({
      googleTicket,
      fullName: name,
      system,
      grade,
      track,
      gov,
      avatarType: autoAvatarKey,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setGoogleTicket(res.googleTicket || googleTicket);
    setGoogleEmail(res.email || googleEmail);
    setGoogleInfoMsg(`أرسلنا كود التفعيل (6 أرقام) إلى بريد جوجل الخاص بك: ${res.email || googleEmail}`);
    setGoogleStep('otp');
  };

  const handleSubmitGoogleOtp = async () => {
    setErrorMsg('');
    const cleanCode = String(googleOtpCode || '').replace(/\s+/g, '');
    if (cleanCode.length < 6) {
      setErrorMsg('أدخل كود التفعيل المكوّن من 6 أرقام المرسل على بريد جوجل.');
      return;
    }
    setSubmitting(true);
    const res = await verifyGoogleActivationOtp({
      googleTicket,
      code: cleanCode,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    if (res.user) onLogin(res.user);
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
    const digitsOnly = String(phoneNumber || '').replace(/[^\d]/g, '');
    const cleanEmail = String(email || '').trim().toLowerCase();
    let formattedPhone = '';
    if (digitsOnly) {
      if (countryCode === '+20') {
        const localEg = digitsOnly.startsWith('0') ? digitsOnly : `0${digitsOnly}`;
        formattedPhone = localEg;
      } else {
        const trimmed = digitsOnly.replace(/^0+/, '');
        formattedPhone = `${countryCode}${trimmed}`;
      }
    }
    const primaryIdentifier = formattedPhone || cleanEmail;
    if (!primaryIdentifier) {
      setErrorMsg('يرجى إدخال رقم الموبايل أو البريد الإلكتروني.');
      return;
    }

    setSubmitting(true);
    const res = await registerAccount({
      name,
      identifier: primaryIdentifier,
      phone: formattedPhone,
      email: cleanEmail,
      password,
      role,
      system,
      grade,
      track,
      gov,
      avatarType: role === 'teacher' ? 'teacher' : avatarType,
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
          Platform.OS === 'web'
            ? {
                boxShadow:
                  theme.mode === 'light'
                    ? '0 14px 36px rgba(19, 34, 41, 0.06), 0 1px 3px rgba(19, 34, 41, 0.03)'
                    : '0 20px 48px rgba(0, 0, 0, 0.45)',
              }
            : null,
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
          <View style={[styles.logoBadge, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logoImg}
              resizeMode="cover"
            />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>شنطة التفوق</Text>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            تعلّم بذكاء مع الذكاء الاصطناعي (AI) • طريقك للتفوق في المنهج المصري
          </Text>
        </View>

        <View style={[styles.tabs, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'login' && { backgroundColor: theme.tealSolid || theme.brand }]}
            onPress={() => {
              setTab('login');
              setGoogleStep(null);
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
              setGoogleStep(null);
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

        {!googleStep && tab === 'login' ? (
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
              style={{ alignSelf: 'flex-start', paddingVertical: 2 }}
              onPress={() => setShowResetModal(true)}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.primary }}>
                نسيت كلمة المرور؟
              </Text>
            </TouchableOpacity>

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

            {GOOGLE_WEB_CLIENT_ID && Platform.OS === 'web' ? (
              <View style={{ alignItems: 'center', marginVertical: 2 }}>
                <div ref={googleBtnHostRef} />
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.demoBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                onPress={handleGoogleSignInClick}
                disabled={submitting}
              >
                <AppIcon name="mail" size={16} color="#EA4335" />
                <Text style={[styles.demoBtnText, { color: theme.text }]}>
                  المتابعة بحساب جوجل (Google)
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : googleStep === 'profile' ? (
          <View style={styles.form}>
            <View style={[styles.infoBanner, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}>
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: theme.primary, textAlign: 'right' }}>
                ✅ تم تسجيل الدخول بحساب جوجل ({googleEmail}) — استكمل بياناتك الدراسية لإرسال كود التفعيل
              </Text>
            </View>

            <Text style={[styles.label, { color: theme.text }]}>✨ اختار اسم البطل اللي هيناديك بيه ريان</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
              value={name}
              onChangeText={setName}
              placeholder="مثال: د. أحمد، مهندس سيف، بطلة الطب سارة..."
              placeholderTextColor={theme.muted}
            />
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.muted, textAlign: 'right', marginTop: -4, marginBottom: 4 }}>
              الاسم ده هيظهر في لوحة الشرف ومعسكر المراجعة وتقارير التفوق 🏆
            </Text>

            <Text style={[styles.label, { color: theme.text }]}>النظام التعليمي</Text>
            <View style={styles.chipsRow}>
              {Object.keys(SYSTEM_CONFIG)
                .filter((key) => FEATURE_FLAGS.ENABLE_PREP_STAGE || key !== 'prep')
                .map((key) => {
                  const active = system === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[
                        styles.chip,
                        { backgroundColor: active ? theme.brand : theme.cardSoft, borderColor: active ? theme.brand : theme.border },
                      ]}
                      onPress={() => handleSystemChange(key)}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                        {SYSTEM_CONFIG[key].label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>

            <Text style={[styles.label, { color: theme.text }]}>الصف الدراسي</Text>
            <View style={styles.chipsRow}>
              {activeSys.grades.map((g) => {
                const active = grade === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    style={[
                      styles.chip,
                      { backgroundColor: active ? theme.brand : theme.cardSoft, borderColor: active ? theme.brand : theme.border },
                    ]}
                    onPress={() => handleGradeChange(g.id)}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                      {g.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {!isNoSplit && (
              <>
                <Text style={[styles.label, { color: theme.text }]}>الشعبة / المسار</Text>
                <View style={styles.chipsRow}>
                  {availableTracks.map((tr) => {
                    const active = track === tr.id;
                    return (
                      <TouchableOpacity
                        key={tr.id}
                        style={[
                          styles.chip,
                          { backgroundColor: active ? theme.brand : theme.cardSoft, borderColor: active ? theme.brand : theme.border },
                        ]}
                        onPress={() => handleTrackChange(tr)}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                          {tr.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.label, { color: theme.text }]}>المحافظة</Text>
            <TouchableOpacity
              style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, justifyContent: 'center' }]}
              onPress={() => setShowGovMenu((v) => !v)}
            >
              <Text style={{ color: theme.text, textAlign: 'right', fontWeight: '700' }}>{gov}</Text>
            </TouchableOpacity>
            {showGovMenu && (
              <ScrollView style={{ maxHeight: 160, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card }}>
                {GOVERNORATES.map((gName) => (
                  <TouchableOpacity
                    key={gName}
                    style={{ paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: theme.border }}
                    onPress={() => {
                      setGov(gName);
                      setShowGovMenu(false);
                    }}
                  >
                    <Text style={{ color: theme.text, textAlign: 'right', fontWeight: gName === gov ? '900' : '600' }}>{gName}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.brand || theme.primaryBright, marginTop: 8 }]}
              onPress={handleSubmitGoogleProfile}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>حفظ البيانات وإرسال كود التفعيل على جوجل ←</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : googleStep === 'otp' ? (
          <View style={styles.form}>
            <View style={[styles.infoBanner, { backgroundColor: theme.tealSoft || theme.primarySoft, borderColor: theme.tealBorder || theme.primaryBright }]}>
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: theme.teal || theme.primary, textAlign: 'right', lineHeight: 22 }}>
                📩 {googleInfoMsg || `أدخل كود التفعيل (6 أرقام) المرسل إلى بريد جوجل: ${googleEmail}`}
              </Text>
            </View>

            <Text style={[styles.label, { color: theme.text }]}>كود تفعيل الحساب (6 أرقام)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.cardSoft,
                  borderColor: theme.border,
                  color: theme.text,
                  textAlign: 'center',
                  letterSpacing: 6,
                  fontSize: 20,
                  fontWeight: '900',
                },
              ]}
              value={googleOtpCode}
              onChangeText={setGoogleOtpCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
              placeholderTextColor={theme.muted}
            />

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: '#059669', marginTop: 8 }]}
              onPress={handleSubmitGoogleOtp}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>تفعيل الحساب والدخول إلى المنصة ✓</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={{ alignSelf: 'center', paddingVertical: 8 }}
              onPress={handleSubmitGoogleProfile}
              disabled={submitting}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.primary }}>
                إعادة إرسال كود التفعيل إلى بريد جوجل 🔄
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.form}>
            {GOOGLE_WEB_CLIENT_ID && Platform.OS === 'web' ? (
              <View style={{ alignItems: 'center', marginBottom: 4 }}>
                <div ref={googleBtnHostRef} />
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.demoBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border, marginBottom: 4 }]}
                onPress={handleGoogleSignInClick}
                disabled={submitting}
              >
                <AppIcon name="mail" size={16} color="#EA4335" />
                <Text style={[styles.demoBtnText, { color: theme.text }]}>
                  التسجيل السريع بحساب جوجل (Google)
                </Text>
              </TouchableOpacity>
            )}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              <Text style={[styles.dividerText, { color: theme.muted }]}>أو أنشئ حسابًا بالبريد والموبايل</Text>
              <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            </View>
            {FEATURE_FLAGS.ENABLE_TEACHER_FLOW && (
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
            )}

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
              <Text style={[styles.label, { color: theme.text }]}>رقم الموبايل</Text>
              <View style={styles.phoneRow}>
                <TouchableOpacity
                  style={[
                    styles.countryBtn,
                    {
                      backgroundColor: theme.cardSoft,
                      borderColor: showCountryMenu ? (theme.teal || theme.brand) : theme.border,
                    },
                  ]}
                  onPress={() => {
                    setShowCountryMenu((v) => !v);
                    setShowGovMenu(false);
                  }}
                >
                  <Text style={[styles.countryBtnText, { color: theme.text }]}>
                    {activeCountry.code} ({activeCountry.label})
                  </Text>
                  <AppIcon name="chevronDown" size={14} color={theme.muted} />
                </TouchableOpacity>
                <TextInput
                  style={[inputStyle('signup_phone'), { flex: 1 }]}
                  placeholder={countryCode === '+20' ? '10xxxxxxxx' : 'رقم الموبايل بدون كود الدولة'}
                  placeholderTextColor={theme.muted}
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  onFocus={() => setFocusedField('signup_phone')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  textAlign="right"
                />
              </View>
              {showCountryMenu && (
                <View style={[styles.dropdownList, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled>
                    {COUNTRY_CODES.map((c) => {
                      const active = c.code === countryCode;
                      return (
                        <TouchableOpacity
                          key={c.code}
                          style={[
                            styles.dropdownItem,
                            active && { backgroundColor: theme.tealSoft || theme.primarySoft },
                          ]}
                          onPress={() => {
                            setCountryCode(c.code);
                            setShowCountryMenu(false);
                          }}
                        >
                          <Text style={[styles.dropdownCode, { color: active ? (theme.teal || theme.primary) : theme.muted }]}>
                            {c.code}
                          </Text>
                          <Text style={[styles.dropdownText, { color: active ? (theme.teal || theme.primary) : theme.text }]}>
                            {c.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: theme.text }]}>البريد الإلكتروني (الإيميل)</Text>
              <TextInput
                style={inputStyle('signup_email')}
                placeholder="example@mail.com"
                placeholderTextColor={theme.muted}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('signup_email')}
                onBlur={() => setFocusedField(null)}
                keyboardType="email-address"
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
                  {Object.keys(SYSTEM_CONFIG)
                    .filter((key) => FEATURE_FLAGS.ENABLE_PREP_STAGE || key !== 'prep')
                    .map((key) => {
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

                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: theme.text }]}>المحافظة (كل محافظات مصر)</Text>
                  <TouchableOpacity
                    style={[
                      styles.selectTrigger,
                      {
                        backgroundColor: theme.cardSoft,
                        borderColor: showGovMenu ? (theme.teal || theme.brand) : theme.border,
                      },
                    ]}
                    onPress={() => {
                      setShowGovMenu((v) => !v);
                      setShowCountryMenu(false);
                    }}
                  >
                    <AppIcon name="chevronDown" size={16} color={theme.muted} />
                    <Text style={[styles.selectTriggerText, { color: theme.text }]}>{gov}</Text>
                  </TouchableOpacity>

                  {showGovMenu && (
                    <View style={[styles.dropdownList, { backgroundColor: theme.card, borderColor: theme.border }]}>
                      <ScrollView style={{ maxHeight: 210 }} nestedScrollEnabled>
                        {GOVERNORATES.map((gName) => {
                          const active = gov === gName;
                          return (
                            <TouchableOpacity
                              key={gName}
                              style={[
                                styles.dropdownItem,
                                active && { backgroundColor: theme.tealSoft || theme.primarySoft },
                              ]}
                              onPress={() => {
                                setGov(gName);
                                setShowGovMenu(false);
                              }}
                            >
                              {active ? <AppIcon name="checkCircle" size={15} color={theme.teal || theme.primary} /> : <View style={{ width: 15 }} />}
                              <Text style={[styles.dropdownText, { color: active ? (theme.teal || theme.primary) : theme.text }]}>
                                {gName}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Auto-Assigned Category Icon Badge based on Track */}
                <View style={[styles.autoAvatarRow, { backgroundColor: theme.tealSoft || theme.primarySoft, borderColor: theme.tealBorder || theme.border }]}>
                  <View style={[styles.autoAvatarIcon, { backgroundColor: theme.card }]}>
                    <AppIcon name={autoAvatar.iconName} size={20} color={theme.teal || theme.primary} />
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={[styles.autoAvatarTitle, { color: theme.text }]}>
                      أيقونة الفئة: {autoAvatar.label}
                    </Text>
                    <Text style={[styles.autoAvatarSub, { color: theme.muted }]}>
                      تُحدَّد تلقائيًا حسب المسار أو الشعبة المختارة
                    </Text>
                  </View>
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
          </View>
        )}
      </View>

      <PasswordResetModal
        visible={showResetModal}
        theme={theme}
        mode="reset"
        defaultEmail={identifier.includes('@') ? identifier : ''}
        onClose={() => setShowResetModal(false)}
      />

      <AdminLoginModal
        visible={showAdminModal}
        theme={theme}
        onClose={() => setShowAdminModal(false)}
        onAdminSuccess={(adminUser) => onLogin(adminUser)}
      />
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
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countryBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countryBtnText: { fontSize: 13, fontWeight: '700' },
  selectTrigger: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectTriggerText: { fontSize: 14.5, fontWeight: '700', textAlign: 'right' },
  dropdownList: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  dropdownText: { fontSize: 14, fontWeight: '700', textAlign: 'right' },
  dropdownCode: { fontSize: 13, fontWeight: '700' },
  autoAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  autoAvatarIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoAvatarTitle: { fontSize: 13.5, fontWeight: '800', textAlign: 'right' },
  autoAvatarSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  logoImg: { width: 58, height: 58, borderRadius: 16 },
});
