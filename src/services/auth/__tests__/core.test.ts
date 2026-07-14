import { SessionRequiredError } from '@/services/api/errors';
import { deferred, flushMicrotasks, harness, NOW, sampleSession, storedAuth } from './support';
import type { Session } from '@/types/domain';
import type { StoredAuth } from '../core';

describe('centralized session manager', () => {
  test('restores once without sending a password when the token remains valid', async () => {
    const { manager, deps } = harness();
    await Promise.all([manager.initialize(), manager.initialize()]);
    expect(await manager.getAuthorizedSession()).toEqual(sampleSession());
    expect(deps.load).toHaveBeenCalledTimes(1);
    expect(deps.signIn).not.toHaveBeenCalled();
    expect(deps.changed).toHaveBeenLastCalledWith(sampleSession(), false);
  });
  test('retains a restored expired account for offline cached reads', async () => {
    const { manager, deps } = harness(storedAuth({ expiresAt: NOW - 1 }));
    await manager.initialize();
    expect(manager.getSession()?.userId).toBe('42');
    expect(deps.changed).toHaveBeenLastCalledWith(expect.objectContaining({ userId: '42' }), true);
    expect(deps.signIn).not.toHaveBeenCalled();
  });
  test('shares one real password re-login across simultaneous expired requests', async () => {
    const { manager, deps } = harness(storedAuth({ expiresAt: NOW - 1 }));
    const response = deferred<Session>();
    deps.signIn.mockImplementation(() => response.promise);
    const requests = Array.from({ length: 10 }, () => manager.getAuthorizedSession());
    await flushMicrotasks();
    expect(deps.signIn).toHaveBeenCalledTimes(1);
    expect(deps.signIn).toHaveBeenCalledWith(storedAuth().credentials);
    response.resolve(sampleSession({ accessToken: 'renewed-token' }));
    expect(
      (await Promise.all(requests)).every((value) => value.accessToken === 'renewed-token'),
    ).toBe(true);
    expect(deps.save).toHaveBeenCalledTimes(1);
  });
  test('late 401 for an already replaced token does not repeat the grant', async () => {
    const { manager, deps } = harness();
    await manager.getAuthorizedSession(true, 'old-token');
    await manager.getAuthorizedSession(true, 'old-token');
    expect(deps.signIn).toHaveBeenCalledTimes(1);
  });
  test('requires interactive sign-in when password remembering was declined', async () => {
    const record = { ...storedAuth({ expiresAt: 0 }), credentials: null };
    const { manager, deps } = harness(record);
    await expect(manager.getAuthorizedSession()).rejects.toBeInstanceOf(SessionRequiredError);
    expect(deps.signIn).not.toHaveBeenCalled();
  });
  test('discards rejected saved credentials and does not retry a rejected password', async () => {
    const { manager, deps, disk } = harness(storedAuth({ expiresAt: 0 }));
    const rejected = Object.assign(new Error('Rejected'), {
      isAxiosError: true,
      response: { status: 400 },
    });
    deps.signIn.mockRejectedValue(rejected);
    await expect(manager.getAuthorizedSession()).rejects.toBe(rejected);
    expect(disk()?.credentials).toBeNull();
    await expect(manager.getAuthorizedSession()).rejects.toBeInstanceOf(SessionRequiredError);
    expect(deps.signIn).toHaveBeenCalledTimes(1);
  });
  test('network renewal failure keeps the stored account and remembered credentials', async () => {
    const { manager, deps, disk } = harness(storedAuth({ expiresAt: 0 }));
    const offline = Object.assign(new Error('Offline'), { isAxiosError: true });
    deps.signIn.mockRejectedValue(offline);
    await expect(manager.getAuthorizedSession()).rejects.toBe(offline);
    expect(manager.getSession()?.userId).toBe('42');
    expect(disk()?.credentials).toEqual(storedAuth().credentials);
    expect(deps.changed).toHaveBeenLastCalledWith(expect.objectContaining({ userId: '42' }), true);
  });
  test('a rejected forced renewal invalidates a token before its nominal expiry', async () => {
    const { manager, deps, disk } = harness();
    const rejected = Object.assign(new Error('Rejected'), {
      isAxiosError: true,
      response: { status: 401 },
    });
    deps.signIn.mockRejectedValue(rejected);
    await expect(manager.getAuthorizedSession(true, 'old-token')).rejects.toBe(rejected);
    expect(disk()?.session.expiresAt).toBe(0);
    await expect(manager.getAuthorizedSession()).rejects.toBeInstanceOf(SessionRequiredError);
    expect(deps.signIn).toHaveBeenCalledTimes(1);
  });
  test('never saves credentials from a failed explicit login', async () => {
    const { manager, deps, disk } = harness(null);
    deps.signIn.mockRejectedValue(new Error('Invalid login'));
    await expect(manager.login('  sample  ', ' password with spaces ', true)).rejects.toThrow(
      'Invalid login',
    );
    expect(deps.signIn).toHaveBeenCalledWith({
      username: 'sample',
      password: ' password with spaces ',
    });
    expect(deps.save).not.toHaveBeenCalled();
    expect(disk()).toBeNull();
  });
  test('persists successful credentials only when explicitly remembered', async () => {
    const { manager, disk } = harness(null);
    await manager.initialize();
    await manager.login('sample', 'password', false);
    expect(disk()?.credentials).toBeNull();
  });
  test('late successful re-login cannot undo logout', async () => {
    const { manager, deps, disk } = harness(storedAuth({ expiresAt: 0 }));
    const response = deferred<Session>();
    deps.signIn.mockImplementation(() => response.promise);
    const request = manager.getAuthorizedSession();
    const outcome = request.catch((error: unknown) => error);
    await flushMicrotasks();
    await manager.logout();
    response.resolve(sampleSession({ accessToken: 'late-token' }));
    expect(await outcome).toBeInstanceOf(SessionRequiredError);
    expect(manager.getSession()).toBeNull();
    expect(disk()).toBeNull();
    expect(deps.changed).toHaveBeenLastCalledWith(null, false);
  });
  test('an already-started persistence write is followed by the logout deletion', async () => {
    const { manager, deps } = harness(null);
    await manager.initialize();
    const write = deferred<void>();
    const writes: (StoredAuth | null)[] = [];
    deps.save.mockImplementation(async (value) => {
      if (value) await write.promise;
      writes.push(value);
    });
    const login = manager.login('sample', 'password', true).catch((error: unknown) => error);
    await flushMicrotasks();
    expect(deps.save).toHaveBeenCalledTimes(1);
    const logout = manager.logout();
    write.resolve();
    await logout;
    expect(await login).toBeInstanceOf(SessionRequiredError);
    expect(writes.at(-1)).toBeNull();
    expect(manager.getSession()).toBeNull();
    expect(deps.changed).toHaveBeenLastCalledWith(null, false);
  });
  test('rejected renewal persistence cannot publish the old account after logout', async () => {
    const { manager, deps } = harness(storedAuth({ expiresAt: 0 }));
    const write = deferred<void>();
    deps.signIn.mockRejectedValue(
      Object.assign(new Error('Rejected'), { isAxiosError: true, response: { status: 401 } }),
    );
    deps.save.mockImplementation(async (value) => {
      if (value) await write.promise;
    });
    const renewal = manager.getAuthorizedSession().catch((error: unknown) => error);
    await flushMicrotasks();
    expect(deps.save).toHaveBeenCalledTimes(1);
    const logout = manager.logout();
    write.resolve();
    await Promise.all([renewal, logout]);
    expect(manager.getSession()).toBeNull();
    expect(deps.changed).toHaveBeenLastCalledWith(null, false);
  });
  test('unauthorized marker cannot publish a logged-out session after persistence', async () => {
    const { manager, deps } = harness();
    await manager.initialize();
    const write = deferred<void>();
    deps.save.mockImplementation(async (value) => {
      if (value) await write.promise;
    });
    const mark = manager.markUnauthorized();
    await flushMicrotasks();
    const logout = manager.logout();
    write.resolve();
    await Promise.all([mark, logout]);
    expect(deps.changed).toHaveBeenLastCalledWith(null, false);
  });
  test('a server-side account change during automatic renewal requires explicit sign-in', async () => {
    const { manager, deps } = harness(storedAuth({ expiresAt: 0 }));
    deps.signIn.mockResolvedValue(sampleSession({ userId: 'other-account' }));
    await expect(manager.getAuthorizedSession()).rejects.toBeInstanceOf(SessionRequiredError);
    expect(manager.getSession()?.userId).toBe('42');
    expect(deps.save).not.toHaveBeenCalled();
  });
});
