import React from 'react';
import { View } from 'react-native';
import type { Subject } from '@/types';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

type Props = {
  subject: Subject;
  /**
   * `full`: "CS 452 • Computer Science" rounded pill (dashboard).
   * `code`: "CS 452" squared tag (all assignments).
   * `plain`: "CS 452" neutral pill (calendar agenda).
   */
  variant?: 'full' | 'code' | 'plain';
};

export function SubjectPill({ subject, variant = 'full' }: Props) {
  const { colors } = useTheme();
  let bg: string;
  let fg: string;
  if (variant === 'full') {
    ({ bg, fg } =
      subject.tone === 'primary'
        ? { bg: colors.primaryFixed, fg: colors.onPrimaryFixedVariant }
        : subject.tone === 'secondary'
          ? { bg: colors.secondaryFixed, fg: colors.onSecondaryFixedVariant }
          : { bg: colors.surfaceVariant, fg: colors.onSurfaceVariant });
  } else if (variant === 'code') {
    ({ bg, fg } =
      subject.tone === 'primary'
        ? { bg: colors.secondaryFixed, fg: colors.onSecondaryFixed }
        : { bg: colors.surfaceVariant, fg: colors.onSecondaryContainer });
  } else {
    ({ bg, fg } = { bg: colors.surfaceContainerHigh, fg: colors.onSecondaryContainer });
  }
  const label = variant === 'full' && subject.name ? `${subject.code} • ${subject.name}` : subject.code;
  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: variant === 'code' ? 6 : 9999,
        backgroundColor: bg,
        flexShrink: 1,
        maxWidth: variant === 'full' ? 170 : undefined,
      }}
    >
      <Text variant="labelSm" color={fg} numberOfLines={1} tracking={variant === 'full' ? undefined : 0.3}>
        {label}
      </Text>
    </View>
  );
}
