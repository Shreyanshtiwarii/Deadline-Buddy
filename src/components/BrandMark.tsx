import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from './Icon';

/** Deadline Buddy app mark – the violet alarm tile also used in Settings → About. */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.27,
        overflow: 'hidden',
        shadowColor: '#7657e8',
        shadowOpacity: 0.3,
        shadowRadius: size / 3,
        shadowOffset: { width: 0, height: size / 8 },
      }}
    >
      <LinearGradient colors={['#5d3bce', '#8b6cf5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="alarm_on" size={size * 0.58} color="#ffffff" filled />
      </LinearGradient>
    </View>
  );
}
