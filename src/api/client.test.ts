import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from './client';

const HOST_WAKE_UP_MS = 100_000;
const PROXY_LIMIT_MS = 120_000;

describe('apiRequest', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('waits for a sleeping host, then times out before the proxy does', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
          }),
      ),
    );
    const onError = vi.fn();
    void apiRequest('/api/wallets/me').catch(onError);

    await vi.advanceTimersByTimeAsync(HOST_WAKE_UP_MS);
    expect(onError).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(PROXY_LIMIT_MS - HOST_WAKE_UP_MS);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'TIMEOUT_ERROR' }));
  });

  it('calls its own origin when the base URL is "/", as deployed behind the proxy', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '/');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/api/auth/logout', { method: 'POST' });

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/logout', expect.anything());
  });
});
