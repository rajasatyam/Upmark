import { QueryClient, dehydrate, hydrate } from '@tanstack/react-query';
import {
  clearPersistedQueries,
  createQueryPersister,
  queryKeys,
  serializeQueryCache,
  shouldPersistQuery,
} from '../index';

jest.mock('@/services/storage', () => {
  const values = new Map<string, string>();
  return {
    getPrivateStorage: () => ({
      getString: (key: string) => values.get(key),
      set: (key: string, value: string) => values.set(key, value),
      remove: (key: string) => values.delete(key),
      clearAll: () => values.clear(),
    }),
  };
});

describe('offline attendance cache', () => {
  const clients: QueryClient[] = [];
  function client() {
    const result = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    clients.push(result);
    return result;
  }
  afterEach(() => {
    clients.splice(0).forEach((value) => value.clear());
    jest.useRealTimers();
  });

  test('retains the last successful data and timestamp after a failed refresh and restart', async () => {
    const source = client();
    const key = queryKeys.attendance('42', 102);
    const updatedAt = 10_000;
    const data = { present: 3, total: 4, absent: 1, percentage: 75 };
    source.setQueryData(key, data, { updatedAt });
    await expect(
      source.fetchQuery({
        queryKey: key,
        queryFn: async () => {
          throw new Error('Offline');
        },
      }),
    ).rejects.toThrow('Offline');
    expect(source.getQueryState(key)?.status).toBe('error');
    const clientState = dehydrate(source, {
      shouldDehydrateQuery: (query) => shouldPersistQuery(query, '42'),
    });
    const serialized = serializeQueryCache({ timestamp: 20_000, buster: 'v1', clientState });
    const restarted = client();
    hydrate(restarted, JSON.parse(serialized).clientState);
    expect(restarted.getQueryData(key)).toEqual(data);
    expect(restarted.getQueryState(key)).toMatchObject({
      status: 'success',
      dataUpdatedAt: updatedAt,
      fetchStatus: 'idle',
      error: null,
    });
  });

  test('excludes another account and failed queries without data', async () => {
    const source = client();
    source.setQueryData(queryKeys.profile('42'), { firstName: 'Sample' });
    source.setQueryData(queryKeys.profile('other'), { firstName: 'Different account' });
    source.setQueryData(['unrelated', '42'], { neverPersist: true });
    await source
      .fetchQuery({
        queryKey: queryKeys.attendance('42', 102),
        queryFn: async () => {
          throw new Error('Offline');
        },
      })
      .catch(() => undefined);
    const value = dehydrate(source, {
      shouldDehydrateQuery: (query) => shouldPersistQuery(query, '42'),
    });
    expect(value.queries.map((query) => query.queryKey)).toEqual([queryKeys.profile('42')]);
  });

  test('strips sensitive Axios failure objects from the retained cached state', async () => {
    const source = client();
    const key = queryKeys.attendance('42', 102);
    source.setQueryData(key, { present: 3, total: 4 });
    const failure = Object.assign(new Error('Unauthorized'), {
      config: {
        headers: { Authorization: 'Bearer do-not-persist-token', x_token: 'private-header' },
      },
    });
    await source
      .fetchQuery({
        queryKey: key,
        queryFn: async () => {
          throw failure;
        },
      })
      .catch(() => undefined);
    const clientState = dehydrate(source, {
      shouldDehydrateQuery: (query) => shouldPersistQuery(query, '42'),
    });
    const serialized = serializeQueryCache({ timestamp: 20_000, buster: 'v1', clientState });
    expect(serialized).not.toContain('do-not-persist-token');
    expect(serialized).not.toContain('Authorization');
    expect(serialized).not.toContain('private-header');
    expect(JSON.parse(serialized).clientState.queries[0].state).toMatchObject({
      error: null,
      fetchFailureReason: null,
      fetchFailureCount: 0,
    });
  });

  test('persisters keep account snapshots separate and delete only the requested account', async () => {
    jest.useFakeTimers();
    const a = createQueryPersister('cache-account-a');
    const b = createQueryPersister('cache-account-b');
    const snapshotA = { timestamp: 1, buster: 'v1', clientState: { queries: [], mutations: [] } };
    const snapshotB = { ...snapshotA, timestamp: 2 };
    await a.persistClient(snapshotA);
    await b.persistClient(snapshotB);
    await jest.advanceTimersByTimeAsync(1);
    expect(await a.restoreClient()).toMatchObject({ timestamp: 1 });
    expect(await b.restoreClient()).toMatchObject({ timestamp: 2 });
    await a.removeClient();
    expect(await a.restoreClient()).toBeUndefined();
    expect(await b.restoreClient()).toMatchObject({ timestamp: 2 });
  });
  test('a scheduled persistence write cannot recreate account data after logout purge', async () => {
    jest.useFakeTimers();
    const persister = createQueryPersister('logout-race');
    await persister.persistClient({
      timestamp: 1,
      buster: 'v1',
      clientState: { queries: [], mutations: [] },
    });
    clearPersistedQueries();
    await jest.advanceTimersByTimeAsync(1);
    expect(await persister.restoreClient()).toBeUndefined();
  });
});
