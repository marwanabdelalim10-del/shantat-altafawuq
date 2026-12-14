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
  // Warm Paper Surfaces & Deep Ink Text (reduces blue-light glare during long study sessions)
  bg: '#F7F6F2',
  bgDark: '#F7F6F2',
  bgDeep: '#0E172A',
  card: '#FFFFFF',
  cardSoft: '#F2F0EA',
  border: '#DDD8CE',
  border3D: '#D6D0C4',
  text: '#131C31',          // 16.5:1 on #FFFFFF (softer than pure black, crisp & warm)
  muted: '#4B5563',         // 7.56:1 on #FFFFFF (strong WCAG AA hierarchy)

  // Brand Warm Terracotta-Orange (WCAG AA >= 4.5:1 for white text on #C2410C = 5.18:1)
  brand: '#C2410C',
  brandAccent: '#EA580C',   // Refined warm orange (icons, borders, bars)
  brandSoft: '#FFF3E8',
  onBrand: '#FFFFFF',

  // Botanical Success Green (#047857 with #FFFFFF = 5.48:1)
  success: '#047857',
  successAccent: '#10B981',
  successSoft: '#ECFDF5',
  onSuccess: '#FFFFFF',

  // Soft Coral-Rose Error (#BE123C with #FFFFFF = 6.09:1)
  error: '#BE123C',
  errorAccent: '#E11D48',
  errorSoft: '#FFF1F2',
  onError: '#FFFFFF',

  // Calm Scholarly Blue (#1E40AF with #FFFFFF = 8.59:1)
  info: '#1E40AF',
  infoAccent: '#3B82F6',
  infoSoft: '#EFF6FF',
  onInfo: '#FFFFFF',

  // Warm Reward Gold (#B45309 on #FFFFFF = 5.02:1)
  gold: '#B45309',
  goldAccent: '#D97706',
  goldSoft: '#FEF9E7',
  onGold: '#FFFFFF',

  // Calm Academic Indigo-Purple (#5B21B6 with #FFFFFF = 8.95:1)
  purple: '#5B21B6',
  purpleAccent: '#7C3AED',
  purpleSoft: '#F5F3FF',
  onPurple: '#FFFFFF',
};

const SEMANTIC_DARK = {
  mode: 'dark',
  // Velvety Midnight Slate Surfaces (eliminates pure-black OLED eye halation)
  bg: '#0C1222',
  bgDark: '#0C1222',
  bgDeep: '#090E1A',
  card: '#131C31',
  cardSoft: '#1B2742',
  border: '#263554',
  border3D: '#2D3E63',
  text: '#F1F5F9',          // 14.5:1 on #131C31 (soft porcelain, zero harsh white glare)
  muted: '#94A3B8',         // 6.1:1 on #131C31 (clear calm hierarchy, passes WCAG AA)

  // Brand Warm Orange (#C2410C button with #FFFFFF = 5.18:1; #FB923C text on #131C31 = 7.7:1)
  brand: '#C2410C',
  brandText: '#FB923C',
  brandAccent: '#F97316',
  brandSoft: 'rgba(249, 115, 22, 0.14)',
  onBrand: '#FFFFFF',

  // Soft Mint-Emerald Success (#047857 button with #FFFFFF = 5.48:1; #34D399 text on #131C31 = 8.9:1)
  success: '#047857',
  successText: '#34D399',
  successAccent: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.14)',
  onSuccess: '#FFFFFF',

  // Gentle Rose Error (#BE123C button with #FFFFFF = 6.09:1; #FB7185 text on #131C31 = 6.6:1)
  error: '#BE123C',
  errorText: '#FB7185',
  errorAccent: '#F43F5E',
  errorSoft: 'rgba(244, 63, 94, 0.14)',
  onError: '#FFFFFF',

  // Calm Sky-Indigo Info (#1E40AF button with #FFFFFF = 8.59:1; #7DD3FC text on #131C31 = 9.8:1)
  info: '#1E40AF',
  infoText: '#7DD3FC',
  infoAccent: '#38BDF8',
  infoSoft: 'rgba(56, 189, 248, 0.14)',
  onInfo: '#FFFFFF',

  // Warm Honey Gold (#B45309 button with #FFFFFF = 5.02:1; #FCD34D text on #131C31 = 11.4:1)
  gold: '#B45309',
  goldText: '#FCD34D',
  goldAccent: '#F59E0B',
  goldSoft: 'rgba(245, 158, 11, 0.14)',
  onGold: '#FFFFFF',

  // Soft Lavender-Indigo Purple (#5B21B6 button with #FFFFFF = 8.95:1; #C4B5FD text on #131C31 = 9.5:1)
  purple: '#5B21B6',
  purpleText: '#C4B5FD',
  purpleAccent: '#8B5CF6',
  purpleSoft: 'rgba(139, 92, 246, 0.14)',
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
