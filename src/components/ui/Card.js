import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { RADII, SPACING } from '../../design/tokens';

export default function Card({ theme, children, style, padded = true }) {
  const webShadow =
    Platform.OS === 'web'
      ? {
          boxShadow:
            theme.mode === 'light'
              ? '0 10px 30px rgba(45, 27, 105, 0.055), 0 1px 2px rgba(45, 27, 105, 0.03)'
              : '0 18px 44px rgba(0, 0, 0, 0.45)',
        }
      : null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          padding: padded ? SPACING.xl : 0,
        },
        webShadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
  },
});
