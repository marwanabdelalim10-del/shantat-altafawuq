import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import AppIcon from '../AppIcon';
import { validateCouponCode } from '../../services/authRecoveryApi';
import PlanFeatureMatrix from './PlanFeatureMatrix';

const PLAN_LABELS = {
  free: 'المجانية',
  monthly: 'الشهرية',
  term: 'الترم الكامل',
  yearly: 'السنة الكاملة',
};

const AI_HIGHLIGHTS = [
  'شرح صوتي مصري بشري + سبورة ذكية',
  '3 مودات: هادي • مرح • حازم',
  'صوّر سؤالك وحلّه فورًا بالـ AI',
  'تحليل ثغرات + PDF فاخر للطباعة',
];

const PLANS = [
  {
    id: 'free',
    title: 'المجانية',
    aiQuota: '3–5 أسئلة AI يوميًا',
    priceNote: 'مجانية',
    badge: '',
    featured: false,
    features: [
      'بنك الأسئلة الأساسي لصفّك',
      'تجربة سَند AI (مود هادي)',
      'غرف التحدّي والألعاب التعليمية',
    ],
  },
  {
    id: 'monthly',
    title: 'الشهرية',
    aiQuota: 'حصة AI يومية عالية',
    priceNote: 'يُحدَّد السعر النهائي عند الإطلاق',
    badge: '',
    featured: false,
    features: [
      'كل الدروس والواجبات (25 سؤال) والامتحانات',
      'مودات الشرح الـ 3 (هادي / مرح / حازم)',
      'صوت مصري بشري + تصوير السؤال بالكاميرا',
      'تحميل ملخصات وواجبات PDF الفاخر',
    ],
  },
  {
    id: 'term',
    title: 'باقة الترم الكامل',
    aiQuota: 'حصة AI أعلى + أولوية',
    priceNote: 'يُحدَّد السعر النهائي عند الإطلاق',
    badge: 'الأكثر اختيارًا ⭐',
    featured: true,
    features: [
      'كل مزايا الشهرية طوال الترم بالكامل',
      'اختبار تحديد مستوى + تحليل ثغرات ذكي',
      'مراجعات شهرية وليلة الامتحان بالـ AI',
      'أولوية سريعة في الردود والمزايا الجديدة',
    ],
  },
  {
    id: 'yearly',
    title: 'باقة السنة الكاملة',
    aiQuota: 'أعلى حصة AI عادلة',
    priceNote: 'يُحدَّد السعر النهائي عند الإطلاق',
    badge: 'أعلى توفير 💎',
    featured: false,
    features: [
      'تغطية كاملة حتى نهاية السنة الدراسية',
      'أعلى حصة عادلة من سَند AI والصوت البشري',
      'أكبر توفير مقارنة بالاشتراك الشهري',
      'كل التحديثات والمذكّرات الفاخرة مجانًا',
    ],
  },
];

/**
 * Full-screen flagship global AI SaaS Pricing & Coupon Showcase (Soft Lavender AI Aura).
 * Deliberately omits final EGP pricing until owner locks payment gateway fees and launch prices.
 */
