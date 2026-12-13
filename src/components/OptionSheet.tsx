import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

export type SheetOption<T extends string | number> = { value: T; label: string; icon?: IconName; destructive?: boolean; hint?: string };

type Props<T extends string | number> = {
  visible: boolean;
  title: string;
  options: SheetOption<T>[];
  selected?: T;
  onSelect: (value: T) => void;
  onClose: () => void;
};

/** Bottom sheet used for sort order, reminder presets and the details overflow menu. */
export function OptionSheet<T extends string | number>({ visible, title, options, selected, onSelect, onClose }: Props<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: alpha('#12111a', 0.5), justifyContent: 'flex-end' }} onPress={onClose}>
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
          <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant, marginBottom: 14 }} />
          <Text variant="headlineSm" style={{ marginBottom: 8, paddingHorizontal: 4 }}>
            {title}
          </Text>
          {options.map((o) => {
            const active = o.value === selected;
            const tint = o.destructive ? colors.error : active ? colors.primaryAccent : colors.onSurface;
            return (
              <Pressable
                key={String(o.value)}
                accessibilityRole="button"
                onPress={() => onSelect(o.value)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 13,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: pressed ? colors.surfaceContainerLow : active ? colors.surfaceContainerLow : 'transparent',
                })}
              >
                {o.icon ? <Icon name={o.icon} size={20} color={o.destructive ? colors.error : colors.onSurfaceVariant} /> : null}
                <View style={{ flex: 1 }}>
                  <Text variant="labelLg" color={tint}>
                    {o.label}
                  </Text>
                  {o.hint ? (
                    <Text variant="bodySm" color="onSurfaceVariant">
                      {o.hint}
                    </Text>
                  ) : null}
                </View>
                {active ? <Icon name="check_circle" size={20} color={colors.primaryAccent} filled /> : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
