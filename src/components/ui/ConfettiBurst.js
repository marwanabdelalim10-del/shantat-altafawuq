import React, { useEffect, useState } from 'react';
import { Animated, View, StyleSheet, Platform } from 'react-native';

const PARTICLES = [
  { left: '12%', color: '#F97316', delay: 0, size: 9 },
  { left: '24%', color: '#10B981', delay: 40, size: 8 },
  { left: '36%', color: '#2563EB', delay: 80, size: 10 },
  { left: '48%', color: '#F59E0B', delay: 20, size: 9 },
  { left: '60%', color: '#7C3AED', delay: 60, size: 8 },
  { left: '72%', color: '#10B981', delay: 100, size: 10 },
  { left: '84%', color: '#F97316', delay: 30, size: 9 },
];

export default function ConfettiBurst({ triggerKey, enabled = true, reduceMotion = false }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!triggerKey || !enabled || reduceMotion) return;
    setVisible(true);
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 850,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setVisible(false);
    });
  }, [triggerKey, enabled, reduceMotion, progress]);

  if (!visible || !enabled || reduceMotion) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {PARTICLES.map((p, idx) => {
        const translateY = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [-10, 140 + (idx % 3) * 35],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.7, 1],
          outputRange: [1, 0.85, 0],
        });
        return (
          <Animated.View
            key={idx}
            style={{
              position: 'absolute',
              top: 0,
              left: p.left,
              width: p.size,
              height: p.size,
              borderRadius: p.size / 2,
              backgroundColor: p.color,
              opacity,
              transform: [{ translateY }],
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    height: 220,
    zIndex: 60,
  },
});
