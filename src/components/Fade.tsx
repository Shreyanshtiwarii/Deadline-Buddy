import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '@/hooks/useReduceMotion';

type Props = {
  children: React.ReactNode;
  /** ms before the entrance starts; use `index * 50` to stagger list cards. */
  delay?: number;
  duration?: number;
  /** Upward slide distance in px. */
  distance?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Entrance animation (fade + small upward slide) for list cards and empty states.
 * With "reduce motion" on, content is simply shown: no fade, no slide, no delay.
 */
export function Fade({ children, delay = 0, duration = 240, distance = 8, style }: Props) {
  const reduce = useReduceMotion();
  const progress = useState(() => new Animated.Value(reduce ? 1 : 0))[0];
  useEffect(() => {
    if (reduce) {
      progress.setValue(1);
      return;
    }
    const anim = Animated.timing(progress, { toValue: 1, duration, delay: Math.min(delay, 400), easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [reduce, progress, duration, delay]);
  return (
    <Animated.View style={[{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}
