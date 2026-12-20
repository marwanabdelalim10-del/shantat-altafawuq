import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Daily AI (Gemini) and TTS cost monitoring tab showing live calls vs cache hits.
 */
function AdminAiCostTab({ theme, stats }) {
  const usage = stats?.usage || {};
  const aiCalls = Number(usage.ai_calls || 0);
  const aiHits = Number(usage.ai_cache_hits || 0);
  const aiTotal = aiCalls + aiHits;
  const aiHitPct = Number(usage.aiCacheHitRate || 0);

  const ttsCalls = Number(usage.tts_calls || 0);
  const ttsHits = Number(usage.tts_cache_hits || 0);
  const ttsTotal = ttsCalls + ttsHits;
  const ttsHitPct = Number(usage.ttsCacheHitRate || 0);

  // Conservative rough cost estimate for owner visibility (pay-as-you-go planning)
  const estimatedAiEgp = (aiCalls * 0.15).toFixed(2);
  const estimatedTtsEgp = (ttsCalls * 0.08).toFixed(2);
  const estimatedSavedEgp = ((aiHits * 0.15) + (ttsHits * 0.08)).toFixed(2);

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>
          استهلاك الذكاء الاصطناعي اليومي ({usage.day || 'اليوم'})
        </Text>
        <View style={styles.row}>
          <Text style={[styles.label, { color: theme.muted }]}>إجمالي الطلبات: {aiTotal}</Text>
          <Text style={[styles.badge, { color: '#059669' }]}>نسبة التوفير: {aiHitPct}%</Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.cardSoft }]}>
          <View style={[styles.fill, { width: `${Math.max(aiHitPct, aiTotal ? 4 : 0)}%`, backgroundColor: '#059669' }]} />
        </View>
        <View style={styles.metaGrid}>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>من الكاش (مجاني)</Text>
            <Text style={[styles.metaVal, { color: '#059669' }]}>{aiHits}</Text>
          </View>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>مكالمات Gemini الفعلية</Text>
            <Text style={[styles.metaVal, { color: '#6D28D9' }]}>{aiCalls}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>استهلاك الصوت البشري (TTS)</Text>
        <View style={styles.row}>
          <Text style={[styles.label, { color: theme.muted }]}>إجمالي الطلبات: {ttsTotal}</Text>
          <Text style={[styles.badge, { color: '#0891B2' }]}>نسبة التوفير: {ttsHitPct}%</Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.cardSoft }]}>
          <View style={[styles.fill, { width: `${Math.max(ttsHitPct, ttsTotal ? 4 : 0)}%`, backgroundColor: '#0891B2' }]} />
        </View>
        <View style={styles.metaGrid}>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>صوت محفوظ بالكاش</Text>
            <Text style={[styles.metaVal, { color: '#0891B2' }]}>{ttsHits}</Text>
          </View>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>توليد صوت جديد</Text>
            <Text style={[styles.metaVal, { color: '#D97706' }]}>{ttsCalls}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>التقدير المالي التقريبي لليوم</Text>
        <View style={styles.metaGrid}>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>تكلفة Gemini</Text>
            <Text style={[styles.metaVal, { color: theme.text }]}>{estimatedAiEgp} ج</Text>
          </View>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>تكلفة TTS</Text>
            <Text style={[styles.metaVal, { color: theme.text }]}>{estimatedTtsEgp} ج</Text>
          </View>
          <View style={[styles.metaBox, { backgroundColor: theme.cardSoft }]}>
            <Text style={[styles.metaLabel, { color: theme.muted }]}>تم توفيره بالكاش</Text>
            <Text style={[styles.metaVal, { color: '#059669' }]}>{estimatedSavedEgp} ج</Text>
          </View>
        </View>
        <Text style={[styles.note, { color: theme.muted }]}>
          الأرقام تقديرية للتخطيط فقط — راجع فواتير Google AI Studio وAzure Speech للرقم النهائي.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  row: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '700' },
  badge: { fontSize: 13, fontWeight: '800' },
  track: { height: 12, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  metaGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  metaBox: { flexGrow: 1, minWidth: 120, borderRadius: 12, padding: 12, alignItems: 'flex-end', gap: 4 },
  metaLabel: { fontSize: 12, fontWeight: '600' },
  metaVal: { fontSize: 18, fontWeight: '800' },
  note: { fontSize: 12, textAlign: 'right', lineHeight: 18 },
});

export default React.memo(AdminAiCostTab);
