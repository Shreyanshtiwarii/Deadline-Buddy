import React, { useEffect } from 'react';
import { Pressable, Text as RNText, View, useColorScheme } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
// Per-weight imports: the package index requires all 18 Inter files, which would bundle ~6 MB of unused fonts.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { darkColors, lightColors } from '@/theme/colors';
import { AppStoreProvider, useAppStore } from '@/store/AppStore';
import { Text } from '@/components/Text';
import { ToastProvider } from '@/components/Toast';
import { ReminderBridge } from '@/reminders/ReminderBridge';

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * expo-router renders this when a screen throws. It sits above every provider, so it must not use the theme,
 * store or custom Text: only plain React Native + the colour tokens. Data on disk is not touched by a render error.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const c = useColorScheme() === 'dark' ? darkColors : lightColors;
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View accessibilityRole="alert" style={{ flex: 1, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <RNText style={{ color: c.onSurface, fontSize: 20, fontWeight: '600', textAlign: 'center' }}>Something went wrong</RNText>
      <RNText style={{ color: c.onSurfaceVariant, fontSize: 14, textAlign: 'center', marginTop: 8, maxWidth: 320 }}>
        Deadline Buddy hit an unexpected problem. Your assignments are saved on this device and have not been changed.
      </RNText>
      <RNText selectable style={{ color: c.onSurfaceVariant, fontSize: 12, textAlign: 'center', marginTop: 12, maxWidth: 320 }}>
        {error.message}
      </RNText>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => retry()} style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 9999, backgroundColor: c.primary }}>
        <RNText style={{ color: c.onPrimary, fontSize: 16, fontWeight: '600' }}>Try again</RNText>
      </Pressable>
    </View>
  );
}

function Shell() {
  const { colors, isDark, setMode } = useTheme();
  const { ready, error, settings, retry } = useAppStore();

  // The persisted preference is the single source of truth: applies at launch, on every change in Settings and after a restore.
  useEffect(() => {
    if (ready) setMode(settings.themeMode);
  }, [ready, settings.themeMode, setMode]);

  useEffect(() => {
    if (ready || error) SplashScreen.hideAsync().catch(() => {});
  }, [ready, error]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.surface).catch(() => {});
  }, [colors.surface]);

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text variant="headlineSm">Couldn&apos;t open your data</Text>
        <Text variant="bodySm" color="onSurfaceVariant" style={{ marginTop: 8, textAlign: 'center' }}>
          {error.message}
        </Text>
        <Pressable accessibilityRole="button" onPress={retry} style={{ marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 9999, backgroundColor: colors.primaryContainer }}>
          <Text variant="labelLg" color="onPrimaryContainer">Try again</Text>
        </Pressable>
      </View>
    );
  }
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.surface }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ReminderBridge />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
        <Stack.Screen name="add-assignment" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="assignment/[id]" />
        <Stack.Screen name="alarm" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    MaterialSymbolsOutlined: require('../assets/fonts/MaterialSymbolsOutlined.ttf'),
    MaterialSymbolsFilled: require('../assets/fonts/MaterialSymbolsFilled.ttf'),
  });

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppStoreProvider>
          <ToastProvider>
            <Shell />
          </ToastProvider>
        </AppStoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
