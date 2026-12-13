import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { MAX_SLOTS } from './slots';
import { ReminderService } from './ReminderService';
import type { PermissionStatus, ReminderNative } from './types';

/** The Kotlin / Swift module. null on web and in Expo Go (it needs a development build). */
const module_: ReminderNative | null = Platform.OS === 'web' ? null : requireOptionalNativeModule<ReminderNative>('DeadlineAlarms');

export const reminders = new ReminderService(module_, Platform.OS === 'ios' ? MAX_SLOTS.ios : Platform.OS === 'android' ? MAX_SLOTS.android : MAX_SLOTS.default);

export const nativeAvailable = module_ !== null;

/**
 * Asks for notification permission. Android 13+ uses the runtime permission; iOS shows the system
 * prompt (it can only be shown once – afterwards the user must use Settings).
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!module_) return false;
  if (Platform.OS === 'ios') return module_.requestNotificationPermission();
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const r = await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never);
    return r === PermissionsAndroid.RESULTS.GRANTED;
  }
  return true;
}

export type Fix = 'notifications' | 'exactAlarm' | 'fullScreenIntent' | 'battery';

/** Opens the right screen to fix a missing permission / restriction. */
export async function fixPermission(fix: Fix, status: PermissionStatus): Promise<void> {
  if (!module_) return;
  if (fix === 'notifications') {
    // The system prompt can be shown once (iOS) or twice (Android); afterwards only Settings can fix it.
    const granted = status.notifications === 'denied' && Platform.OS === 'ios' ? false : await requestNotificationPermission();
    if (!granted) await module_.openNotificationSettings();
  } else if (fix === 'exactAlarm') await module_.openExactAlarmSettings();
  else if (fix === 'fullScreenIntent') await module_.openFullScreenIntentSettings();
  else await module_.openBatterySettings();
}
