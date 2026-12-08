import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { RADII, TYPE_SCALE } from '../../design/tokens';

export default function Badge({
  theme,
  label,
  tone = 'brand', // 'brand' | 'success' | 'error' | 'info' | 'gold' | 'purple'
  icon = null,
  style,
}) {
  const map = {
    brand: { bg: theme.brandSoft, fg: theme.primary, border: theme.brandAccent },
    success: { bg: theme.successSoft, fg: theme.emerald, border: theme.successAccent },
    error: { bg: theme.errorSoft, fg: theme.rose, border: theme.errorAccent },
    info: { bg: theme.infoSoft, fg: theme.blue, border: theme.infoAccent },
    gold: { bg: theme.goldSoft, fg: theme.amber, border: theme.goldAccent },
    purple: { bg: theme.purpleSoft, fg: theme.violet, border: theme.purpleAccent },
  };
  const colors = map[tone] || map.brand;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: colors.bg, borderColor: colors.border },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.text, { color: colors.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  text: {
    fontSize: TYPE_SCALE.caption,
    fontWeight: '800',
  },
});
