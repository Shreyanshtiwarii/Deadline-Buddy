import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Share, Text as RNText, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { useAppStore } from '@/store/AppStore';
import { useNow } from '@/hooks/useNow';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Icon, IconName } from '@/components/Icon';
import { OptionSheet } from '@/components/OptionSheet';
import { ScreenScaffold } from '@/components/ScreenScaffold';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { PulseDot } from '@/components/Pulse';
import { elapsedPercent, reserveHours, subjectOf, subtaskProgress } from '@/utils/assignments';
import { formatDaysBefore, formatDuration, nextReminderAt } from '@/utils/format';
import { formatDueShort, formatHM, formatLongDate, formatMonthDay, formatTime, remaining } from '@/utils/time';

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/** Renders `code` spans inside a paragraph. */
function Description({ text }: { text: string }) {
  const { colors } = useTheme();
  const parts = text.split('`');
  return (
    <RNText style={[typography.bodyMd, { color: colors.onSurfaceVariant, lineHeight: 24 }]}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <RNText key={i} style={{ fontFamily: MONO, fontSize: 12, color: colors.primaryAccent, backgroundColor: colors.surfaceContainerHigh }}>
            {` ${p} `}
          </RNText>
        ) : (
          p
        ),
      )}
    </RNText>
  );
}

function InfoRow({ icon, label, value, trailing }: { icon: IconName; label: string; value: string; trailing?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 8, backgroundColor: colors.surfaceContainerLow }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={colors.primaryAccent} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="labelSm" color="secondary">
          {label}
        </Text>
        <Text variant="labelLg" numberOfLines={1}>
          {value}
        </Text>
      </View>
      {trailing}
    </View>
  );
}

function ReminderRow({ icon, label, value, trailingIcon, accent }: { icon: IconName; label: string; value: string; trailingIcon?: IconName; accent?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 8, backgroundColor: colors.surfaceContainerLow, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={icon} size={18} color={colors.outline} />
        <Text variant="bodyMd" color="onSurfaceVariant">
          {label}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        <Text variant="labelMd" weight="semibold" color={accent ? 'primaryAccent' : 'onSurface'} numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </Text>
        {trailingIcon ? <Icon name={trailingIcon} size={15} color={colors.primaryAccent} /> : null}
      </View>
    </View>
  );
}

