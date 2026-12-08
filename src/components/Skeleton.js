import React, { useEffect, useState } from 'react';
import { Animated, View, StyleSheet, Platform } from 'react-native';

export function SkeletonBox({ width = '100%', height = 16, radius = 10, theme, style }) {
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 650,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: theme?.mode === 'dark' ? '#26354d' : '#e2e8f0',
          opacity,
        },
        style,
      ]}
    />
  );
}

export function QuestionSkeleton({ theme }) {
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.rowBetween}>
        <SkeletonBox width={70} height={24} radius={999} theme={theme} />
        <SkeletonBox width={120} height={24} radius={999} theme={theme} />
      </View>
      <SkeletonBox width="95%" height={20} radius={8} theme={theme} style={{ alignSelf: 'flex-end', marginTop: 14 }} />
      <SkeletonBox width="72%" height={20} radius={8} theme={theme} style={{ alignSelf: 'flex-end', marginTop: 8 }} />
      <View style={{ gap: 10, marginTop: 18 }}>
        <SkeletonBox width="100%" height={50} radius={14} theme={theme} />
        <SkeletonBox width="100%" height={50} radius={14} theme={theme} />
        <SkeletonBox width="100%" height={50} radius={14} theme={theme} />
        <SkeletonBox width="100%" height={50} radius={14} theme={theme} />
      </View>
    </View>
  );
}

export function ListSkeleton({ theme, rows = 4 }) {
  return (
    <View style={{ gap: 10, width: '100%' }}>
      {Array.from({ length: rows }).map((_, i) => (
        <View
          key={i}
          style={[styles.listRow, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <SkeletonBox width={68} height={28} radius={10} theme={theme} />
          <View style={{ flex: 1, alignItems: 'flex-end', gap: 6, marginHorizontal: 10 }}>
            <SkeletonBox width="65%" height={14} radius={6} theme={theme} />
            <SkeletonBox width="45%" height={11} radius={6} theme={theme} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    width: '100%',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
});
