import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from '../auth/AuthContext';
import { useAuth } from '../auth/auth-context';
import { formatVndBalance } from './formatVnd';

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

function createRefreshSessionResponse(): Response {
  return createJsonResponse({
    token: 'wallet-jwt-token',
    username: 'alice',
    email: 'alice@example.com',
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

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockReturnValueOnce(pendingFetch);

    renderWalletRoute(['/wallet']);

    expect(await screen.findByText('Đang tải thông tin ví...')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(within(nav).getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Ví của tôi' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Chuyển tiền' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    const [requestUrl, requestInit] = fetchSpy.mock.calls[1] as [string, RequestInit];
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
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(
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

    expect(await screen.findByRole('heading', { name: /1\.500\.000\s*₫/ })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /9\.007\.199\.254\.740\.993\s*₫/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('Đang bị khóa')).toBeInTheDocument();
    expect(screen.getByText('550e8400-e29b-41d4-a716-446655440000')).toBeInTheDocument();
    expect(screen.getByText('660e8400-e29b-41d4-a716-446655440111')).toBeInTheDocument();
  });

  it('renders empty state when backend returns an empty wallet list', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(createJsonResponse([]));

    renderWalletRoute(['/wallet']);

    expect(await screen.findByText('Bạn chưa có ví nào trong hệ thống.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });

  it('renders Vietnamese error message mapped from code and allows retrying on error', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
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

  it('tops up wallet with digits-only amount, live VND preview, reference, new balance, and query invalidation', async () => {
    const user = userEvent.setup();
    vi.spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('11111111-1111-4111-8111-111111111111')
      .mockReturnValueOnce('22222222-2222-4222-8222-222222222222');

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            balance: '250000',
            currency: 'VND',
            status: 'ACTIVE',
          },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          transactionId: '990e8400-e29b-41d4-a716-446655440999',
          reference: 'TXTOPUP001',
          status: 'COMPLETED',
          amount: '150000',
          balanceAfter: '400000',
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            balance: '400000',
            currency: 'VND',
            status: 'ACTIVE',
          },
        ]),
      );

    renderWalletRoute(['/wallet']);

    const amountInput = await screen.findByLabelText('Số tiền nạp (VND)');
    await user.type(amountInput, '150,000abc');

    expect(amountInput).toHaveValue('150000');
    expect(screen.getByTestId('topup-amount-preview')).toHaveTextContent(/150\.000\s*₫/);

    await user.click(screen.getByRole('button', { name: 'Nạp tiền' }));

    expect(await screen.findByText('Nạp tiền thành công!')).toBeInTheDocument();
    expect(screen.getByText('TXTOPUP001')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /400\.000\s*₫/ })).toBeInTheDocument();
    expect(amountInput).toHaveValue('');

    expect(fetchSpy).toHaveBeenCalledTimes(4);
    const [topUpUrl, topUpInit] = fetchSpy.mock.calls[2] as [string, RequestInit];
    expect(topUpUrl).toBe(
      'http://localhost:8080/api/wallets/550e8400-e29b-41d4-a716-446655440000/top-ups',
    );
    expect(topUpInit.method).toBe('POST');
    expect(topUpInit.body).toBe(JSON.stringify({ amount: '150000' }));
    expect((topUpInit.headers as Record<string, string>)['Idempotency-Key']).toBe(
      '11111111-1111-4111-8111-111111111111',
    );
  });

  it('blocks double-submit while top-up is pending and reuses same Idempotency-Key on retry', async () => {
    const user = userEvent.setup();
    vi.spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('aaaa1111-1111-4111-8111-111111111111')
      .mockReturnValueOnce('bbbb2222-2222-4222-8222-222222222222');

    let resolveFirstAttempt!: (response: Response) => void;
    const pendingTopUp = new Promise<Response>((resolve) => {
      resolveFirstAttempt = resolve;
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            balance: '250000',
            currency: 'VND',
            status: 'ACTIVE',
          },
        ]),
      )
      .mockReturnValueOnce(pendingTopUp)
      .mockResolvedValueOnce(
        createJsonResponse({
          transactionId: '990e8400-e29b-41d4-a716-446655440999',
          reference: 'TXTOPUPRETRY',
          status: 'COMPLETED',
          amount: '100000',
          balanceAfter: '350000',
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            balance: '350000',
            currency: 'VND',
            status: 'ACTIVE',
          },
        ]),
      );

    renderWalletRoute(['/wallet']);

    await user.type(await screen.findByLabelText('Số tiền nạp (VND)'), '100000');
    await user.click(screen.getByRole('button', { name: 'Nạp tiền' }));

    const pendingBtn = screen.getByRole('button', { name: 'Đang nạp tiền...' });
    expect(pendingBtn).toBeDisabled();
    await user.click(pendingBtn);

    expect(fetchSpy).toHaveBeenCalledTimes(3);

    resolveFirstAttempt(
      createJsonResponse(
        {
          timestamp: '2026-12-08T11:00:00Z',
          status: 500,
          code: 'INTERNAL_ERROR',
          message: 'Transient failure',
          path: '/api/wallets/550e8400-e29b-41d4-a716-446655440000/top-ups',
          requestId: 'req-topup-retry',
        },
        500,
      ),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
    );

    await user.click(screen.getByRole('button', { name: 'Nạp tiền' }));

    expect(await screen.findByText('TXTOPUPRETRY')).toBeInTheDocument();

    const firstTopUpHeaders = (fetchSpy.mock.calls[2] as [string, RequestInit])[1]
      .headers as Record<string, string>;
    const retryTopUpHeaders = (fetchSpy.mock.calls[3] as [string, RequestInit])[1]
      .headers as Record<string, string>;

    expect(firstTopUpHeaders['Idempotency-Key']).toBe('aaaa1111-1111-4111-8111-111111111111');
    expect(retryTopUpHeaders['Idempotency-Key']).toBe('aaaa1111-1111-4111-8111-111111111111');
  });
});
