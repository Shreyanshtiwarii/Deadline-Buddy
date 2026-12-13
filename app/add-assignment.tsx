import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { useAppStore } from '@/store/AppStore';
import { useNow } from '@/hooks/useNow';
import { Card } from '@/components/Card';
import { useDateTimePicker } from '@/components/DateTimePickerHost';
import { Icon } from '@/components/Icon';
import { ScreenScaffold } from '@/components/ScreenScaffold';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Switch } from '@/components/Switch';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { formatDaysBefore } from '@/utils/format';
import type { Priority, ReminderConfig } from '@/types';
import { addDays, formatHM, formatLongDate, formatTime, withTime } from '@/utils/time';

const MODE = 'Chime & Pulse';

function Label({ children, right, rightColor }: { children: string; right?: string; rightColor?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="labelMd" weight="semibold" color="onSurfaceVariant">
        {children}
      </Text>
      {right ? (
        <Text variant="labelSm" weight="medium" color={rightColor ?? 'primaryAccent'}>
          {right}
        </Text>
      ) : null}
    </View>
  );
}

export default function AddAssignmentScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const now = useNow(1000);
  const { subjects, settings, getAssignment, addAssignment, updateAssignment, addSubject, success, tap } = useAppStore();
  const editing = id ? getAssignment(String(id)) : undefined;
  const isEdit = !!editing;
  const picker = useDateTimePicker();

  const [title, setTitle] = useState(editing?.title ?? '');
  const [subjectId, setSubjectId] = useState(editing?.subjectId ?? '');
  const [description, setDescription] = useState(editing && editing.description !== 'No notes added yet.' ? editing.description : '');
  const [priority, setPriority] = useState<Priority>(editing?.priority ?? 'medium');
  const [dueAt, setDueAt] = useState(() => editing?.dueAt ?? withTime(addDays(Date.now(), 1), 23, 59));
  const [reminder, setReminder] = useState<ReminderConfig>(
    editing?.reminder ?? { enabled: true, startDaysBefore: settings.reminderIntervalDays, hour: settings.reminderHour, minute: settings.reminderMinute, mode: MODE },
  );
  const [focusField, setFocusField] = useState<'title' | 'desc' | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [codeError, setCodeError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const [initialDue] = useState(editing?.dueAt);
  const errors = {
    title: title.trim().length === 0 ? 'Give the assignment a title.' : null,
    subject: subjectId ? null : 'Pick a subject.',
    due: dueAt <= now && dueAt !== initialDue ? 'Due date must be in the future.' : null,
  };
  const hasError = !!(errors.title || errors.subject || errors.due);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/assignments'));

  const save = () => {
    if (saved) return;
    setSubmitted(true);
    if (hasError) {
      tap();
      toast.show(errors.title ?? errors.subject ?? errors.due ?? 'Please check the form', { icon: 'info', position: 'top' });
      return;
    }
    const draft = { title, subjectId, description, priority, dueAt, reminder };
    if (isEdit && editing) updateAssignment(editing.id, draft);
    else addAssignment(draft);
    success();
    setSaved(true);
    toast.show(isEdit ? 'Changes saved' : 'Assignment added');
    timer.current = setTimeout(leave, 650);
  };

  const dueDate = new Date(dueAt);

  const inputBase = {
    width: '100%' as const,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: 8,
    padding: 8,
    fontFamily: 'Inter_400Regular',
    color: colors.onSurface,
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenScaffold title={isEdit ? 'Edit Assignment' : 'Add Assignment'} back bottomPadding={32} gap={20}>
        {/* Action bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
          <Pressable accessibilityRole="button" onPress={leave} hitSlop={8}>
            <Text variant="labelLg" color="onSurfaceVariant">
              Cancel
            </Text>
          </Pressable>
          <Text variant="headlineSm">{isEdit ? 'Edit Assignment' : 'New Assignment'}</Text>
          <Pressable accessibilityRole="button" onPress={save} style={({ pressed }) => ({ paddingHorizontal: 16, paddingVertical: 6, borderRadius: 9999, backgroundColor: colors.primaryContainer, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <Text variant="labelLg" color="onPrimary">
              Save
            </Text>
          </Pressable>
        </View>

        {/* Title & subject */}
        <Card style={{ padding: 16, gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Label right={submitted ? errors.title ?? undefined : undefined} rightColor={colors.error}>
              Title
            </Label>
            <TextInput
              value={title}
              onChangeText={setTitle}
              onFocus={() => setFocusField('title')}
              onBlur={() => setFocusField(null)}
              placeholder="e.g. OS Final Project"
              placeholderTextColor={alpha(colors.outline, 0.7)}
              accessibilityLabel="Assignment title"
              maxLength={90}
              style={[
                inputBase,
                typography20,
                {
                  backgroundColor: focusField === 'title' ? colors.surfaceContainer : colors.surfaceContainerLow,
                  color: focusField === 'title' ? colors.primaryAccent : colors.onSurface,
                  borderWidth: 1.5,
                  borderColor: submitted && errors.title ? colors.error : 'transparent',
                },
                { outlineStyle: 'none' } as object,
              ]}
            />
          </View>
          <View style={{ gap: 4 }}>
            <Label>Subject</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }} keyboardShouldPersistTaps="handled">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add subject"
                onPress={() => setSubjectOpen(true)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: colors.surfaceContainerHigh }}
              >
                <Icon name="add" size={16} color={colors.onSurfaceVariant} />
                <Text variant="labelMd" color="onSurfaceVariant">
                  New
                </Text>
              </Pressable>
              {subjects.map((s) => {
                const active = s.id === subjectId;
                return (
                  <Pressable
                    key={s.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      tap();
                      setSubjectId(s.id);
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: active ? 14 : 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: active ? colors.primary : colors.surfaceContainer }}
                  >
                    {active ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.onTertiaryContainer }} /> : null}
                    <Text variant="labelMd" color={active ? 'onPrimary' : 'onSurfaceVariant'}>
                      {s.name ? `${s.code} (${s.name})` : s.code}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {submitted && errors.subject ? (
              <Text variant="labelSm" color="error">
                {errors.subject}
              </Text>
            ) : null}
          </View>
        </Card>


        {/* Due date & time */}
        <Card style={{ padding: 16, gap: 8 }}>
          <Label>Due</Label>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Due date ${formatLongDate(dueAt)}`}
              onPress={() => picker.open('date', dueDate, (d) => setDueAt(withTime(d, dueDate.getHours(), dueDate.getMinutes())))}
              style={{ flex: 1.15, padding: 8, borderRadius: 8, backgroundColor: colors.surfaceContainerLow }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Icon name="calendar_month" size={16} color={colors.onSurfaceVariant} />
                <Text variant="labelSm" color="onSurfaceVariant">
                  Date
                </Text>
              </View>
              <Text variant="labelLg" weight="medium" numberOfLines={1}>
                {formatLongDate(dueAt)}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Deadline time ${formatTime(dueAt)}`}
              onPress={() => picker.open('time', dueDate, (d) => setDueAt(withTime(dueDate, d.getHours(), d.getMinutes())))}
              style={{ flex: 1, padding: 8, borderRadius: 8, backgroundColor: colors.surfaceContainerLow }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Icon name="schedule" size={16} color={colors.onSurfaceVariant} />
                <Text variant="labelSm" color="onSurfaceVariant">
                  Time
                </Text>
              </View>
              <Text variant="labelLg" weight="medium">
                {formatTime(dueAt)}
              </Text>
            </Pressable>
          </View>
          {errors.due ? (
            <Text variant="labelSm" color="error">
              {errors.due}
            </Text>
          ) : null}
        </Card>

        {/* Priority */}
        <Card style={{ padding: 16, gap: 8 }}>
          <Label>Priority</Label>
          <SegmentedControl<Priority>
            value={priority}
            onChange={(p) => {
              tap();
              setPriority(p);
            }}
            options={[
              { value: 'normal', label: 'Low', activeColor: colors.tertiaryContainer },
              { value: 'medium', label: 'Medium', activeColor: colors.secondary },
              { value: 'high', label: 'High', activeColor: colors.error },
            ]}
          />
        </Card>

        {/* Reminder */}
        <Card style={{ padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="labelMd" weight="semibold">
              Remind me
            </Text>
            <Text variant="bodySm" color="onSurfaceVariant">
              {reminder.enabled ? `Starting ${formatDaysBefore(reminder.startDaysBefore)} the deadline, at ${formatHM(reminder.hour, reminder.minute)}` : 'Off'}
            </Text>
          </View>
          <Switch label="Remind me" value={reminder.enabled} onValueChange={(v) => setReminder((r) => ({ ...r, enabled: v }))} />
        </Card>

        {/* Notes */}
        <Card style={{ padding: 16, gap: 4 }}>
          <Label>Notes (optional)</Label>
          <TextInput
            value={description}
            onChangeText={setDescription}
            onFocus={() => setFocusField('desc')}
            onBlur={() => setFocusField(null)}
            placeholder="Anything you want to remember"
            placeholderTextColor={colors.outline}
            accessibilityLabel="Notes"
            multiline
            numberOfLines={2}
            textAlignVertical="top"
            style={[inputBase, { fontSize: 14, lineHeight: 22, minHeight: 56, backgroundColor: focusField === 'desc' ? colors.surfaceContainer : colors.surfaceContainerLow }, { outlineStyle: 'none' } as object]}
          />
        </Card>

        {/* Save */}
        <View style={{ gap: 8, paddingTop: 8 }}>
          <Pressable
            accessibilityRole="button"
            onPress={save}
            style={({ pressed }) => ({
              paddingVertical: 16,
              paddingHorizontal: 24,
              borderRadius: 16,
              backgroundColor: saved ? colors.tertiaryContainer : colors.primaryContainer,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transform: [{ scale: pressed ? 0.99 : 1 }],
              ...Platform.select({ web: { boxShadow: '0px 4px 6px -1px rgba(0,0,0,0.12)' } as object, default: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 3 } }),
            })}
          >
            {saved ? <Icon name="check" size={20} color={colors.onPrimary} /> : null}
            <Text variant="headlineSm" color="onPrimary">
              {saved ? 'Saved' : 'Save'}
            </Text>
          </Pressable>
        </View>

        {picker.element}

        {/* New subject */}
        <Modal visible={subjectOpen} transparent animationType="fade" onRequestClose={() => setSubjectOpen(false)} statusBarTranslucent>
          <Pressable style={{ flex: 1, backgroundColor: alpha('#12111a', 0.5), justifyContent: 'center', padding: 24 }} onPress={() => setSubjectOpen(false)}>
            <Pressable onPress={() => {}} style={{ backgroundColor: colors.surfaceContainerLowest, borderRadius: 20, padding: 20, gap: 12, width: '100%', maxWidth: 400, alignSelf: 'center' }}>
              <Text variant="headlineSm">New subject</Text>
              <TextInput
                value={newCode}
                onChangeText={(t) => {
                  setNewCode(t);
                  setCodeError(false);
                }}
                placeholder="Course code, e.g. PHY 101"
                placeholderTextColor={colors.outline}
                autoCapitalize="characters"
                accessibilityLabel="Course code"
                style={[inputBase, { fontSize: 14, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: codeError ? colors.error : 'transparent' }, { outlineStyle: 'none' } as object]}
              />
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="Name (optional), e.g. Physics"
                placeholderTextColor={colors.outline}
                accessibilityLabel="Subject name"
                style={[inputBase, { fontSize: 14, padding: 12, borderRadius: 12 }, { outlineStyle: 'none' } as object]}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <Pressable onPress={() => setSubjectOpen(false)} style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
                  <Text variant="labelLg" color="onSurfaceVariant">
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (!newCode.trim()) {
                      setCodeError(true);
                      return;
                    }
                    setSubjectId(addSubject(newCode, newName));
                    setNewCode('');
                    setNewName('');
                    setSubjectOpen(false);
                  }}
                  style={{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 9999, backgroundColor: colors.primaryContainer }}
                >
                  <Text variant="labelLg" color="onPrimary">
                    Add subject
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </ScreenScaffold>
    </KeyboardAvoidingView>
  );
}

/** headline-md (20/26 semibold) as a TextInput style. */
const typography20 = { fontFamily: 'Inter_600SemiBold', fontSize: 20, lineHeight: 26 } as const;
