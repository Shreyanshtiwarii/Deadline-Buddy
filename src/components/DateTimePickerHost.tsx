import React, { useCallback, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { Text } from './Text';

type Mode = 'date' | 'time';
type Request = { mode: Mode; value: Date; onSelect: (d: Date) => void };

/**
 * Cross-platform date/time picker:
 *  - Android: native dialog (imperative API)
 *  - iOS: spinner inside a bottom sheet
 *  - web (dev preview only): native <input type="date|time">
 */
export function useDateTimePicker() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [request, setRequest] = useState<Request | null>(null);
  const [draft, setDraft] = useState<Date>(new Date());

  const open = useCallback((mode: Mode, value: Date, onSelect: (d: Date) => void) => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value,
        mode,
        is24Hour: false,
        onChange: (e: DateTimePickerEvent, d?: Date) => {
          if (e.type === 'set' && d) onSelect(d);
        },
      });
      return;
    }
    setDraft(value);
    setRequest({ mode, value, onSelect });
  }, []);

  const close = () => setRequest(null);
  const confirm = () => {
    request?.onSelect(draft);
    close();
  };

  const element =
    Platform.OS === 'android' ? null : (
      <Modal visible={!!request} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
        <Pressable style={{ flex: 1, backgroundColor: alpha('#12111a', 0.5), justifyContent: 'flex-end' }} onPress={close}>
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: colors.surfaceContainerLowest,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingTop: 10,
              paddingBottom: insets.bottom + 16,
              paddingHorizontal: 16,
            }}
          >
            <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant, marginBottom: 10 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <Pressable onPress={close} hitSlop={8}>
                <Text variant="labelLg" color="onSurfaceVariant">
                  Cancel
                </Text>
              </Pressable>
              <Text variant="headlineSm">{request?.mode === 'time' ? 'Select time' : 'Select due date'}</Text>
              <Pressable onPress={confirm} hitSlop={8}>
                <Text variant="labelLg" color="primaryAccent">
                  Done
                </Text>
              </Pressable>
            </View>
            {Platform.OS === 'web' ? (
              <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                {createWebInput(request?.mode ?? 'date', draft, setDraft, colors.onSurface, colors.surfaceContainer)}
              </View>
            ) : (
              <DateTimePicker
                value={draft}
                mode={request?.mode ?? 'date'}
                display="spinner"
                themeVariant={isDark ? 'dark' : 'light'}
                accentColor={colors.primaryAccent}
                onChange={(_e, d) => d && setDraft(d)}
                style={{ alignSelf: 'center' }}
              />
            )}
          </Pressable>
        </Pressable>
      </Modal>
    );

  return { open, element };
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** Web-only: render a plain HTML input (react-native-web exposes React DOM elements via createElement). */
function createWebInput(mode: Mode, value: Date, onChange: (d: Date) => void, color: string, bg: string) {
  const str =
    mode === 'date'
      ? `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
      : `${pad(value.getHours())}:${pad(value.getMinutes())}`;
  const make = React.createElement as any;
  return make('input', {
    type: mode,
    value: str,
    onChange: (e: { target: { value: string } }) => {
      const v = e.target.value;
      if (!v) return;
      const d = new Date(value);
      if (mode === 'date') {
        const [y, m, day] = v.split('-').map(Number);
        d.setFullYear(y, m - 1, day);
      } else {
        const [h, mi] = v.split(':').map(Number);
        d.setHours(h, mi, 0, 0);
      }
      onChange(d);
    },
    style: { fontSize: 20, padding: 10, borderRadius: 12, border: 'none', color, background: bg, fontFamily: 'Inter_500Medium' },
  });
}
