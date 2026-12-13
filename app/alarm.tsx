import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleProp, Text as RNText, View, ViewStyle } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alarmColors, alpha } from '@/theme/colors';
import { fontFamily, typography } from '@/theme/typography';
import { useAppStore } from '@/store/AppStore';
import { reminders } from '@/reminders/native';
import { useNow } from '@/hooks/useNow';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { pendingSorted, subjectOf } from '@/utils/assignments';
import { formatNextPing, shortTitle } from '@/utils/format';
import { formatHM, formatHMS } from '@/utils/time';

const C = alarmColors;

/** Soft radial glow (RN has no blur, so a radial gradient stands in for Tailwind's blur-3xl). */
function Glow({ color, size, style, id }: { color: string; size: number; style?: StyleProp<ViewStyle>; id: string }) {
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={color} stopOpacity={1} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

function loop(value: Animated.Value, from: number, to: number, duration: number, easing = Easing.inOut(Easing.ease)) {
  value.setValue(from);
  return Animated.loop(
    Animated.sequence([
      Animated.timing(value, { toValue: to, duration: duration / 2, easing, useNativeDriver: true }),
      Animated.timing(value, { toValue: from, duration: duration / 2, easing, useNativeDriver: true }),
    ]),
  );
}

export default function AlarmScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const now = useNow(1000);
  const { assignments, subjects, completeAssignment, success } = useAppStore();

  const a = (id ? assignments.find((x) => x.id === String(id)) : undefined) ?? pendingSorted(assignments)[0];

  const wiggle = useState(() => new Animated.Value(0))[0];
  const ping = useState(() => new Animated.Value(0))[0];
  const breathe = useState(() => new Animated.Value(0))[0];
  const wash = useState(() => new Animated.Value(0))[0]; // violet <-> coral, 2s cycle (DESIGN.md Level 4)
  const anims = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    anims.current = [
      Animated.loop(
        Animated.sequence([
          Animated.timing(wiggle, { toValue: 1, duration: 240, easing: Easing.linear, useNativeDriver: true }),
          Animated.timing(wiggle, { toValue: -1, duration: 240, easing: Easing.linear, useNativeDriver: true }),
        ]),
      ),
      Animated.loop(Animated.timing(ping, { toValue: 1, duration: 2800, easing: Easing.out(Easing.ease), useNativeDriver: true }), { iterations: -1, resetBeforeIteration: true }),
      loop(breathe, 0, 1, 2200),
      loop(wash, 0, 1, 2000),
    ];
    anims.current.forEach((x) => x.start());
    return () => anims.current.forEach((x) => x.stop());
  }, [wiggle, ping, breathe, wash]);

  const stopRinging = () => {
    anims.current.slice(0, 1).forEach((x) => x.stop());
    wiggle.setValue(0);
    // Silences today's native alarm only; tomorrow's reminders stay scheduled.
    reminders.stopRinging().catch(() => {});
  };
  const dismiss = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!a) {
    return (
      <View style={{ flex: 1, backgroundColor: C.background, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
        <StatusBar style="light" />
        <Icon name="task_alt" size={48} color={C.tertiaryFixed} />
        <RNText style={[typography.headlineMd, { color: C.text, textAlign: 'center' }]}>Nothing to work on — you&apos;re all caught up!</RNText>
        <Pressable accessibilityRole="button" onPress={dismiss} style={{ paddingHorizontal: 24, paddingVertical: 12, borderRadius: 9999, backgroundColor: C.primaryContainer }}>
          <RNText style={[typography.labelLg, { color: C.white }]}>Close</RNText>
        </Pressable>
      </View>
    );
  }

  const subject = subjectOf(subjects, a.subjectId);
  const left = a.dueAt - now;
  const nextItem = a.subtasks.find((s) => !s.done);
  const checklist = nextItem ? nextItem.title : a.summary;
  const pHigh = a.priority === 'high';
  const pLabel = a.priority === 'high' ? 'High Priority' : a.priority === 'medium' ? 'Medium Priority' : 'Normal Priority';
  const pColor = pHigh ? C.errorContainer : a.priority === 'medium' ? C.secondaryFixed : C.mutedText;
  const pingHM = formatHM(a.reminder.hour, a.reminder.minute);

  const rot = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] });
  const ringScale = ping.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] });
  const ringOpacity = ping.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });
  const outerScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const outerOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const coralOpacity = wash;
  const violetOpacity = wash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });

  const act = (message: string, complete = false, snoozeMinutes = 0) => {
    stopRinging();
    if (snoozeMinutes) reminders.snooze(a, subject.code, snoozeMinutes).catch(() => {});
    if (complete) {
      completeAssignment(a.id);
      success();
    }
    toast.show(message, { icon: complete ? 'check_circle' : 'info' });
    dismiss();
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <StatusBar style="light" />
      {/* Radial ambient wash (violet <-> coral pulse) */}
      <Glow id="gTop" color="#7657e8" size={420} style={[{ top: -150, alignSelf: 'center', left: '50%', marginLeft: -210 }, { opacity: 0.55 } as object]} />
      <Glow id="gRight" color="#5d3bce" size={340} style={{ top: 260, right: -150, opacity: 0.4 }} />
      <Glow id="gViolet" color="#7657e8" size={520} style={{ top: 20, left: '50%', marginLeft: -260, opacity: violetOpacity as unknown as number }} />
      <Glow id="gCoral" color="#e45d68" size={520} style={{ top: 20, left: '50%', marginLeft: -260, opacity: Animated.multiply(coralOpacity, 0.55) as unknown as number }} />

      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 16 }} showsVerticalScrollIndicator={false}>
        {/* Status row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: alpha(C.panel, 0.2) }}>
            <View style={{ width: 10, height: 10 }}>
              <Animated.View style={{ position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: C.primaryContainer, opacity: ringOpacity, transform: [{ scale: ringScale }] }} />
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.primaryFixed }} />
            </View>
            <RNText numberOfLines={1} style={[typography.labelSm, { color: C.primaryFixed, textTransform: 'uppercase', letterSpacing: 0.5, flexShrink: 1 }]}>
              Alarm Active • {pingHM} Scheduled Ping
            </RNText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: alpha(C.panel, 0.1) }}>
            <Icon name="volume_up" size={15} color={C.tertiaryFixed} />
            <RNText style={[typography.labelSm, { color: '#cac4d7' }]}>Loud</RNText>
          </View>
        </View>

        {/* Bell */}
        <View style={{ alignItems: 'center', marginVertical: 20 }}>
          <View style={{ width: 160, height: 160, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: alpha(C.primaryContainer, 0.2), opacity: ringOpacity, transform: [{ scale: ringScale }] }} />
            <Animated.View style={{ position: 'absolute', width: 192, height: 192, borderRadius: 96, backgroundColor: alpha(C.secondaryContainer, 0.15), opacity: outerOpacity, transform: [{ scale: outerScale }] }} />
            <View style={{ position: 'absolute', width: 144, height: 144, borderRadius: 72, backgroundColor: alpha(C.panel, 0.2) }} />
            <LinearGradient colors={[C.primaryContainer, C.primary]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', shadowColor: C.primaryContainer, shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
              <Animated.View style={{ transform: [{ rotate: rot }, { scale: 1.08 }] }}>
                <Icon name="notifications_active" size={44} color={C.white} filled />
              </Animated.View>
            </LinearGradient>
            <View style={{ position: 'absolute', bottom: 4, right: 12, width: 28, height: 28, borderRadius: 14, backgroundColor: C.secondaryContainer, alignItems: 'center', justifyContent: 'center', elevation: 4 }}>
              <Icon name="alarm" size={16} color={C.onSecondaryContainer} />
            </View>
          </View>
          <RNText style={[typography.headlineXlMobile, { color: C.text, textAlign: 'center', marginTop: 16, letterSpacing: -0.5 }]}>Time to work on your assignment!</RNText>
          <RNText style={[typography.bodySm, { color: '#cdbdff', textAlign: 'center', marginTop: 4, maxWidth: 320 }]}>Consistent daily focus prevents last-minute submission stress.</RNText>
        </View>

        {/* Assignment card */}
        <View style={{ borderRadius: 16, padding: 16, gap: 12, backgroundColor: alpha(C.panel, 0.25), shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: alpha(C.primaryFixed, 0.2), flexShrink: 1 }}>
              <RNText numberOfLines={1} style={[typography.labelSm, { color: C.primaryFixed, letterSpacing: 0.3 }]}>
                {subject.code}
                {subject.name ? ` • ${subject.name}` : ''}
              </RNText>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="priority_high" size={16} color={pColor} />
              <RNText style={[typography.labelSm, { color: pColor, textTransform: 'uppercase', letterSpacing: 0.5 }]}>{pLabel}</RNText>
            </View>
          </View>
          <View>
            <RNText style={[typography.headlineMd, { color: C.white, lineHeight: 27 }]}>{a.title}</RNText>
            <RNText style={[typography.bodySm, { color: '#cac4d7', marginTop: 2 }]}>
              Instructor: {a.instructor}
              {a.section ? ` • ${a.section}` : ''}
            </RNText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: alpha(C.panel, 0.4) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
              <Icon name="schedule" size={18} color={C.tertiaryFixed} />
              <RNText numberOfLines={1} style={[typography.labelMd, { color: '#fcf8ff', flexShrink: 1 }]}>
                Submission Deadline
              </RNText>
            </View>
            <RNText style={[typography.countdown, { color: left > 0 ? C.tertiaryFixed : C.errorContainer, letterSpacing: 0.4 }]}>{left > 0 ? formatHMS(left) : 'Overdue'}</RNText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 10, borderRadius: 12, backgroundColor: alpha(C.panel, 0.2) }}>
            <View style={{ marginTop: 2 }}>
              <Icon name="lightbulb" size={18} color={C.secondaryFixed} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <RNText style={[typography.labelSm, { color: C.secondaryFixed, textTransform: 'uppercase', letterSpacing: 0.5 }]}>{nextItem ? 'Next up' : 'Required Checklist'}</RNText>
              <RNText numberOfLines={1} style={[typography.bodySm, { color: C.primaryFixedDim }]}>
                {checklist}
              </RNText>
            </View>
          </View>
        </View>

        {/* Actions */}
        <View style={{ gap: 10, marginTop: 20 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop alarm"
            onPress={() => act('Alarm dismissed. Focus session started!')}
            style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }], borderRadius: 9999, shadowColor: C.primaryContainer, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 })}
          >
            <LinearGradient colors={[C.primary, C.primaryContainer]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 56, borderRadius: 9999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon name="alarm_off" size={24} color={C.white} filled />
              <RNText style={[typography.headlineSm, { color: C.white }]}>STOP ALARM</RNText>
              <View style={{ position: 'absolute', right: 20, opacity: 0.7 }}>
                <Icon name="arrow_forward" size={20} color={C.white} />
              </View>
            </LinearGradient>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => act('Snoozed for 15 minutes.', false, 15)}
              style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: 9999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: alpha(C.panel, pressed ? 0.5 : 0.3) })}
            >
              <Icon name="snooze" size={18} color="#cac4d7" />
              <RNText style={[typography.labelLg, { color: C.white }]}>Snooze (15m)</RNText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => act(`Great job! ${shortTitle(a.title)} marked as completed.`, true)}
              style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: 9999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: alpha(C.tertiaryContainer, pressed ? 0.5 : 0.3) })}
            >
              <Icon name="check_circle" size={18} color={C.tertiaryFixed} filled />
              <RNText style={[typography.labelLg, { color: C.tertiaryFixed }]}>Mark Completed</RNText>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 20, paddingHorizontal: 8 }}>
          <Icon name="event_repeat" size={15} color={C.outline} />
          <RNText style={[typography.bodySm, { color: C.outline, textAlign: 'center', flexShrink: 1, fontFamily: fontFamily.regular }]}>
            Next reminder will sound {formatNextPing(a.reminder.hour, a.reminder.minute, now)} if unfinished.
          </RNText>
        </View>
      </ScrollView>
    </View>
  );
}
