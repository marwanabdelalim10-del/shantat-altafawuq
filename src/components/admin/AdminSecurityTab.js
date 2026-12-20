import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const { FEATURE_FLAGS } = require('../../config/featureFlags');

/**
 * System security status, hidden admin URL reminder, live feature flags, and audit log.
 */
function AdminSecurityTab({ theme, stats }) {
  const auditLog = Array.isArray(stats?.auditLog) ? stats.auditLog : [];

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>حالة بوابة الإدارة والأمان</Text>
        <Text style={[styles.info, { color: theme.muted }]}>
          بوابة دخول الإدارة مخفية عن الطلاب وتعمل حصريًا عبر المسار «/admin-portal» (يتطلب بريد مالك + كلمة مرور + رمز تحقق إداري).
        </Text>
        <View style={styles.pillRow}>
          <View style={[styles.statusPill, { backgroundColor: 'rgba(5,150,105,0.12)', borderColor: '#059669' }]}>
            <Text style={[styles.statusTxt, { color: '#059669' }]}>CORS مقيّد ومفعّل</Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: 'rgba(5,150,105,0.12)', borderColor: '#059669' }]}>
            <Text style={[styles.statusTxt, { color: '#059669' }]}>حماية Redis Fail-Closed</Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: 'rgba(109,40,217,0.12)', borderColor: '#6D28D9' }]}>
            <Text style={[styles.statusTxt, { color: '#6D28D9' }]}>فحص صلاحيات Timing-Safe</Text>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>مفاتيح الميزات (Feature Flags)</Text>
        <View style={{ gap: 6 }}>
          {Object.entries(FEATURE_FLAGS).map(([flag, enabled]) => (
            <View key={flag} style={[styles.flagRow, { backgroundColor: theme.cardSoft }]}>
              <Text style={[styles.flagName, { color: theme.text }]}>{flag}</Text>
              <Text style={[styles.flagState, { color: enabled ? '#059669' : theme.muted }]}>
                {enabled ? 'مفعّل' : 'مغلق (V2)'}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>سجل آخر الإجراءات الإدارية</Text>
        {auditLog.length === 0 ? (
          <Text style={[styles.info, { color: theme.muted }]}>لا توجد إجراءات إدارية مسجّلة في هذه الجلسة بعد.</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {auditLog.slice(0, 15).map((entry, idx) => (
              <View key={`${entry.at}_${idx}`} style={[styles.auditRow, { backgroundColor: theme.cardSoft }]}>
                <View style={styles.auditTop}>
                  <Text style={[styles.auditAction, { color: theme.primary }]}>{entry.action}</Text>
                  <Text style={[styles.auditTime, { color: theme.muted }]}>
                    {entry.at ? String(entry.at).slice(0, 16).replace('T', ' ') : ''}
                  </Text>
                </View>
                <Text style={[styles.auditTarget, { color: theme.text }]}>
                  {entry.targetIdentifier} — {entry.summary}
                </Text>
              </View>
            ))}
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
  info: { fontSize: 13, fontWeight: '600', textAlign: 'right', lineHeight: 20 },
  pillRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  statusPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  statusTxt: { fontSize: 12, fontWeight: '800' },
  flagRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  flagName: { fontSize: 12, fontWeight: '700' },
  flagState: { fontSize: 12, fontWeight: '800' },
  auditRow: { borderRadius: 10, padding: 10, gap: 4 },
  auditTop: { flexDirection: 'row-reverse', justifyContent: 'space-between' },
  auditAction: { fontSize: 12, fontWeight: '800' },
  auditTime: { fontSize: 12, fontWeight: '600' },
  auditTarget: { fontSize: 12, fontWeight: '600', textAlign: 'right' },
});

export default React.memo(AdminSecurityTab);
