import { memo, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { ChevronDown, ChevronRight, Palette, X } from 'lucide-react-native';
import { useAttendance, useProfile } from '@/hooks/queries';
import { useAppTheme } from '@/theme/useAppTheme';
import { Button, Card, EmptyState, Header, Label, Screen, SyncStatus } from '@/components/ui';
import { AttendanceRing } from '@/components/charts/AttendanceRing';
import { calculateAttendance } from '@/features/attendance/calculations';
import type { AttendanceTotals, Semester, SubjectAttendance } from '@/types/domain';

export function SemesterPicker({
  selected,
  semesters,
  onSelect,
}: {
  selected?: Semester;
  semesters: Semester[];
  onSelect: (id: number) => void;
}) {
  const { colors } = useAppTheme();
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select semester"
        disabled={!semesters.length}
        onPress={() => setVisible(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: colors.raised,
        }}
      >
        <Label size={12} weight="600">
          {selected ? `Sem ${selected.id}` : 'Semester'}
        </Label>
        <ChevronDown size={15} color={colors.muted} />
      </Pressable>
      <Modal
        transparent
        visible={visible}
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000088' }}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => setVisible(false)}
            accessibilityLabel="Close semester selection"
          />
          <View
            style={{
              backgroundColor: colors.surface,
              padding: 24,
              paddingBottom: 40,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxHeight: '70%',
            }}
          >
            <View
              style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}
            >
              <Label size={20} weight="700">
                Choose semester
              </Label>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close semester selection"
                hitSlop={12}
                onPress={() => setVisible(false)}
              >
                <X color={colors.text} size={22} />
              </Pressable>
            </View>
            <ScrollView>
              {semesters.map((semester) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: semester.id === selected?.id }}
                  key={semester.id}
                  onPress={() => {
                    onSelect(semester.id);
                    setVisible(false);
                  }}
                  style={{ paddingVertical: 15, borderTopWidth: 1, borderColor: colors.border }}
                >
                  <Label
                    weight="600"
                    color={semester.id === selected?.id ? colors.accent : colors.text}
                  >
                    {semester.name}
                  </Label>
                  <Label muted size={12}>
                    {[semester.courseName, semester.batchName].filter(Boolean).join(' · ')}
                  </Label>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

export function AttendanceSummary({
  data,
  target = 75,
  unknown = 0,
}: {
  data: AttendanceTotals;
  target?: number;
  unknown?: number;
}) {
  const { colors } = useAppTheme();
  const advice = calculateAttendance(data.present, data.total, target);
  return (
    <Card style={{ gap: 17 }}>
      <Label muted size={10} weight="700" style={{ letterSpacing: 1.5 }}>
        YOUR ATTENDANCE · {target}% TARGET
      </Label>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 }}>
        <AttendanceRing percentage={data.percentage} target={target} />
        <View style={{ flex: 1, gap: 10 }}>
          {[
            { label: 'Present', value: data.present, color: colors.accent },
            { label: 'Absent', value: data.absent, color: colors.danger },
            { label: 'Total classes', value: data.total, color: colors.text },
          ].map((stat) => (
            <View
              key={stat.label}
              style={{ flexDirection: 'row', justifyContent: 'space-between' }}
            >
              <Label muted size={12}>
                {stat.label}
              </Label>
              <Label size={16} weight="700" color={stat.color}>
                {stat.value}
              </Label>
            </View>
          ))}
        </View>
      </View>
      <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 14 }}>
        <Label
          color={
            data.percentage === null
              ? colors.muted
              : data.percentage >= target
                ? colors.accent
                : colors.warning
          }
          size={13}
          weight="600"
        >
          {unknown > 0
            ? 'Some attendance statuses are unknown. Check ERP before planning absences.'
            : data.percentage === null
              ? 'Your first class starts the picture.'
              : data.percentage >= target
                ? `${advice.canMiss} ${advice.canMiss === 1 ? 'class' : 'classes'} you can miss and stay at ${target}%`
                : `Attend ${advice.mustAttend} consecutive ${advice.mustAttend === 1 ? 'class' : 'classes'} to reach ${target}%`}
        </Label>
      </View>
    </Card>
  );
}

