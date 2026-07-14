import { SessionManager, type AuthDependencies, type StoredAuth } from '../core';
import type { Session } from '@/types/domain';

export const NOW = 100_000;
export const sampleSession = (override: Partial<Session> = {}): Session => ({
  accessToken: 'old-token',
  sessionId: 'session-id',
  userId: '42',
  xToken: 'x-token',
  expiresAt: NOW + 120_000,
  username: 'ADMISSIONxyz',
  ...override,
});
export const storedAuth = (override: Partial<Session> = {}): StoredAuth => ({
  session: sampleSession(override),
  credentials: { username: 'ADMISSIONxyz', password: 'synthetic test password' },
});
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
export function harness(initial: StoredAuth | null = storedAuth()) {
  let disk = initial;
  const deps = {
    load: jest.fn(async () => disk),
    save: jest.fn(async (value: StoredAuth | null) => {
      disk = value;
    }),
    signIn: jest.fn(async () => sampleSession({ accessToken: 'new-token' })),
    changed: jest.fn(),
    resetLocal: jest.fn(async () => undefined),
    now: () => NOW,
  } satisfies AuthDependencies;
  return { manager: new SessionManager(deps), deps, disk: () => disk };
}
export async function flushMicrotasks() {
  for (let count = 0; count < 12; count++) await Promise.resolve();
}
