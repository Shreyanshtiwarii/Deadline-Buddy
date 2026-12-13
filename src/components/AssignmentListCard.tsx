import React from 'react';
import { Pressable, View } from 'react-native';
import type { Assignment, Subject } from '@/types';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDueList } from '@/utils/time';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { Icon } from './Icon';
import { PriorityBadge } from './PriorityBadge';
import { SubjectPill } from './SubjectPill';
import { Text } from './Text';
import { TimeLeftBadge } from './TimeLeftBadge';

type Props = {
  assignment: Assignment;
  subject: Subject;
  /** Current epoch ms from the screen's useNow() clock. */
  now: number;
  onPress: () => void;
  onToggle: () => void;
};

/** "All Assignments" list row (Stitch: assignment-card, 12px radius, code tag + icon time badge). */
export function AssignmentListCard({ assignment: a, subject, now, onPress, onToggle }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${a.title}`} onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }], opacity: a.completed ? 0.75 : 1 })}>
      <Card rounded={12} style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <Checkbox
            checked={a.completed}
            onPress={onToggle}
            idleColor={colors.surfaceContainerHigh}
            label={a.completed ? `Mark ${a.title} as not complete` : `Mark ${a.title} as complete`}
            style={{ marginTop: 2 }}
          />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <SubjectPill subject={subject} variant="code" />
              <TimeLeftBadge assignment={a} now={now} variant="list" />
            </View>
            <View style={{ gap: 2 }}>
              <Text variant="headlineSm" style={[{ lineHeight: 23 }, a.completed ? { textDecorationLine: 'line-through', opacity: 0.5 } : null]}>
                {a.title}
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant" numberOfLines={1}>
                {a.summary}
              </Text>
            </View>
            <View style={{ paddingTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                <Icon name="event" size={16} color={colors.outline} />
                <Text variant="bodySm" color="onSurfaceVariant" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {formatDueList(a.dueAt, now)}
                </Text>
              </View>
              <PriorityBadge priority={a.priority} variant="list" />
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
