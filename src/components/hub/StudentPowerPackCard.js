import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';
import { TYPE_SCALE } from '../../design/tokens';

/**
 * Compact 4-persona student booster card:
 *  - Struggling student: 3-question quick win ("دقيقتين فقط")
 *  - Average student: 25-minute smart daily focus plan
 *  - Smart student: Hard / trap questions only ("وضع المتفوقين")
 *  - Grinder / top-score student: Retry all mistakes + green/yellow/red mastery meter
 */
function StudentPowerPackCard({
  theme,
  subjectName = 'المادة',
  mistakesCount = 0,
  completedNodesCount = 0,
  totalNodesCount = 8,
  onQuickThreeWin,
  onStartHardTraps,
  onRetryAllMistakes,
  onStartDailyFocus,
}) {
  const safeTotal = Math.max(1, Number(totalNodesCount) || 8);
  const pct = Math.min(100, Math.round((Number(completedNodesCount || 0) / safeTotal) * 100));
  const masteryColor = pct >= 70 ? '#10B981' : pct >= 35 ? '#F59E0B' : '#E11D48';
  const masteryLabel = pct >= 70 ? 'إتقان قوي' : pct >= 35 ? 'تقدّم جيد' : 'بداية — كمّل خطوة بخطوة';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme?.card || '#FFFFFF',
          borderColor: theme?.tealBorder || 'rgba(109,40,217,0.24)',
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.masteryBadge, { backgroundColor: `${masteryColor}22`, borderColor: masteryColor }]}>
          <Text style={[styles.masteryBadgeText, { color: masteryColor }]}>
            {masteryLabel} ({pct}%)
          </Text>
        </View>
        <Text style={[styles.title, { color: theme?.text || '#17132B' }]}>
          خطة التفوق السريعة — {subjectName}
        </Text>
      </View>

      {/* Color-coded Mastery Bar (Green / Amber / Rose) */}
      <View style={[styles.track, { backgroundColor: theme?.cardSoft || '#F2EFFA' }]}>
        <View style={[styles.fill, { width: `${Math.max(4, pct)}%`, backgroundColor: masteryColor }]} />
      </View>

      {/* 2x2 Action Grid covering all 4 student personas */}
      <View style={styles.grid}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onQuickThreeWin}
          style={[styles.tile, { backgroundColor: '#ECFDF5', borderColor: '#10B981' }]}
        >
          <AppIcon name="zap" size={16} color="#047857" />
          <Text style={[styles.tileTitle, { color: '#047857' }]}>ابدأ بـ 3 أسئلة فقط</Text>
          <Text style={[styles.tileSub, { color: '#065F46' }]}>إنجاز سريع في دقيقتين</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onStartDailyFocus}
          style={[styles.tile, { backgroundColor: theme?.tealSoft || '#F3EEFF', borderColor: theme?.teal || '#6D28D9' }]}
        >
          <AppIcon name="target" size={16} color={theme?.teal || '#6D28D9'} />
          <Text style={[styles.tileTitle, { color: theme?.teal || '#6D28D9' }]}>خطة 25 دقيقة اليوم</Text>
          <Text style={[styles.tileSub, { color: theme?.muted || '#5D5775' }]}>شرح + تطبيق + اختبار</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onStartHardTraps}
          style={[styles.tile, { backgroundColor: theme?.goldSoft || '#FEF7E6', borderColor: theme?.goldAccent || '#D97706' }]}
        >
          <AppIcon name="crown" size={16} color={theme?.gold || '#9A5508'} />
          <Text style={[styles.tileTitle, { color: theme?.gold || '#9A5508' }]}>وضع المتفوقين والتريكات</Text>
          <Text style={[styles.tileSub, { color: '#92400E' }]}>أسئلة صعبة فقط</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onRetryAllMistakes}
          style={[styles.tile, { backgroundColor: '#FFF1F2', borderColor: '#E11D48' }]}
        >
          <AppIcon name="refresh" size={16} color="#BE123C" />
          <Text style={[styles.tileTitle, { color: '#BE123C' }]}>امتحان كل أخطائي ({mistakesCount})</Text>
          <Text style={[styles.tileSub, { color: '#9F1239' }]}>صفّر ثغراتك قبل الامتحان</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '900',
    textAlign: 'right',
  },
  masteryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  masteryBadgeText: {
    fontSize: TYPE_SCALE.caption,
    fontWeight: '800',
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  grid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '48.5%',
    flexGrow: 1,
    borderRadius: 13,
    borderWidth: 1,
    padding: 10,
    gap: 3,
    alignItems: 'flex-end',
  },
  tileTitle: {
    fontSize: TYPE_SCALE.secondary,
    fontWeight: '900',
    textAlign: 'right',
  },
  tileSub: {
    fontSize: TYPE_SCALE.caption,
    fontWeight: '600',
    textAlign: 'right',
  },
});

export default React.memo(StudentPowerPackCard);
