import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** "Focus Velocity" ring: 48px white disc with a 40px progress arc and bold % label. */
export function ProgressRing({ percent }: { percent: number }) {
  const { colors } = useTheme();
  const size = 40;
  const stroke = 3.5 * (size / 36);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.surfaceContainerLowest,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 3,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      }}
    >
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceContainerHigh} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.primaryAccent}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${(c * percent) / 100} ${c}`}
          strokeLinecap="round"
        />
      </Svg>
      <View style={{ position: 'absolute' }}>
        <Text variant="labelSm" color="primaryAccent" weight="bold">
          {Math.round(percent)}%
        </Text>
      </View>
    </View>
  );
}
