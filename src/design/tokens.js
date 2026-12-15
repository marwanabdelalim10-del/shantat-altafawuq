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
  lg: 14,
  xl: 22,
  pill: 999,
};

const SEMANTIC_LIGHT = {
  mode: 'light',
  // Soft Lavender Glass — Soft AI Aura 2026 (Light Mode)
  bg: '#F7F6FC',
  bgDark: '#F7F6FC',
  bgDeep: '#0D0B1A',
  card: '#FFFFFF',
  cardSoft: '#F2EFFA',
  border: '#E5E0F5',
  border3D: '#D9D2EE',
  text: '#17132B',          // Deep velvety indigo-ink (crisp & modern)
  muted: '#5D5775',         // Calm lavender-slate (WCAG AA >= 6.4:1 on #FFFFFF)

  // Royal Violet-Indigo Primary AI Accent (WCAG AA 6.7:1 with #FFFFFF)
  teal: '#6D28D9',
  tealSolid: '#6D28D9',
  tealSoft: '#F3EEFF',
  tealBorder: 'rgba(109, 40, 217, 0.26)',
  heroBg: '#EFE8FF',
  heroBorder: 'rgba(109, 40, 217, 0.20)',
  chalkboardBg: '#161636',
  chalkboardBorder: 'rgba(139, 92, 246, 0.44)',

  // Brand Royal Violet-Lavender CTA (WCAG AA 6.72:1 with #FFFFFF)
  brand: '#6D28D9',
  brandAccent: '#7C3AED',
  brandSoft: '#F3EEFF',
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

  // Calm Scholarly Indigo-Blue (#1E40AF with #FFFFFF = 8.59:1)
  info: '#3730A3',
  infoAccent: '#6366F1',
  infoSoft: '#EEF2FF',
  onInfo: '#FFFFFF',

  // Warm Reward Gold (#9A5508 on #FEF7E6 = 6.2:1)
  gold: '#9A5508',
  goldAccent: '#D97706',
  goldSoft: '#FEF7E6',
  onGold: '#FFFFFF',

  // Signature Royal Violet (#6D28D9 with #FFFFFF = 6.7:1)
  purple: '#6D28D9',
  purpleAccent: '#7C3AED',
  purpleSoft: '#F3EEFF',
  onPurple: '#FFFFFF',
};

const SEMANTIC_DARK = {
  mode: 'dark',
  // Deep Cosmic Lavender — Soft AI Aura 2026 (Dark Mode)
  bg: '#0D0B1A',
  bgDark: '#0D0B1A',
  bgDeep: '#080612',
  card: '#161329',
  cardSoft: '#1F1B38',
  border: '#2D274E',
  border3D: '#3B3366',
  text: '#F5F3FF',          // Soft lavender porcelain (zero glare)
  muted: '#A59EC4',         // Calm balanced lavender-slate (WCAG AA)

  // Luminous Violet-Lavender AI Accent
  teal: '#A78BFA',
  tealSolid: '#7C3AED',
  tealSoft: 'rgba(139, 92, 246, 0.16)',
  tealBorder: 'rgba(167, 139, 250, 0.34)',
  heroBg: '#1E1640',
  heroBorder: 'rgba(167, 139, 250, 0.30)',
  chalkboardBg: '#141736',
  chalkboardBorder: 'rgba(139, 92, 246, 0.48)',

  // Brand Luminous Royal Violet CTA (WCAG AA 5.70:1 with #FFFFFF; #C4B5FD on #161329 = 9.6:1)
  brand: '#7C3AED',
  brandText: '#C4B5FD',
  brandAccent: '#8B5CF6',
  brandSoft: 'rgba(139, 92, 246, 0.16)',
  onBrand: '#FFFFFF',

  // Soft Mint-Emerald Success
  success: '#047857',
  successText: '#34D399',
  successAccent: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.14)',
  onSuccess: '#FFFFFF',

  // Gentle Rose Error
  error: '#BE123C',
  errorText: '#FB7185',
  errorAccent: '#F43F5E',
  errorSoft: 'rgba(244, 63, 94, 0.14)',
  onError: '#FFFFFF',

  // Luminous Cyan-Indigo Info
  info: '#3730A3',
  infoText: '#67E8F9',
  infoAccent: '#22D3EE',
  infoSoft: 'rgba(34, 211, 238, 0.14)',
  onInfo: '#FFFFFF',

  // Warm Honey Gold
  gold: '#B45309',
  goldText: '#FCD34D',
  goldAccent: '#F59E0B',
  goldSoft: 'rgba(245, 158, 11, 0.14)',
  onGold: '#FFFFFF',

  // Luminous Lavender-Violet
  purple: '#6D28D9',
  purpleText: '#C4B5FD',
  purpleAccent: '#8B5CF6',
  purpleSoft: 'rgba(139, 92, 246, 0.16)',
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
