import React from 'react';
import { Pressable, View } from 'react-native';
import type { Assignment, Subject } from '@/types';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDueDashboard } from '@/utils/time';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { Icon } from './Icon';
import { PriorityBadge } from './PriorityBadge';
import { SubjectPill } from './SubjectPill';
import { Text } from './Text';
import { TimeLeftBadge } from './TimeLeftBadge';
import { urgencyOf } from './urgency';

type Props = {
  assignment: Assignment;
  subject: Subject;
  /** Current epoch ms from the screen's useNow() clock. */
  now: number;
  onPress: () => void;
  onToggle: () => void;
};

/** Dashboard "Upcoming Deadlines" card (Stitch: task-card, 18px radius). */
export function DeadlineCard({ assignment: a, subject, now, onPress, onToggle }: Props) {
  const { colors } = useTheme();
  const urgent = urgencyOf(a, now) === 'urgent' || urgencyOf(a, now) === 'overdue';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${a.title}`} onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }], opacity: a.completed ? 0.7 : 1 })}>
      <Card rounded={18} style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <Checkbox checked={a.completed} onPress={onToggle} label={a.completed ? `Mark ${a.title} as not complete` : `Mark ${a.title} complete`} style={{ marginTop: 2 }} />
          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <SubjectPill subject={subject} variant="full" />
              <TimeLeftBadge assignment={a} now={now} variant="dashboard" />
            </View>
            <View style={{ gap: 2 }}>
              <Text variant="headlineSm" numberOfLines={2} style={[{ lineHeight: 25 }, a.completed ? { textDecorationLine: 'line-through', opacity: 0.5 } : null]}>
                {a.title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
                <View style={{ marginTop: 2 }}>
                  <Icon name={a.icon} size={14} color={colors.onSurfaceVariant} />
                </View>
                <Text variant="bodySm" color="onSurfaceVariant" numberOfLines={2} style={{ flex: 1 }}>
                  {a.summary}
                </Text>
              </View>
            </View>
            <View style={{ paddingTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
                <Icon name="event" size={15} color={urgent ? colors.error : colors.onSurfaceVariant} />
                <Text variant="labelSm" weight={urgent ? 'medium' : 'semibold'} color={urgent ? 'onSurface' : 'onSurfaceVariant'} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {formatDueDashboard(a.dueAt, now)}
                </Text>
              </View>
              <PriorityBadge priority={a.priority} variant="dashboard" />
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