export default function AssignmentDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const now = useNow(1000);
  const { subjects, getAssignment, toggleComplete, completeAssignment, toggleSubtask, deleteAssignment, success, tap } = useAppStore();
  const a = getAssignment(String(id));

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (deleteTimer.current) clearTimeout(deleteTimer.current); }, []);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/assignments'));

  if (!a || deleting) {
    return (
      <ScreenScaffold title="Assignment Details" back>
        {deleting ? null : <EmptyState icon="filter_list_off" title="Assignment not found" message="It may have been deleted." action={{ label: 'Back to assignments', onPress: leave }} />}
      </ScreenScaffold>
    );
  }

  const subject = subjectOf(subjects, a.subjectId);
  const rem = remaining(a.dueAt, now);
  const { done, total } = subtaskProgress(a);
  const elapsed = elapsedPercent(a, now);
  const reserve = reserveHours(a, now);
  const nextPing = nextReminderAt(a, now);
  const urgent = !a.completed && rem.totalMs > 0 && rem.totalMs < 86_400_000;
  const days = rem.days;
  const hrs = rem.totalHours - days * 24;
  const countdownColor = a.completed ? colors.tertiary : rem.negative ? colors.error : colors.onSurface;

  const priorityStyle =
    a.priority === 'high'
      ? { bg: colors.errorContainer, fg: colors.onErrorContainer, label: 'High Priority • Urgent' }
      : a.priority === 'medium'
        ? { bg: colors.surfaceContainerHigh, fg: colors.onSurface, label: 'Medium Priority' }
        : { bg: colors.surfaceContainer, fg: colors.onSurfaceVariant, label: 'Normal Priority' };

  const onComplete = () => {
    if (a.completed) {
      toggleComplete(a.id);
      toast.show('Moved back to pending', { icon: 'history_toggle_off' });
      return;
    }
    completeAssignment(a.id);
    success();
    toast.show('Assignment completed! 🎉');
  };

  const onDelete = () => {
    if (!confirmDelete) {
      tap();
      setConfirmDelete(true);
      deleteTimer.current = setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    if (deleteTimer.current) clearTimeout(deleteTimer.current);
    setDeleting(true);
    leave();
    deleteAssignment(a.id);
    toast.show('Assignment deleted', { icon: 'delete' });
  };

  const onShare = async () => {
    try {
      await Share.share({ message: `${a.title} (${subject.code}) – ${formatLongDate(a.dueAt)} at ${formatTime(a.dueAt)}` });
    } catch {
      toast.show('Sharing is not available here', { icon: 'info' });
    }
  };

  const edit = () => router.push({ pathname: '/add-assignment', params: { id: a.id } });

  const reminderOff = !a.reminder.enabled;

  return (
    <ScreenScaffold title="Assignment Details" back bottomPadding={40} gap={12}>
      {/* Context row */}
      <View style={{ paddingTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primaryFixed, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={a.icon} size={15} color={colors.onPrimaryFixed} filled />
          </View>
          <Text variant="labelMd" color="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
            {subject.code}
            {subject.name ? ` • ${subject.name}` : ''}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {([
            ['Share assignment details', 'ios_share', onShare],
            ['More options', 'more_horiz', () => setMenuOpen(true)],
          ] as [string, IconName, () => void][]).map(([label, icon, onPress]) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={onPress}
              style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, backgroundColor: pressed ? colors.surfaceContainerHigh : colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' })}
            >
              <Icon name={icon} size={19} color={colors.onSurface} />
            </Pressable>
          ))}
        </View>
      </View>

      {/* Countdown */}
      <Card glow style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="labelSm" color="secondary" upper tracking={0.5}>
              {a.completed ? 'Status' : rem.negative ? 'Overdue by' : 'Time Remaining'}
            </Text>
            {a.completed ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                <Icon name="check_circle" size={28} color={colors.tertiary} filled />
                <Text variant="headlineXlMobile" color="tertiary">
                  Completed
                </Text>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
                {days > 0 ? (
                  <>
                    <Text variant="headlineXlMobile" tabular color={countdownColor}>
                      {days}
                    </Text>
                    <Text variant="labelMd" color="outline">
                      d
                    </Text>
                  </>
                ) : null}
                <Text variant="headlineXlMobile" tabular color={countdownColor} style={{ marginLeft: days > 0 ? 4 : 0 }}>
                  {days > 0 ? hrs : rem.totalHours}
                </Text>
                <Text variant="labelMd" color="outline">
                  hrs
                </Text>
                <Text variant="headlineXlMobile" tabular color={countdownColor} style={{ marginLeft: 4 }}>
                  {String(rem.minutes).padStart(2, '0')}
                </Text>
                <Text variant="labelMd" color="outline">
                  min
                </Text>
                <Text variant="headlineXlMobile" tabular color={rem.negative ? 'error' : 'secondary'} style={{ marginLeft: 4 }}>
                  {String(rem.seconds).padStart(2, '0')}
                </Text>
                <Text variant="labelMd" color="outline">
                  s
                </Text>
              </View>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: priorityStyle.bg }}>
            {a.priority === 'high' ? <PulseDot color={colors.error} size={8} /> : null}
            <Text variant="labelSm" color={priorityStyle.fg}>
              {priorityStyle.label}
            </Text>
          </View>
        </View>
        <View style={{ padding: 12, borderRadius: 8, backgroundColor: colors.surfaceContainer }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="timelapse" size={17} color={colors.primaryAccent} />
              <Text variant="labelMd" color="onSurface">
                Time Elapsed: {elapsed}%
              </Text>
            </View>
            <Text variant="labelSm" color="secondary">
              {a.completed ? 'Done' : `${reserve}h reserve remaining`}
            </Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceVariant, overflow: 'hidden' }}>
            <LinearGradient
              colors={[colors.primary, colors.primaryContainer, colors.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ width: `${elapsed}%`, height: '100%', borderRadius: 4 }}
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Text variant="labelSm" color="outline">
              Assigned: {formatMonthDay(a.assignedAt)}
            </Text>
            <Text variant="labelSm" weight="medium" color={urgent || rem.negative ? 'error' : 'outline'}>
              {formatDueShort(a.dueAt, now)}
            </Text>
          </View>
        </View>
      </Card>

      {/* Core info */}
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={a.detailIcon} size={24} color={colors.primaryAccent} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="headlineSm" style={{ lineHeight: 23 }}>
              {a.title}
            </Text>
            <Text variant="bodySm" color="onSurfaceVariant" style={{ marginTop: 4 }}>
              {subject.code} • {a.instructor}
              {a.section ? ` • ${a.section}` : ''}
            </Text>
          </View>
        </View>
        <View style={{ marginTop: 16, gap: 10 }}>
          <InfoRow icon="event" label="Submission Deadline" value={`${formatLongDate(a.dueAt)} at ${formatTime(a.dueAt)}`} />
          <InfoRow
            icon="cloud_upload"
            label="Submission Portal"
            value={a.portal}
            trailing={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open submission portal"
                onPress={() => toast.show('Portal links arrive with Phase 2', { icon: 'info' })}
                style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surfaceContainerHighest, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="open_in_new" size={16} color={colors.onSurfaceVariant} />
              </Pressable>
            }
          />
        </View>
      </Card>

      {/* Description & subtasks */}
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text variant="headlineSm">Description & Rubric</Text>
          {total > 0 ? (
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: colors.surfaceContainer }}>
              <Text variant="labelSm" color="secondary">
                {done >= total ? 'All parts done' : `Part ${done + 1} of ${total}`}
              </Text>
            </View>
          ) : null}
        </View>
        <Description text={a.description} />

        <View style={{ marginTop: 16, paddingTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text variant="labelLg">Subtasks & Deliverables</Text>
            <Text variant="labelSm" color="secondary">
              {done} of {total} complete
            </Text>
          </View>
          {total === 0 ? (
            <Text variant="bodySm" color="onSurfaceVariant">
              No subtasks yet.
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {a.subtasks.map((s) => (
                <Pressable
                  key={s.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: s.done }}
                  onPress={() => {
                    tap();
                    toggleSubtask(a.id, s.id);
                  }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 8, backgroundColor: pressed ? colors.surfaceContainer : colors.surfaceContainerLow })}
                >
                  <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? colors.tertiaryContainer : colors.surfaceContainerHighest }}>
                    {s.done ? <Icon name="check" size={15} color={colors.onTertiaryContainer} filled /> : null}
                  </View>
                  <Text variant="bodyMd" color={s.done ? 'outline' : 'onSurface'} style={[{ flex: 1 }, s.done ? { textDecorationLine: 'line-through' } : null]}>
                    {s.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </Card>

      {/* Reminder */}
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="alarm" size={20} color={colors.primaryAccent} filled />
            <Text variant="headlineSm">{reminderOff ? 'Reminder Off' : 'Active Reminder'}</Text>
          </View>
          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: reminderOff || !nextPing ? colors.surfaceContainer : alpha(colors.tertiaryFixed, 0.3) }}>
            <Text variant="labelSm" weight="medium" color={reminderOff || !nextPing ? 'onSurfaceVariant' : 'tertiary'}>
              {reminderOff ? 'Off' : nextPing ? `Next in ${formatDuration(nextPing - now)}` : a.completed ? 'Finished' : 'No more pings'}
            </Text>
          </View>
        </View>
        <View style={{ gap: 8, opacity: reminderOff ? 0.5 : 1 }}>
          <ReminderRow icon="schedule" label="Daily Schedule" value={`${formatHM(a.reminder.hour, a.reminder.minute)} Daily`} />
          <ReminderRow icon="calendar_clock" label="Alarm Initiation" value={`${formatDaysBefore(a.reminder.startDaysBefore)} deadline`} />
          <ReminderRow icon="notifications_active" label="Alarm Mode" value={a.reminder.mode} trailingIcon="graphic_eq" accent />
        </View>
      </Card>

      {/* Actions */}
      <View style={{ gap: 10, paddingTop: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={a.completed ? 'Moves the assignment back to pending' : undefined}
          onPress={onComplete}
          style={({ pressed }) => ({
            height: 48,
            borderRadius: 12,
            backgroundColor: a.completed ? colors.tertiary : colors.primary,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transform: [{ scale: pressed ? 0.98 : 1 }],
            ...(a.completed
              ? null
              : Platform.select({
                  web: { boxShadow: `0px 8px 24px -2px ${isDark ? 'rgba(154,128,255,0.45)' : 'rgba(118,87,232,0.38)'}` } as object,
                  default: { shadowColor: '#7657e8', shadowOpacity: 0.38, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
                })),
          })}
        >
          <Icon name={a.completed ? 'task_alt' : 'check_circle'} size={20} color={colors.onPrimary} filled />
          <Text variant="labelLg" color={a.completed ? 'onTertiary' : 'onPrimary'}>
            {a.completed ? 'Assignment Completed! 🎉' : 'Mark as Completed'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={edit}
          style={({ pressed }) => ({ height: 44, borderRadius: 12, backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerHigh, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          <Icon name="edit" size={18} color={colors.onSurface} />
          <Text variant="labelLg">Edit Assignment</Text>
        </Pressable>
        <View style={{ alignItems: 'center', paddingTop: 4 }}>
          <Pressable
            accessibilityRole="button"
            onPress={onDelete}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: pressed ? alpha(colors.errorContainer, 0.3) : 'transparent' })}
          >
            <Icon name="delete" size={16} color={colors.error} />
            <Text variant="labelMd" color="error">
              {confirmDelete ? 'Confirm Delete?' : 'Delete Assignment'}
            </Text>
          </Pressable>
          {confirmDelete ? (
            <Text variant="labelSm" color="outline" style={{ marginTop: 2 }}>
              Tap again within 3s to permanently delete
            </Text>
          ) : null}
        </View>
      </View>

      <OptionSheet
        visible={menuOpen}
        title="Assignment options"
        options={[
          { value: 'alarm', label: 'Preview alarm', icon: 'alarm', hint: 'See how the reminder alarm looks' },
          { value: 'edit', label: 'Edit assignment', icon: 'edit' },
          { value: 'toggle', label: a.completed ? 'Mark as pending' : 'Mark as completed', icon: 'check_circle' },
          { value: 'delete', label: 'Delete assignment', icon: 'delete', destructive: true },
        ]}
        onSelect={(v) => {
          setMenuOpen(false);
          if (v === 'alarm') router.push({ pathname: '/alarm', params: { id: a.id } });
          else if (v === 'edit') edit();
          else if (v === 'toggle') onComplete();
          else if (v === 'delete') {
            setConfirmDelete(true);
            if (deleteTimer.current) clearTimeout(deleteTimer.current);
            deleteTimer.current = setTimeout(() => setConfirmDelete(false), 3000);
            toast.show('Tap "Confirm Delete?" to remove it', { icon: 'info' });
          }
        }}
        onClose={() => setMenuOpen(false)}
      />
    </ScreenScaffold>
  );
}
