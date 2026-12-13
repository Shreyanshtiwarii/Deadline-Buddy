import React from 'react';
import { View } from 'react-native';
import type { Assignment } from '@/types';
import { useTheme } from '@/theme/ThemeProvider';
import { formatTimeLeft } from '@/utils/time';
import { Icon, IconName } from './Icon';
import { PulseDot } from './Pulse';
import { Text } from './Text';
import { isWithinHours, urgencyOf } from './urgency';

type Props = {
  assignment: Pick<Assignment, 'dueAt' | 'completed'>;
  /** Current epoch ms from the screen's useNow() clock. */
  now: number;
  /** `dashboard`: dot style (Upcoming Deadlines). `list`: icon style (All Assignments). */
  variant?: 'dashboard' | 'list';
};

/** "18h left" / "3 days left" pill. */
export function TimeLeftBadge({ assignment, now, variant = 'dashboard' }: Props) {
  const { colors } = useTheme();
  const level = urgencyOf(assignment, now);
  const label = level === 'done' ? 'Completed' : formatTimeLeft(assignment.dueAt, now);

  let bg: string = colors.surfaceContainer;
  let fg: string = colors.primaryAccent;
  let dot: string | null = null;
  let pulse = false;
  let icon: IconName = 'calendar_today';
  let weight: 'bold' | 'semibold' = 'semibold';

  if (level === 'urgent' || level === 'overdue') {
    bg = colors.errorContainer;
    fg = colors.onErrorContainer;
    dot = colors.error;
    pulse = level === 'urgent';
    icon = level === 'urgent' && isWithinHours(assignment.dueAt, 12, now) ? 'timer' : 'alarm';
    weight = 'bold';
  } else if (level === 'soon') {
    bg = colors.surfaceContainerHigh;
    fg = variant === 'list' ? colors.onSurfaceVariant : colors.onSurface;
    dot = colors.secondary;
    icon = 'hourglass_top';
    weight = variant === 'dashboard' ? 'bold' : 'semibold';
  } else if (level === 'later') {
    bg = variant === 'list' ? colors.surfaceContainerHigh : colors.surfaceContainer;
    fg = variant === 'list' ? colors.onSurfaceVariant : colors.primaryAccent;
  } else {
    bg = colors.tertiaryFixed;
    fg = colors.onTertiaryFixed;
    icon = 'check_circle';
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: variant === 'dashboard' && dot ? 10 : 8,
        paddingVertical: 2,
        borderRadius: 9999,
        backgroundColor: bg,
        flexShrink: 0,
      }}
    >
      {variant === 'dashboard' ? (
        dot ? (
          pulse ? <PulseDot color={dot} size={6} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} />
        ) : null
      ) : (
        <Icon name={icon} size={14} color={fg} filled={level === 'done'} />
      )}
      <Text variant="labelSm" weight={weight} color={fg} tracking={variant === 'dashboard' ? -0.2 : undefined}>
        {label}
      </Text>
    </View>
  );
}
