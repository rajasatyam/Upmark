import { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useAttendance } from '@/hooks/queries';
import { Card, EmptyState, Header, Label, Screen, SyncStatus } from '@/components/ui';
import { AttendanceSummary } from '@/components/attendance/AttendanceOverview';
import { Calculator } from '@/components/attendance/Calculator';
import { useAppTheme } from '@/theme/useAppTheme';

export default function SubjectDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { query, selected, semesters } = useAttendance();
  const { colors } = useAppTheme();
  const error = query.error ?? semesters.error;
  const waiting = query.isPending && !error && semesters.data?.length !== 0;
  const subject = query.data?.subjects.find((item) => item.id === id);
  const events = useMemo(
    () => [...(subject?.events ?? [])].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    [subject],
  );
  return (
    <Screen scroll={false}>
      <FlashList
        data={events}
        keyExtractor={(event) => event.id}
        refreshing={query.isFetching && !!query.data}
        onRefresh={() => {
          void (selected ? query.refetch() : semesters.refetch());
        }}
        contentContainerStyle={{ paddingBottom: 35 }}
        ListHeaderComponent={
          <View style={{ gap: 20, marginBottom: 14 }}>
            <Header
              title={subject?.name ?? 'Subject attendance'}
              subtitle={subject?.code ?? 'Subject details'}
              back
            />
            <SyncStatus
              updatedAt={query.dataUpdatedAt}
              fetching={query.isFetching}
              error={query.error}
            />
            {subject ? (
              <>
                <AttendanceSummary data={subject} />
                <Calculator present={subject.present} total={subject.total} />
                <Label size={18} weight="700">
                  Class history
                </Label>
              </>
            ) : (
              <EmptyState
                title={waiting ? 'Loading subject' : 'Subject not available'}
                detail={
                  error?.message ??
                  'This subject is not in the selected semester. Go back to choose another subject.'
                }
                loading={waiting}
                retry={
                  query.error
                    ? () => {
                        void (selected ? query.refetch() : semesters.refetch());
                      }
                    : undefined
                }
              />
            )}
          </View>
        }
        ListEmptyComponent={
          subject ? (
            <EmptyState
              title="No class history"
              detail="There are no recorded classes for this subject yet."
            />
          ) : null
        }
        renderItem={({ item }) => (
          <Card style={{ padding: 15, marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Label size={13} weight="600">
                  {item.date
                    ? new Date(`${item.date.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Date not supplied by ERP'}
                </Label>
                {item.extra && (
                  <Label muted size={11}>
                    Extra lecture
                  </Label>
                )}
              </View>
              <Label size={12} weight="600" color={item.isAbsent ? colors.danger : colors.accent}>
                {item.isAbsent ? 'Absent' : 'Present'}
              </Label>
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}
