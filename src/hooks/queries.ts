import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth';
import { usePreferences } from '@/stores/preferences';
import { erp } from '@/services/api/erp';
import { queryKeys } from '@/services/query';
import type { ReportType } from '@/types/domain';

export function useSemesters() {
  const accountId = useAuthStore((state) => state.account?.id);
  return useQuery({
    queryKey: queryKeys.semesters(accountId ?? ''),
    queryFn: ({ signal }) => erp.fetchSemesters(signal),
    enabled: Boolean(accountId),
  });
}
export function useAttendance() {
  const accountId = useAuthStore((state) => state.account?.id);
  const semesters = useSemesters();
  const selectedId = usePreferences((state) => state.selectedSemester);
  const selectSemester = usePreferences((state) => state.setSemester);
  const selected = useMemo(
    () => semesters.data?.find((semester) => semester.id === selectedId) ?? semesters.data?.[0],
    [semesters.data, selectedId],
  );
  const query = useQuery({
    queryKey: queryKeys.attendance(accountId ?? '', selected?.userId ?? 0),
    queryFn: ({ signal }) => erp.fetchAttendance(selected!.userId, signal),
    enabled: Boolean(accountId && selected),
    refetchInterval: 5 * 60 * 1000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    if (
      accountId &&
      query.data &&
      query.dataUpdatedAt &&
      selected?.id === semesters.data?.[0]?.id
    ) {
      void import('@/services/widgets')
        .then(({ syncForeground }) => syncForeground(query.data!, accountId, query.dataUpdatedAt))
        .catch(() => undefined);
    }
  }, [accountId, query.data, query.dataUpdatedAt, selected?.id, semesters.data]);
  return { query, semesters, selected, selectSemester };
}
export function useProfile() {
  const accountId = useAuthStore((state) => state.account?.id);
  return useQuery({
    queryKey: queryKeys.profile(accountId ?? ''),
    queryFn: ({ signal }) => erp.fetchProfile(signal),
    enabled: Boolean(accountId),
    staleTime: 60 * 60 * 1000,
  });
}
export function useTransport(type: ReportType) {
  const accountId = useAuthStore((state) => state.account?.id);
  return useQuery({
    queryKey: queryKeys.transport(accountId ?? '', type),
    queryFn: ({ signal }) => erp.fetchTransport(type, signal),
    enabled: Boolean(accountId),
  });
}
