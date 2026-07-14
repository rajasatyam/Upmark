import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { SessionManager, type StoredAuth } from './core';
import { ERP_ORIGIN } from '@/services/api/config';
import { parseSession } from '@/services/api/parsers';
import { useAuthStore } from '@/stores/auth';
import { preferencesStorage } from '@/services/storage';

const AUTH_KEY = 'upmark.auth.v1';
const SIGNED_OUT_KEY = 'upmark.signed-out.v1';
let logoutGeneration = 0;
function validRecord(value: unknown): value is StoredAuth {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<StoredAuth>;
  const session = record.session;
  if (!session || !Number.isFinite(session.expiresAt) || session.expiresAt < 0) return false;
  if (
    ![
      session.accessToken,
      session.sessionId,
      session.userId,
      session.xToken,
      session.username,
    ].every((field) => typeof field === 'string' && Boolean(field.trim()))
  )
    return false;
  return (
    record.credentials === null ||
    Boolean(
      record.credentials &&
      typeof record.credentials.username === 'string' &&
      record.credentials.username === session.username &&
      typeof record.credentials.password === 'string' &&
      record.credentials.password,
    )
  );
}
export const authService = new SessionManager({
  async load() {
    if (preferencesStorage.getBoolean(SIGNED_OUT_KEY)) {
      await SecureStore.deleteItemAsync(AUTH_KEY).catch(() => undefined);
      return null;
    }
    const stored = await SecureStore.getItemAsync(AUTH_KEY);
    if (!stored) return null;
    try {
      const parsed: unknown = JSON.parse(stored);
      if (validRecord(parsed)) return parsed;
    } catch {
      /* Corrupt/old records must never authorize requests. */
    }
    await SecureStore.deleteItemAsync(AUTH_KEY);
    return null;
  },
  async save(record) {
    if (record) {
      const generation = logoutGeneration;
      await SecureStore.setItemAsync(AUTH_KEY, JSON.stringify(record), {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
      if (generation === logoutGeneration) preferencesStorage.remove(SIGNED_OUT_KEY);
    } else {
      logoutGeneration += 1;
      preferencesStorage.set(SIGNED_OUT_KEY, true);
      try {
        await SecureStore.deleteItemAsync(AUTH_KEY);
      } catch (error) {
        useAuthStore.setState({
          error: 'You are signed out, but secure credential cleanup failed. Retry cleanup.',
        });
        throw error;
      }
    }
  },
  invalidateStoredSession() {
    logoutGeneration += 1;
    preferencesStorage.set(SIGNED_OUT_KEY, true);
  },
  async signIn(credentials) {
    const body = new URLSearchParams({
      grant_type: 'password',
      username: credentials.username,
      password: credentials.password,
    }).toString();
    const response = await axios.post(`${ERP_ORIGIN}/Token`, body, {
      timeout: 8_000,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    return parseSession(response.data, credentials.username);
  },
  changed(session, renewalRequired) {
    useAuthStore.setState({
      status: session ? 'signedIn' : 'signedOut',
      account: session ? { id: session.userId, username: session.username } : null,
      renewalRequired,
      error: null,
    });
  },
  async resetLocal() {
    const { queryClient, clearPersistedQueries } = await import('@/services/query');
    await queryClient.cancelQueries();
    queryClient.clear();
    clearPersistedQueries();
    const { usePreferences } = await import('@/stores/preferences');
    usePreferences.getState().setSemester(null);
    const { clearWidgets } = await import('@/services/widgets');
    await clearWidgets();
  },
});
