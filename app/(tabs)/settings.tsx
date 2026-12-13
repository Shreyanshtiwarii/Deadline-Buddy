import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeMode, useTheme } from '@/theme/ThemeProvider';
import { alpha, lightColors } from '@/theme/colors';
import { useAppStore, useStorageStats } from '@/store/AppStore';
import { BackupPanel } from '@/components/BackupPanel';
import { Card } from '@/components/Card';
import { useDateTimePicker } from '@/components/DateTimePickerHost';
import { Icon, IconName } from '@/components/Icon';
import { OptionSheet } from '@/components/OptionSheet';
import { ScreenScaffold } from '@/components/ScreenScaffold';
import { Switch } from '@/components/Switch';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { ReliabilityCard } from '@/reminders/ReliabilityCard';
import { versionLabel } from '@/utils/appInfo';
import { formatDaysBefore } from '@/utils/format';
import { formatHM, withTime } from '@/utils/time';

const INTERVALS = [1, 2, 3, 4, 5, 7];

function SectionTitle({ icon, children, color, filled = true }: { icon: IconName; children: string; color: string; filled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
      <Icon name={icon} size={18} color={color} filled={filled} />
      <Text variant="labelMd" weight="semibold" color="onSurfaceVariant" upper tracking={0.5}>
        {children}
      </Text>
    </View>
  );
}

function SettingRow({ icon, title, subtitle, children, onPress }: { icon: IconName; title: string; subtitle: string; children: React.ReactNode; onPress?: () => void }) {
  const { colors } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={20} color={colors.primaryAccent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="labelLg">{title}</Text>
          <Text variant="bodySm" color="onSurfaceVariant">
            {subtitle}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{children}</View>
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? colors.surfaceContainerLow : 'transparent' })}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

