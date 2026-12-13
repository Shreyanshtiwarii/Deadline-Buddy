import React from 'react';
import { ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { useLayoutMetrics } from '@/hooks/useLayoutMetrics';
import { AppHeader } from './AppHeader';

type Props = {
  title: string;
  back?: boolean;
  children: React.ReactNode;
  /** Extra space at the bottom – tab screens reserve room for the floating add button. */
  bottomPadding?: number;
  contentStyle?: StyleProp<ViewStyle>;
  /** Content rendered outside the scroll area (pinned footers etc.). */
  footer?: React.ReactNode;
  gap?: number;
};

/** Header + scrollable, width-capped content column used by every screen except the alarm. */
export function ScreenScaffold({ title, back, children, bottomPadding = 24, contentStyle, footer, gap }: Props) {
  const { colors } = useTheme();
  const { margin, maxContentWidth } = useLayoutMetrics();
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <AppHeader title={title} back={back} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[{ width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', paddingHorizontal: margin, gap }, contentStyle]}>{children}</View>
      </ScrollView>
      {footer}
    </View>
  );
}
