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
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { AR_STRINGS } from '../i18n/strings.ar';
import { APK_INSTALL_URL } from '../services/appBackend';

const FEATURES = [
  {
    icon: 'book',
    title: 'المنهج المصري الرسمي بالكامل',
    desc: 'أكثر من 14,700 سؤال من 40 كتابًا مدرسيًا رسميًا للمرحلتين الإعدادية والثانوية العامة، مع عزل تام لكل صف بأسئلته الخاصة.',
  },
  {
    icon: 'checkCircle',
    title: AR_STRINGS.landing.verifiedFeatureTitle,
    desc: AR_STRINGS.landing.verifiedFeatureDesc,
  },
  {
    icon: 'rocket',
    title: 'غرف تحدّي خاصة مع أصدقائك',
    desc: 'أنشئ غرفة خاصة بكود (EG-XXXX) وشاركها مع زمايلك في نفس الصف لتتنافسوا على نفس الأسئلة لحظيًا حتى 4 طلاب.',
  },
  {
    icon: 'compass',
    title: 'خريطة الكنز بدون تكرار للأسئلة',
    desc: 'محرك ذكي يمنع تكرار الأسئلة وينوّع بين الدروس والوحدات بتدرّج واضح من سهل إلى متوسط إلى صعب.',
  },
  {
    icon: 'zap',
    title: 'الامتحان الشامل ودوري المحافظات',
    desc: 'اختبر سرعتك في الامتحان الشامل لمادتك وصفّك، اجمع النقاط والرصيد، ونافس طلاب محافظتك على صدارة الجمهورية.',
  },
  {
    icon: 'shield',
    title: 'تصفّح كزائر أو سجّل حسابك مجانًا',
    desc: 'تقدر تستكشف الموقع كزائر، وبمجرد إنشاء حسابك المجاني تُفتح لك كل الأسئلة والتحديات والغرف الخاصة ويُحفظ تقدمك.',
  },
];

