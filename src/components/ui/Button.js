import React from 'react';
import { TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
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
    success: { bg: theme.tealSolid || theme.success, fg: theme.onSuccess, border: theme.tealSolid || theme.success },
    danger: { bg: theme.error, fg: theme.onError, border: theme.error },
    ghost: { bg: 'transparent', fg: theme.teal || theme.primary, border: 'transparent' },
  }[variant] || { bg: theme.brand, fg: theme.onBrand, border: theme.brand };

  const webShadow =
    Platform.OS === 'web' && !disabled && (variant === 'primary' || variant === 'success')
      ? {
          boxShadow: '0 6px 18px rgba(109, 40, 217, 0.26)',
        }
      : null;

  return (
    <TouchableOpacity
      activeOpacity={0.86}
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
        webShadow,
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
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    borderWidth: 1,
    minHeight: 46,
  },
  label: {
    fontSize: TYPE_SCALE.bodySm,
    fontWeight: '700',
    textAlign: 'center',
  },
});
