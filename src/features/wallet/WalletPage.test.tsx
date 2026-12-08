import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { useAuth } from '../auth/auth-context';
import { AppRoutes } from '../../routes/AppRoutes';
import { formatVndBalance } from './formatVnd';
import { useEffect } from 'react';

function AuthenticatedBootstrap() {
  const { setAuthSession, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      setAuthSession({
        token: 'wallet-jwt-token',
        username: 'alice',
        email: 'alice@example.com',
      });
    }
  }, [isAuthenticated, setAuthSession]);

  if (!isAuthenticated) {
    return null;
  }

  return <AppRoutes />;
}

function renderWalletRoute(initialEntries: string[] = ['/wallet']) {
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
          <AuthenticatedBootstrap />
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

describe('formatVndBalance', () => {
  it('formats VND integer strings without losing precision for values above MAX_SAFE_INTEGER', () => {
    expect(formatVndBalance('1500000')).toMatch(/^1\.500\.000\s*₫$/);
    expect(formatVndBalance('0')).toMatch(/^0\s*₫$/);
    expect(formatVndBalance('9007199254740993')).toMatch(/^9\.007\.199\.254\.740\.993\s*₫$/);
  });
});

describe('WalletPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state while fetching wallets and sends Authorization header', async () => {
    let resolveWallets!: (response: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveWallets = resolve;
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingFetch);

    renderWalletRoute(['/wallet']);

    expect(await screen.findByRole('status')).toHaveTextContent('Đang tải thông tin ví...');
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ví của tôi' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(requestUrl).toBe('http://localhost:8080/api/wallets');
    expect((requestInit.headers as Record<string, string>).Authorization).toBe(
      'Bearer wallet-jwt-token',
    );

    resolveWallets(
      createJsonResponse([
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          balance: '1500000',
          currency: 'VND',
          status: 'ACTIVE',
        },
      ]),
    );

    await waitFor(() => {
      expect(screen.getByText(/1\.500\.000\s*₫/)).toBeInTheDocument();
    });
  });

  it('renders formatted VND balances, status badges, and exact large balances on success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      createJsonResponse([
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          balance: '1500000',
          currency: 'VND',
          status: 'ACTIVE',
        },
        {
          id: '660e8400-e29b-41d4-a716-446655440111',
          balance: '9007199254740993',
          currency: 'VND',
          status: 'LOCKED',
        },
      ]),
    );

    renderWalletRoute(['/wallet']);

    expect(await screen.findByText(/1\.500\.000\s*₫/)).toBeInTheDocument();
    expect(screen.getByText(/9\.007\.199\.254\.740\.993\s*₫/)).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('Đang bị khóa')).toBeInTheDocument();
    expect(screen.getByText('550e8400-e29b-41d4-a716-446655440000')).toBeInTheDocument();
    expect(screen.getByText('660e8400-e29b-41d4-a716-446655440111')).toBeInTheDocument();
  });

  it('renders empty state when backend returns an empty wallet list', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(createJsonResponse([]));

    renderWalletRoute(['/wallet']);

    expect(await screen.findByText('Bạn chưa có ví nào trong hệ thống.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });

  it('renders Vietnamese error message mapped from code and allows retrying on error', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            timestamp: '2026-12-08T10:00:00Z',
            status: 500,
            code: 'INTERNAL_ERROR',
            message: 'Raw internal database stack trace',
            path: '/api/wallets',
            requestId: 'req-wallet-500',
          },
          500,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            balance: '250000',
            currency: 'VND',
            status: 'ACTIVE',
          },
        ]),
      );

    renderWalletRoute(['/wallet']);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Hệ thống đang gặp sự cố. Vui lòng thử lại sau.');
    expect(alert).toHaveTextContent('req-wallet-500');
    expect(alert).not.toHaveTextContent('Raw internal database stack trace');

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText(/250\.000\s*₫/)).toBeInTheDocument();
  });
});
