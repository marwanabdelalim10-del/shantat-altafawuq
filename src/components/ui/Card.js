import React from 'react';
import { View, StyleSheet } from 'react-native';
import { RADII, SPACING } from '../../design/tokens';

export default function Card({ theme, children, style, padded = true }) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          padding: padded ? SPACING.lg : 0,
        },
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
