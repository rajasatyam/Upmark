import { useMemo } from 'react';
import { View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Check, HelpCircle, X } from 'lucide-react-native';
import { useTransport } from '@/hooks/queries';
import { Button, Card, EmptyState, Header, Label, Screen, SyncStatus } from '@/components/ui';
import { AttendanceSummary } from '@/components/attendance/AttendanceOverview';
import { useAppTheme } from '@/theme/useAppTheme';

export function TransportScreen({ type }: { type: 7 | 11 }) {
  const query = useTransport(type);
  const { colors } = useAppTheme();
  const records = useMemo(
    () => [...(query.data?.records ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [query.data],
  );
  return (
    <Screen scroll={false}>
      <FlashList
        data={records}
        keyExtractor={(item) => item.id}
        refreshing={query.isFetching && !!query.data}
        onRefresh={() => {
          void query.refetch();
        }}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListHeaderComponent={
          <View style={{ gap: 20, marginBottom: 15 }}>
            <Header
              title={type === 11 ? 'Technical Training' : 'PDP attendance'}
              subtitle={type === 11 ? 'Training attendance' : 'Personal development'}
              back={type === 7}
            />
            <SyncStatus
              updatedAt={query.dataUpdatedAt}
              fetching={query.isFetching}
              error={query.error}
              retry={() => {
                void query.refetch();
              }}
            />
            {query.data ? (
              <>
                <AttendanceSummary
                  data={query.data}
                  target={type === 11 ? 80 : 75}
                  unknown={query.data.unknown}
                />
                {query.data.unknown > 0 && (
                  <Card>
                    <Label color={colors.warning}>
                      {query.data.unknown} records have an unknown status. Check ERP before relying
                      on the attendance estimate.
                    </Label>
                  </Card>
                )}
              </>
            ) : (
              <EmptyState
                title={query.isPending ? 'Loading records' : 'Records unavailable'}
                detail={query.error?.message ?? 'Getting your attendance history from ERP.'}
                loading={query.isPending}
                retry={
                  query.error
                    ? () => {
                        void query.refetch();
                      }
                    : undefined
                }
              />
            )}
            {type === 11 && (
              <Button
                title="View PDP attendance"
                variant="secondary"
                onPress={() => router.push('/pdp')}
              />
            )}
            {query.data && (
              <Label size={18} weight="700">
                Attendance history
              </Label>
            )}
          </View>
        }
        ListEmptyComponent={
          query.data ? (
            <EmptyState
              title="No attendance records"
              detail="ERP has not returned records for this report. Pull down to check again."
            />
          ) : null
        }
        renderItem={({ item }) => (
          <Card style={{ marginBottom: 10, padding: 15 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Label weight="600">
                  {new Date(`${item.date.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Label>
                {item.remarks ? (
                  <Label muted size={12}>
                    {item.remarks}
                  </Label>
                ) : null}
              </View>
              <Label
                size={12}
                color={
                  item.isAbsent === null
                    ? colors.warning
                    : item.isAbsent
                      ? colors.danger
                      : colors.accent
                }
              >
                {item.isAbsent === null ? 'Unknown' : item.isAbsent ? 'Absent' : 'Present'}
              </Label>
              {item.isAbsent === null ? (
                <HelpCircle size={19} color={colors.warning} />
              ) : item.isAbsent ? (
                <X size={19} color={colors.danger} />
              ) : (
                <Check size={19} color={colors.accent} />
              )}
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}
