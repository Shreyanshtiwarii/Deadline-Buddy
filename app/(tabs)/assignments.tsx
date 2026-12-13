import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colors';
import { useAppStore, useAssignmentCounts, useAssignmentQuery } from '@/store/AppStore';
import { useNow } from '@/hooks/useNow';
import { AssignmentListCard } from '@/components/AssignmentListCard';
import { EmptyState } from '@/components/EmptyState';
import { Fade } from '@/components/Fade';
import { FilterTab } from '@/components/FilterTab';
import { Icon } from '@/components/Icon';
import { OptionSheet } from '@/components/OptionSheet';
import { ScreenScaffold } from '@/components/ScreenScaffold';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { pendingSorted, subjectOf, urgentCount } from '@/utils/assignments';
import { shortTitle } from '@/utils/format';
import { relativeDayWord } from '@/utils/time';

type Filter = 'all' | 'pending' | 'completed' | 'overdue';
type Sort = 'deadline' | 'priority' | 'subject';

const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: 'deadline', label: 'Deadline (Earliest)' },
  { value: 'priority', label: 'Priority (Highest)' },
  { value: 'subject', label: 'Subject Name' },
];
const SORT_SHORT: Record<Sort, string> = { deadline: 'Deadline', priority: 'Priority', subject: 'Subject' };
const SORT_PHRASE: Record<Sort, string> = { deadline: 'urgency', priority: 'priority', subject: 'subject' };

