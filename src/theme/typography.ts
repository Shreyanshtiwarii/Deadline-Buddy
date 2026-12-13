import { TextStyle } from 'react-native';

/** Inter weights loaded in app/_layout.tsx via @expo-google-fonts/inter. */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export type TypeVariant =
  | 'headlineXl'
  | 'headlineXlMobile'
  | 'headlineLg'
  | 'headlineMd'
  | 'headlineSm'
  | 'bodyLg'
  | 'bodyMd'
  | 'bodySm'
  | 'labelLg'
  | 'labelMd'
  | 'labelSm'
  | 'countdown';

/** Straight port of the typography scale in DESIGN.md. */
export const typography: Record<TypeVariant, TextStyle> = {
  headlineXl: { fontFamily: fontFamily.bold, fontSize: 32, lineHeight: 38 },
  headlineXlMobile: { fontFamily: fontFamily.bold, fontSize: 28, lineHeight: 34 },
  headlineLg: { fontFamily: fontFamily.semibold, fontSize: 24, lineHeight: 30 },
  headlineMd: { fontFamily: fontFamily.semibold, fontSize: 20, lineHeight: 26 },
  headlineSm: { fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24 },
  bodyLg: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20 },
  bodySm: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  labelLg: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 18 },
  labelMd: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16 },
  labelSm: { fontFamily: fontFamily.semibold, fontSize: 11, lineHeight: 14 },
  countdown: {
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 24,
  margin: 16,
  gutter: 16,
} as const;

/** Tailwind radii as configured in the Stitch export (DEFAULT .25rem, lg .5rem, xl .75rem). */
export const radius = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  xxl: 16,
  card: 18,
  full: 9999,
} as const;
