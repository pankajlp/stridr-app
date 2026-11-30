/**
 * Central design tokens. Sleeker always-dark training app feel.
 *
 * Redesign principle (2026): one accent, reserved for the "live" thing —
 * your route, a PR, the primary action. Orange is never a background.
 */
import { Platform } from 'react-native';

export const palette = {
  orange: '#FF4B12', // signature accent — route / PR / primary action only
  orangeDark: '#D93E0C',
  orangeSoft: '#FF7A3D',
  green: '#7FD48F',
  red: '#EF4444',
  blue: '#38BDF8',
  gold: '#F59E0B',
};

/** Monospace face for metric labels (mono label + big number pattern). */
export const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

type Scheme = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentText: string;
  tabInactive: string;
};

// Warm "daylight" light theme (redesign variant) — paper-white, not cold grey.
export const light: Scheme = {
  bg: '#F2F1EE',
  surface: '#FAF7F2',
  surfaceAlt: '#EFEAE1',
  border: '#E2DDD2',
  text: '#17181B',
  textMuted: '#6B6862',
  accent: palette.orange,
  accentText: '#FFFFFF',
  tabInactive: '#9A968E',
};

export const dark: Scheme = {
  bg: '#0A0A0B',
  surface: '#131417',
  surfaceAlt: '#17181B',
  border: '#2A2C33',
  text: '#F4F3F0',
  textMuted: '#9A9EA5',
  accent: palette.orange,
  accentText: '#FFFFFF',
  tabInactive: '#5C6069',
};

export const radius = { sm: 6, md: 10, lg: 12, xl: 18, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

/** Cross-platform elevation presets (iOS shadow + Android elevation). */
export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  floating: {
    shadowColor: '#000000',
    shadowOpacity: 0.34,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
} as const;

export type Theme = Scheme;
