import { useAttendance } from '@/hooks/queries';
import { Calculator } from '@/components/attendance/Calculator';
import { EmptyState, Screen, SyncStatus } from '@/components/ui';
export default function CalculatorScreen() {
  const { query, selected, semesters } = useAttendance();
  return (
    <Screen title="Attendance calculator" subtitle="Make a plan" back>
      <SyncStatus updatedAt={query.dataUpdatedAt} fetching={query.isFetching} error={query.error} />
      {query.data ? (
        <Calculator present={query.data.present} total={query.data.total} />
      ) : (
        <EmptyState
          title="Attendance needed"
          detail="Synchronize attendance to calculate your next classes."
          loading={query.isFetching}
          retry={() => {
            void (selected ? query.refetch() : semesters.refetch());
          }}
        />
      )}
    </Screen>
  );
}
