import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Fade } from './Fade';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

type Props = {
  icon: IconName;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
  /** Tighter vertical padding for inline use (calendar agenda). */
  compact?: boolean;
};

export function EmptyState({ icon, title, message, action, compact }: Props) {
  const { colors } = useTheme();
  return (
    <Fade style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: compact ? 20 : 48, paddingHorizontal: 24 }}>
      <View
        style={{
          width: compact ? 48 : 64,
          height: compact ? 48 : 64,
          borderRadius: 32,
          backgroundColor: colors.surfaceContainerHigh,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 12,
        }}
      >
        <Icon name={icon} size={compact ? 24 : 32} color={colors.primaryAccent} />
      </View>
      <Text variant="headlineSm" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {message ? (
        <Text variant="bodySm" color="onSurfaceVariant" style={{ textAlign: 'center', marginTop: 4, maxWidth: 300 }}>
          {message}
        </Text>
      ) : null}
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => ({
            marginTop: 16,
            paddingHorizontal: 16,
            paddingVertical: 8,
            borderRadius: 9999,
            backgroundColor: colors.primary,
            transform: [{ scale: pressed ? 0.95 : 1 }],
          })}
        >
          <Text variant="labelMd" color="onPrimary">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </Fade>
  );
}
