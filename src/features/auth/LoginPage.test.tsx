import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from './AuthContext';
import { getAccessToken } from './tokenStore';

function renderApp(initialEntries: string[] = ['/login']) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

function createRefreshFailureResponse(): Response {
  return createJsonResponse(
    {
      timestamp: '2026-12-08T09:00:00Z',
      status: 401,
      code: 'UNAUTHENTICATED',
      message: 'No refresh session',
      path: '/api/auth/refresh',
      requestId: 'req-refresh-anonymous',
    },
    401,
  );
}

// Answers the requests that the layout and the dashboard send after a login.
function mockLoginFetch(respondToLogin: () => Promise<Response>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { pathname } = new URL(String(input));
    switch (`${init?.method ?? 'GET'} ${pathname}`) {
      case 'POST /api/auth/refresh':
        return createRefreshFailureResponse();
      case 'POST /api/auth/login':
        return respondToLogin();
      case 'GET /api/auth/me':
        return createJsonResponse({
          username: 'alice',
          email: 'alice@example.com',
          role: 'USER',
        });
      case 'GET /api/wallets':
        return createJsonResponse([]);
      case 'GET /api/transactions':
        return createJsonResponse({ items: [], page: 0, size: 5, totalItems: 0, totalPages: 0 });
      default:
        throw new Error(`Unexpected request: ${pathname}`);
    }
  });
}

function requestsTo(fetchSpy: ReturnType<typeof mockLoginFetch>, pathname: string) {
  return fetchSpy.mock.calls.filter(([input]) => new URL(String(input)).pathname === pathname) as [
    string,
    RequestInit,
  ][];
}

describe('LoginPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('shows loading state and disables submit while login request is pending', async () => {
    const user = userEvent.setup();
    let resolveLogin!: (response: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveLogin = resolve;
    });

    const fetchSpy = mockLoginFetch(() => pendingFetch);

    renderApp(['/login']);

    await user.type(await screen.findByLabelText('Email'), 'alice@example.com');
    await user.type(await screen.findByLabelText('Mật khẩu'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const loadingButton = screen.getByRole('button', { name: 'Đang đăng nhập...' });
    expect(loadingButton).toBeDisabled();
    expect(screen.getByLabelText('Email')).toBeDisabled();
    expect(screen.getByLabelText('Mật khẩu')).toBeDisabled();

    const loginRequests = requestsTo(fetchSpy, '/api/auth/login');
    expect(loginRequests).toHaveLength(1);
    const [requestUrl, requestInit] = loginRequests[0];
    expect(requestUrl).toBe('http://localhost:8080/api/auth/login');
    expect(requestInit.method).toBe('POST');
    expect(requestInit.credentials).toBe('include');
    expect(requestInit.headers).not.toHaveProperty('Authorization');

    resolveLogin(
      createJsonResponse({
        token: 'jwt-token-123',
        username: 'alice',
        email: 'alice@example.com',
      }),
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Xin chào, alice' })).toBeInTheDocument();
    });
  });

  it('masks a revealed password again while the login request is pending', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockLoginFetch(() => new Promise<Response>(() => {}));

    renderApp(['/login']);

    const passwordInput = await screen.findByLabelText('Mật khẩu');
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(passwordInput, 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(requestsTo(fetchSpy, '/api/auth/login')).toHaveLength(1);
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Hiện mật khẩu' })).toBeDisabled();
  });

  it('shows and hides the password on login and registration without submitting', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockLoginFetch(() => Promise.reject(new Error('Login was submitted')));

    renderApp(['/login']);

    async function expectPasswordToggleWorks() {
      const passwordInput = await screen.findByLabelText('Mật khẩu');
      expect(passwordInput).toHaveAttribute('type', 'password');
      await user.type(passwordInput, 'StrongPass123');

      await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
      expect(passwordInput).toHaveAttribute('type', 'text');
      expect(passwordInput).toHaveValue('StrongPass123');

      await user.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
      expect(passwordInput).toHaveAttribute('type', 'password');
    }

    await expectPasswordToggleWorks();
    await user.click(screen.getByRole('link', { name: 'Đăng ký ngay' }));
    await screen.findByRole('heading', { name: 'Đăng ký tài khoản' });
    await expectPasswordToggleWorks();

    // Only the session refresh at startup was sent.
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('displays mapped Vietnamese error message and never raw backend message on failure', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshFailureResponse())
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            timestamp: '2026-12-08T09:00:00Z',
            status: 401,
            code: 'INVALID_CREDENTIALS',
            message: 'Bad credentials raw backend text',
            path: '/api/auth/login',
            requestId: 'req-401',
          },
          401,
        ),
      );

    renderApp(['/login']);

    await user.type(await screen.findByLabelText('Email'), 'alice@example.com');
    await user.type(await screen.findByLabelText('Mật khẩu'), 'WrongPassword123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị vô hiệu hóa.',
    );
    expect(alert).not.toHaveTextContent('Bad credentials raw backend text');
    expect(getAccessToken()).toBeNull();
  });

  it('validates email and password client-side before sending request', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshFailureResponse());

    renderApp(['/login']);

    await user.type(await screen.findByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(screen.getByText('Email không đúng định dạng.')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập mật khẩu.')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toBe('http://localhost:8080/api/auth/refresh');
  });

  it('logs in successfully, keeps token in memory only, and opens the dashboard', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockLoginFetch(() =>
      Promise.resolve(
        createJsonResponse({
          token: 'jwt-access-token',
          username: 'alice',
          email: 'alice@example.com',
        }),
      ),
    );

    renderApp(['/login']);

    await user.type(await screen.findByLabelText('Email'), 'alice@example.com');
    await user.type(await screen.findByLabelText('Mật khẩu'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Xin chào, alice' })).toBeInTheDocument();
    });

    expect(getAccessToken()).toBe('jwt-access-token');
    expect(localStorage.length).toBe(0);

    const loginRequests = requestsTo(fetchSpy, '/api/auth/login');
    expect(loginRequests).toHaveLength(1);
    const [loginUrl, loginInit] = loginRequests[0];
    expect(loginUrl).toBe('http://localhost:8080/api/auth/login');
    expect(loginInit.credentials).toBe('include');
    const meRequests = requestsTo(fetchSpy, '/api/auth/me');
    expect(meRequests).toHaveLength(1);
    const [meUrl, meInit] = meRequests[0];
    expect(meUrl).toBe('http://localhost:8080/api/auth/me');
    expect((meInit.headers as Record<string, string>).Authorization).toBe(
      'Bearer jwt-access-token',
    );
  });

  it('clears auth and redirects to login on 401 UNAUTHENTICATED from /api/auth/me', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshFailureResponse())
      .mockResolvedValueOnce(
        createJsonResponse({
          token: 'expired-token',
          username: 'alice',
          email: 'alice@example.com',
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            timestamp: '2026-12-08T09:15:00Z',
            status: 401,
            code: 'UNAUTHENTICATED',
            message: 'JWT expired',
            path: '/api/auth/me',
            requestId: 'req-expired',
          },
          401,
        ),
      )
      .mockResolvedValueOnce(createRefreshFailureResponse());

    renderApp(['/login']);

    await user.type(await screen.findByLabelText('Email'), 'alice@example.com');
    await user.type(await screen.findByLabelText('Mật khẩu'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    });

    expect(getAccessToken()).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    );
  });
});
