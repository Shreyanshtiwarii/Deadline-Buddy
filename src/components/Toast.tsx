import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

type ToastOptions = { icon?: IconName; position?: 'top' | 'bottom' };
type ToastState = { id: number; message: string; icon: IconName; position: 'top' | 'bottom' } | null;

const ToastContext = createContext<{ show: (message: string, options?: ToastOptions) => void }>({ show: () => {} });

export const useToast = () => useContext(ToastContext);

/** Inverse-surface pill toast (Stitch: "Task finished! Well done.", "Preferences saved"). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState>(null);
  const progress = useState(() => new Animated.Value(0))[0];
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (message: string, options?: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ id: Date.now(), message, icon: options?.icon ?? 'check_circle', position: options?.position ?? 'bottom' });
      progress.setValue(0);
      Animated.timing(progress, { toValue: 1, duration: 250, useNativeDriver: true }).start();
      timer.current = setTimeout(() => {
        Animated.timing(progress, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setToast(null));
      }, 2200);
    },
    [progress],
  );

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            alignItems: 'center',
            zIndex: 100,
            ...(toast.position === 'top' ? { top: insets.top + 80 - (Platform.OS === 'web' ? 0 : 0) } : { bottom: insets.bottom + 88 }),
          }}
        >
          <Animated.View
            style={{
              opacity: progress,
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [toast.position === 'top' ? -8 : 12, 0] }) }],
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 9999,
              backgroundColor: colors.inverseSurface,
              shadowColor: '#000',
              shadowOpacity: 0.2,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 8,
              maxWidth: '90%',
            }}
          >
            <Icon name={toast.icon} size={18} color={colors.tertiaryFixed} filled />
            <Text variant="labelMd" weight="medium" color="inverseOnSurface" style={{ flexShrink: 1 }}>
              {toast.message}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