function SubscriptionPlansModal({ visible, theme, user, onClose }) {
  const { width } = useWindowDimensions();
  const isLight = theme.mode === 'light';
  const currentTier = String(user?.planTier || 'free');
  const [selectedPlan, setSelectedPlan] = useState(currentTier === 'free' ? 'term' : currentTier);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const isFourCol = width >= 980;
  const isTwoCol = width >= 620 && width < 980;
  const cardWidth = isFourCol ? '23.6%' : isTwoCol ? '48.6%' : '100%';

  const handleClose = () => {
    setFeedback({ type: '', text: '' });
    onClose?.();
  };

  const handleApplyCoupon = async () => {
    setFeedback({ type: '', text: '' });
    setAppliedCoupon(null);
    const clean = couponCode.trim().toUpperCase();
    if (!clean) {
      setFeedback({ type: 'err', text: 'أدخل كود الخصم أولاً.' });
      return;
    }
    setCheckingCoupon(true);
    const res = await validateCouponCode({ code: clean, hasReferralDiscount: false });
    setCheckingCoupon(false);
    if (!res.ok || !res.coupon) {
      setFeedback({ type: 'err', text: res.error || 'كود الخصم غير صالح أو متوقف.' });
      return;
    }
    setAppliedCoupon(res.coupon);
    const discLabel =
      res.coupon.discountType === 'percent'
        ? `${res.coupon.discountValue}%`
        : `${res.coupon.discountValue} ج.م`;
    setFeedback({
      type: 'ok',
      text: `تم التحقق من الكوبون (${res.coupon.code}): خصم ${discLabel} — سيُطبَّق تلقائيًا عند فتح الدفع.`,
    });
  };

  const handleRequestSubscription = () => {
    const chosen = PLANS.find((p) => p.id === selectedPlan) || PLANS[2];
    const couponNote = appliedCoupon ? ` مع تطبيق الكوبون (${appliedCoupon.code})` : '';
    setFeedback({
      type: 'ok',
      text: `تم تسجيل اختيارك لـ «${chosen.title}»${couponNote}. بوابة الدفع الإلكتروني قيد التجهيز وسيتم التفعيل فور إطلاقها.`,
    });
  };

  const heroWebStyle =
    Platform.OS === 'web'
      ? {
          backgroundImage:
            'radial-gradient(circle at 18% 22%, rgba(34,211,238,0.34), transparent 44%), radial-gradient(circle at 86% 18%, rgba(167,139,250,0.42), transparent 48%), linear-gradient(128deg, #1E1145 0%, #4C1D95 54%, #0E7490 100%)',
          boxShadow: '0 18px 44px rgba(45, 27, 105, 0.25)',
        }
      : { backgroundColor: '#4C1D95' };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        {/* Sticky Slim Top Bar */}
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity
            onPress={handleClose}
            style={[styles.closeBtn, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}
          >
            <AppIcon name="close" size={16} color={theme.text} />
          </TouchableOpacity>
          <View style={[styles.statusBadge, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}>
            <Text style={[styles.statusTxt, { color: theme.primary }]}>
              باقتك: {PLAN_LABELS[currentTier] || currentTier} • رصيد AI إضافي: {Number(user?.aiBonusCredits || 0)}
            </Text>
          </View>
          <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
            باقات الاشتراك والترقية
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Flagship AI Hero Showcase */}
          <View style={[styles.hero, heroWebStyle]}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeTxt}>مدعوم بالذكاء الاصطناعي • سَند AI ✨</Text>
            </View>
            <Text style={styles.heroTitle}>
              ذاكر بذكاء اصطناعي يفهمك 24/7 — مش مجرد فيديوهات مسجّلة!
            </Text>
            <Text style={styles.heroSub}>
              بدل ما تتفرج وتنسى، «سَند AI» بيشرحلك على سبورة تفاعلية بصوت مصري بشري، يختبر تركيزك، يحلّ صور أسئلتك، ويطلعلك تحليل ثغراتك وملف PDF فاخر جاهز للطباعة.
            </Text>
            <View style={styles.chipsWrap}>
              {AI_HIGHLIGHTS.map((chip) => (
                <View key={chip} style={styles.aiChip}>
                  <Text style={styles.aiChipTxt}>✦ {chip}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Responsive SaaS Pricing Cards Grid */}
          <View style={styles.grid}>
            {PLANS.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              const isFeatured = plan.featured;
              return (
                <TouchableOpacity
                  key={plan.id}
                  activeOpacity={0.9}
                  onPress={() => setSelectedPlan(plan.id)}
                  style={[
                    styles.planCard,
                    {
                      width: cardWidth,
                      backgroundColor: isFeatured
                        ? isLight ? '#F5F3FF' : '#1E1542'
                        : theme.card,
                      borderColor: isSelected
                        ? '#7C3AED'
                        : isFeatured
                          ? '#0891B2'
                          : theme.border,
                      borderWidth: isSelected || isFeatured ? 2 : 1,
                    },
                    Platform.OS === 'web' && isFeatured
                      ? { boxShadow: '0 16px 38px rgba(124, 58, 237, 0.2)' }
                      : null,
                  ]}
                >
                  <View style={styles.planTop}>
                    {plan.badge ? (
                      <View style={[styles.badge, { backgroundColor: isFeatured ? '#7C3AED' : '#0891B2' }]}>
                        <Text style={styles.badgeTxt}>{plan.badge}</Text>
                      </View>
                    ) : (
                      <View />
                    )}
                    <Text style={[styles.planTitle, { color: theme.text }]}>{plan.title}</Text>
                  </View>

                  <View
                    style={[
                      styles.quotaPill,
                      {
                        backgroundColor: isLight ? '#ECFEFF' : 'rgba(8,145,178,0.22)',
                        borderColor: isLight ? '#A5F3FC' : '#0891B2',
                      },
                    ]}
                  >
                    <Text style={[styles.quotaTxt, { color: isLight ? '#0E7490' : '#67E8F9' }]}>
                      ✨ {plan.aiQuota}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.priceNote,
                      { color: plan.id === 'free' ? '#059669' : theme.primary },
                    ]}
                  >
                    {plan.priceNote}
                  </Text>

                  <View style={styles.features}>
                    {plan.features.map((feat) => (
                      <Text key={feat} style={[styles.featTxt, { color: theme.text }]}>
                        <Text style={{ color: '#10B981', fontWeight: '900' }}>✓ </Text>
                        {feat}
                      </Text>
                    ))}
                  </View>

                  <View
                    style={[
                      styles.selectBtn,
                      {
                        backgroundColor: isSelected
                          ? '#7C3AED'
                          : isFeatured
                            ? '#0891B2'
                            : theme.cardSoft,
                        borderColor: isSelected
                          ? '#7C3AED'
                          : isFeatured
                            ? '#0891B2'
                            : theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.selectTxt,
                        { color: isSelected || isFeatured ? '#FFFFFF' : theme.text },
                      ]}
                    >
                      {isSelected ? 'الباقة المختارة ✓' : 'اختر هذه الباقة'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* AI Comparison Matrix */}
          <PlanFeatureMatrix theme={theme} />

          {/* Coupon & Trust Row */}
          <View style={[styles.couponBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.couponTitle, { color: theme.text }]}>معاك كود خصم (Coupon)؟</Text>
            <View style={styles.couponRow}>
              <TouchableOpacity
                style={[styles.applyBtn, { backgroundColor: theme.brand || '#6D28D9' }]}
                onPress={handleApplyCoupon}
                disabled={checkingCoupon}
              >
                {checkingCoupon ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.applyTxt}>تطبيق</Text>}
              </TouchableOpacity>
              <TextInput
                style={[styles.couponInput, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
                placeholder="أدخل كود الخصم (إن وجد)"
                placeholderTextColor={theme.muted}
                value={couponCode}
                onChangeText={setCouponCode}
                autoCapitalize="characters"
                textAlign="right"
              />
            </View>
            <Text style={[styles.couponHint, { color: theme.muted }]}>
              لا يمكن دمج كود الخصم مع مكافآت الدعوة في نفس الفاتورة.
            </Text>
          </View>

          <View style={[styles.trustStrip, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
            <Text style={[styles.trustTxt, { color: theme.muted }]}>
              🛡️ بدون تجديد تلقائي مفاجئ • 🔄 ترقية أو إلغاء في أي وقت • ⚡ تفعيل فوري عند إطلاق الدفع
            </Text>
          </View>

          {feedback.text ? (
            <Text style={[styles.feedback, { color: feedback.type === 'err' ? '#E11D48' : '#059669' }]}>
              {feedback.text}
            </Text>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.88}
            style={[
              styles.ctaBtn,
              { backgroundColor: theme.brand || '#7C3AED' },
              Platform.OS === 'web'
                ? { backgroundImage: 'linear-gradient(90deg, #7C3AED 0%, #5B21B6 55%, #0891B2 100%)' }
                : null,
            ]}
            onPress={handleRequestSubscription}
          >
            <Text style={styles.ctaTxt}>طلب الاشتراك / إشعارني عند فتح الدفع 🚀</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
    flexWrap: 'wrap',
  },
  closeBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  statusBadge: { borderRadius: 999, borderWidth: 1, paddingVertical: 5, paddingHorizontal: 12 },
  statusTxt: { fontSize: 12, fontWeight: '800' },
  headerTitle: { fontSize: 16, fontWeight: '900', textAlign: 'right' },
  scroll: { padding: 16, paddingBottom: 38, maxWidth: 1120, width: '100%', alignSelf: 'center', gap: 16 },
  hero: { borderRadius: 24, padding: 22, alignItems: 'flex-end', gap: 10 },
  heroBadge: { backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12 },
  heroBadgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', textAlign: 'right', lineHeight: 33 },
  heroSub: { color: '#EDE9FE', fontSize: 13.5, fontWeight: '600', textAlign: 'right', lineHeight: 22, maxWidth: 780 },
  chipsWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  aiChip: { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: 'rgba(165,243,252,0.45)', borderWidth: 1, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 11 },
  aiChipTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  planCard: { borderRadius: 20, padding: 16, gap: 10, justifyContent: 'space-between' },
  planTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  planTitle: { fontSize: 16, fontWeight: '900', textAlign: 'right' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  quotaPill: { borderRadius: 10, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  quotaTxt: { fontSize: 12, fontWeight: '900', textAlign: 'center' },
  priceNote: { fontSize: 13, fontWeight: '900', textAlign: 'right', lineHeight: 20 },
  features: { gap: 6, flex: 1 },
  featTxt: { fontSize: 12.5, fontWeight: '600', textAlign: 'right', lineHeight: 19 },
  selectBtn: { borderRadius: 12, borderWidth: 1, paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  selectTxt: { fontSize: 13, fontWeight: '900' },
  couponBox: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  couponTitle: { fontSize: 14, fontWeight: '900', textAlign: 'right' },
  couponRow: { flexDirection: 'row', gap: 8 },
  applyBtn: { borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
  applyTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  couponInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, textAlign: 'right' },
  couponHint: { fontSize: 12, textAlign: 'right' },
  trustStrip: { borderWidth: 1, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  trustTxt: { fontSize: 12.5, fontWeight: '700', textAlign: 'center', lineHeight: 20 },
  feedback: { fontSize: 13, fontWeight: '800', textAlign: 'center', lineHeight: 21 },
  ctaBtn: { borderRadius: 16, paddingVertical: 15, alignItems: 'center' },
  ctaTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
});

export default React.memo(SubscriptionPlansModal);
