import { StyleSheet, Platform } from 'react-native';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: '#f3f6fa',
  },
  webAppContainer: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    overflow: Platform.OS === 'web' ? 'hidden' : undefined,
  },
  webFixedViewport: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 0,
    overflow: 'hidden',
  },
  toastBanner: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    maxWidth: 520,
    alignSelf: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 12,
    zIndex: 9999,
    elevation: 10,
  },
  toastText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
});