export default function AssignmentsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const now = useNow(30_000);
  const { assignments, subjects, toggleComplete, success } = useAppStore();

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [filter, setFilter] = useState<Filter>('pending');
  const [sort, setSort] = useState<Sort>('deadline');
  const [sortOpen, setSortOpen] = useState(false);
  /** Items completed while viewing a filtered list stay visible until the filter changes. */
  const [lingering, setLingering] = useState<string[]>([]);

  // Filter, search and sort all run in SQLite; the hooks re-run when the database changes.
  const counts = useAssignmentCounts(now);
  const visible = useAssignmentQuery({ filter, search: query, sort, now, includeIds: lingering });

  const urgent = pendingSorted(assignments).filter((a) => a.dueAt - now < 86_400_000 && a.dueAt >= now);
  const dueSoon = urgentCount(assignments, now);
  const dayWords = Array.from(new Set(urgent.map((a) => relativeDayWord(a.dueAt, now))));
  const whenText = dayWords.length === 1 && dayWords[0] ? dayWords[0].toLowerCase() : 'in the next 24 hours';

  const changeFilter = (f: Filter) => {
    setFilter(f);
    setLingering([]);
  };

  const onToggle = (id: string) => {
    const done = toggleComplete(id);
    if (done) {
      success();
      setLingering((prev) => [...prev, id]);
      toast.show('Task finished! Well done.', { position: 'top' });
    } else {
      setLingering((prev) => prev.filter((x) => x !== id));
      toast.show('Moved back to pending', { icon: 'history_toggle_off', position: 'top' });
    }
  };

  const reset = () => {
    setQuery('');
    changeFilter('all');
  };

  const tabs: { key: Filter; label: string }[] = [
    { key: 'all', label: `All (${counts.all})` },
    { key: 'pending', label: `Pending (${counts.pending})` },
    { key: 'completed', label: `Completed (${counts.completed})` },
    { key: 'overdue', label: `Overdue (${counts.overdue})` },
  ];

  return (
    <ScreenScaffold title="All Assignments" bottomPadding={112} gap={16}>
      {/* Header */}
      <View style={{ paddingTop: 8, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexShrink: 1 }}>
            <Text variant="headlineXlMobile" tracking={-0.5}>
              All Assignments
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.tertiary }} />
              <Text variant="bodySm" color="onSurfaceVariant">
                SQLite Local · Saved on this device
              </Text>
            </View>
          </View>
          {dueSoon > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999, backgroundColor: colors.surfaceContainerHigh }}>
              <Icon name="bolt" size={18} color={colors.primaryAccent} filled />
              <Text variant="labelSm" color="primaryAccent">
                {dueSoon} Due Soon
              </Text>
            </View>
          ) : null}
        </View>

        {/* Search */}
        <View style={{ marginTop: 4, justifyContent: 'center' }}>
          <View style={{ position: 'absolute', left: 14, zIndex: 1 }} pointerEvents="none">
            <Icon name="search" size={20} color={colors.outline} />
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search assignments or subjects..."
            placeholderTextColor={colors.outline}
            accessibilityLabel="Search assignments"
            returnKeyType="search"
            autoCorrect={false}
            style={[
              {
                height: 44,
                paddingLeft: 40,
                paddingRight: 36,
                borderRadius: 12,
                fontFamily: 'Inter_400Regular',
                fontSize: 14,
                color: colors.onSurface,
                backgroundColor: focused ? colors.surfaceContainerLowest : colors.surfaceContainerLow,
                borderWidth: 2,
                borderColor: focused ? alpha(colors.primary, 0.3) : 'transparent',
              },
              { outlineStyle: 'none' } as object,
            ]}
          />
          {query.length > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={8} style={{ position: 'absolute', right: 12 }}>
              <Icon name="cancel" size={18} color={colors.outline} filled />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Filters + sort */}
      <View style={{ gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} accessibilityRole="tablist">
          {tabs.map((t) => (
            <FilterTab key={t.key} label={t.label} active={filter === t.key} dot={t.key === 'pending'} onPress={() => changeFilter(t.key)} />
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Icon name="schedule" size={16} color={colors.primaryAccent} />
            <Text variant="labelSm" color="onSurfaceVariant" style={{ flexShrink: 1 }}>
              {filter === 'all' ? 'Showing all tasks' : `Showing ${filter} tasks`} sorted by {SORT_PHRASE[sort]}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sort assignments"
            onPress={() => setSortOpen(true)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: alpha(colors.primaryFixed, 0.6) }}
          >
            <Text variant="labelSm" color="primaryAccent">
              Sort: {SORT_SHORT[sort]}
            </Text>
            <Icon name="expand_more" size={16} color={colors.primaryAccent} />
          </Pressable>
        </View>
      </View>

      {/* Ambient strip */}
      {urgent.length > 0 && filter !== 'completed' && !query ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/assignment/[id]', params: { id: urgent[0].id } })}
          style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surfaceContainerLow, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.secondaryFixed, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="target" size={20} color={colors.onSecondaryFixed} filled />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="labelMd" weight="semibold">
                {urgent.length} assignment{urgent.length === 1 ? '' : 's'} due {whenText}
              </Text>
              <Text variant="bodySm" color="onSurfaceVariant">
                Focus mode recommended: {shortTitle(urgent[0].title)} first.
              </Text>
            </View>
          </View>
          <Icon name="chevron_right" size={20} color={colors.outline} />
        </Pressable>
      ) : null}

      {/* List */}
      {visible.length > 0 ? (
        <View style={{ gap: 12 }}>
          {visible.map((a, i) => (
            <Fade key={a.id} delay={i * 40}>
              <AssignmentListCard
                assignment={a}
                subject={subjectOf(subjects, a.subjectId)}
                now={now}
                onPress={() => router.push({ pathname: '/assignment/[id]', params: { id: a.id } })}
                onToggle={() => onToggle(a.id)}
              />
            </Fade>
          ))}
        </View>
      ) : query || filter === 'all' ? (
        <EmptyState
          icon="filter_list_off"
          title="No matching assignments"
          message="Try checking for typos or clear your current filter to find what you need."
          action={{ label: 'Reset Filters', onPress: reset }}
        />
      ) : (
        <EmptyState
          icon={filter === 'overdue' ? 'task_alt' : 'filter_list_off'}
          title={filter === 'overdue' ? 'Nothing overdue' : filter === 'completed' ? 'No completed tasks yet' : 'No pending assignments'}
          message={filter === 'overdue' ? 'You are on top of every deadline.' : 'Switch filters or add a new assignment.'}
          action={{ label: 'Show all', onPress: reset }}
        />
      )}

      <OptionSheet
        visible={sortOpen}
        title="Sort assignments"
        options={SORT_OPTIONS}
        selected={sort}
        onSelect={(v) => {
          setSort(v);
          setSortOpen(false);
        }}
        onClose={() => setSortOpen(false)}
      />
    </ScreenScaffold>
  );
}