const STATS = [
  { val: '14,768+', label: 'سؤال من كتب الوزارة' },
  { val: '40 كتابًا', label: 'إعدادي وثانوية عامة' },
  { val: AR_STRINGS.landing.statVerifiedVal, label: AR_STRINGS.landing.statVerifiedLabel },
  { val: '4 طلاب', label: 'غرف تنافس خاصة لحظية' },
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

  return (
    <ScrollView
      style={[styles.page, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Full-Width Navigation Bar */}
      <View style={[styles.navbarWrap, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <View style={styles.container}>
          <View style={styles.navbar}>
            <View style={styles.navActions}>
              <TouchableOpacity
                style={[styles.navPrimaryBtn, { backgroundColor: theme.primaryBright }]}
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
                style={[styles.themeBtn, { backgroundColor: theme.cardSoft }]}
                onPress={onToggleTheme}
              >
                <AppIcon name={theme.mode === 'light' ? 'moon' : 'sun'} size={16} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.brandRow}>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.brandTitle, { color: theme.text }]}>شنطة التفوق</Text>
                <Text style={[styles.brandSub, { color: theme.muted }]}>المنصة التعليمية التفاعلية • المنهج المصري</Text>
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

      {/* Hero Section */}
      <View style={styles.container}>
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              flexDirection: isWide ? 'row' : 'column',
              padding: isWide ? 36 : 22,
            },
          ]}
        >
          {/* Hero Copy & Primary CTAs */}
          <View style={[styles.heroTextCol, !isWide && { width: '100%' }]}>
            <View style={[styles.heroBadge, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBright }]}>
              <AppIcon name="award" size={15} color={theme.primary} />
              <Text style={[styles.heroBadgeText, { color: theme.primary }]}>
                الإعدادي والثانوية العامة • 2026–2027
              </Text>
            </View>

            <Text style={[styles.heroTitle, { color: theme.text, fontSize: isWide ? 36 : 26, lineHeight: isWide ? 50 : 38 }]}>
              مذاكرتك لعبة.. وتحدّيك للمجموع النهائي
            </Text>

            <Text style={[styles.heroDesc, { color: theme.muted }]}>
              {AR_STRINGS.landing.heroDesc}
            </Text>

            <View style={[styles.ctaRow, { flexDirection: isTablet ? 'row' : 'column' }]}>
              <TouchableOpacity
                style={[styles.heroPrimaryBtn, { backgroundColor: theme.brand }]}
                onPress={onGoSignup}
              >
                <AppIcon name="student" size={18} color="#fff" />
                <Text style={styles.heroPrimaryText}>أنا طالب — ابدأ المذاكرة</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.heroSecondaryBtn, { backgroundColor: theme.infoSoft, borderColor: theme.infoAccent }]}
                onPress={onGoSignupTeacher || onGoSignup}
              >
                <AppIcon name="teacher" size={18} color={theme.blue} />
                <Text style={[styles.heroSecondaryText, { color: theme.blue }]}>أنا مدرس — إدارة طلابي</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}
              onPress={onEnterGuest}
            >
              <AppIcon name="compass" size={15} color={theme.primary} />
              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.muted }}>
                أو تصفّح المنصة الآن كزائر بدون حساب
              </Text>
            </TouchableOpacity>
          </View>

          {/* Visual App Badge / Preview Column */}
          <View style={[styles.heroVisual, { backgroundColor: '#0F172A', width: isWide ? 340 : '100%' }]}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.heroIconLarge}
              resizeMode="contain"
            />
            <Text style={styles.heroVisualTitle}>تطبيق شنطة التفوق للأندرويد</Text>
            <Text style={styles.heroVisualSub}>
              حمّل التطبيق على تليفونك أو ابدأ المذاكرة مباشرة من المتصفح بنفس الحساب
            </Text>
            <TouchableOpacity
              style={[styles.downloadApkBtn, { backgroundColor: theme.primaryBright }]}
              onPress={handleDownloadApk}
            >
              <AppIcon name="rocket" size={17} color="#fff" />
              <Text style={styles.downloadApkText}>تحميل تطبيق الأندرويد (APK)</Text>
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
              ]}
            >
              <Text style={[styles.statVal, { color: theme.primary }]}>{st.val}</Text>
              <Text style={[styles.statLbl, { color: theme.muted }]}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* Features Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>ليه طلاب الإعدادي والثانوي بيختاروا شنطة التفوق؟</Text>
          <Text style={[styles.sectionSub, { color: theme.muted }]}>
            كل اللي محتاجه عشان تراجع منهجك وتحل أسئلة الوزارة وتنافس أصحابك في مكان واحد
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
              ]}
            >
              <View style={[styles.featureIconBox, { backgroundColor: theme.primarySoft }]}>
                <AppIcon name={f.icon} size={22} color={theme.primary} />
              </View>
              <Text style={[styles.featureTitle, { color: theme.text }]}>{f.title}</Text>
              <Text style={[styles.featureDesc, { color: theme.muted }]}>{f.desc}</Text>
            </View>
          ))}
        </View>

        {/* How it works / Steps Banner */}
        <View style={[styles.stepsBanner, { backgroundColor: '#0F172A' }]}>
          <Text style={styles.stepsTitle}>ابدأ رحلة التفوق في 3 خطوات بسيطة</Text>
          <View style={[styles.stepsRow, { flexDirection: isTablet ? 'row-reverse' : 'column' }]}>
            {[
              { n: '1', t: 'اختر صفك ومادتك', d: 'أولى / تانية / تالتة إعدادي أو ثانوي' },
              { n: '2', t: 'سجّل حسابك أو أنشئ غرفة', d: 'نافس لوحدك أو بكود غرفة مع أصدقائك' },
              { n: '3', t: 'افهم وتصدّر الجمهورية', d: 'اعرف سبب كل إجابة واجمع XP وتصدّر الترتيب' },
            ].map((s) => (
              <View key={s.n} style={styles.stepItem}>
                <View style={[styles.stepNum, { backgroundColor: theme.primaryBright }]}>
                  <Text style={styles.stepNumText}>{s.n}</Text>
                </View>
                <Text style={styles.stepItemTitle}>{s.t}</Text>
                <Text style={styles.stepItemDesc}>{s.d}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.ctaRow, { justifyContent: 'center', marginTop: 18, flexDirection: isTablet ? 'row-reverse' : 'column' }]}>
            <TouchableOpacity
              style={[styles.heroPrimaryBtn, { backgroundColor: theme.primaryBright }]}
              onPress={onGoLogin}
            >
              <AppIcon name="arrowLeft" size={17} color="#fff" />
              <Text style={styles.heroPrimaryText}>الدخول إلى المنصة الآن</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.downloadOutlineBtn]}
              onPress={handleDownloadApk}
            >
              <AppIcon name="rocket" size={16} color="#f97316" />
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
  pageContent: { paddingBottom: 40 },
  navbarWrap: { borderBottomWidth: 1, paddingVertical: 12, marginBottom: 20 },
  container: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandLogo: { width: 42, height: 42, borderRadius: 12 },
  brandTitle: { fontSize: 18, fontWeight: '900' },
  brandSub: { fontSize: 12, fontWeight: '700' },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navPrimaryBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12 },
  navPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '900' },
  navGhostBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1 },
  navGhostText: { fontSize: 13, fontWeight: '800' },
  themeBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    gap: 28,
    alignItems: 'center',
    marginBottom: 18,
    overflow: 'hidden',
  },
  heroTextCol: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 12 },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  heroBadgeText: { fontSize: 12, fontWeight: '900' },
  heroTitle: { fontWeight: '900', textAlign: 'right' },
  heroDesc: { fontSize: 15, fontWeight: '600', textAlign: 'right', lineHeight: 26 },
  ctaRow: { gap: 10, width: '100%', marginTop: 6, flexWrap: 'wrap' },
  heroPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 14,
  },
  heroPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  heroSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  heroSecondaryText: { fontSize: 14, fontWeight: '800' },

  heroVisual: {
    flexShrink: 0,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  heroIconLarge: { width: 128, height: 128, borderRadius: 28, marginBottom: 4 },
  heroVisualTitle: { color: '#fff', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  heroVisualSub: { color: '#cbd5e1', fontSize: 12, fontWeight: '600', textAlign: 'center', lineHeight: 20 },
  downloadApkBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 6,
  },
  downloadApkText: { color: '#fff', fontSize: 14, fontWeight: '900' },

  statsGrid: { flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 28 },
  statCard: { borderRadius: 18, borderWidth: 1, padding: 16, alignItems: 'center', gap: 4 },
  statVal: { fontSize: 22, fontWeight: '900' },
  statLbl: { fontSize: 12, fontWeight: '700', textAlign: 'center' },

  sectionHeader: { alignItems: 'center', marginBottom: 18, gap: 6 },
  sectionTitle: { fontSize: 22, fontWeight: '900', textAlign: 'center' },
  sectionSub: { fontSize: 14, fontWeight: '600', textAlign: 'center' },

  featuresGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', marginBottom: 28 },
  featureCard: { borderRadius: 20, borderWidth: 1, padding: 18, alignItems: 'flex-end', gap: 8 },
  featureIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 15, fontWeight: '900', textAlign: 'right' },
  featureDesc: { fontSize: 13, fontWeight: '600', textAlign: 'right', lineHeight: 22 },

  stepsBanner: { borderRadius: 24, padding: 26, alignItems: 'center', gap: 16, marginBottom: 24 },
  stepsTitle: { color: '#fff', fontSize: 20, fontWeight: '900', textAlign: 'center' },
  stepsRow: { width: '100%', gap: 14, justifyContent: 'space-between' },
  stepItem: { flex: 1, alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.06)', padding: 16, borderRadius: 16 },
  stepNum: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  stepItemTitle: { color: '#fff', fontSize: 14, fontWeight: '900', textAlign: 'center' },
  stepItemDesc: { color: '#cbd5e1', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  downloadOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#f97316',
  },
  downloadOutlineText: { color: '#fb923c', fontSize: 14, fontWeight: '900' },

  footer: { alignItems: 'center', paddingVertical: 14 },
  footerText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
});
