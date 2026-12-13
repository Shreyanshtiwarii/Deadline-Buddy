import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { useAppStore } from '@/store/AppStore';
import { useNow } from '@/hooks/useNow';
import { Card } from '@/components/Card';
import { DeadlineCard } from '@/components/DeadlineCard';
import { EmptyState } from '@/components/EmptyState';
import { Fade } from '@/components/Fade';
import { Icon } from '@/components/Icon';
import { ProgressRing } from '@/components/ProgressRing';
import { ScreenScaffold } from '@/components/ScreenScaffold';
import { SectionHeader } from '@/components/SectionHeader';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { onTimeCompletionRate, pendingSorted, subjectOf, urgentCount, weeklyLoad } from '@/utils/assignments';
import { focusLabel, formatPeak } from '@/utils/format';
import { formatHM, formatShortDate, greeting, greetingSubline } from '@/utils/time';

const BAR_MIN = 12;
const BAR_MAX = 44;

export default function DashboardScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const now = useNow(30_000);
  const { assignments, subjects, settings, toggleComplete, success } = useAppStore();
  /** Cards completed during this visit stay in place (struck through) so they can be undone. */
  const [lingering, setLingering] = useState<string[]>([]);

  const pending = pendingSorted(assignments);
  const finished = assignments.filter((a) => a.completed).length;
  const dueSoon = urgentCount(assignments, now);
  const focus = pending[0];
  const upcoming = assignments
    .filter((a) => !a.completed || lingering.includes(a.id))
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, 3);
  const { days, peak } = weeklyLoad(assignments, now);
  const maxLoad = Math.max(...days.map((d) => d.load));
  const todayIndex = days.findIndex((d) => d.isToday);

  const onToggle = (id: string) => {
    const done = toggleComplete(id);
    setLingering((prev) => (done ? [...prev, id] : prev.filter((x) => x !== id)));
    if (done) {
      success();
      toast.show('Task finished! Well done.', { position: 'top' });
    } else {
      toast.show('Moved back to pending', { icon: 'history_toggle_off', position: 'top' });
    }
  };

  const pacing = onTimeCompletionRate(assignments);
  const firstRun = assignments.length === 0;

  const open = (id: string) => router.push({ pathname: '/assignment/[id]', params: { id } });

  return (
    <ScreenScaffold title="Dashboard" bottomPadding={112} gap={20}>
      {/* Greeting */}
      <View style={{ paddingTop: 8, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: colors.surfaceContainerHigh }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.tertiary }} />
            <Text variant="labelSm" weight="medium" color="onSurfaceVariant" tracking={-0.2}>
              Offline SQLite • In Sync
            </Text>
          </View>
          <Text variant="labelMd" weight="medium" color="onSurfaceVariant">
            {formatShortDate(now)}
          </Text>
        </View>
        <View style={{ paddingTop: 4 }}>
          <Text variant="headlineXlMobile" tracking={-0.5}>
            {greeting(new Date(now))} 👋
          </Text>
          <Text variant="bodyMd" color="onSurfaceVariant" style={{ marginTop: 2 }}>
            {greetingSubline(new Date(now))}
          </Text>
        </View>
      </View>

      {firstRun ? (
        <Fade>
          <Card style={{ borderRadius: 18, padding: 20, gap: 16, alignItems: 'center' }}>
            <Image source={require('../../assets/images/buddy-mascot.png')} accessibilityIgnoresInvertColors accessibilityLabel="Deadline Buddy mascot" style={{ width: 96, height: 96 }} resizeMode="contain" />
            <View style={{ gap: 6, alignItems: 'center' }}>
              <Text variant="headlineSm" style={{ textAlign: 'center' }}>
                Welcome to Deadline Buddy
              </Text>
              <Text variant="bodyMd" color="onSurfaceVariant" style={{ textAlign: 'center', maxWidth: 320 }}>
                Add your first assignment and Buddy will remind you before it is due. Everything stays on this device.
              </Text>
            </View>
            <View style={{ alignSelf: 'stretch', gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add your first assignment"
                onPress={() => router.push('/add-assignment')}
                style={({ pressed }) => ({ paddingVertical: 12, borderRadius: 9999, alignItems: 'center', backgroundColor: colors.primary, transform: [{ scale: pressed ? 0.98 : 1 }] })}
              >
                <Text variant="labelLg" color="onPrimary">
                  Add your first assignment
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Restore from a backup in Settings"
                onPress={() => router.navigate('/settings')}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 9999, backgroundColor: pressed ? colors.surfaceContainer : colors.surfaceContainerHigh })}
              >
                <Icon name="file_upload" size={18} color={colors.primaryAccent} />
                <Text variant="labelLg" color="primaryAccent">
                  Restore from a backup
                </Text>
              </Pressable>
            </View>
            <Text variant="labelSm" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
              Switching phones or reinstalling? Restore a backup file from Settings to bring your assignments back.
            </Text>
          </Card>
        </Fade>
      ) : (
        <>
      {/* Focus Velocity banner */}
      {focus ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${focus.title}`} onPress={() => open(focus.id)}>
          <LinearGradient
            colors={[alpha(colors.primary, 0.1), alpha(colors.primaryContainer, 0.15), alpha(colors.secondaryContainer, 0.2)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}
          >
            <View style={{ flex: 1, maxWidth: '70%', gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="bolt" size={16} color={colors.primaryAccent} />
                <Text variant="labelSm" color="primaryAccent" upper tracking={0.5}>
                  Focus Velocity
                </Text>
              </View>
              <Text variant="headlineSm" style={{ lineHeight: 24 }}>
                {focusLabel(focus.title)}
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant">
                Recommended focus: 45 min sprint before {formatHM((settings.reminderHour + 1) % 24, settings.reminderMinute)}
              </Text>
            </View>
            <ProgressRing percent={focus.progress} />
          </LinearGradient>
        </Pressable>
      ) : null}

      {/* Metrics strip */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1, padding: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="labelSm" weight="medium" color="onSurfaceVariant">
              Pending
            </Text>
            <Icon name="pending_actions" size={18} color={colors.secondary} />
          </View>
          <View style={{ marginTop: 10 }}>
            <Text variant="headlineMd" tracking={-0.3}>
              {pending.length}
            </Text>
            <Text variant="labelSm" weight="medium" color="onSurfaceVariant">
              Assignments
            </Text>
          </View>
        </Card>
        <View style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: alpha(colors.errorContainer, 0.4) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="labelSm" weight="medium" color="error">
              Due Soon
            </Text>
            <Icon name="timer" size={18} color={colors.error} />
          </View>
          <View style={{ marginTop: 10 }}>
            <Text variant="headlineMd" tracking={-0.3} color="onErrorContainer">
              {dueSoon}
            </Text>
            <Text variant="labelSm" color="error">
              Urgent (&lt;24h)
            </Text>
          </View>
        </View>
        <Card style={{ flex: 1, padding: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="labelSm" weight="medium" color="onSurfaceVariant">
              Finished
            </Text>
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.tertiaryFixed, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="done" size={12} color={colors.onTertiaryFixed} />
            </View>
          </View>
          <View style={{ marginTop: 10 }}>
            <Text variant="headlineMd" tracking={-0.3}>
              {finished}
            </Text>
            <Text variant="labelSm" color="tertiary">
              This term
            </Text>
          </View>
        </Card>
      </View>

      {/* Weekly Load Radar */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="labelMd" weight="semibold" color="onSurfaceVariant" upper tracking={0.5}>
            Weekly Load Radar
          </Text>
          <Text variant="labelSm" weight="medium" color="primaryAccent">
            {assignments.some((a) => !a.completed && a.dueAt < now) ? 'Behind Pace' : 'Optimal Pace'}
          </Text>
        </View>
        <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 62, paddingHorizontal: 4 }}>
            {days.map((d, i) => {
              const h = Math.round(BAR_MIN + (d.load / maxLoad) * (BAR_MAX - BAR_MIN));
              const bar = d.isPeak ? colors.error : d.isToday ? colors.primary : todayIndex >= 0 && i > todayIndex ? colors.secondaryFixedDim : colors.secondaryFixed;
              const label = d.isPeak ? colors.error : d.isToday ? colors.primaryAccent : colors.onSurfaceVariant;
              return (
                <View key={i} style={{ width: 24, alignItems: 'center', gap: 4 }}>
                  <View style={{ width: '100%', height: h, backgroundColor: bar, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
                  <Text variant="labelSm" color={label} weight={d.isPeak || d.isToday ? 'bold' : 'semibold'}>
                    {d.letter}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={{ width: 1, height: 32, backgroundColor: colors.surfaceVariant }} />
          <View style={{ justifyContent: 'center', paddingRight: 4 }}>
            <Text variant="labelSm" color="onSurfaceVariant">
              Peak Stress
            </Text>
            <Text variant="labelMd" weight="semibold" color={peak ? 'error' : 'onSurfaceVariant'}>
              {peak ? formatPeak(peak.dueAt, now) : 'None this week'}
            </Text>
          </View>
        </View>
      </View>

      {/* Upcoming deadlines */}
      <View style={{ gap: 8, paddingTop: 4 }}>
        <SectionHeader title="Upcoming Deadlines" chip={`${upcoming.length} active`} action={{ label: `View All (${pending.length})`, onPress: () => router.navigate('/assignments') }} />
        {upcoming.length === 0 ? (
          <Card style={{ borderRadius: 18 }}>
            <EmptyState
              icon="task_alt"
              title="You're all caught up"
              message="No pending deadlines. Add an assignment to start planning ahead."
              action={{ label: 'Add Assignment', onPress: () => router.push('/add-assignment') }}
              compact
            />
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {upcoming.map((a, i) => (
              <Fade key={a.id} delay={i * 60}>
                <DeadlineCard assignment={a} subject={subjectOf(subjects, a.subjectId)} now={now} onPress={() => open(a.id)} onToggle={() => onToggle(a.id)} />
              </Fade>
            ))}
          </View>
        )}
      </View>

      {/* Pacing insight: computed from completed tasks, hidden until there is something to measure */}
      {pacing ? (
        <Fade>
          <View style={{ padding: 16, borderRadius: 12, backgroundColor: alpha(colors.surfaceContainerHigh, 0.6), flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryFixed, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="psychology" size={20} color={colors.primaryAccent} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="labelMd" weight="semibold">
                Pacing Insight · {pacing.percent}%
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant">
                {pacing.onTime} of {pacing.total} completed task{pacing.total === 1 ? '' : 's'} finished on or before the due time.
              </Text>
            </View>
          </View>
        </Fade>
      ) : null}
        </>
      )}
    </ScreenScaffold>
  );
}