function Thumb({ mode }: { mode: ThemeMode }) {
  // Thumbnails always show the real light / dark palettes, whatever the current theme is.
  const L = lightColors;
  const base = { width: '100%' as const, height: 56, borderRadius: 6, padding: 6, gap: 4, marginBottom: 8, overflow: 'hidden' as const };
  const bars = (a: string, b: string, c: string) => (
    <>
      <View style={{ width: 24, height: 6, borderRadius: 3, backgroundColor: a }} />
      <View style={{ width: '100%', height: 8, borderRadius: 4, backgroundColor: b }} />
      <View style={{ width: '75%', height: 8, borderRadius: 4, backgroundColor: c }} />
    </>
  );
  if (mode === 'light') return <View style={[base, { backgroundColor: L.surfaceContainer }]}>{bars(L.primary, L.surfaceVariant, L.surfaceContainerHighest)}</View>;
  if (mode === 'dark') return <View style={[base, { backgroundColor: L.inverseSurface }]}>{bars(L.secondaryContainer, alpha(L.onSurfaceVariant, 0.3), alpha(L.onSurfaceVariant, 0.2))}</View>;
  return (
    <LinearGradient colors={[L.surfaceContainer, L.inverseSurface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={base}>
      {bars(L.primaryFixed, alpha(L.surfaceVariant, 0.4), alpha(L.surfaceContainerHigh, 0.3))}
    </LinearGradient>
  );
}

export default function SettingsScreen() {
  const { colors, mode } = useTheme();
  const toast = useToast();
  const picker = useDateTimePicker();
  const { assignments, settings, updateSettings, setDefaultReminderTime, clearCompleted, tap } = useAppStore();
  const stats = useStorageStats();
  const [intervalOpen, setIntervalOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const playTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (playTimer.current) clearTimeout(playTimer.current); }, []);

  const completedCount = assignments.filter((a) => a.completed).length;
  const records = stats?.assignments ?? assignments.length;
  const kb = stats ? Math.max(1, Math.round(stats.sizeBytes / 1024)) : 0;

  const modes: { key: ThemeMode; label: string }[] = [
    { key: 'light', label: 'Light' },
    { key: 'dark', label: 'Dark' },
    { key: 'system', label: 'System' },
  ];

  const togglePreview = () => {
    if (playTimer.current) clearTimeout(playTimer.current);
    if (playing) {
      setPlaying(false);
      return;
    }
    setPlaying(true);
    toast.show(`Playing "${settings.alarmSound}"`, { icon: 'graphic_eq' });
    playTimer.current = setTimeout(() => setPlaying(false), 1800);
  };

  const softShadow = Platform.select({
    web: { boxShadow: '0px 4px 8px -2px rgba(0,0,0,0.10)' } as object,
    default: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  });

  return (
    <ScreenScaffold title="Settings" bottomPadding={112} gap={20} contentStyle={{ paddingBottom: 8 }}>
      {/* Heading */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
        <View>
          <Text variant="headlineLg" tracking={-0.4}>
            Settings
          </Text>
          <Text variant="bodySm" color="onSurfaceVariant">
            Offline Personal Preferences
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: colors.surfaceContainerHigh }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.tertiary }} />
          <Text variant="labelSm" weight="medium" color="onSurfaceVariant" tracking={0.3}>
            Zero Cloud
          </Text>
        </View>
      </View>

      {/* Appearance */}
      <View style={{ gap: 8 }}>
        <SectionTitle icon="palette" color={colors.primaryAccent}>
          Appearance & Theme
        </SectionTitle>
        <View style={{ flexDirection: 'row', gap: 10, padding: 6, borderRadius: 12, backgroundColor: colors.surfaceContainerLow }} accessibilityRole="radiogroup">
          {modes.map((m) => {
            const active = mode === m.key;
            return (
              <Pressable
                key={m.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${m.label} theme`}
                onPress={() => {
                  tap();
                  // The root layout applies settings.themeMode, so persisting it is enough.
                  updateSettings({ themeMode: m.key });
                  toast.show(`Switched to ${m.label} Theme`);
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  padding: 12,
                  borderRadius: 8,
                  alignItems: 'center',
                  backgroundColor: active ? colors.surfaceContainerLowest : colors.surfaceContainer,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                  ...(active ? softShadow : null),
                })}
              >
                <Thumb mode={m.key} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ opacity: active ? 1 : 0 }}>
                    <Icon name="check_circle" size={16} color={colors.primaryAccent} filled />
                  </View>
                  <Text variant="labelMd" weight={active ? 'semibold' : 'medium'} color={active ? 'onSurface' : 'onSurfaceVariant'}>
                    {m.label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Reminder defaults */}
      <View style={{ gap: 8 }}>
        <SectionTitle icon="notifications_active" color={colors.primaryAccent}>
          Reminder & Alarm Defaults
        </SectionTitle>
        <Card style={{ overflow: 'hidden' }}>
          <SettingRow
            icon="schedule"
            title="Alert Time"
            subtitle="When your daily deadline alarm rings"
            onPress={() =>
              picker.open('time', new Date(withTime(Date.now(), settings.reminderHour, settings.reminderMinute)), (d) => {
                const moved = setDefaultReminderTime(d.getHours(), d.getMinutes());
                const label = formatHM(d.getHours(), d.getMinutes());
                toast.show(moved > 0 ? `Alerts now ring at ${label} (${moved} assignment${moved === 1 ? '' : 's'} updated)` : `Alert time set to ${label}`, { icon: 'schedule' });
              })
            }
          >
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: colors.surfaceContainerHigh }}>
              <Text variant="labelMd" weight="semibold" color="primaryAccent">
                {formatHM(settings.reminderHour, settings.reminderMinute)}
              </Text>
            </View>
            <Icon name="chevron_right" size={20} color={colors.outline} />
          </SettingRow>
          <View style={{ height: 1, backgroundColor: colors.surfaceContainerHigh }} />
          <SettingRow icon="timelapse" title="Default Reminder Interval" subtitle="Early heads-up schedule" onPress={() => setIntervalOpen(true)}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: colors.surfaceContainer }}>
              <Text variant="labelMd" weight="medium" color="onSurfaceVariant">
                {formatDaysBefore(settings.reminderIntervalDays)}
              </Text>
            </View>
            <Icon name="unfold_more" size={20} color={colors.outline} />
          </SettingRow>
          <View style={{ height: 1, backgroundColor: colors.surfaceContainerHigh }} />
          <SettingRow icon="music_note" title="Alarm Sound" subtitle={settings.alarmSound}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={playing ? 'Stop sound preview' : 'Play sound preview'}
              onPress={togglePreview}
              style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryFixed, alignItems: 'center', justifyContent: 'center', transform: [{ scale: playing ? 1.1 : pressed ? 0.95 : 1 }] })}
            >
              <Icon name={playing ? 'pause' : 'play_arrow'} size={20} color={colors.onPrimaryFixed} />
            </Pressable>
          </SettingRow>
          <View style={{ height: 1, backgroundColor: colors.surfaceContainerHigh }} />
          <SettingRow icon="vibration" title="Vibration & Haptics" subtitle="Tactile click feedback">
            <Switch
              label="Vibration and haptics"
              value={settings.vibration}
              onValueChange={(v) => {
                updateSettings({ vibration: v });
                toast.show(v ? 'Haptic feedback enabled' : 'Haptic feedback muted', { icon: 'vibration' });
              }}
            />
          </SettingRow>
        </Card>
      </View>

      {/* Alarm reliability */}
      <View style={{ gap: 8 }}>
        <SectionTitle icon="alarm_on" color={colors.primaryAccent}>
          Alarm Reliability
        </SectionTitle>
        <ReliabilityCard />
      </View>

      {/* Local data */}
      <View style={{ gap: 8 }}>
        <SectionTitle icon="database" color={colors.tertiary}>
          Local Data & Storage (SQLite)
        </SectionTitle>
        <View style={{ padding: 16, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.tertiaryContainer, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="storage" size={18} color={colors.onTertiaryContainer} />
              </View>
              <View>
                <Text variant="labelMd" weight="semibold">
                  Database Status
                </Text>
                <Text variant="bodySm" color="onSurfaceVariant">
                  SQLite Local Instance
                </Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 9999, backgroundColor: colors.tertiaryFixed }}>
                <Text variant="labelSm" color="onTertiaryFixed">
                  On-device
                </Text>
              </View>
              <Text variant="labelSm" color="onSurfaceVariant" style={{ marginTop: 4 }}>
                {records} Records ({kb} KB)
              </Text>
            </View>
          </View>
          <BackupPanel />
          <Pressable
            accessibilityRole="button"
            onPress={() => (completedCount > 0 ? setClearOpen(true) : toast.show('No completed tasks to clear', { icon: 'info' }))}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, marginTop: 4, backgroundColor: pressed ? alpha(colors.errorContainer, 0.4) : colors.surfaceContainerLowest })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="delete_sweep" size={18} color={colors.error} />
              <Text variant="labelMd" weight="semibold" color="error">
                Clear All Completed Tasks
              </Text>
            </View>
            <Text variant="labelSm" color="onSurfaceVariant">
              {completedCount} item{completedCount === 1 ? '' : 's'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* About */}
      <View style={{ gap: 8 }}>
        <SectionTitle icon="info" color={colors.secondary}>
          About
        </SectionTitle>
        <Card style={{ padding: 20, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                ...Platform.select({ web: { boxShadow: '0px 4px 16px -2px rgba(118,87,232,0.3)' } as object, default: { shadowColor: '#7657e8', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 } }),
              }}
            >
              <Icon name="alarm_on" size={26} color={colors.onPrimary} />
            </View>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="headlineSm" tracking={-0.3}>
                  Deadline Buddy
                </Text>
                <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: colors.secondaryFixed }}>
                  <Text variant="labelSm" color="onSecondaryFixed">
                    Offline
                  </Text>
                </View>
              </View>
              <Text variant="labelMd" weight="medium" color="primaryAccent">
                Never Miss a Deadline.
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.surfaceContainerLow }}>
            <Text variant="labelMd" color="onSurfaceVariant">
              Version
            </Text>
            <Text variant="labelMd" weight="semibold">
              {versionLabel(Platform.OS, Constants)}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: 8, backgroundColor: colors.surfaceContainerHigh }}>
            <View style={{ marginTop: 2 }}>
              <Icon name="verified_user" size={22} color={colors.tertiary} filled />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="labelMd" weight="semibold">
                100% Private & Autonomous
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant" style={{ lineHeight: 20 }}>
                No login, no cloud, no trackers. Your tasks and schedule never leave this device.
              </Text>
            </View>
          </View>
        </Card>
      </View>

      <OptionSheet
        visible={intervalOpen}
        title="Default reminder interval"
        selected={settings.reminderIntervalDays}
        options={INTERVALS.map((d) => ({ value: d, label: formatDaysBefore(d) }))}
        onSelect={(d) => {
          updateSettings({ reminderIntervalDays: d });
          setIntervalOpen(false);
          toast.show(`Interval set to ${formatDaysBefore(d)}`);
        }}
        onClose={() => setIntervalOpen(false)}
      />
      <OptionSheet<string>
        visible={clearOpen}
        title="Clear completed tasks?"
        options={[
          { value: 'clear', label: `Clear ${completedCount} completed task${completedCount === 1 ? '' : 's'}`, icon: 'delete_sweep', destructive: true, hint: 'This cannot be undone' },
          { value: 'cancel', label: 'Cancel', icon: 'close' },
        ]}
        onSelect={(v) => {
          setClearOpen(false);
          if (v === 'clear') {
            const n = clearCompleted();
            toast.show(`${n} completed task${n === 1 ? '' : 's'} cleared`, { icon: 'delete_sweep' });
          }
        }}
        onClose={() => setClearOpen(false)}
      />
      {picker.element}
    </ScreenScaffold>
  );
}
