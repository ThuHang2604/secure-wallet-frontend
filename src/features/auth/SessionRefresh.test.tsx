import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../api/client';
import { getErrorMessage } from '../../api/errors';
import type { LoginResponse } from '../../api/types';
import { AuthProvider } from './AuthContext';
import { useAuth } from './auth-context';
import { getAccessToken } from './tokenStore';

function createJsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

function createEmptyResponse(status = 204): Response {
  return new Response(null, { status });
}

function createSession(token: string): LoginResponse {
  return {
    token,
    username: 'alice',
    email: 'alice@example.com',
  };
}

function createUnauthenticatedResponse(path: string): Response {
  return createJsonResponse(
    {
      timestamp: '2026-12-08T09:00:00Z',
      status: 401,
      code: 'UNAUTHENTICATED',
      message: 'Expired token',
      path,
      requestId: 'req-session-refresh',
    },
    401,
  );
}

function ApiRequestProbe({ paths }: { paths: string[] }) {
  const [result, setResult] = useState('idle');

  useEffect(() => {
    let active = true;
    void Promise.all(paths.map((path) => apiRequest(path)))
      .then(() => {
        if (active) {
          setResult('requests succeeded');
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResult(getErrorMessage(error));
        }
      });

    return () => {
      active = false;
    };
  }, [paths]);

  return <p role="status">{result}</p>;
}

function AuthProbeApp({ requestPaths = [] }: { requestPaths?: string[] }) {
  const { session, logout } = useAuth();
  const location = useLocation();

  return (
    <main>
      <p data-testid="current-path">{location.pathname}</p>
      <p data-testid="current-user">{session?.username ?? 'anonymous'}</p>
      {requestPaths.length > 0 ? <ApiRequestProbe paths={requestPaths} /> : null}
      <button type="button" onClick={() => void logout()}>
        Đăng xuất
      </button>
    </main>
  );
}

