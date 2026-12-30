import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/**
 * Root React Error Boundary — prevents any runtime exception from turning
 * the application into a blank white screen and offers a clean Arabic recovery action.
 */
export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message).slice(0, 180) : '',
    };
  }

  componentDidCatch() {
    // Intentionally swallow raw stack traces in UI to protect student privacy & hygiene.
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    } else if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.wrap}>
        <View style={styles.card}>
          <Text style={styles.icon}>🛡️</Text>
          <Text style={styles.title}>حدث خطأ غير متوقع في هذه الصفحة</Text>
          <Text style={styles.body}>
            لا تقلق — بياناتك وتقدمك محفوظان بأمان. اضغط على الزر بالأسفل للعودة وإعادة التحميل.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={this.handleRecover}
            style={styles.btn}
            activeOpacity={0.85}
          >
            <Text style={styles.btnTxt}>إعادة المحاولة والعودة للصفحة الرئيسية</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: Platform.OS === 'web' ? '100vh' : undefined,
    backgroundColor: '#0B1020',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#131B33',
    borderWidth: 1.5,
    borderColor: 'rgba(167, 139, 250, 0.45)',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  icon: { fontSize: 42, marginBottom: 10 },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#F8FAFC',
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontSize: 14,
    fontWeight: '600',
    color: '#CBD5E1',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 18,
  },
  btn: {
    width: '100%',
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  btnTxt: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
