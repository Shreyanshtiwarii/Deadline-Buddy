import React from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';

type Props = {
  checked: boolean;
  onPress: () => void;
  label: string;
  size?: number;
  idleColor?: string;
  style?: StyleProp<ViewStyle>;
};

/** Circular completion trigger from the deadline cards. */
export function Checkbox({ checked, onPress, label, size = 24, idleColor, style }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: checked ? colors.tertiaryContainer : (idleColor ?? colors.surfaceContainer),
          transform: [{ scale: pressed ? 0.9 : 1 }],
        },
        style,
      ]}
    >
      {checked ? <Icon name="check" size={size - 8} color={colors.onTertiaryContainer} /> : null}
    </Pressable>
  );
}