function renderAuthProbe(requestPaths: string[] = []) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <AuthProbeApp requestPaths={requestPaths} />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('session refresh', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('restores a session on startup and holds the app in a loading state until refresh settles', async () => {
    let resolveRefresh!: (response: Response) => void;
    const pendingRefresh = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingRefresh);

    renderAuthProbe();

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Đang khôi phục phiên đăng nhập...',
    );
    expect(screen.queryByTestId('current-user')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8080/api/auth/refresh');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.headers).not.toHaveProperty('Authorization');

    resolveRefresh(createJsonResponse(createSession('restored-token')));

    expect(await screen.findByTestId('current-user')).toHaveTextContent('alice');
    expect(getAccessToken()).toBe('restored-token');
    expect(localStorage.length).toBe(0);
  });

  it('uses the Web Locks API to guard refresh requests', async () => {
    const originalLocksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
    const requestLock = vi.fn(async (_name: string, callback: () => Promise<boolean>) =>
      callback(),
    );
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: requestLock },
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      createJsonResponse(createSession('locked-refresh-token')),
    );

    try {
      renderAuthProbe();

      expect(await screen.findByTestId('current-user')).toHaveTextContent('alice');
      expect(requestLock).toHaveBeenCalledTimes(1);
      expect(requestLock).toHaveBeenCalledWith('secure-wallet-auth-refresh', expect.any(Function));
    } finally {
      if (originalLocksDescriptor) {
        Object.defineProperty(navigator, 'locks', originalLocksDescriptor);
      } else {
        Reflect.deleteProperty(navigator, 'locks');
      }
    }
  });

  it('shares one refresh between parallel 401 responses and retries both requests with the new token', async () => {
    let refreshCount = 0;
    const requestCounts = new Map<string, number>();
    const authorizationHeaders: Array<string | undefined> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        refreshCount += 1;
        return createJsonResponse(createSession(refreshCount === 1 ? 'before' : 'after'));
      }

      const path = new URL(url).pathname;
      const requestCount = (requestCounts.get(path) ?? 0) + 1;
      requestCounts.set(path, requestCount);
      authorizationHeaders.push((init?.headers as Record<string, string>).Authorization);
      if (requestCount === 1) {
        return createUnauthenticatedResponse(path);
      }
      return createJsonResponse({ ok: true });
    });

    renderAuthProbe(['/api/test/one', '/api/test/two']);

    expect(await screen.findByText('requests succeeded')).toBeInTheDocument();
    expect(refreshCount).toBe(2);
    expect(requestCounts.get('/api/test/one')).toBe(2);
    expect(requestCounts.get('/api/test/two')).toBe(2);
    expect(authorizationHeaders).toEqual([
      'Bearer before',
      'Bearer before',
      'Bearer after',
      'Bearer after',
    ]);

    const ordinaryRequests = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/api/test/'),
    );
    expect(ordinaryRequests.every(([, init]) => init?.credentials === 'omit')).toBe(true);
  });

  it('retries an original request only once when the retry also returns 401', async () => {
    let refreshCount = 0;
    let privateRequestCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        refreshCount += 1;
        return createJsonResponse(createSession(`token-${refreshCount}`));
      }
      privateRequestCount += 1;
      return createUnauthenticatedResponse('/api/private');
    });

    renderAuthProbe(['/api/private']);

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });
    expect(privateRequestCount).toBe(2);
    expect(refreshCount).toBe(2);
    expect(getAccessToken()).toBeNull();
  });

  it('clears the session and redirects to login when refresh fails after a 401', async () => {
    let refreshCount = 0;
    let privateRequestCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        refreshCount += 1;
        return refreshCount === 1
          ? createJsonResponse(createSession('expired-token'))
          : createUnauthenticatedResponse('/api/auth/refresh');
      }
      privateRequestCount += 1;
      return createUnauthenticatedResponse('/api/private');
    });

    renderAuthProbe(['/api/private']);

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    });
    expect(refreshCount).toBe(2);
    expect(privateRequestCount).toBe(1);
    expect(getAccessToken()).toBeNull();
  });

  it('logs out in this tab and clears sessions in other tabs', async () => {
    const user = userEvent.setup();
    expect(typeof BroadcastChannel).toBe('function');
    const observer = new BroadcastChannel('secure-wallet-auth');
    let resolveLogoutMessage!: (message: unknown) => void;
    const logoutMessage = new Promise<unknown>((resolve) => {
      resolveLogoutMessage = resolve;
    });
    observer.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (
        typeof event.data === 'object' &&
        event.data !== null &&
        (event.data as Record<string, unknown>).type === 'logged-out'
      ) {
        resolveLogoutMessage(event.data);
      }
    });
    const session = createSession('first-tab-token');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createJsonResponse(session))
      .mockResolvedValueOnce(createEmptyResponse());

    try {
      const firstTab = renderAuthProbe();
      expect(await within(firstTab.container).findByTestId('current-user')).toHaveTextContent(
        'alice',
      );

      const secondTab = renderAuthProbe();
      expect(await within(secondTab.container).findByTestId('current-user')).toHaveTextContent(
        'anonymous',
      );
      observer.postMessage({ type: 'session-refreshed', response: session });
      await waitFor(() => {
        expect(within(secondTab.container).getByTestId('current-user')).toHaveTextContent('alice');
      });

      await user.click(within(firstTab.container).getByRole('button', { name: 'Đăng xuất' }));

      await waitFor(() => {
        expect(within(firstTab.container).getByTestId('current-path')).toHaveTextContent('/login');
        expect(within(secondTab.container).getByTestId('current-path')).toHaveTextContent('/login');
        expect(within(secondTab.container).getByTestId('current-user')).toHaveTextContent(
          'anonymous',
        );
      });
      await expect(logoutMessage).resolves.toEqual({ type: 'logged-out' });
      expect(getAccessToken()).toBeNull();
      expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([
        'http://localhost:8080/api/auth/refresh',
        'http://localhost:8080/api/auth/logout',
      ]);
      const [url, init] = fetchSpy.mock.calls[1] as [string, RequestInit];
      expect(url).toBe('http://localhost:8080/api/auth/logout');
      expect(init.method).toBe('POST');
      expect(init.credentials).toBe('include');
      expect(init.headers).not.toHaveProperty('Authorization');
    } finally {
      observer.close();
    }
  });

  it('maps RATE_LIMITED with the Retry-After seconds', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createJsonResponse(createSession('rate-limit-token')))
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            timestamp: '2026-12-08T09:00:00Z',
            status: 429,
            code: 'RATE_LIMITED',
            message: 'Raw backend rate limit text',
            path: '/api/test/rate-limit',
            requestId: 'req-rate-limit',
          },
          429,
          { 'Retry-After': '23' },
        ),
      );

    renderAuthProbe(['/api/test/rate-limit']);

    const rateLimitMessage =
      'Bạn đang gửi quá nhiều yêu cầu. Vui lòng thử lại sau. Thời gian chờ: 23 giây.';
    expect(await screen.findByText(rateLimitMessage)).toBeInTheDocument();
    expect(screen.queryByText('Raw backend rate limit text')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
