/**
 * Design tokens for the "Serene Temporal System" (Stitch export).
 *
 * Light values are taken 1:1 from the Stitch Tailwind config.
 * Dark values follow the Dark Mode Adaptations in DESIGN.md
 * (canvas #12111A, card #1D1B29, secondary #272438, text #F5F3FF / #A5A1B5, border #2A273D).
 */

export type ColorTokens = {
  // Surfaces
  surface: string;
  surfaceDim: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  surfaceVariant: string;
  // Text & lines
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  // Primary
  primary: string; // fills (buttons, selected chips)
  onPrimary: string;
  primaryAccent: string; // text / icons in primary colour
  primaryContainer: string; // FAB, switches, save buttons
  onPrimaryContainer: string;
  primaryFixed: string;
  primaryFixedDim: string;
  onPrimaryFixed: string;
  onPrimaryFixedVariant: string;
  // Secondary
  secondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  secondaryFixed: string;
  secondaryFixedDim: string;
  onSecondaryFixed: string;
  onSecondaryFixedVariant: string;
  // Tertiary (success)
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  tertiaryFixed: string;
  tertiaryFixedDim: string;
  onTertiaryFixed: string;
  // Error (urgent)
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  // Misc
  hairline: string; // keyline borders
  navBackground: string;
  headerBackground: string;
  fabGlow: string;
  cardShadow: string;
};

export const lightColors: ColorTokens = {
  surface: '#fcf8ff',
  surfaceDim: '#dcd7f1',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f6f1ff',
  surfaceContainer: '#f0ebff',
  surfaceContainerHigh: '#eae5ff',
  surfaceContainerHighest: '#e4dffa',
  surfaceVariant: '#e4dffa',

  onSurface: '#1b192c',
  onSurfaceVariant: '#484554',
  outline: '#686479', // >= 4.5:1 on every surface (used for secondary text)
  outlineVariant: '#cac4d7',
  inverseSurface: '#302e42',
  inverseOnSurface: '#f3eeff',

  primary: '#5d3bce',
  onPrimary: '#ffffff',
  primaryAccent: '#5d3bce',
  primaryContainer: '#7657e8',
  onPrimaryContainer: '#faf5ff',
  primaryFixed: '#e7deff',
  primaryFixedDim: '#cbbeff',
  onPrimaryFixed: '#1d0061',
  onPrimaryFixedVariant: '#4b22bb',

  secondary: '#664db1',
  secondaryContainer: '#af96ff',
  onSecondaryContainer: '#42268b',
  secondaryFixed: '#e8ddff',
  secondaryFixedDim: '#cdbdff',
  onSecondaryFixed: '#20005e',
  onSecondaryFixedVariant: '#4d3397',

  tertiary: '#00663e',
  onTertiary: '#ffffff',
  tertiaryContainer: '#008250',
  onTertiaryContainer: '#dfffe7',
  tertiaryFixed: '#7efab5',
  tertiaryFixedDim: '#60dd9a',
  onTertiaryFixed: '#002111',

  error: '#ba1a1a',
  onError: '#ffffff',
  errorContainer: '#ffdad6',
  onErrorContainer: '#93000a',

  hairline: '#eae6f5',
  navBackground: 'rgba(252,248,255,0.94)',
  headerBackground: 'rgba(252,248,255,0.94)',
  fabGlow: 'rgba(118,87,232,0.38)',
  cardShadow: 'rgba(118,87,232,0.06)',
};

export const darkColors: ColorTokens = {
  surface: '#12111a',
  surfaceDim: '#12111a',
  surfaceContainerLowest: '#1d1b29',
  surfaceContainerLow: '#232035',
  surfaceContainer: '#272438',
  surfaceContainerHigh: '#2f2c44',
  surfaceContainerHighest: '#38354f',
  surfaceVariant: '#2a273d',

  onSurface: '#f5f3ff',
  onSurfaceVariant: '#a5a1b5',
  outline: '#9b97ad',
  outlineVariant: '#3d3955',
  inverseSurface: '#e6e1f7',
  inverseOnSurface: '#302e42',

  primary: '#7657e8',
  onPrimary: '#ffffff',
  primaryAccent: '#a48bff',
  primaryContainer: '#7657e8',
  onPrimaryContainer: '#faf5ff',
  primaryFixed: '#352c63',
  primaryFixedDim: '#4a3f86',
  onPrimaryFixed: '#e7deff',
  onPrimaryFixedVariant: '#cbbeff',

  secondary: '#af96ff',
  secondaryContainer: '#5a47a3',
  onSecondaryContainer: '#e8ddff',
  secondaryFixed: '#3a3066',
  secondaryFixedDim: '#54488f',
  onSecondaryFixed: '#e8ddff',
  onSecondaryFixedVariant: '#cdbdff',

  tertiary: '#35b879',
  onTertiary: '#00210f',
  tertiaryContainer: '#187a4f',
  onTertiaryContainer: '#dfffe7',
  tertiaryFixed: '#7efab5',
  tertiaryFixedDim: '#60dd9a',
  onTertiaryFixed: '#002111',

  error: '#ee7882',
  onError: '#2d0007',
  errorContainer: '#41202c',
  onErrorContainer: '#ffb3b8',

  hairline: '#2a273d',
  navBackground: 'rgba(29,27,41,0.92)',
  headerBackground: 'rgba(18,17,26,0.92)',
  fabGlow: 'rgba(154,128,255,0.45)',
  cardShadow: 'rgba(0,0,0,0)',
};

/** "#rrggbb" + alpha (0-1) -> rgba() string. Mirrors Tailwind's `/40` opacity modifiers. */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/** The alarm screen is always dark, regardless of theme (DESIGN.md: Alarm Modal Screen). */
export const alarmColors = {
  background: '#12111A',
  text: '#F5F3FF',
  white: '#FFFFFF',
  violetText: '#cdbdff',
  mutedText: '#cac4d7',
  outline: '#9b97ad',
  primary: '#5d3bce',
  primaryContainer: '#7657e8',
  secondaryContainer: '#af96ff',
  onSecondaryContainer: '#42268b',
  primaryFixed: '#e7deff',
  primaryFixedDim: '#cbbeff',
  secondaryFixed: '#e8ddff',
  tertiaryFixed: '#7efab5',
  tertiaryContainer: '#008250',
  errorContainer: '#ffdad6',
  panel: '#e4dffa',
};
