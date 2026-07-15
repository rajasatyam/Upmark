import { create, isAxiosError, CanceledError, type InternalAxiosRequestConfig } from 'axios';
import type { SessionManager } from '@/services/auth/core';
import { ERP_ORIGIN } from './config';
import { SessionRequiredError, isUnauthorized } from './errors';

interface SessionConfig extends InternalAxiosRequestConfig {
  upmarkEpoch?: number;
  upmarkToken?: string;
  upmarkRetried?: boolean;
}
export function createErpClient(auth: SessionManager) {
  const client = create({
    baseURL: ERP_ORIGIN,
    timeout: 10_000,
    headers: { Accept: 'application/json' },
  });
  client.interceptors.request.use(async (config: SessionConfig) => {
    if (new URL(config.url ?? '', config.baseURL).origin !== ERP_ORIGIN)
      throw new Error('ERP credentials cannot be sent to another origin.');
    if (config.signal?.aborted) throw new CanceledError();
    const session = await auth.getAuthorizedSession();
    if (config.signal?.aborted) throw new CanceledError();
    config.upmarkEpoch = auth.getGeneration();
    config.upmarkToken = session.accessToken;
    for (const [key, value] of Object.entries({
      Authorization: `Bearer ${session.accessToken}`,
      'x-wb': '1',
      sessionid: session.sessionId,
      'x-contextid': '194',
      'x-userid': session.userId,
      x_token: session.xToken,
      'x-rx': '1',
      'User-Agent': 'ERP/1.0',
    }))
      config.headers.set(key, value);
    return config;
  });
  client.interceptors.response.use(
    (response) => {
      if ((response.config as SessionConfig).upmarkEpoch !== auth.getGeneration())
        throw new CanceledError('Session changed');
      return response;
    },
    async (error: unknown) => {
      if (!isAxiosError(error)) throw error;
      const config = error.config as SessionConfig | undefined;
      if (!config || config.upmarkEpoch !== auth.getGeneration())
        throw new CanceledError('Session changed');
      if (!isUnauthorized(error)) throw error;
      if (config.upmarkRetried) {
        await auth.markUnauthorized();
        throw new SessionRequiredError();
      }
      config.upmarkRetried = true;
      await auth.getAuthorizedSession(true, config.upmarkToken);
      return client.request(config);
    },
  );
  return client;
}
