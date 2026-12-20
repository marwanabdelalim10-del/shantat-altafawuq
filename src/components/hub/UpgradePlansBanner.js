import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppIcon from '../AppIcon';

/**
 * Prominent, calm upgrade banner shown on the student Home screen for free-tier / guest users.
 * Paid subscribers do not see this banner so their workspace stays focused.
 */
function UpgradePlansBanner({ theme, user, onOpenPlans }) {
  const tier = String(user?.planTier || 'free');
  if (tier !== 'free') return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: theme.primarySoft || 'rgba(109, 40, 217, 0.08)',
          borderColor: theme.brand || '#6D28D9',
        },
      ]}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="عرض باقات الاشتراك والترقية"
        style={[styles.ctaBtn, { backgroundColor: theme.brand || '#6D28D9' }]}
        onPress={onOpenPlans}
      >
        <Text style={styles.ctaTxt}>عرض الباقات</Text>
      </TouchableOpacity>

      <View style={styles.infoWrap}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.text }]}>باقات التفوق والترقية</Text>
          <AppIcon name="crown" size={16} color={theme.brand || '#6D28D9'} />
        </View>
        <Text style={[styles.subtitle, { color: theme.muted }]}>
          افتح كل الدروس والامتحانات وحصة أعلى من المعلّم الذكي (AI)
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  ctaBtn: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  ctaTxt: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  infoWrap: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'right',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    lineHeight: 18,
  },
});

export default React.memo(UpgradePlansBanner);
