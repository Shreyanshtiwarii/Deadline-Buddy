import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Card } from '@/components/Card';
import { Icon, IconName } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { Fix, fixPermission, nativeAvailable, reminders } from './native';
import type { PermissionStatus } from './types';

type Row = { key: string; fix: Fix | null; icon: IconName; title: string; ok: boolean | null; okText: string; badText: string; hint: string };

function rowsFor(s: PermissionStatus): Row[] {
  const rows: Row[] = [
    {
      key: 'notif', fix: 'notifications', icon: 'notifications_active', title: 'Notifications',
      ok: s.notifications === 'granted', okText: 'Allowed', badText: s.notifications === 'undetermined' ? 'Not asked' : 'Blocked',
      hint: 'Required for every reminder.',
    },
  ];
  if (s.platform === 'android') {
    rows.push(
      { key: 'exact', fix: 'exactAlarm', icon: 'alarm', title: 'Alarms & reminders', ok: s.exactAlarm, okText: 'Exact', badText: 'Not allowed', hint: 'Without it Android may delay alarms by several minutes.' },
      { key: 'fsi', fix: 'fullScreenIntent', icon: 'bolt', title: 'Full-screen alarm', ok: s.fullScreenIntent, okText: 'Allowed', badText: 'Not allowed', hint: 'Lets the alarm screen open over the lock screen.' },
      { key: 'batt', fix: 'battery', icon: 'timer', title: 'Battery restrictions', ok: s.batteryOptimizationIgnored, okText: 'Unrestricted', badText: 'Optimised', hint: 'Choose “Don’t optimise” so the system does not kill alarms. Some phone brands add their own “auto-start” switch.' },
    );
  } else if (s.platform === 'ios') {
    rows.push(
      { key: 'sound', fix: 'notifications', icon: 'volume_up', title: 'Notification sound', ok: s.sound, okText: 'On', badText: 'Off', hint: 'Needed for the alarm tone.' },
      { key: 'ts', fix: null, icon: 'bolt', title: 'Time Sensitive', ok: s.timeSensitive, okText: 'Available', badText: 'Unavailable', hint: 'Breaks through Focus modes. Needs the Time Sensitive capability in your Apple developer account.' },
    );
  }
  return rows;
}

/** Settings > Alarm reliability: shows what is missing and links straight to the right system screen. */
export function ReliabilityCard() {
  const { colors } = useTheme();
  const toast = useToast();
  const [status, setStatus] = useState<PermissionStatus | null>(null);

  const refresh = useCallback(() => {
    reminders.getPermissionStatus().then(setStatus).catch(() => {});
  }, []);

  useEffect(() => {
    refresh();
    // The user comes back from a system settings screen: re-read.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  if (!nativeAvailable || !status) {
    return (
      <Card style={{ padding: 16 }}>
        <Text variant="labelMd" weight="semibold">Alarms need a development build</Text>
        <Text variant="bodySm" color="onSurfaceVariant" style={{ marginTop: 4 }}>
          {Platform.OS === 'web' ? 'Alarms are not available on web.' : 'Expo Go cannot load the native alarm module. Run npx expo run:android or npx expo run:ios.'}
        </Text>
      </Card>
    );
  }

  const rows = rowsFor(status);
  return (
    <Card style={{ overflow: 'hidden' }}>
      {rows.map((r, i) => (
        <View key={r.key}>
          {i > 0 ? <View style={{ height: 1, backgroundColor: colors.surfaceContainerHigh }} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
            <Icon name={r.icon} size={20} color={r.ok === false ? colors.error : colors.primaryAccent} />
            <View style={{ flex: 1 }}>
              <Text variant="labelLg">{r.title}</Text>
              <Text variant="bodySm" color="onSurfaceVariant">{r.ok === false ? r.hint : r.okText}</Text>
            </View>
            {r.ok === false && r.fix ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Fix ${r.title}`}
                onPress={() => fixPermission(r.fix as Fix, status).then(refresh)}
                style={({ pressed }) => ({ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: pressed ? colors.primaryFixed : colors.surfaceContainerHigh })}
              >
                <Text variant="labelMd" weight="semibold" color="primaryAccent">Fix</Text>
              </Pressable>
            ) : (
              <Icon name={r.ok ? 'check_circle' : 'info'} size={20} color={r.ok ? colors.tertiary : colors.outline} filled={!!r.ok} />
            )}
          </View>
        </View>
      ))}
      <View style={{ height: 1, backgroundColor: colors.surfaceContainerHigh }} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Send a test alarm in 10 seconds"
        onPress={() => {
          reminders.scheduleTest(10).then(() => toast.show(status.platform === 'android' ? 'Test alarm in 10 seconds. Lock the phone and wait.' : 'Test reminder in 10 seconds. Lock the phone and wait.', { icon: 'alarm_on' }));
        }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: pressed ? colors.surfaceContainerLow : 'transparent' })}
      >
        <Icon name="play_arrow" size={20} color={colors.primaryAccent} />
        <Text variant="labelLg" style={{ flex: 1 }}>Send test alarm (10 s)</Text>
      </Pressable>
      {status.platform === 'ios' ? (
        <View style={{ padding: 16, paddingTop: 0 }}>
          <Text variant="bodySm" color="onSurfaceVariant" style={{ lineHeight: 20 }}>
            iOS plays the reminder sound once (up to 30 seconds) and cannot ring until you stop it. Use Mark Done or Snooze on the notification.
          </Text>
        </View>
      ) : null}
    </Card>
  );
}
