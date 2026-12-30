import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
  useWindowDimensions,
  Image,
  Platform,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import TutorMascot3D from '../components/TutorMascot3D';
import { FEATURE_FLAGS } from '../config/featureFlags';
import { AR_STRINGS } from '../i18n/strings.ar';
import { APK_INSTALL_URL } from '../services/appBackend';

const FEATURES = [
  {
    icon: 'teacher',
    title: 'معلّمك الذكي بالذكاء الاصطناعي (AI)',
    desc: 'يعتمد على الذكاء الاصطناعي لشرح كل درس بالكامل بالصوت المصري والسبورة التفاعلية الذكية، مع إمكانية طرح سؤالك بالصوت أو بصورة المسألة.',
  },
  {
    icon: 'compass',
    title: 'خريطة الكنز المتدرّجة بدون تكرار',
    desc: 'مسار ذكي ينقلك من درس لآخر ومن وحدة لأخرى بتدرّج مدروس من السهل إلى المستويات العليا بدون تكرار للأسئلة.',
  },
  {
    icon: 'rocket',
    title: 'غرف تحدّي خاصة مع أصدقائك',
    desc: 'أنشئ غرفة خاصة بكود من 4 أرقام وشاركها مع زمايلك في نفس الصف لتتنافسوا على نفس الأسئلة لحظيًا حتى 4 طلاب.',
  },
  {
    icon: 'checkCircle',
    title: AR_STRINGS.landing.verifiedFeatureTitle,
    desc: AR_STRINGS.landing.verifiedFeatureDesc,
  },
  {
    icon: 'zap',
    title: 'تحدّي الـ 5 دقايق ودوري المحافظات',
    desc: 'تدريبات سريعة تحفظ سلسلة التزامك اليومي، وامتحانات شاملة تجمع بها النقاط وتنافس طلاب محافظتك على صدارة الجمهورية.',
  },
  {
    icon: 'shield',
    title: 'بيئة آمنة وتجربة مجانية مرنة',
    desc: 'تصفّح المنصة كزائر أو أنشئ حسابك المجاني لحفظ تقدمك — بيئة تعليمية هادئة وموثوقة للطلاب وأولياء الأمور بدون إعلانات.',
  },
];

const STATS = [
  { val: 'شرح بالـ AI', label: 'معلّم ذكي بسبورة حية وصوت مصري' },
  { val: 'بنك ضخم', label: 'أسئلة متدرّجة تقودك بثقة للتفوق' },
  { val: 'ثانوي وبكالوريا', label: 'مطابق للمنهج المصري المعتمد 100%' },
  { val: 'غرف تحدّي', label: 'تنافس لحظي مع صحابك حتى 4 طلاب' },
];

