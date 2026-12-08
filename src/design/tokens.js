// Shantat Al-Tafawuq — Semantic Design Tokens (WCAG AA >= 4.5:1 verified)
// Every solid button/badge surface paired with its `on*` text color meets WCAG AA (>= 4.5:1).

const TYPE_SCALE = {
  display: 26,
  title: 20,
  heading: 17,
  body: 16,
  bodySm: 15,
  secondary: 13,
  caption: 12, // Strict floor — NOTHING below 12px anywhere in the app
};

const FONT_FAMILIES = {
  regular: 'Cairo_500Medium',
  medium: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
  extrabold: 'Cairo_800ExtraBold',
};

const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

const SEMANTIC_LIGHT = {
  mode: 'light',
  // Surfaces & text
  bg: '#F4F6F9',
  bgDark: '#F4F6F9',
  bgDeep: '#0F172A',
  card: '#FFFFFF',
  cardSoft: '#F1F5F9',
  border: '#CBD5E1',
  border3D: '#CBD5E1',
  text: '#0F172A',          // 17.8:1 on #FFFFFF
  muted: '#475569',         // 7.58:1 on #FFFFFF (upgraded from #64748b for strong AA)

  // Brand Orange (WCAG AA >= 4.5:1 for white text on #C2410C = 5.18:1)
  brand: '#C2410C',
  brandAccent: '#F97316',   // Borders, icons, decorative bars (never small white text)
  brandSoft: '#FFEDD5',
  onBrand: '#FFFFFF',

  // Success Green (#047857 with #FFFFFF = 5.48:1)
  success: '#047857',
  successAccent: '#10B981',
  successSoft: '#ECFDF5',
  onSuccess: '#FFFFFF',

  // Error Red (#BE123C with #FFFFFF = 6.09:1)
  error: '#BE123C',
  errorAccent: '#EF4444',
  errorSoft: '#FEF2F2',
  onError: '#FFFFFF',

  // Info Blue (#1D4ED8 with #FFFFFF = 6.70:1)
  info: '#1D4ED8',
  infoAccent: '#2563EB',
  infoSoft: '#EFF6FF',
  onInfo: '#FFFFFF',

  // Reward Gold (#92400E on #FEF3C7 = 7.45:1; #B45309 on #FFFFFF = 5.02:1)
  gold: '#B45309',
  goldAccent: '#F59E0B',
  goldSoft: '#FEF3C7',
  onGold: '#FFFFFF',

  // Rare / Verified Purple (#6D28D9 with #FFFFFF = 7.49:1)
  purple: '#6D28D9',
  purpleAccent: '#7C3AED',
  purpleSoft: '#F5F3FF',
  onPurple: '#FFFFFF',
};

const SEMANTIC_DARK = {
  mode: 'dark',
  // Surfaces & text
  bg: '#0B1120',
  bgDark: '#0B1120',
  bgDeep: '#0B1120',
  card: '#162032',
  cardSoft: '#1E293B',
  border: '#334155',
  border3D: '#334155',
  text: '#F8FAFC',          // 15.8:1 on #162032
  muted: '#CBD5E1',         // 10.9:1 on #162032

  // Brand Orange (#C2410C button with #FFFFFF = 5.18:1; #FB923C text on #162032 = 7.25:1)
  brand: '#C2410C',
  brandText: '#FB923C',
  brandAccent: '#F97316',
  brandSoft: 'rgba(249, 115, 22, 0.18)',
  onBrand: '#FFFFFF',

  // Success Green (#047857 button with #FFFFFF = 5.48:1; #34D399 text on #162032 = 8.4:1)
  success: '#047857',
  successText: '#34D399',
  successAccent: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.18)',
  onSuccess: '#FFFFFF',

  // Error Red (#BE123C button with #FFFFFF = 6.09:1; #FB7185 text on #162032 = 6.2:1)
  error: '#BE123C',
  errorText: '#FB7185',
  errorAccent: '#F43F5E',
  errorSoft: 'rgba(244, 63, 94, 0.18)',
  onError: '#FFFFFF',

  // Info Blue (#1D4ED8 button with #FFFFFF = 6.70:1; #60A5FA text on #162032 = 6.6:1)
  info: '#1D4ED8',
  infoText: '#60A5FA',
  infoAccent: '#3B82F6',
  infoSoft: 'rgba(59, 130, 246, 0.18)',
  onInfo: '#FFFFFF',

  // Reward Gold (#B45309 button with #FFFFFF = 5.02:1; #FBBF24 text on #162032 = 9.9:1)
  gold: '#B45309',
  goldText: '#FBBF24',
  goldAccent: '#F59E0B',
  goldSoft: 'rgba(245, 158, 11, 0.18)',
  onGold: '#FFFFFF',

  // Rare / Verified Purple (#6D28D9 button with #FFFFFF = 7.49:1; #C4B5FD text on #162032 = 8.9:1)
  purple: '#6D28D9',
  purpleText: '#C4B5FD',
  purpleAccent: '#8B5CF6',
  purpleSoft: 'rgba(139, 92, 246, 0.18)',
  onPurple: '#FFFFFF',
};

module.exports = {
  TYPE_SCALE,
  FONT_FAMILIES,
  SPACING,
  RADII,
  SEMANTIC_LIGHT,
  SEMANTIC_DARK,
};
