import React, { useEffect, useState } from 'react';
import { Animated, Pressable } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { value: boolean; onValueChange: (v: boolean) => void; label: string };

/** 48×28 toggle matching the Stitch settings switch. */
export function Switch({ value, onValueChange, label }: Props) {
  const { colors } = useTheme();
  const x = useState(() => new Animated.Value(value ? 1 : 0))[0];
  useEffect(() => {
    Animated.timing(x, { toValue: value ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [value, x]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      style={{
        width: 48,
        height: 28,
        borderRadius: 14,
        padding: 2,
        backgroundColor: value ? colors.primaryContainer : colors.surfaceContainerHighest,
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: '#ffffff',
          transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }],
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 3,
          shadowOffset: { width: 0, height: 1 },
          elevation: 2,
        }}
      />
    </Pressable>
  );
}