export default function LandingScreen({
  theme,
  onToggleTheme,
  onGoLogin,
  onGoSignup,
  onGoSignupTeacher,
  onEnterGuest,
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const isTablet = width >= 600;

  const handleDownloadApk = () => {
    Linking.openURL(APK_INSTALL_URL).catch(() => {});
  };

  const isLight = theme.mode === 'light';
  const cardWebShadow =
    Platform.OS === 'web'
      ? {
          boxShadow: isLight
            ? '0 10px 30px rgba(45, 27, 105, 0.055), 0 1px 2px rgba(45, 27, 105, 0.03)'
            : '0 18px 44px rgba(0, 0, 0, 0.45)',
        }
      : null;
  const heroWebBg =
    Platform.OS === 'web'
      ? {
          backgroundImage: isLight
            ? 'linear-gradient(248deg, #F5EEFF 0%, #E4E7FF 52%, #C9F3FA 100%)'
            : 'linear-gradient(248deg, #1E1342 0%, #261A59 55%, #14324E 100%)',
          boxShadow: isLight
            ? '0 16px 40px rgba(109, 40, 217, 0.11), inset 0 1px 0 rgba(255,255,255,0.75)'
            : '0 20px 46px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(167,139,250,0.18)',
        }
      : null;

  return (
    <ScrollView
      style={[styles.page, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Full-Width Navigation Bar */}
      <View
        style={[
          styles.navbarWrap,
          {
            backgroundColor: isLight ? 'rgba(255,255,255,0.90)' : 'rgba(18,15,36,0.90)',
            borderBottomColor: theme.border,
          },
          Platform.OS === 'web' ? { backdropFilter: 'blur(16px)' } : null,
        ]}
      >
        <View style={styles.container}>
          <View style={styles.navbar}>
            <View style={styles.navActions}>
              <TouchableOpacity
                style={[styles.navPrimaryBtn, { backgroundColor: theme.brand }]}
                onPress={onGoSignup}
              >
                <Text style={styles.navPrimaryText}>إنشاء حساب</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.navGhostBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                onPress={onGoLogin}
              >
                <Text style={[styles.navGhostText, { color: theme.text }]}>تسجيل الدخول</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.themeBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
                onPress={onToggleTheme}
              >
                <AppIcon name={isLight ? 'moon' : 'sun'} size={15} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.brandRow}>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.brandTitle, { color: theme.text }]}>شنطة التفوق</Text>
                <Text style={[styles.brandSub, { color: theme.muted }]}>تعلّم بذكاء مع الذكاء الاصطناعي (AI) • طريقك للتفوق في المنهج المصري</Text>
              </View>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.brandLogo}
                resizeMode="cover"
              />
            </View>
          </View>
        </View>
      </View>

      {/* Hero Section — Calm Warm Academy Sage-Mint Banner with Transparent Pixar 3D Mascot */}
      <View style={styles.container}>
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.heroBg || theme.card,
              borderColor: theme.heroBorder || theme.border,
              flexDirection: isWide ? 'row-reverse' : 'column',
              padding: isWide ? 34 : 22,
            },
            heroWebBg,
          ]}
        >
          {/* Hero Copy & Primary CTAs */}
          <View style={[styles.heroTextCol, !isWide && { width: '100%' }]}>
            <View
              style={[
                styles.heroBadge,
                {
                  backgroundColor: isLight ? 'rgba(255,255,255,0.62)' : 'rgba(20,184,166,0.16)',
                  borderColor: theme.tealBorder || theme.border,
                },
              ]}
            >
              <AppIcon name="award" size={14} color={theme.teal || theme.primary} />
              <Text style={[styles.heroBadgeText, { color: theme.teal || theme.primary }]}>
                جميع دروس الترم الأول مفتوحة الآن • 2026–2027
              </Text>
            </View>

            <Text style={[styles.heroTitle, { color: theme.text, fontSize: isWide ? 34 : 25, lineHeight: isWide ? 48 : 36 }]}>
              رحلتك للتفوق تبدأ بهدوء وثقة
            </Text>

            <Text style={[styles.heroDesc, { color: isLight ? '#243B42' : '#CBD5E1' }]}>
              {AR_STRINGS.landing.heroDesc}
            </Text>

            <View style={[styles.ctaRow, { flexDirection: isTablet ? 'row-reverse' : 'column' }]}>
              <TouchableOpacity
                style={[
                  styles.heroPrimaryBtn,
                  { backgroundColor: theme.brand },
                  Platform.OS === 'web' ? { boxShadow: '0 6px 18px rgba(189, 65, 22, 0.28)' } : null,
                ]}
                onPress={onGoSignup}
              >
                <AppIcon name="student" size={17} color="#fff" />
                <Text style={styles.heroPrimaryText}>أنا طالب — ابدأ المذاكرة</Text>
              </TouchableOpacity>

              {FEATURE_FLAGS.ENABLE_TEACHER_FLOW && (
                <TouchableOpacity
                  style={[
                    styles.heroSecondaryBtn,
                    {
                      backgroundColor: isLight ? 'rgba(255,255,255,0.68)' : 'rgba(15,23,42,0.55)',
                      borderColor: theme.tealBorder || theme.border,
                    },
                  ]}
                  onPress={onGoSignupTeacher || onGoSignup}
                >
                  <AppIcon name="teacher" size={17} color={theme.teal || theme.blue} />
                  <Text style={[styles.heroSecondaryText, { color: theme.text }]}>أنا مدرس — إدارة طلابي</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={{ alignSelf: 'flex-end', flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingVertical: 4 }}
              onPress={onEnterGuest}
            >
              <AppIcon name="compass" size={15} color={theme.teal || theme.primary} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: isLight ? '#1F4B47' : '#94A3B8' }}>
                أو تصفّح المنصة الآن كزائر بدون حساب
              </Text>
            </TouchableOpacity>
          </View>

          {/* Original Lightweight Animated 3D Mascot */}
          <View style={[styles.heroVisual, { width: isWide ? 260 : '100%' }]}>
            {Platform.OS === 'web' ? (
              <TutorMascot3D state="idle" subjectId="physics" size={200} />
            ) : (
              <Image
                source={require('../../assets/icon.png')}
                style={{ width: 140, height: 140, borderRadius: 28 }}
                resizeMode="cover"
              />
            )}
            <TouchableOpacity
              style={[
                styles.downloadApkBtn,
                {
                  backgroundColor: isLight ? 'rgba(255,255,255,0.82)' : 'rgba(15,23,42,0.72)',
                  borderColor: theme.tealBorder || theme.border,
                },
              ]}
              onPress={handleDownloadApk}
            >
              <AppIcon name="rocket" size={15} color={theme.teal || theme.primary} />
              <Text style={[styles.downloadApkText, { color: theme.text }]}>تطبيق الأندرويد (APK)</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Stats Row */}
        <View style={[styles.statsGrid, { flexDirection: isTablet ? 'row-reverse' : 'row' }]}>
          {STATS.map((st, i) => (
            <View
              key={i}
              style={[
                styles.statCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  width: isTablet ? '23.5%' : '48%',
                },
                cardWebShadow,
              ]}
            >
              <Text style={[styles.statVal, { color: theme.teal || theme.primary }]}>{st.val}</Text>
              <Text style={[styles.statLbl, { color: theme.muted }]}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* Dedicated AI Tutor Spotlight Section — Cosmic Lavender Glass */}
        <View
          style={[
            styles.aiSpotlight,
            {
              backgroundColor: theme.chalkboardBg || '#141736',
              borderColor: theme.chalkboardBorder || 'rgba(139, 92, 246, 0.46)',
            },
            Platform.OS === 'web'
              ? {
                  backgroundImage:
                    'radial-gradient(circle at 80% 25%, rgba(139, 92, 246, 0.22), transparent 52%), radial-gradient(circle at 18% 85%, rgba(6, 182, 212, 0.16), transparent 50%), linear-gradient(rgba(196, 181, 253, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(196, 181, 253, 0.05) 1px, transparent 1px)',
                  backgroundSize: '100% 100%, 100% 100%, 24px 24px, 24px 24px',
                }
              : null,
          ]}
        >
          <View style={[styles.aiSpotlightBadge, { backgroundColor: '#8B5CF6' }]}>
            <AppIcon name="teacher" size={14} color="#FFFFFF" />
            <Text style={[styles.aiSpotlightBadgeText, { color: '#FFFFFF' }]}>الميزة الأقوى • مدعوم بالذكاء الاصطناعي (AI)</Text>
          </View>
          <Text style={styles.aiSpotlightTitle}>
            معلّمك الذكي بالـ AI — يشرحلك المنهج كأنه قاعد معاك في البيت
          </Text>
          <Text style={styles.aiSpotlightDesc}>
            تعتمد «شنطة التفوق» على الذكاء الاصطناعي لتقديم شرح كامل وموحّد لكل درس في المنهج المصري المعتمد، مع سبورة تفاعلية تشرحلك الرموز والقوانين، ومناقشة فورية لأي سؤال يقف قدامك.
          </Text>
          <View style={[styles.aiBulletsRow, { flexDirection: isTablet ? 'row-reverse' : 'column' }]}>
            {[
              { icon: 'play', title: 'شرح صوتي مصري + سبورة ذكية', desc: 'الدرس متقسّم 5 مراحل واضحة مع رموز تفاعلية وتريكات الامتحانات.' },
              { icon: 'help', title: 'اسأل بالصوت أو صوّر السؤال', desc: 'ابعت فويس أو صورة أي مسألة والـ AI يشرحلك الحل خطوة بخطوة.' },
              { icon: 'award', title: 'مراجعة شهرية وحل فوري', desc: 'زيتونة كل وحدة وتدريبات متدرّجة تقفّل بيها أعلى الدرجات.' },
            ].map((item, i) => (
              <View key={i} style={styles.aiBulletCard}>
                <View style={styles.aiBulletIcon}>
                  <AppIcon name={item.icon} size={17} color="#34D399" />
                </View>
                <Text style={styles.aiBulletTitle}>{item.title}</Text>
                <Text style={styles.aiBulletDesc}>{item.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Features Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>كل الأدوات اللي محتاجها عشان تتفوّق في مكان واحد</Text>
          <Text style={[styles.sectionSub, { color: theme.muted }]}>
            شرح بالذكاء الاصطناعي، خريطة كنز ذكية، غرف تنافس مع أصحابك، وبنك أسئلة ضخم مطابق للمنهج المصري المعتمد
          </Text>
        </View>

        <View style={styles.featuresGrid}>
          {FEATURES.map((f, idx) => (
            <View
              key={idx}
              style={[
                styles.featureCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  width: isWide ? '31.8%' : isTablet ? '48.5%' : '100%',
                },
                cardWebShadow,
              ]}
            >
              <View style={[styles.featureIconBox, { backgroundColor: theme.tealSoft || theme.primarySoft }]}>
                <AppIcon name={f.icon} size={20} color={theme.teal || theme.primary} />
              </View>
              <Text style={[styles.featureTitle, { color: theme.text }]}>{f.title}</Text>
              <Text style={[styles.featureDesc, { color: theme.muted }]}>{f.desc}</Text>
            </View>
          ))}
        </View>

        {/* How it works / Steps Banner — Cosmic Lavender */}
        <View
          style={[
            styles.stepsBanner,
            {
              backgroundColor: theme.chalkboardBg || '#141736',
              borderColor: theme.chalkboardBorder || 'rgba(139, 92, 246, 0.42)',
            },
          ]}
        >
          <Text style={styles.stepsTitle}>ابدأ رحلة التفوق في 3 خطوات بسيطة</Text>
          <View style={[styles.stepsRow, { flexDirection: isTablet ? 'row-reverse' : 'column' }]}>
            {[
              { n: '1', t: 'اختر صفك ومادتك', d: 'أولى / تانية / تالتة ثانوي عام أو بكالوريا' },
              { n: '2', t: 'افهم على السبورة بالـ AI', d: 'شرح حي بالرسومات والصوت ومناقشة بالمسطرة' },
              { n: '3', t: 'تدرّب وتصدّر الترتيب', d: 'حل أسئلة المنهج وتنافس مع صحابك في غرف حية' },
            ].map((s) => (
              <View key={s.n} style={styles.stepItem}>
                <View style={[styles.stepNum, { backgroundColor: '#7C3AED' }]}>
                  <Text style={[styles.stepNumText, { color: '#FFFFFF' }]}>{s.n}</Text>
                </View>
                <Text style={styles.stepItemTitle}>{s.t}</Text>
                <Text style={styles.stepItemDesc}>{s.d}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.ctaRow, { justifyContent: 'center', marginTop: 18, flexDirection: isTablet ? 'row-reverse' : 'column' }]}>
            <TouchableOpacity
              style={[styles.heroPrimaryBtn, { backgroundColor: theme.brand }]}
              onPress={onGoLogin}
            >
              <AppIcon name="arrowLeft" size={17} color="#fff" />
              <Text style={styles.heroPrimaryText}>الدخول إلى المنصة الآن</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.downloadOutlineBtn]}
              onPress={handleDownloadApk}
            >
              <AppIcon name="rocket" size={16} color="#34D399" />
              <Text style={styles.downloadOutlineText}>تحميل التطبيق للأندرويد (APK)</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.muted }]}>
            © 2026 شنطة التفوق — منصة تعليمية تفاعلية متوافقة مع المنهج المصري
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pageContent: { paddingBottom: 48 },
  navbarWrap: { borderBottomWidth: 1, paddingVertical: 12, marginBottom: 24 },
  container: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  brandLogo: { width: 40, height: 40, borderRadius: 12 },
  brandTitle: { fontSize: 17, fontWeight: '800' },
  brandSub: { fontSize: 12, fontWeight: '500' },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navPrimaryBtn: { height: 38, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  navPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  navGhostBtn: { height: 38, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  navGhostText: { fontSize: 13, fontWeight: '700' },
  themeBtn: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    gap: 28,
    alignItems: 'center',
    marginBottom: 22,
    overflow: 'hidden',
  },
  heroTextCol: { flex: 1, minWidth: 0, alignItems: 'flex-end', gap: 13 },
  heroBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  heroBadgeText: { fontSize: 12, fontWeight: '700' },
  heroTitle: { fontWeight: '800', textAlign: 'right' },
  heroDesc: { fontSize: 14.5, fontWeight: '500', textAlign: 'right', lineHeight: 25 },
  ctaRow: { gap: 10, width: '100%', marginTop: 4, flexWrap: 'wrap', justifyContent: 'flex-start' },
  heroPrimaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  heroPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  heroSecondaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  heroSecondaryText: { fontSize: 13.5, fontWeight: '700' },

  heroVisual: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  heroMascotImg: { width: 196, height: 224 },
  downloadApkBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
  },
  downloadApkText: { fontSize: 12.5, fontWeight: '700' },

  statsGrid: { flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 24 },
  statCard: { borderRadius: 22, borderWidth: 1, paddingVertical: 18, paddingHorizontal: 16, alignItems: 'center', gap: 4 },
  statVal: { fontSize: 21, fontWeight: '800', textAlign: 'center' },
  statLbl: { fontSize: 12.5, fontWeight: '600', textAlign: 'center' },

  aiSpotlight: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 26,
    alignItems: 'center',
    gap: 12,
    marginBottom: 30,
  },
  aiSpotlightBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#34D399',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  aiSpotlightBadgeText: { color: '#042F2E', fontSize: 12, fontWeight: '800' },
  aiSpotlightTitle: { color: '#F8FAFC', fontSize: 22, fontWeight: '800', textAlign: 'center', lineHeight: 34 },
  aiSpotlightDesc: { color: '#CBD5E1', fontSize: 14, fontWeight: '500', textAlign: 'center', maxWidth: 760, lineHeight: 24 },
  aiBulletsRow: { width: '100%', gap: 12, marginTop: 8 },
  aiBulletCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(167,243,208,0.18)',
    borderRadius: 16,
    padding: 16,
    alignItems: 'flex-end',
    gap: 6,
  },
  aiBulletIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(16,185,129,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBulletTitle: { color: '#F8FAFC', fontSize: 14.5, fontWeight: '800', textAlign: 'right' },
  aiBulletDesc: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '500', textAlign: 'right', lineHeight: 21 },

  sectionHeader: { alignItems: 'center', marginBottom: 20, gap: 6 },
  sectionTitle: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  sectionSub: { fontSize: 14, fontWeight: '500', textAlign: 'center' },

  featuresGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', marginBottom: 30 },
  featureCard: { borderRadius: 22, borderWidth: 1, padding: 20, alignItems: 'flex-end', gap: 9 },
  featureIconBox: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  featureDesc: { fontSize: 13.5, fontWeight: '500', textAlign: 'right', lineHeight: 22 },

  stepsBanner: { borderRadius: 22, borderWidth: 1, padding: 28, alignItems: 'center', gap: 18, marginBottom: 24 },
  stepsTitle: { color: '#F8FAFC', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  stepsRow: { width: '100%', gap: 14, justifyContent: 'space-between' },
  stepItem: { flex: 1, alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(167,243,208,0.14)', padding: 18, borderRadius: 16 },
  stepNum: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontSize: 14, fontWeight: '800' },
  stepItemTitle: { color: '#F8FAFC', fontSize: 14.5, fontWeight: '700', textAlign: 'center' },
  stepItemDesc: { color: '#CBD5E1', fontSize: 12.5, fontWeight: '500', textAlign: 'center', lineHeight: 20 },
  downloadOutlineBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(52, 211, 153, 0.55)',
  },
  downloadOutlineText: { color: '#A7F3D0', fontSize: 13.5, fontWeight: '700' },

  footer: { alignItems: 'center', paddingVertical: 14 },
  footerText: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
