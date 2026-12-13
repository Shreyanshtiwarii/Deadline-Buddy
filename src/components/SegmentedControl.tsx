import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  icon?: IconName;
  /** Text / icon colour when selected (defaults to on-surface). */
  activeColor?: string;
};

type Props<T extends string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Inset trough with a raised white active pill (DESIGN.md: Segmented Sliders). */
export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors, isDark } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, padding: 4, borderRadius: 12, backgroundColor: colors.surfaceContainerLow }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const active = o.value === value;
        const fg = active ? (o.activeColor ?? colors.onSurface) : colors.onSurfaceVariant;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              paddingVertical: 8,
              borderRadius: 8,
              backgroundColor: active ? (isDark ? colors.surfaceContainerHigh : colors.surfaceContainerLowest) : 'transparent',
              ...(active
                ? Platform.select({
                    web: { boxShadow: '0px 2px 6px rgba(0,0,0,0.06)' } as object,
                    default: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
                  })
                : null),
            }}
          >
            {active && o.icon ? <Icon name={o.icon} size={14} color={fg} /> : null}
            <Text variant="labelMd" weight={active ? 'semibold' : 'medium'} color={fg}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
