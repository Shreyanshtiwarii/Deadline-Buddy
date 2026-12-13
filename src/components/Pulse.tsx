import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';

/** Small pulsing dot (Tailwind `animate-pulse`). Static when the OS asks to reduce motion. */
export function PulseDot({ color, size = 6, style }: { color: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const opacity = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (reduce) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.35, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduce]);
  return <Animated.View style={[{ width: size, height: size, borderRadius: size, backgroundColor: color, opacity }, style]} />;
}
