import React from 'react';
import { Platform, StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/typography';

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Corner radius; deadline cards use 18, other containers 12. */
  rounded?: number;
  tone?: 'lowest' | 'low' | 'container' | 'high';
  glow?: boolean;
};

/** Level-1 surface: tonal fill + ambient violet shadow (light) / keyline border (dark). */
export function Card({ children, style, rounded = radius.xl, tone = 'lowest', glow = false }: Props) {
  const { colors, isDark } = useTheme();
  const bg = {
    lowest: colors.surfaceContainerLowest,
    low: colors.surfaceContainerLow,
    container: colors.surfaceContainer,
    high: colors.surfaceContainerHigh,
  }[tone];
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: rounded,
          ...(tone === 'lowest' && !isDark
            ? Platform.select({
                ios: { shadowColor: '#7657e8', shadowOpacity: glow ? 0.1 : 0.06, shadowRadius: glow ? 20 : 16, shadowOffset: { width: 0, height: 4 } },
                android: { elevation: 1 },
                default: { boxShadow: `0px 4px 16px -2px rgba(118,87,232,${glow ? 0.1 : 0.06})` } as object,
              })
            : null),
          ...(isDark && tone === 'lowest' ? { borderWidth: 1, borderColor: colors.hairline } : null),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