export const SubjectRow = memo(function SubjectRow({ subject }: { subject: SubjectAttendance }) {
  const { colors } = useAppTheme();
  const good = subject.percentage !== null && subject.percentage >= 75;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${subject.name}, ${subject.percentage === null ? 'no classes' : `${subject.percentage.toFixed(1)} percent attendance`}`}
      onPress={() => router.push({ pathname: '/subject/[id]', params: { id: subject.id } })}
      style={({ pressed }) => ({ marginBottom: 10, opacity: pressed ? 0.7 : 1 })}
    >
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 3 }}>
            <Label size={14} weight="600">
              {subject.name}
            </Label>
            <Label muted size={11}>
              {subject.code ? `${subject.code} · ` : ''}
              {subject.present} of {subject.total} classes attended
            </Label>
          </View>
          <Label size={17} weight="700" color={good ? colors.accent : colors.warning}>
            {subject.percentage === null ? '—' : `${subject.percentage.toFixed(1)}%`}
          </Label>
          <ChevronRight size={16} color={colors.muted} />
        </View>
        <View style={{ height: 3, backgroundColor: colors.raised, marginTop: 12, borderRadius: 2 }}>
          <View
            style={{
              width: `${Math.min(100, subject.percentage ?? 0)}%`,
              height: 3,
              borderRadius: 2,
              backgroundColor: good ? colors.accent : colors.warning,
            }}
          />
        </View>
      </Card>
    </Pressable>
  );
});

export function AttendanceOverview({ dashboard = false }: { dashboard?: boolean }) {
  const { query, semesters, selected, selectSemester } = useAttendance();
  const profile = useProfile();
  const { colors } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);
  const subjects = useMemo(() => query.data?.subjects ?? [], [query.data]);
  async function refresh() {
    setRefreshing(true);
    try {
      await semesters.refetch();
      await Promise.all([
        ...(selected ? [query.refetch()] : []),
        ...(dashboard ? [profile.refetch()] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  }
  const error = query.error ?? semesters.error;
  return (
    <Screen scroll={false}>
      <FlashList
        data={subjects}
        keyExtractor={(subject) => subject.id}
        renderItem={({ item }) => <SubjectRow subject={item} />}
        refreshing={refreshing}
        onRefresh={() => {
          void refresh();
        }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListHeaderComponent={
          <View style={{ gap: 20, marginBottom: 14 }}>
            <Header
              title={
                dashboard
                  ? profile.data?.firstName
                    ? `Hi, ${profile.data.firstName}`
                    : 'Your overview'
                  : 'Attendance'
              }
              subtitle={dashboard ? 'UpMark · make every class count' : 'Subject by subject'}
              action={
                dashboard ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Customize appearance"
                    hitSlop={12}
                    onPress={() => router.push('/customize')}
                  >
                    <Palette size={22} color={colors.text} />
                  </Pressable>
                ) : undefined
              }
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Label size={13} weight="600">
                  {selected?.courseName || 'Academic attendance'}
                </Label>
                <Label muted size={11}>
                  {selected?.batchName || 'Your ERP attendance records'}
                </Label>
              </View>
              <SemesterPicker
                selected={selected}
                semesters={semesters.data ?? []}
                onSelect={selectSemester}
              />
            </View>
            <SyncStatus
              updatedAt={query.dataUpdatedAt}
              fetching={query.isFetching || semesters.isFetching}
              error={error}
              retry={() => {
                void refresh();
              }}
            />
            {query.data ? (
              <AttendanceSummary data={query.data} />
            ) : (
              <EmptyState
                title={
                  semesters.data?.length === 0
                    ? 'No semesters found'
                    : query.isPending && !error
                      ? 'Loading attendance'
                      : 'Attendance unavailable'
                }
                detail={
                  error?.message ??
                  (semesters.data?.length === 0
                    ? 'ERP has not returned any semesters for this account. Pull down to check again.'
                    : 'Getting your semesters and class records from ERP.')
                }
                loading={query.isPending && !error && semesters.data?.length !== 0}
                retry={
                  error
                    ? () => {
                        void refresh();
                      }
                    : undefined
                }
              />
            )}
            {dashboard && query.data && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Button
                    title="Calendar"
                    variant="secondary"
                    onPress={() => router.push('/(tabs)/calendar')}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    title="Calculator"
                    variant="secondary"
                    onPress={() => router.push('/calculator')}
                  />
                </View>
              </View>
            )}
            {query.data && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Label size={18} weight="700">
                  Your subjects
                </Label>
                <Label size={12} muted>
                  {subjects.length} subjects
                </Label>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          query.data ? (
            <EmptyState
              title="No classes recorded"
              detail="This semester has no subject attendance yet. Pull down to check again."
            />
          ) : null
        }
      />
    </Screen>
  );
}
