import MockAdapter from 'axios-mock-adapter';
import { isCancel, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { createErpClient } from '../client';
import { SessionRequiredError } from '../errors';
import { deferred, flushMicrotasks, harness } from '@/services/auth/__tests__/support';

describe('authenticated Axios client', () => {
  test('attaches the complete source-established header contract', async () => {
    const { manager } = harness();
    const client = createErpClient(manager);
    const mock = new MockAdapter(client);
    mock.onGet('/api/SubjectAttendance').reply(200, []);
    await client.get('/api/SubjectAttendance');
    expect(mock.history.get[0]?.headers).toMatchObject({
      Authorization: 'Bearer old-token',
      Accept: 'application/json',
      'x-wb': '1',
      sessionid: 'session-id',
      'x-contextid': '194',
      'x-userid': '42',
      x_token: 'x-token',
      'x-rx': '1',
      'User-Agent': 'ERP/1.0',
    });
    mock.restore();
  });
  test.each(['https://evil.example/api', '//evil.example/api', 'http://erp.akgec.ac.in/api'])(
    'never sends credentials to %s',
    async (url) => {
      const { manager, deps } = harness();
      const client = createErpClient(manager);
      const mock = new MockAdapter(client);
      mock.onAny().reply(200, []);
      await expect(client.get(url)).rejects.toThrow('another origin');
      expect(mock.history.get).toHaveLength(0);
      expect(deps.signIn).not.toHaveBeenCalled();
      mock.restore();
    },
  );
  test('concurrent 401s renew once and retry requests using the new token', async () => {
    const { manager, deps } = harness();
    const client = createErpClient(manager);
    const mock = new MockAdapter(client);
    mock
      .onGet('/api/test')
      .reply((config) => [config.headers?.Authorization === 'Bearer new-token' ? 200 : 401, {}]);
    const values = await Promise.all(Array.from({ length: 8 }, () => client.get('/api/test')));
    expect(values.every((value) => value.status === 200)).toBe(true);
    expect(deps.signIn).toHaveBeenCalledTimes(1);
    expect(mock.history.get).toHaveLength(16);
    mock.restore();
  });
  test('stops after one replay if renewed credentials are still unauthorized', async () => {
    const { manager, deps } = harness();
    const client = createErpClient(manager);
    const mock = new MockAdapter(client);
    mock.onGet('/api/test').reply(401);
    await expect(client.get('/api/test')).rejects.toBeInstanceOf(SessionRequiredError);
    expect(mock.history.get).toHaveLength(2);
    expect(deps.signIn).toHaveBeenCalledTimes(1);
    expect(manager.getSession()?.expiresAt).toBe(0);
    mock.restore();
  });
  test('never renews for a server error', async () => {
    const { manager, deps } = harness();
    const client = createErpClient(manager);
    const mock = new MockAdapter(client);
    mock.onGet('/api/test').reply(503);
    await expect(client.get('/api/test')).rejects.toMatchObject({ response: { status: 503 } });
    expect(deps.signIn).not.toHaveBeenCalled();
    mock.restore();
  });
  test('cancels a response delivered after logout', async () => {
    const { manager } = harness();
    const client = createErpClient(manager);
    const response = deferred<AxiosResponse>();
    let receivedConfig: InternalAxiosRequestConfig | undefined;
    client.defaults.adapter = (config) => {
      receivedConfig = config;
      return response.promise;
    };
    const request = client.get('/api/test').catch((error: unknown) => error);
    await flushMicrotasks();
    expect(receivedConfig).toBeDefined();
    await manager.logout();
    response.resolve({
      config: receivedConfig!,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { private: true },
    });
    expect(isCancel(await request)).toBe(true);
  });
  test('an aborted request never reaches the network', async () => {
    const { manager } = harness();
    const client = createErpClient(manager);
    const mock = new MockAdapter(client);
    mock.onAny().reply(200);
    const controller = new AbortController();
    controller.abort();
    await expect(client.get('/api/test', { signal: controller.signal })).rejects.toMatchObject({
      code: 'ERR_CANCELED',
    });
    expect(mock.history.get).toHaveLength(0);
    mock.restore();
  });
});
