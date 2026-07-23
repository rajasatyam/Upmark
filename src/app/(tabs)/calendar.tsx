import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useAttendance } from '@/hooks/queries';
import { useAppTheme } from '@/theme/useAppTheme';
import { Card, EmptyState, Label, Screen, SyncStatus } from '@/components/ui';
import { SemesterPicker } from '@/components/attendance/AttendanceOverview';
import type { AttendanceEvent } from '@/types/domain';

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function Calendar() {
  const { query, semesters, selected, selectSemester } = useAttendance();
  const { colors } = useAppTheme();
  const error = query.error ?? semesters.error;
  const waiting = query.isPending && !error && semesters.data?.length !== 0;
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [day, setDay] = useState(() => dateKey(new Date()));
  const [subjectId, setSubjectId] = useState('all');
  const effectiveSubjectId =
    subjectId === 'all' || query.data?.subjects.some((subject) => subject.id === subjectId)
      ? subjectId
      : 'all';
  const grouped = useMemo(() => {
    const result = new Map<string, AttendanceEvent[]>();
    for (const event of query.data?.events ?? []) {
      if (event.date && (effectiveSubjectId === 'all' || event.subjectId === effectiveSubjectId)) {
        const key = event.date.slice(0, 10);
        const items = result.get(key) ?? [];
        items.push(event);
        result.set(key, items);
      }
    }
    return result;
  }, [query.data, effectiveSubjectId]);
  const grid = useMemo(
    () =>
      Array.from(
        { length: 42 },
        (_, index) => new Date(month.getFullYear(), month.getMonth(), index - month.getDay() + 1),
      ),
    [month],
  );
  const monthKey = dateKey(month).slice(0, 7);
  const monthly = useMemo(
    () =>
      [...grouped.entries()]
        .filter(([key]) => key.startsWith(monthKey))
        .flatMap(([, values]) => values),
    [grouped, monthKey],
  );
  const dayEvents = grouped.get(day) ?? [];
  function moveMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(next);
    setDay(dateKey(next));
  }
  return (
    <Screen
      title="Attendance calendar"
      subtitle="Your month at a glance"
      onRefresh={() => {
        void (selected ? query.refetch() : semesters.refetch());
      }}
      refreshing={query.isFetching && !!query.data}
      action={
        <SemesterPicker
          selected={selected}
          semesters={semesters.data ?? []}
          onSelect={(id) => {
            selectSemester(id);
            setSubjectId('all');
          }}
        />
      }
    >
      <SyncStatus
        updatedAt={query.dataUpdatedAt}
        fetching={query.isFetching}
        error={query.error ?? semesters.error}
        retry={() => {
          void (selected ? query.refetch() : semesters.refetch());
        }}
      />
      {query.data ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {[{ id: 'all', name: 'All subjects' }, ...query.data.subjects].map((subject) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: effectiveSubjectId === subject.id }}
                key={subject.id}
                onPress={() => setSubjectId(subject.id)}
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor:
                    effectiveSubjectId === subject.id ? colors.accentSoft : colors.surface,
                  borderWidth: 1,
                  borderColor: effectiveSubjectId === subject.id ? colors.accent : colors.border,
                }}
              >
                <Label
                  size={12}
                  color={effectiveSubjectId === subject.id ? colors.accent : colors.text}
                >
                  {subject.name}
                </Label>
              </Pressable>
            ))}
          </ScrollView>
          <Card style={{ padding: 14, gap: 15 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                onPress={() => moveMonth(-1)}
                style={{ padding: 10 }}
              >
                <ChevronLeft color={colors.text} size={20} />
              </Pressable>
              <Label size={17} weight="700">
                {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </Label>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next month"
                onPress={() => moveMonth(1)}
                style={{ padding: 10 }}
              >
                <ChevronRight color={colors.text} size={20} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row' }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, index) => (
                <View key={index} style={{ width: '14.2857%', alignItems: 'center' }}>
                  <Label muted size={11} weight="600">
                    {label}
                  </Label>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {grid.map((date) => {
                const key = dateKey(date);
                const records = grouped.get(key) ?? [];
                const currentMonth = date.getMonth() === month.getMonth();
                const isSelected = key === day;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={`${date.toLocaleDateString()}, ${records.filter((event) => !event.isAbsent).length} present, ${records.filter((event) => event.isAbsent).length} absent`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setDay(key);
                      if (!currentMonth) setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
                    }}
                    style={{
                      width: '14.2857%',
                      minHeight: 46,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      opacity: currentMonth ? 1 : 0.4,
                      borderRadius: 12,
                      backgroundColor: isSelected ? colors.accentSoft : 'transparent',
                      borderWidth: 1,
                      borderColor: isSelected ? colors.accent : 'transparent',
                    }}
                  >
                    <Label size={13} weight={isSelected ? '700' : '400'}>
                      {date.getDate()}
                    </Label>
                    <View style={{ flexDirection: 'row', gap: 3, height: 4 }}>
                      {records.some((event) => !event.isAbsent) && (
                        <View
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: colors.accent,
                          }}
                        />
                      )}
                      {records.some((event) => event.isAbsent) && (
                        <View
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: colors.danger,
                          }}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View
              style={{
                flexDirection: 'row',
                gap: 16,
                paddingTop: 10,
                borderTopWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Label color={colors.accent} size={12}>
                ● {monthly.filter((event) => !event.isAbsent).length} present
              </Label>
              <Label color={colors.danger} size={12}>
                ● {monthly.filter((event) => event.isAbsent).length} absent
              </Label>
              <Label muted size={12}>
                {monthly.length} classes
              </Label>
            </View>
          </Card>
          <View style={{ gap: 10 }}>
            <Label size={18} weight="700">
              {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </Label>
            {dayEvents.length ? (
              dayEvents.map((event) => (
                <Card key={event.id} style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Label weight="600" size={13}>
                        {event.subjectName}
                      </Label>
                      {event.extra && (
                        <Label muted size={11}>
                          Extra lecture
                        </Label>
                      )}
                    </View>
                    <Label
                      weight="600"
                      size={12}
                      color={event.isAbsent ? colors.danger : colors.accent}
                    >
                      {event.isAbsent ? 'Absent' : 'Present'}
                    </Label>
                  </View>
                </Card>
              ))
            ) : (
              <EmptyState
                title="No classes recorded"
                detail="There are no attendance records for this date and subject selection."
              />
            )}
          </View>
        </>
      ) : (
        <EmptyState
          title={
            semesters.data?.length === 0
              ? 'No semesters found'
              : waiting
                ? 'Loading calendar'
                : 'Calendar unavailable'
          }
          detail={error?.message ?? 'Your calendar is built from synchronized attendance records.'}
          loading={waiting}
          retry={() => {
            void (selected ? query.refetch() : semesters.refetch());
          }}
        />
      )}
    </Screen>
  );
}
