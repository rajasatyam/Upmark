import { isAxiosError, isCancel } from 'axios';
import { QueryClient, type Query } from '@tanstack/react-query';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { getPrivateStorage } from '@/services/storage';
import { InvalidResponseError, SessionRequiredError } from '@/services/api/errors';

export const queryKeys = {
  semesters: (account: string) => ['erp', account, 'semesters'] as const,
  attendance: (account: string, userId: number) => ['erp', account, 'attendance', userId] as const,
  profile: (account: string) => ['erp', account, 'profile'] as const,
  transport: (account: string, type: number) => ['erp', account, 'transport', type] as const,
};
export const CACHE_AGE = 7 * 24 * 60 * 60 * 1000;
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: CACHE_AGE,
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
      retry: (count, error) => {
        if (
          count >= 2 ||
          error instanceof SessionRequiredError ||
          error instanceof InvalidResponseError ||
          error instanceof RangeError ||
          isCancel(error)
        )
          return false;
        if (isAxiosError(error)) return !error.response || error.response.status >= 500;
        return false;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
  },
});
export function shouldPersistQuery(query: Query, accountId: string) {
  return (
    query.state.data !== undefined && query.queryKey[0] === 'erp' && query.queryKey[1] === accountId
  );
}
export function serializeQueryCache(client: PersistedClient): string {
  return JSON.stringify({
    ...client,
    clientState: {
      ...client.clientState,
      queries: client.clientState.queries.map((query) => ({
        ...query,
        state: {
          ...query.state,
          status: 'success',
          error: null,
          fetchFailureReason: null,
          fetchFailureCount: 0,
          fetchStatus: 'idle',
        },
      })),
    },
  });
}
export function createQueryPersister(accountId: string): Persister {
  const key = `queries:${accountId}`;
  // MMKV writes synchronously: a queued throttled write must never resurrect a cache after logout.
  return {
    persistClient: (client) => {
      getPrivateStorage().set(key, serializeQueryCache(client));
    },
    restoreClient: () => {
      const raw = getPrivateStorage().getString(key);
      if (!raw) return undefined;
      try {
        const client = JSON.parse(raw) as PersistedClient;
        if (
          typeof client.timestamp === 'number' &&
          typeof client.buster === 'string' &&
          Array.isArray(client.clientState?.queries)
        )
          return client;
      } catch {
        /* Discard corrupt cache instead of preventing startup. */
      }
      getPrivateStorage().remove(key);
      return undefined;
    },
    removeClient: () => {
      getPrivateStorage().remove(key);
    },
  };
}
export function clearPersistedQueries() {
  try {
    getPrivateStorage().clearAll();
  } catch {
    /* No cache exists before encrypted storage initialization. */
  }
}
