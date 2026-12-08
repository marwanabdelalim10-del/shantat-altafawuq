import React, { useEffect, useState } from 'react';
import { Animated, View, ScrollView, StyleSheet, Platform } from 'react-native';
import { RADII } from '../../design/tokens';

export default function BottomSheet({
  visible,
  reduceMotion = false,
  backgroundColor,
  borderColor,
  children,
}) {
  const [translateY] = useState(() => new Animated.Value(240));

  useEffect(() => {
    if (!visible) return;
    if (reduceMotion) {
      translateY.setValue(0);
      return;
    }
    translateY.setValue(220);
    Animated.spring(translateY, {
      toValue: 0,
      damping: 20,
      stiffness: 220,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [visible, reduceMotion, translateY]);

  if (!visible) return null;

  return (
    <View style={styles.sheetWrap} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor,
            borderColor,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.handle} />
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheetWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 760,
    borderTopLeftRadius: RADII.xl + 4,
    borderTopRightRadius: RADII.xl + 4,
    borderTopWidth: 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 18,
    maxHeight: '58%',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 14,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(100,116,139,0.35)',
    alignSelf: 'center',
    marginBottom: 10,
  },
  bodyScroll: {
    width: '100%',
  },
  bodyContent: {
    gap: 10,
  },
});
