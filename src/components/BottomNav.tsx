import React from 'react';
import { Pressable, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useAppStore } from '@/store/AppStore';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

type Item = { route: string; label: string; icon: IconName };

const LEFT: Item[] = [
  { route: 'index', label: 'Home', icon: 'dashboard' },
  { route: 'assignments', label: 'Tasks', icon: 'checklist' },
];
const RIGHT: Item[] = [
  { route: 'calendar', label: 'Calendar', icon: 'calendar_month' },
  { route: 'settings', label: 'Settings', icon: 'settings' },
];

export const NAV_HEIGHT = 64;

/** Bottom navigation: Home / Tasks / (FAB gap) / Calendar / Settings. */
export function BottomNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { tap } = useAppStore();
  const activeRoute = state.routes[state.index]?.name;

  const renderItem = (item: Item) => {
    const active = activeRoute === item.route;
    const tint = active ? colors.primaryAccent : colors.onSurfaceVariant;
    return (
      <Pressable
        key={item.route}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={item.label}
        onPress={() => {
          tap();
          const target = state.routes.find((r) => r.name === item.route);
          if (!target) return;
          const event = emitter.emit({ type: 'tabPress', target: target.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigateToTab(target.key);
        }}
        style={{ width: 64, height: 48, alignItems: 'center', justifyContent: 'center', gap: 2 }}
      >
        <Icon name={item.icon} size={22} color={tint} />
        <Text variant="labelSm" color={tint}>
          {item.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        backgroundColor: colors.navBackground,
        paddingBottom: insets.bottom,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
      }}
    >
      <View style={{ height: NAV_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 4 }}>
        {LEFT.map(renderItem)}
        <View style={{ width: 56, height: 48 }} pointerEvents="none" />
        {RIGHT.map(renderItem)}
      </View>
    </View>
  );
}

/** Elevated 56px "+" button, lifted above the bar with the ambient violet glow (DESIGN.md Level 3). */
export function AddFab() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { tap } = useAppStore();
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 56, alignItems: 'center', zIndex: 50 }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add assignment"
        onPress={() => {
          tap();
          router.push('/add-assignment');
        }}
        style={({ pressed }) => ({
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colors.primaryContainer,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.95 : 1 }],
          shadowColor: isDark ? '#9a80ff' : '#7657e8',
          shadowOpacity: isDark ? 0.45 : 0.38,
          shadowRadius: isDark ? 14 : 12,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        })}
      >
        <Icon name="add" size={28} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}
