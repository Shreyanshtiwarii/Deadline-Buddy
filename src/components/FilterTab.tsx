import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

type Props = { label: string; active: boolean; onPress: () => void; dot?: boolean };

/** Horizontal filter pill: "Pending (6)". Active = solid primary with a small green dot. */
export function FilterTab({ label, active, onPress, dot }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 9999,
        backgroundColor: active ? colors.primary : colors.surfaceContainerHigh,
        transform: [{ scale: pressed ? 0.95 : 1 }],
        ...(active
          ? Platform.select({
              web: { boxShadow: '0px 1px 2px rgba(0,0,0,0.08)' } as object,
              default: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
            })
          : null),
      })}
    >
      <Text variant="labelMd" color={active ? 'onPrimary' : 'onSurfaceVariant'}>
        {label}
      </Text>
      {active && dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.tertiaryFixed }} /> : null}
    </Pressable>
  );
}
