import MockAdapter from 'axios-mock-adapter';
import type { AuthDependencies } from '../core';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'device-only',
}));
jest.mock('@/services/query', () => ({
  queryClient: { cancelQueries: jest.fn(async () => undefined), clear: jest.fn() },
  clearPersistedQueries: jest.fn(),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: { getState: () => ({ setSemester: jest.fn() }) },
}));
jest.mock('@/services/widgets', () => ({ clearWidgets: jest.fn(async () => undefined) }));
jest.mock('../core', () => ({ SessionManager: jest.fn().mockImplementation(() => ({})) }));

function dependencies(): AuthDependencies {
  jest.requireActual('../session');
  const { SessionManager } = jest.requireMock('../core') as { SessionManager: jest.Mock };
  return SessionManager.mock.calls.at(-1)![0] as AuthDependencies;
}

describe('SecureStore and password grant integration', () => {
  test('URL-encodes the actual form and preserves password whitespace/special characters', async () => {
    await jest.isolateModulesAsync(async () => {
      const { default: axios } = jest.requireActual<typeof import('axios')>('axios');
      const deps = dependencies();
      const storage = jest.requireMock('expo-secure-store') as typeof import('expo-secure-store');
      const { useAuthStore } = jest.requireActual<typeof import('@/stores/auth')>('@/stores/auth');
      const mock = new MockAdapter(axios);
      mock.onPost('https://erp.akgec.ac.in/Token').reply(200, {
        access_token: 'token',
        SessionId: 'sid',
        'X-UserId': '42',
        X_Token: 'xt',
        expires_in: 60,
      });
      const password = ' a&+=%?é ';
      const session = await deps.signIn({ username: 'name+student', password });
      await deps.save({ session, credentials: { username: 'name+student', password } });
      deps.changed(session, false);
      const form = new URLSearchParams(mock.history.post[0]?.data as string);
      expect(Object.fromEntries(form)).toEqual({
        grant_type: 'password',
        username: 'name+student',
        password,
      });
      expect(mock.history.post[0]?.headers?.['Content-Type']).toBe(
        'application/x-www-form-urlencoded',
      );
      const calls = jest.mocked(storage.setItemAsync).mock.calls;
      const record = JSON.parse(calls.at(-1)![1]);
      expect(record.credentials).toEqual({ username: 'name+student', password });
      expect(calls.at(-1)?.[2]).toMatchObject({ keychainAccessible: 'device-only' });
      expect(useAuthStore.getState()).toMatchObject({
        status: 'signedIn',
        account: { id: '42', username: 'name+student' },
      });
      expect(JSON.stringify(useAuthStore.getState())).not.toContain(password);
      expect(JSON.stringify(useAuthStore.getState())).not.toContain('accessToken');
      mock.restore();
    });
  });
  test('corrupt persisted auth is deleted and does not sign the account in', async () => {
    await jest.isolateModulesAsync(async () => {
      const storage = jest.requireMock('expo-secure-store') as typeof import('expo-secure-store');
      jest.mocked(storage.getItemAsync).mockResolvedValueOnce('{not json');
      const deps = dependencies();
      expect(await deps.load()).toBeNull();
      expect(storage.deleteItemAsync).toHaveBeenCalledWith('upmark.auth.v1');
    });
  });
  test('a structurally incomplete session never restores authentication', async () => {
    await jest.isolateModulesAsync(async () => {
      const storage = jest.requireMock('expo-secure-store') as typeof import('expo-secure-store');
      jest.mocked(storage.getItemAsync).mockResolvedValueOnce(
        JSON.stringify({
          session: { accessToken: 'partial', expiresAt: 9999999999999 },
          credentials: null,
        }),
      );
      const deps = dependencies();
      expect(await deps.load()).toBeNull();
    });
  });
  test('the signed-out marker prevents restoration even when native deletion fails', async () => {
    await jest.isolateModulesAsync(async () => {
      const deps = dependencies();
      const storage = jest.requireMock('expo-secure-store') as typeof import('expo-secure-store');
      const { preferencesStorage } =
        jest.requireActual<typeof import('@/services/storage')>('@/services/storage');
      const { useAuthStore } = jest.requireActual<typeof import('@/stores/auth')>('@/stores/auth');
      const failure = new Error('Native deletion unavailable');
      jest.mocked(storage.deleteItemAsync).mockRejectedValue(failure);
      deps.invalidateStoredSession?.();
      await expect(deps.save(null)).rejects.toBe(failure);
      expect(preferencesStorage.getBoolean('upmark.signed-out.v1')).toBe(true);
      expect(await deps.load()).toBeNull();
      expect(storage.getItemAsync).not.toHaveBeenCalled();
      expect(useAuthStore.getState().error).toMatch(/cleanup failed/i);
    });
  });
  test('successful session persistence clears the signed-out marker', async () => {
    await jest.isolateModulesAsync(async () => {
      const deps = dependencies();
      const { preferencesStorage } =
        jest.requireActual<typeof import('@/services/storage')>('@/services/storage');
      preferencesStorage.set('upmark.signed-out.v1', true);
      const session = {
        accessToken: 'token',
        sessionId: 'sid',
        userId: '42',
        xToken: 'xt',
        username: 'sample',
        expiresAt: 100000,
      };
      await deps.save({ session, credentials: null });
      expect(preferencesStorage.getBoolean('upmark.signed-out.v1')).not.toBe(true);
    });
  });
  test('an older in-flight session write cannot clear a newly set logout marker', async () => {
    await jest.isolateModulesAsync(async () => {
      const deps = dependencies();
      const storage = jest.requireMock('expo-secure-store') as typeof import('expo-secure-store');
      const { preferencesStorage } =
        jest.requireActual<typeof import('@/services/storage')>('@/services/storage');
      let release!: () => void;
      jest.mocked(storage.setItemAsync).mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          }),
      );
      const session = {
        accessToken: 'old-token',
        sessionId: 'sid',
        userId: '42',
        xToken: 'xt',
        username: 'sample',
        expiresAt: 100000,
      };
      const save = deps.save({ session, credentials: null });
      deps.invalidateStoredSession?.();
      release();
      await save;
      expect(preferencesStorage.getBoolean('upmark.signed-out.v1')).toBe(true);
    });
  });
});
