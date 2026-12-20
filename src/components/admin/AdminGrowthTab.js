import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { manageAdminCoupons } from '../../services/adminDashboardApi';

/**
 * Coupons CRUD & Referral summary tab for Admin Dashboard Pro.
 */
function AdminGrowthTab({ theme, stats, onChanged }) {
  const [coupons, setCoupons] = useState([]);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState('15');
  const [maxUses, setMaxUses] = useState('100');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    manageAdminCoupons({ op: 'list' }).then((res) => {
      if (active && res?.ok && Array.isArray(res.coupons)) setCoupons(res.coupons);
    });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const handleCreate = async () => {
    setFeedback({ type: '', text: '' });
    if (!code.trim()) {
      setFeedback({ type: 'err', text: 'أدخل كود الكوبون أولاً.' });
      return;
    }
    const res = await manageAdminCoupons({
      op: 'create',
      code: code.trim().toUpperCase(),
      discountType,
      discountValue: Number(discountValue),
      maxUses: Number(maxUses) || 100,
    });
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'تعذر إنشاء الكوبون.' });
      return;
    }
    setCode('');
    setFeedback({ type: 'ok', text: 'تم إنشاء الكوبون بنجاح.' });
    setReloadTick((t) => t + 1);
    onChanged?.();
  };

  const handleToggle = async (couponCode) => {
    const res = await manageAdminCoupons({ op: 'toggle', code: couponCode });
    if (res?.ok) {
      setReloadTick((t) => t + 1);
      onChanged?.();
    }
  };

  const refSummary = stats?.referrals || { qualifiedTotal: 0, totalAiBonusCreditsIssued: 0 };

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>ملخص نظام الدعوات (Referrals)</Text>
        <View style={styles.refGrid}>
          <View style={[styles.refBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.refLabel, { color: theme.muted }]}>إحالات مؤهّلة</Text>
            <Text style={[styles.refVal, { color: '#6D28D9' }]}>{refSummary.qualifiedTotal}</Text>
          </View>
          <View style={[styles.refBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.refLabel, { color: theme.muted }]}>أسئلة AI ممنوحة</Text>
            <Text style={[styles.refVal, { color: '#059669' }]}>{refSummary.totalAiBonusCreditsIssued}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>إنشاء كوبون خصم جديد</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
          placeholder="كود الكوبون (مثال: BACK2SCHOOL)"
          placeholderTextColor={theme.muted}
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          textAlign="right"
        />
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.typeBtn, { backgroundColor: discountType === 'percent' ? '#6D28D9' : theme.cardSoft, borderColor: theme.border }]}
            onPress={() => setDiscountType('percent')}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: discountType === 'percent' ? '#FFF' : theme.text }}>نسبة %</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeBtn, { backgroundColor: discountType === 'fixed' ? '#6D28D9' : theme.cardSoft, borderColor: theme.border }]}
            onPress={() => setDiscountType('fixed')}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: discountType === 'fixed' ? '#FFF' : theme.text }}>مبلغ ج.م</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="القيمة"
            placeholderTextColor={theme.muted}
            value={discountValue}
            onChangeText={setDiscountValue}
            keyboardType="numeric"
            textAlign="right"
          />
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: theme.cardSoft, borderColor: theme.border, color: theme.text }]}
            placeholder="الحد الأقصى"
            placeholderTextColor={theme.muted}
            value={maxUses}
            onChangeText={setMaxUses}
            keyboardType="numeric"
            textAlign="right"
          />
        </View>
        <TouchableOpacity style={[styles.createBtn, { backgroundColor: theme.brand || '#6D28D9' }]} onPress={handleCreate}>
          <Text style={styles.createBtnTxt}>+ إنشاء الكوبون</Text>
        </TouchableOpacity>
        {feedback.text ? (
          <Text style={[styles.feedback, { color: feedback.type === 'err' ? '#E11D48' : '#059669' }]}>{feedback.text}</Text>
        ) : null}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>الكوبونات المسجّلة ({coupons.length})</Text>
        {coupons.length === 0 ? (
          <Text style={[styles.empty, { color: theme.muted }]}>لا توجد كوبونات بعد.</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {coupons.map((c) => {
              const cCode = c.code;
              const isPercent = (c.discountType || c.discount_type) === 'percent';
              const val = c.discountValue ?? c.discount_value;
              const used = c.usedCount ?? c.used_count ?? 0;
              const max = c.maxUses ?? c.max_uses ?? 100;
              const isActive = Boolean(c.active);
              return (
                <View key={cCode} style={[styles.couponRow, { backgroundColor: theme.cardSoft }]}>
                  <TouchableOpacity
                    style={[styles.toggleBtn, { backgroundColor: isActive ? '#059669' : '#64748B' }]}
                    onPress={() => handleToggle(cCode)}
                  >
                    <Text style={styles.toggleTxt}>{isActive ? 'مفعّل' : 'متوقف'}</Text>
                  </TouchableOpacity>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={[styles.couponCode, { color: theme.text }]}>{cCode}</Text>
                    <Text style={[styles.couponMeta, { color: theme.muted }]}>
                      خصم {val}{isPercent ? '%' : ' ج'} • استخدام {used}/{max}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  refGrid: { flexDirection: 'row-reverse', gap: 10 },
  refBox: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'flex-end', gap: 4 },
  refLabel: { fontSize: 12, fontWeight: '600' },
  refVal: { fontSize: 20, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, textAlign: 'right' },
  row: { flexDirection: 'row-reverse', gap: 8 },
  typeBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  createBtn: { borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  createBtnTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  feedback: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
  empty: { fontSize: 13, textAlign: 'right' },
  couponRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 10, gap: 10 },
  toggleBtn: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  toggleTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  couponCode: { fontSize: 14, fontWeight: '800' },
  couponMeta: { fontSize: 12, fontWeight: '600' },
});

export default React.memo(AdminGrowthTab);
