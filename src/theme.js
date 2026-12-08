import { SEMANTIC_LIGHT, SEMANTIC_DARK } from './design/tokens';

// Harmonized theme objects exposing TRUE semantic colors (brand, success, error, info, gold, purple)
// while preserving legacy property names used across existing screens.

export const LIGHT_THEME = {
  ...SEMANTIC_LIGHT,
  primary: SEMANTIC_LIGHT.brand,          // #C2410C (5.18:1 with white & light surfaces)
  primaryBright: SEMANTIC_LIGHT.brand,    // #C2410C (WCAG AA compliant for white-text buttons)
  primaryAccent: SEMANTIC_LIGHT.brandAccent, // #F97316 (icons, borders, bars)
  primarySoft: SEMANTIC_LIGHT.brandSoft,
  blue: SEMANTIC_LIGHT.info,              // TRUE semantic blue (#1D4ED8)
  blueSoft: SEMANTIC_LIGHT.infoSoft,
  amber: SEMANTIC_LIGHT.gold,             // TRUE reward gold (#B45309)
  amberSoft: SEMANTIC_LIGHT.goldSoft,
  rose: SEMANTIC_LIGHT.error,             // TRUE error red (#BE123C)
  roseSoft: SEMANTIC_LIGHT.errorSoft,
  violet: SEMANTIC_LIGHT.purple,          // TRUE rare/verified purple (#6D28D9)
  violetDark: '#5B21B6',
  violetSoft: SEMANTIC_LIGHT.purpleSoft,
  gold3D: '#92400E',
  emerald: SEMANTIC_LIGHT.success,        // TRUE success green (#047857)
  emerald3D: '#065F46',
  greenSoft: SEMANTIC_LIGHT.successSoft,
};

export const DARK_THEME = {
  ...SEMANTIC_DARK,
  primary: SEMANTIC_DARK.brandText,       // #FB923C (high contrast on dark cards)
  primaryBright: SEMANTIC_DARK.brand,     // #C2410C (5.18:1 with white-text buttons)
  primaryAccent: SEMANTIC_DARK.brandAccent,
  primarySoft: SEMANTIC_DARK.brandSoft,
  blue: SEMANTIC_DARK.infoText,           // TRUE semantic blue (#60A5FA)
  blueSoft: SEMANTIC_DARK.infoSoft,
  amber: SEMANTIC_DARK.goldText,          // TRUE reward gold (#FBBF24)
  amberSoft: SEMANTIC_DARK.goldSoft,
  rose: SEMANTIC_DARK.errorText,          // TRUE error red (#FB7185)
  roseSoft: SEMANTIC_DARK.errorSoft,
  violet: SEMANTIC_DARK.purpleText,       // TRUE rare/verified purple (#C4B5FD)
  violetDark: '#6D28D9',
  violetSoft: SEMANTIC_DARK.purpleSoft,
  gold3D: '#D97706',
  emerald: SEMANTIC_DARK.successText,     // TRUE success green (#34D399)
  emerald3D: '#047857',
  greenSoft: SEMANTIC_DARK.successSoft,
};

export const COLORS = LIGHT_THEME;
