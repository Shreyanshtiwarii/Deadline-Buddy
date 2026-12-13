import React from 'react';
import { View } from 'react-native';
import type { Priority } from '@/types';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { PRIORITY_LABEL } from '@/utils/assignments';
import { Icon, IconName } from './Icon';
import { PulseDot } from './Pulse';
import { Text } from './Text';

type Props = {
  priority: Priority;
  /**
   * `dashboard`: "High Priority" dot pill, plain pills for the rest.
   * `list`: squared "High" / "Medium" / "Normal" tags.
   * `calendar`: icon pill "High Priority" with a flag / bolt.
   */
  variant?: 'dashboard' | 'list' | 'calendar';
};

export function PriorityBadge({ priority, variant = 'dashboard' }: Props) {
  const { colors } = useTheme();

  if (variant === 'calendar') {
    const spec: Record<Priority, { icon: IconName; bg: string; fg: string }> = {
      high: { icon: 'flag', bg: colors.errorContainer, fg: colors.onErrorContainer },
      medium: { icon: 'bolt', bg: colors.surfaceContainer, fg: colors.secondary },
      normal: { icon: 'schedule', bg: colors.surfaceContainer, fg: colors.onSurfaceVariant },
    };
    const s = spec[priority];
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: s.bg }}>
        <Icon name={s.icon} size={13} color={s.fg} />
        <Text variant="labelSm" color={s.fg}>
          {PRIORITY_LABEL[priority]} Priority
        </Text>
      </View>
    );
  }

  if (variant === 'list') {
    if (priority === 'high') {
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.errorContainer }}>
          <PulseDot color={colors.error} size={6} />
          <Text variant="labelSm" color="onErrorContainer">
            High
          </Text>
        </View>
      );
    }
    if (priority === 'medium') {
      return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.surfaceContainerHigh }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.secondary }} />
          <Text variant="labelSm" color="onSurface">
            Medium
          </Text>
        </View>
      );
    }
    return (
      <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.surfaceContainerLow }}>
        <Text variant="labelSm" color="onSurfaceVariant" weight="medium">
          Normal
        </Text>
      </View>
    );
  }

  // dashboard
  if (priority === 'high') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: alpha(colors.errorContainer, 0.4) }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.error }} />
        <Text variant="labelSm" color="error">
          High Priority
        </Text>
      </View>
    );
  }
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: colors.surfaceContainer }}>
      <Text variant="labelSm" color="onSurfaceVariant" weight="medium">
        {PRIORITY_LABEL[priority]}
      </Text>
    </View>
  );
}
