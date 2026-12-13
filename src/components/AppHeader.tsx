import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { BrandMark } from './BrandMark';
import { Icon } from './Icon';
import { Text } from './Text';
import { useLayoutMetrics } from '@/hooks/useLayoutMetrics';

type Props = {
  /** Screen name shown under the brand name (tab screens) or as the title (pushed screens). */
  title: string;
  /** Pushed screens show a back button and a single-line title. */
  back?: boolean;
  onBack?: () => void;
};

export function AppHeader({ title, back, onBack }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { margin } = useLayoutMetrics();

  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: colors.headerBackground,
        zIndex: 10,
      }}
    >
      <View style={{ height: 64, paddingHorizontal: margin, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        {back ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                marginLeft: -8,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.surfaceContainerHigh : 'transparent',
              })}
            >
              <Icon name="arrow_back_ios_new" size={24} color={colors.onSurface} />
            </Pressable>
            <BrandMark />
            <Text variant="headlineSm" numberOfLines={1} style={{ flexShrink: 1, maxWidth: 180 }}>
              {title}
            </Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
            <BrandMark />
            <View>
              <Text variant="labelMd" tracking={-0.2} style={{ lineHeight: 15 }}>
                Deadline Buddy
              </Text>
              <Text variant="labelSm" color="onSurfaceVariant" numberOfLines={1} style={{ maxWidth: 130 }}>
                {title}
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
