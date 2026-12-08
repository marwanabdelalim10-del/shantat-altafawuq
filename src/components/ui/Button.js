import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { RADII, TYPE_SCALE } from '../../design/tokens';

export default function Button({
  theme,
  label,
  onPress,
  variant = 'primary', // 'primary' | 'secondary' | 'success' | 'danger' | 'ghost'
  disabled = false,
  icon = null,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const palette = {
    primary: { bg: theme.brand, fg: theme.onBrand, border: theme.brand },
    secondary: { bg: theme.cardSoft, fg: theme.text, border: theme.border },
    success: { bg: theme.success, fg: theme.onSuccess, border: theme.success },
    danger: { bg: theme.error, fg: theme.onError, border: theme.error },
    ghost: { bg: 'transparent', fg: theme.primary, border: 'transparent' },
  }[variant] || { bg: theme.brand, fg: theme.onBrand, border: theme.brand };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[
        styles.base,
        {
          backgroundColor: disabled ? theme.border : palette.bg,
          borderColor: disabled ? theme.border : palette.border,
        },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.label,
          { color: disabled ? theme.muted : palette.fg },
          textStyle,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: RADII.lg,
    borderWidth: 1,
    minHeight: 48,
  },
  label: {
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '800',
    textAlign: 'center',
  },
});
