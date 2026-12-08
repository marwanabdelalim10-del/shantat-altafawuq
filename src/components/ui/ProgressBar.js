import React from 'react';
import { View, StyleSheet } from 'react-native';
import { RADII } from '../../design/tokens';

export default function ProgressBar({ theme, percent = 0, height = 6, color, style }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[
        styles.track,
        { height, backgroundColor: theme.border },
        style,
      ]}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${clamped}%`,
            backgroundColor: color || theme.brandAccent || theme.primaryBright,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
});
