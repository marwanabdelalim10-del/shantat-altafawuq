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
} from 'react-native';
import { validateCouponCode } from '../../services/authRecoveryApi';

const PLAN_LABELS = {
  free: 'المجانية',
  monthly: 'الشهرية',
  term: 'الترم الكامل',
  yearly: 'السنة الكاملة',
};

const PLANS = [
  {
    id: 'free',
    title: 'الباقة المجانية',
    priceNote: 'مجانية',
    badge: '',
    features: ['بنك الأسئلة الأساسي', '3–5 أسئلة معلم ذكي يوميًا', 'غرف التحدّي ولوحة الترتيب'],
  },
  {
    id: 'monthly',
    title: 'الباقة الشهرية',
    priceNote: 'يُحدَّد السعر النهائي عند الإطلاق',
    badge: '',
    features: ['كل الدروس والامتحانات', 'حصة أعلى من أسئلة AI يوميًا', 'صوت مصري بشري + دفتر الأخطاء'],
  },
  {
    id: 'term',
    title: 'باقة الترم الكامل',
    priceNote: 'يُحدَّد السعر النهائي عند الإطلاق',
    badge: 'الأكثر اختيارًا',
    features: ['كل مزايا الشهرية طوال الترم', 'مراجعات شاملة لليلة الامتحان', 'أولوية دعم ومزايا جديدة'],
  },
  {
    id: 'yearly',
    title: 'باقة السنة الكاملة',
    priceNote: 'يُحدَّد السعر النهائي عند الإطلاق',
    badge: 'أعلى توفير',
    features: ['تغطية كاملة حتى نهاية السنة الدراسية', 'أعلى حصة عادلة من AI والصوت', 'توفير أكبر من الاشتراك الشهري'],
  },
];

/**
 * Arabic RTL Subscription Plans & Coupon Preview modal.
 * Deliberately omits final EGP pricing until owner locks payment gateway fees and launch prices.
 */
function SubscriptionPlansModal({ visible, theme, user, onClose }) {
  const currentTier = String(user?.planTier || 'free');
  const [selectedPlan, setSelectedPlan] = useState(currentTier === 'free' ? 'term' : currentTier);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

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
    const couponNote = appliedCoupon
      ? ` مع تطبيق الكوبون (${appliedCoupon.code})`
      : '';
    setFeedback({
      type: 'ok',
      text: `تم تسجيل اختيارك لـ «${chosen.title}»${couponNote}. بوابة الدفع الإلكتروني قيد التجهيز وسيتم التفعيل فور إطلاقها.`,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Text style={[styles.closeTxt, { color: theme.muted }]}>إغلاق</Text>
            </TouchableOpacity>
            <Text style={[styles.title, { color: theme.text }]}>باقات الاشتراك والترقية</Text>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <View style={[styles.currentBox, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}>
              <Text style={[styles.currentTitle, { color: theme.primary }]}>
                باقتك الحالية: {PLAN_LABELS[currentTier] || currentTier}
              </Text>
              <Text style={[styles.currentSub, { color: theme.text }]}>
                رصيد أسئلة AI الإضافي: {Number(user?.aiBonusCredits || 0)}
                {user?.planExpiresAt ? ` • ينتهي في ${String(user.planExpiresAt).slice(0, 10)}` : ''}
              </Text>
            </View>

            <View style={styles.plansList}>
              {PLANS.map((plan) => {
                const isSelected = selectedPlan === plan.id;
                return (
                  <TouchableOpacity
                    key={plan.id}
                    style={[
                      styles.planCard,
                      {
                        backgroundColor: theme.cardSoft,
                        borderColor: isSelected ? theme.brand || '#6D28D9' : theme.border,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                    onPress={() => setSelectedPlan(plan.id)}
                  >
                    <View style={styles.planHead}>
                      {plan.badge ? (
                        <View style={[styles.badge, { backgroundColor: theme.brand || '#6D28D9' }]}>
                          <Text style={styles.badgeTxt}>{plan.badge}</Text>
                        </View>
                      ) : <View />}
                      <Text style={[styles.planTitle, { color: theme.text }]}>{plan.title}</Text>
                    </View>
                    <Text style={[styles.priceNote, { color: plan.id === 'free' ? '#059669' : theme.primary }]}>
                      {plan.priceNote}
                    </Text>
                    <View style={styles.features}>
                      {plan.features.map((feat) => (
                        <Text key={feat} style={[styles.featTxt, { color: theme.muted }]}>
                          • {feat}
                        </Text>
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.couponBox, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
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
                  style={[styles.couponInput, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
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

            {feedback.text ? (
              <Text style={[styles.feedback, { color: feedback.type === 'err' ? '#E11D48' : '#059669' }]}>
                {feedback.text}
              </Text>
            ) : null}

            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: theme.brand || '#6D28D9' }]}
              onPress={handleRequestSubscription}
            >
              <Text style={styles.ctaTxt}>طلب الاشتراك / إشعارني عند فتح الدفع</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'center', alignItems: 'center', padding: 14 },
  card: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 1 },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'right', flex: 1 },
  closeBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  closeTxt: { fontSize: 13, fontWeight: '800' },
  body: { padding: 16, gap: 12 },
  currentBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  currentTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  currentSub: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
  plansList: { gap: 10 },
  planCard: { borderRadius: 14, padding: 13, gap: 6 },
  planHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  priceNote: { fontSize: 12.5, fontWeight: '800', textAlign: 'right' },
  features: { gap: 3, marginTop: 2 },
  featTxt: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  couponBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  couponTitle: { fontSize: 13.5, fontWeight: '800', textAlign: 'right' },
  couponRow: { flexDirection: 'row', gap: 8 },
  applyBtn: { borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
  applyTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  couponInput: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, textAlign: 'right' },
  couponHint: { fontSize: 12, textAlign: 'right' },
  feedback: { fontSize: 13, fontWeight: '700', textAlign: 'right', lineHeight: 20 },
  ctaBtn: { borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginTop: 2 },
  ctaTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});

export default React.memo(SubscriptionPlansModal);
