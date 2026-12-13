import React from 'react';
import { Text as RNText, TextProps } from 'react-native';
import { ColorTokens } from '@/theme/colors';
import { fontFamily, TypeVariant, typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeProvider';

type Weight = keyof typeof fontFamily;

export type AppTextProps = TextProps & {
  variant?: TypeVariant;
  /** A colour token name or a raw colour string. */
  color?: keyof ColorTokens | (string & {});
  weight?: Weight;
  upper?: boolean;
  /** letter-spacing in px (Tailwind `tracking-wider` ≈ 0.5 at 11-12px). */
  tracking?: number;
  tabular?: boolean;
};

export function Text({ variant = 'bodyMd', color = 'onSurface', weight, upper, tracking, tabular, style, children, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const resolved = (colors as Record<string, string>)[color] ?? color;
  return (
    <RNText
      {...rest}
      style={[
        typography[variant],
        { color: resolved },
        weight ? { fontFamily: fontFamily[weight] } : null,
        upper ? { textTransform: 'uppercase' } : null,
        tracking != null ? { letterSpacing: tracking } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
    >
      {children}
    </RNText>
  );
}
