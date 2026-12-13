import React from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

export type SheetAction = { label: string; onPress: () => void; kind?: 'primary' | 'danger' | 'neutral'; disabled?: boolean };

type Props = {
  visible: boolean;
  title: string;
  icon?: IconName;
  tone?: 'default' | 'danger' | 'success';
  children?: React.ReactNode;
  actions: SheetAction[];
  onClose: () => void;
};

/** Bottom sheet with a message and buttons (confirmations, error explanations). Same look as OptionSheet. */
export function InfoSheet({ visible, title, icon, tone = 'default', children, actions, onClose }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const accent = tone === 'danger' ? colors.error : tone === 'success' ? colors.tertiary : colors.primaryAccent;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: alpha('#12111a', 0.5), justifyContent: 'flex-end' }} onPress={onClose} accessibilityLabel="Dismiss">
        <Pressable
          onPress={() => {}}
          accessibilityViewIsModal
          style={{ backgroundColor: colors.surfaceContainerLowest, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingBottom: insets.bottom + 16, paddingHorizontal: 20, maxHeight: '86%' }}
        >
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant, marginBottom: 16 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            {icon ? (
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: alpha(accent, 0.14), alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={icon} size={22} color={accent} filled />
              </View>
            ) : null}
            <Text variant="headlineSm" style={{ flex: 1 }} accessibilityRole="header">
              {title}
            </Text>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingBottom: 6 }} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          <View style={{ gap: 8, marginTop: 14 }}>
            {actions.map((a) => {
              const fill = a.kind === 'danger' ? colors.error : a.kind === 'neutral' ? colors.surfaceContainerHigh : colors.primary;
              const text = a.kind === 'danger' ? colors.onError : a.kind === 'neutral' ? colors.onSurface : colors.onPrimary;
              return (
                <Pressable
                  key={a.label}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!a.disabled }}
                  disabled={a.disabled}
                  onPress={a.onPress}
                  style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 14, alignItems: 'center', backgroundColor: fill, opacity: a.disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
                >
                  <Text variant="labelLg" weight="semibold" color={text}>
                    {a.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Full-screen "please wait" that blocks interaction while a backup or restore is running. */
export function BusyOverlay({ visible, message }: { visible: boolean; message: string }) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: alpha('#12111a', 0.55), alignItems: 'center', justifyContent: 'center' }} accessibilityViewIsModal accessibilityLiveRegion="polite">
        <View style={{ minWidth: 200, paddingVertical: 22, paddingHorizontal: 28, borderRadius: 20, backgroundColor: colors.surfaceContainerLowest, alignItems: 'center', gap: 14 }}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text variant="labelLg">{message}</Text>
        </View>
      </View>
    </Modal>
  );
}
