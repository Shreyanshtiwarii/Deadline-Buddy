import React, { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { useAppStore, useAssignmentsBetween, useNextDueAfter } from '@/store/AppStore';
import { useNow } from '@/hooks/useNow';
import { Card } from '@/components/Card';
import { Checkbox } from '@/components/Checkbox';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { PriorityBadge } from '@/components/PriorityBadge';
import { ScreenScaffold } from '@/components/ScreenScaffold';
import { SubjectPill } from '@/components/SubjectPill';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import type { Assignment, Priority } from '@/types';
import { assignmentsOnDay, subjectOf } from '@/utils/assignments';
import { calendarDaysBetween, dayShort, formatFullDate, formatTime, formatTimeLeft, isSameDay, monthGrid, monthName, startOfDay } from '@/utils/time';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CalendarScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const now = useNow(30_000);
  const { subjects, toggleComplete, success } = useAppStore();

  const [view, setView] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [selected, setSelected] = useState<Date>(() => startOfDay(new Date()));

  const cells = useMemo(() => monthGrid(view.y, view.m), [view]);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  // Visible grid range (incl. leading/trailing days) and the "Coming up next" item come from SQLite.
  const gridFrom = cells[0].date.getTime();
  const gridTo = startOfDay(new Date(cells[cells.length - 1].date.getTime() + 36 * 3_600_000)).getTime();
  const monthItems = useAssignmentsBetween(gridFrom, gridTo);
  const selectedEnd = startOfDay(new Date(selected.getTime() + 36 * 3_600_000)).getTime();
  const next = useNextDueAfter(selectedEnd);
  const dayItems = useMemo(() => assignmentsOnDay(monthItems, selected), [monthItems, selected]);

  const shiftMonth = (delta: number) => {
    const d = new Date(view.y, view.m + delta, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };
  const goToday = () => {
    const t = new Date();
    setView({ y: t.getFullYear(), m: t.getMonth() });
    setSelected(startOfDay(t));
  };

  const dotColor = (p: Priority, done: boolean, onSelected: boolean) => {
    if (done) return onSelected ? colors.onPrimaryContainer : colors.outlineVariant;
    if (p === 'high') return onSelected ? colors.errorContainer : colors.error;
    if (p === 'medium') return onSelected ? colors.secondaryFixed : colors.secondaryContainer;
    return onSelected ? colors.primaryFixed : colors.primary;
  };
  const accent = (p: Priority) => (p === 'high' ? colors.error : p === 'medium' ? colors.secondaryContainer : colors.primary);
  const leftColor = (p: Priority) => (p === 'high' ? colors.error : p === 'medium' ? colors.secondary : colors.primaryAccent);

  const onToggle = (a: Assignment) => {
    const done = toggleComplete(a.id);
    if (done) {
      success();
      toast.show('Task finished! Well done.', { position: 'top' });
    } else {
      toast.show('Moved back to pending', { icon: 'history_toggle_off', position: 'top' });
    }
  };

  const open = (id: string) => router.push({ pathname: '/assignment/[id]', params: { id } });

  return (
    <ScreenScaffold title="Calendar" bottomPadding={112} gap={16}>
      {/* Month controls */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
          <Text variant="headlineLg" tracking={-0.4} numberOfLines={1} style={{ flexShrink: 1 }}>
            {monthName(view.m)} {view.y}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 2, borderRadius: 9999, backgroundColor: colors.surfaceContainer }}>
            {([
              ['Previous month', 'chevron_left', -1],
              ['Next month', 'chevron_right', 1],
            ] as const).map(([label, icon, delta]) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => shiftMonth(delta)}
                style={({ pressed }) => ({ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.surfaceContainerHigh : 'transparent' })}
              >
                <Icon name={icon} size={18} color={colors.onSurfaceVariant} />
              </Pressable>
            ))}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={goToday}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerHigh })}
        >
          <Icon name="event_upcoming" size={16} color={colors.primaryAccent} />
          <Text variant="labelMd">Today</Text>
        </Pressable>
      </View>

      {/* Month grid */}
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', marginBottom: 4 }}>
          {WEEK.map((d) => (
            <Text key={d} variant="labelSm" color="onSurfaceVariant" style={{ flex: 1, textAlign: 'center', paddingVertical: 4 }}>
              {d}
            </Text>
          ))}
        </View>
        <View style={{ gap: 6 }}>
          {rows.map((row, r) => (
            <View key={r} style={{ flexDirection: 'row' }}>
              {row.map(({ date, inMonth }) => {
                const isSel = isSameDay(date, selected);
                const isToday = isSameDay(date, now);
                const items = assignmentsOnDay(monthItems, date).slice(0, 3);
                const textColor = isSel ? colors.onPrimary : isToday ? colors.primaryAccent : inMonth ? colors.onSurface : colors.onSurfaceVariant;
                return (
                  <View key={date.getTime()} style={{ flex: 1, alignItems: 'center' }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${formatFullDate(date)}${items.length ? `, ${items.length} deadline${items.length > 1 ? 's' : ''}` : ''}`}
                      accessibilityState={{ selected: isSel }}
                      onPress={() => {
                        setSelected(startOfDay(date));
                        if (!inMonth) setView({ y: date.getFullYear(), m: date.getMonth() });
                      }}
                      style={({ pressed }) => ({
                        width: '100%',
                        maxWidth: 46,
                        height: 40,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: inMonth ? 1 : 0.3,
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                        backgroundColor: isSel ? colors.primaryContainer : isToday ? colors.surfaceContainer : pressed ? colors.surfaceContainerLow : 'transparent',
                        ...(isSel
                          ? Platform.select({
                              web: { boxShadow: '0px 4px 6px -1px rgba(118,87,232,0.3)' } as object,
                              default: { shadowColor: '#7657e8', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
                            })
                          : null),
                      })}
                    >
                      <Text variant={isSel || isToday ? 'labelMd' : 'bodySm'} weight={isSel || isToday ? 'semibold' : 'regular'} color={textColor}>
                        {date.getDate()}
                      </Text>
                      <View style={{ height: 6, marginTop: 2, flexDirection: 'row', gap: 2, alignItems: 'center' }}>
                        {items.length > 0
                          ? items.map((a) => <View key={a.id} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColor(a.priority, a.completed, isSel) }} />)
                          : isToday && !isSel
                            ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary }} />
                            : null}
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
        {/* Legend */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.surfaceContainerLow }}>
          {([
            ['Urgent', colors.error],
            ['Medium', colors.secondaryContainer],
            ['Standard', colors.primary],
          ] as const).map(([label, c]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
              <Text variant="labelSm" color="onSurfaceVariant">
                {label}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Day agenda */}
      <View style={{ gap: 8, paddingTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 2, gap: 8 }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="headlineSm" tracking={-0.3}>
              {formatFullDate(selected)}
            </Text>
            <Text variant="bodySm" color="onSurfaceVariant">
              {dayItems.length === 0 ? 'No deadlines scheduled' : `${dayItems.length} Deadline${dayItems.length === 1 ? '' : 's'} scheduled`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 9999, backgroundColor: colors.surfaceContainer }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dayItems.length ? colors.primaryAccent : colors.tertiary }} />
            <Text variant="labelSm" color={dayItems.length ? 'primaryAccent' : 'tertiary'}>
              {dayItems.length ? 'Active Day' : 'Free Day'}
            </Text>
          </View>
        </View>

        {dayItems.length === 0 ? (
          <Card>
            <EmptyState compact icon="event" title="Nothing due" message="Enjoy the breathing room, or tap + to plan something ahead." />
          </Card>
        ) : (
          dayItems.map((a) => {
            const subject = subjectOf(subjects, a.subjectId);
            return (
              <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Open ${a.title}`} onPress={() => open(a.id)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.99 : 1 }], opacity: a.completed ? 0.75 : 1 })}>
                <Card rounded={12} style={{ overflow: 'hidden', padding: 16 }}>
                  <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: a.completed ? colors.outlineVariant : accent(a.priority) }} />
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, flex: 1, minWidth: 0 }}>
                      <Checkbox checked={a.completed} onPress={() => onToggle(a)} size={20} idleColor={colors.surfaceContainerHigh} label={a.completed ? `Mark ${a.title} as not complete` : `Mark ${a.title} as completed`} style={{ marginTop: 2 }} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                          <SubjectPill subject={subject} variant="plain" />
                          <PriorityBadge priority={a.priority} variant="calendar" />
                        </View>
                        <Text variant="headlineSm" tracking={-0.3} numberOfLines={1} style={a.completed ? { textDecorationLine: 'line-through', opacity: 0.5 } : undefined}>
                          {a.title}
                        </Text>
                        <Text variant="bodySm" color="onSurfaceVariant" style={{ marginTop: 2 }}>
                          {a.summary}
                        </Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end', paddingLeft: 4, flexShrink: 0 }}>
                      <Text variant="countdown" tracking={-0.3} color={a.completed ? 'tertiary' : leftColor(a.priority)}>
                        {a.completed ? 'Done' : formatTimeLeft(a.dueAt, now)}
                      </Text>
                      <Text variant="labelSm" color="onSurfaceVariant" style={{ marginTop: 2 }}>
                        {formatTime(a.dueAt)}
                      </Text>
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          })
        )}
      </View>

      {/* Coming up next */}
      {next ? (
        <View style={{ marginTop: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, marginBottom: 8 }}>
            <Text variant="labelMd" color="onSurfaceVariant" upper tracking={0.5}>
              Coming Up Next
            </Text>
            <Text variant="labelSm" color="primaryAccent">
              {(() => {
                const n = calendarDaysBetween(selected, next.dueAt);
                return n === 1 ? 'Tomorrow' : `In ${n} days`;
              })()}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => open(next.id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 12, backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerHigh, gap: 8 })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  backgroundColor: colors.surfaceContainerLowest,
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...Platform.select({ web: { boxShadow: '0px 1px 2px rgba(0,0,0,0.06)' } as object, default: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 } }),
                }}
              >
                <Text variant="labelSm" weight="semibold" color="error" upper style={{ lineHeight: 11 }}>
                  {dayShort(new Date(next.dueAt).getDay())}
                </Text>
                <Text variant="headlineSm" style={{ lineHeight: 18, marginTop: 2 }}>
                  {new Date(next.dueAt).getDate()}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="labelLg" numberOfLines={1}>
                  {next.title}
                </Text>
                <Text variant="bodySm" color="onSurfaceVariant" numberOfLines={1}>
                  {subjectOf(subjects, next.subjectId).code} • {next.summary}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text variant="labelSm" color="onSurfaceVariant">
                {formatTime(next.dueAt)}
              </Text>
              <Icon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
            </View>
          </Pressable>
        </View>
      ) : null}
    </ScreenScaffold>
  );
}
