import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';

function PlacementBannerCard({
  theme,
  subjectName,
  placementResult = null,
  onStartTest,
  onOpenRecommendedLesson,
}) {
  const isLight = theme.mode === 'light';
  const recTitle =
    placementResult?.recommendedLesson?.lessonTitle ||
    placementResult?.recommendedLesson?.title ||
    'الدرس الأول';

  if (placementResult) {
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: isLight ? '#F5F3FF' : '#1E163B',
            borderColor: isLight ? '#C4B5FD' : '#6D28D9',
          },
        ]}
      >
        <View style={styles.topRow}>
          <View
            style={[
              styles.scoreBadge,
              {
                backgroundColor: isLight ? '#EDE9FE' : 'rgba(124,58,237,0.3)',
                borderColor: '#7C3AED',
              },
            ]}
          >
            <Text style={[styles.scoreBadgeText, { color: isLight ? '#5B21B6' : '#DDD6FE' }]}>
              {placementResult.levelTitle} • {placementResult.scorePercent}%
            </Text>
          </View>
          <View style={styles.titleWrap}>
            <Text style={[styles.title, { color: theme.text }]}>
              تحديد المستوى — {subjectName}
            </Text>
            <AppIcon name="compass" size={18} color={theme.primary} />
          </View>
        </View>

        <Text style={[styles.subtitle, { color: theme.muted }]}>
          نقطة البداية المقترحة: <Text style={{ fontWeight: '800', color: theme.text }}>{recTitle}</Text>
        </Text>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onStartTest && onStartTest()}
            style={[styles.secondaryBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.text }]}>إعادة الاختبار</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onOpenRecommendedLesson && onOpenRecommendedLesson(placementResult.recommendedLesson)}
            style={[styles.primaryBtn, { backgroundColor: theme.brand || '#7C3AED' }]}
          >
            <Text style={styles.primaryBtnText}>ابدأ الدرس المقترح مع سَند AI</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isLight ? '#EEF2FF' : '#181A36',
          borderColor: isLight ? '#A5B4FC' : '#4F46E5',
        },
      ]}
    >
      <View style={styles.topRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => onStartTest && onStartTest()}
          style={[styles.ctaPill, { backgroundColor: theme.brand || '#7C3AED' }]}
        >
          <Text style={styles.ctaPillText}>ابدأ تحديد المستوى 🎯</Text>
        </TouchableOpacity>

        <View style={styles.infoCol}>
          <View style={styles.titleWrap}>
            <Text style={[styles.title, { color: theme.text }]}>
              اختبار تحديد المستوى — {subjectName}
            </Text>
            <AppIcon name="target" size={18} color={theme.primary} />
          </View>
          <Text style={[styles.subtitle, { color: theme.muted }]}>
            12 سؤال سريع يحددوا نقاط قوتك وتبدأ من أي درس بالظبط
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  infoCol: {
    flex: 1,
    minWidth: 180,
    alignItems: 'flex-end',
    gap: 4,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'right',
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'right',
    lineHeight: 20,
  },
  scoreBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  scoreBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  ctaPill: {
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  ctaPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
});

export default React.memo(PlacementBannerCard);
