import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MATRIX_ROWS = [
  {
    feature: 'سَند AI (سبورة ذكية + صوت مصري بشري)',
    ai: true,
    vals: ['3–5 أسئلة يوميًا', 'حصة عالية', 'حصة أعلى + أولوية', 'أعلى حصة عادلة'],
  },
  {
    feature: 'مودات الشرح الـ 3 (هادي / مرح / حازم)',
    ai: true,
    vals: ['هادي فقط', '✓', '✓', '✓'],
  },
  {
    feature: 'تصوير السؤال بالكاميرا وحله خطوة بخطوة',
    ai: true,
    vals: ['محدود', '✓', '✓', '✓'],
  },
  {
    feature: 'تحديد المستوى + تحليل الثغرات الذكي',
    ai: true,
    vals: ['أساسي', '✓', '✓', '✓'],
  },
  {
    feature: 'واجبات 25 سؤال + امتحانات الانتقال (70%)',
    ai: false,
    vals: ['محدود', '✓', '✓', '✓'],
  },
  {
    feature: 'تحميل ملخصات وواجبات PDF الفاخر',
    ai: false,
    vals: ['—', '✓', '✓', '✓'],
  },
  {
    feature: 'غرف التحدّي (4 طلاب) والألعاب التعليمية',
    ai: false,
    vals: ['✓', '✓', '✓', '✓'],
  },
];

const COLS = ['المجانية', 'الشهرية', 'الترم', 'السنة'];

/**
 * Clean SaaS-grade Arabic RTL feature comparison matrix highlighting AI-powered study tools.
 */
function PlanFeatureMatrix({ theme }) {
  const isLight = theme.mode === 'light';

  return (
    <View style={[styles.wrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.titleRow}>
        <View style={[styles.aiPill, { backgroundColor: isLight ? '#EDE9FE' : 'rgba(124,58,237,0.32)' }]}>
          <Text style={[styles.aiPillTxt, { color: isLight ? '#5B21B6' : '#DDD6FE' }]}>
            مدعوم بالـ AI ✨
          </Text>
        </View>
        <Text style={[styles.heading, { color: theme.text }]}>مقارنة سريعة بين الباقات</Text>
      </View>

      {/* Header Row */}
      <View style={[styles.headRow, { backgroundColor: isLight ? '#2D1B69' : '#1E1445' }]}>
        {COLS.map((c, ci) => (
          <Text
            key={c}
            style={[
              styles.colHead,
              ci === 2 && styles.colFeaturedHead,
            ]}
          >
            {c}
          </Text>
        ))}
        <Text style={styles.featHead}>الميزة الدراسية</Text>
      </View>

      {/* Body Rows */}
      {MATRIX_ROWS.map((row, rIdx) => {
        const zebra = rIdx % 2 === 1;
        return (
          <View
            key={row.feature}
            style={[
              styles.bodyRow,
              {
                backgroundColor: zebra ? theme.cardSoft : theme.card,
                borderTopColor: theme.border,
              },
            ]}
          >
            {row.vals.map((val, vi) => {
              const isCheck = val === '✓';
              const isDash = val === '—';
              return (
                <Text
                  key={vi}
                  style={[
                    styles.cellTxt,
                    {
                      color: isCheck
                        ? '#059669'
                        : isDash
                          ? theme.muted
                          : vi === 2
                            ? theme.primary
                            : theme.text,
                      fontWeight: isCheck || vi === 2 ? '900' : '700',
                    },
                  ]}
                  numberOfLines={2}
                >
                  {val}
                </Text>
              );
            })}
            <View style={styles.featCell}>
              <Text style={[styles.featTxt, { color: theme.text }]} numberOfLines={2}>
                {row.ai ? '✨ ' : ''}{row.feature}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 8,
  },
  heading: { fontSize: 15, fontWeight: '900', textAlign: 'right' },
  aiPill: { borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  aiPillTxt: { fontSize: 12, fontWeight: '800' },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 4,
  },
  colHead: {
    flex: 0.72,
    fontSize: 12,
    fontWeight: '800',
    color: '#EDE9FE',
    textAlign: 'center',
  },
  colFeaturedHead: {
    color: '#67E8F9',
    fontWeight: '900',
  },
  featHead: {
    flex: 1.9,
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'right',
    paddingRight: 4,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 4,
  },
  cellTxt: {
    flex: 0.72,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  featCell: {
    flex: 1.9,
    paddingRight: 4,
  },
  featTxt: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
    lineHeight: 18,
  },
});

export default React.memo(PlanFeatureMatrix);
