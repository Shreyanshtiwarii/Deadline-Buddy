import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { Text } from './Text';

type Props = {
  title: string;
  /** Small count chip next to the title, e.g. "3 active". */
  chip?: string;
  action?: { label: string; onPress: () => void };
};

export function SectionHeader({ title, chip, action }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        <Text variant="headlineSm" tracking={-0.3}>
          {title}
        </Text>
        {chip ? (
          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: colors.surfaceContainer }}>
            <Text variant="labelSm" color="onSurfaceVariant">
              {chip}
            </Text>
          </View>
        ) : null}
      </View>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text variant="labelMd" weight="semibold" color="primaryAccent">
            {action.label}
          </Text>
          <Icon name="chevron_right" size={16} color={colors.primaryAccent} />
        </Pressable>
      ) : null}
    </View>
  );
}
