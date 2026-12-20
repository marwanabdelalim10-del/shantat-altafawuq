import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

const GRADE_LABELS = {
  '1sec': 'الأول الثانوي',
  '2sec': 'الثاني الثانوي',
  '3sec': 'الثالث الثانوي',
  '1prep': 'الأول الإعدادي',
  '2prep': 'الثاني الإعدادي',
  '3prep': 'الثالث الإعدادي',
};

const PLAN_LABELS = {
  free: { label: 'مجاني', color: '#64748B' },
  monthly: { label: 'شهري (99 ج)', color: '#6D28D9' },
  term: { label: 'ترم (299 ج)', color: '#0891B2' },
  yearly: { label: 'سنوي (599 ج)', color: '#059669' },
};

/**
 * Executive KPI overview tab for the Admin Dashboard Pro.
 */
function AdminOverviewTab({ theme, stats, onSwitchPreviewGrade }) {
  const registered = Number(stats?.registeredCount || 0);
  const onlineNow = Number(stats?.onlineNowCount || 0);
  const plans = stats?.plans || { free: 0, monthly: 0, term: 0, yearly: 0 };
  const paidTotal = Number(plans.monthly || 0) + Number(plans.term || 0) + Number(plans.yearly || 0);
  const conversionPct = registered > 0 ? Math.round((paidTotal / registered) * 100) : 0;
  const cacheHit = Number(stats?.usage?.aiCacheHitRate || 0);
  const revenueEgp = Number(stats?.estimatedRevenueEgp || 0);
  const expiringSoon = Number(stats?.expiringSoonCount || 0);
  const byGrade = stats?.byGrade || {};
  const maxGradeCount = Math.max(1, ...Object.values(byGrade).map((v) => Number(v) || 0));

  const kpis = [
    { label: 'إجمالي الطلاب', value: registered.toLocaleString('en-US'), sub: `متصل الآن: ${onlineNow}`, color: '#6D28D9' },
    { label: 'المشتركون المدفوعون', value: paidTotal.toLocaleString('en-US'), sub: `تحويل ${conversionPct}%`, color: '#0891B2' },
    { label: 'توفير AI (Cache Hit)', value: `${cacheHit}%`, sub: `طلبات محفوظة من الكاش`, color: '#059669' },
    { label: 'الإيراد المتوقع', value: `${revenueEgp.toLocaleString('en-US')} ج`, sub: `ينتهي خلال 7 أيام: ${expiringSoon}`, color: '#D97706' },
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.kpiGrid}>
        {kpis.map((k) => (
          <View key={k.label} style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.kpiLabel, { color: theme.muted }]}>{k.label}</Text>
            <Text style={[styles.kpiValue, { color: k.color }]}>{k.value}</Text>
            <Text style={[styles.kpiSub, { color: theme.muted }]}>{k.sub}</Text>
          </View>
        ))}
      </View>

      {expiringSoon > 0 && (
        <View style={[styles.alertBox, { backgroundColor: theme.amberSoft, borderColor: theme.amber }]}>
          <Text style={[styles.alertTxt, { color: theme.amber }]}>
            تنبيه: يوجد {expiringSoon} اشتراك مدفوع قريب من الانتهاء خلال 7 أيام — راجع تبويب الطلاب.
          </Text>
        </View>
      )}

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>توزيع الباقات والاشتراكات</Text>
        <View style={styles.planRow}>
          {Object.entries(PLAN_LABELS).map(([key, meta]) => (
            <View key={key} style={[styles.planPill, { backgroundColor: theme.cardSoft, borderColor: theme.border }]}>
              <Text style={[styles.planPillLabel, { color: theme.muted }]}>{meta.label}</Text>
              <Text style={[styles.planPillVal, { color: meta.color }]}>{Number(plans[key] || 0)}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>توزيع الطلاب حسب الصف الدراسي</Text>
        <View style={{ gap: 8 }}>
          {Object.keys(byGrade).length === 0 ? (
            <Text style={[styles.emptyTxt, { color: theme.muted }]}>لا توجد بيانات صفوف بعد.</Text>
          ) : (
            Object.entries(byGrade).map(([gradeKey, count]) => {
              const pct = Math.max(4, Math.round((Number(count) / maxGradeCount) * 100));
              return (
                <View key={gradeKey} style={styles.barRow}>
                  <View style={styles.barHeader}>
                    <Text style={[styles.barLabel, { color: theme.text }]}>{GRADE_LABELS[gradeKey] || gradeKey}</Text>
                    <Text style={[styles.barCount, { color: theme.primary }]}>{count}</Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: theme.cardSoft }]}>
                    <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: theme.brand || '#6D28D9' }]} />
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>

      {onSwitchPreviewGrade && (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>معاينة سريعة لواجهة الطالب</Text>
          <View style={styles.previewRow}>
            {['1sec', '2sec', '3sec'].map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.previewBtn, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}
                onPress={() => onSwitchPreviewGrade(g)}
              >
                <Text style={[styles.previewBtnTxt, { color: theme.primary }]}>{GRADE_LABELS[g]}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  kpiGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  kpiCard: { flexGrow: 1, minWidth: 150, borderWidth: 1, borderRadius: 16, padding: 14, gap: 4 },
  kpiLabel: { fontSize: 12, fontWeight: '700', textAlign: 'right' },
  kpiValue: { fontSize: 22, fontWeight: '800', textAlign: 'right' },
  kpiSub: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
  alertBox: { borderWidth: 1, borderRadius: 12, padding: 12 },
  alertTxt: { fontSize: 13, fontWeight: '700', textAlign: 'right' },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  planRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  planPill: { flexGrow: 1, minWidth: 110, borderWidth: 1, borderRadius: 12, padding: 10, alignItems: 'flex-end', gap: 2 },
  planPillLabel: { fontSize: 12, fontWeight: '700' },
  planPillVal: { fontSize: 18, fontWeight: '800' },
  barRow: { gap: 4 },
  barHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between' },
  barLabel: { fontSize: 13, fontWeight: '700' },
  barCount: { fontSize: 13, fontWeight: '800' },
  barTrack: { height: 10, borderRadius: 999, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999 },
  emptyTxt: { fontSize: 13, textAlign: 'right' },
  previewRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  previewBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  previewBtnTxt: { fontSize: 13, fontWeight: '700' },
});

export default React.memo(AdminOverviewTab);
