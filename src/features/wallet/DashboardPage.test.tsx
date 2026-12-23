import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TransactionItem, WalletResponse } from '../../api/types';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from '../auth/AuthContext';
import { clearAccessToken } from '../auth/tokenStore';

const WALLET: WalletResponse = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  balance: '9007199254740993',
  currency: 'VND',
  status: 'ACTIVE',
};

const TRANSFER_OUT: TransactionItem = {
  id: 'tx-out',
  amount: '150000',
  balanceAfter: '400000',
  counterpartyUsername: 'bob',
  createdAt: '2026-12-08T10:00:00Z',
  direction: 'OUT',
  note: '<b>Lunch</b>',
  reference: 'TXOUT',
  status: 'COMPLETED',
  type: 'TRANSFER',
};

const TRANSFER_IN: TransactionItem = {
  ...TRANSFER_OUT,
  id: 'tx-in',
  amount: '320000',
  counterpartyUsername: 'carol',
  direction: 'IN',
  note: null,
  status: 'PENDING',
};

const TOP_UP: TransactionItem = {
  ...TRANSFER_IN,
  id: 'tx-top-up',
  amount: '1000000',
  counterpartyUsername: null,
  status: 'COMPLETED',
  type: 'TOP_UP',
};

const EXACT_BALANCE = /^9\.007\.199\.254\.740\.993\s*₫$/;

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createServerError(): Response {
  return createJsonResponse(
    {
      timestamp: '2026-12-08T10:00:00Z',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Raw backend message',
      path: '/api/wallets',
      requestId: 'req-dashboard-500',
    },
    500,
  );
}

function createTransactionPage(items: TransactionItem[]): Response {
  return createJsonResponse({ items, page: 0, size: 5, totalItems: items.length, totalPages: 1 });
}

function mockDashboardFetch(
  respondWithWallets: () => Response,
  respondWithTransactions: () => Response,
) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const { pathname } = new URL(String(input));
    switch (pathname) {
      case '/api/auth/refresh':
        return createJsonResponse({
          token: 'dashboard-token',
          username: 'alice',
          email: 'alice@example.com',
        });
      case '/api/auth/me':
        return createJsonResponse({
          username: 'alice',
          email: 'alice@example.com',
          role: 'USER',
        });
      case '/api/wallets':
        return respondWithWallets();
      case '/api/transactions':
        return respondWithTransactions();
      default:
        throw new Error(`Unexpected request: ${pathname}`);
    }
  });
}

function renderDashboard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('DashboardPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearAccessToken();
  });

  it('shows the exact balance, the quick actions and the latest transactions', async () => {
    const fetchSpy = mockDashboardFetch(
      () => createJsonResponse([WALLET]),
      () => createTransactionPage([TRANSFER_OUT, TRANSFER_IN, TOP_UP]),
    );

    renderDashboard();

    expect(await screen.findByText(EXACT_BALANCE)).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();

    const actions = within(screen.getByRole('navigation', { name: 'Thao tác nhanh' }));
    expect(actions.getByRole('link', { name: 'Nạp tiền' })).toHaveAttribute('href', '/wallet');
    expect(actions.getByRole('link', { name: 'Chuyển tiền' })).toHaveAttribute('href', '/transfer');
    expect(actions.getByRole('link', { name: 'Lịch sử' })).toHaveAttribute('href', '/history');

    const outgoing = await screen.findByRole('link', { name: /Chuyển đến bob/ });
    expect(outgoing).toHaveAttribute('href', '/history/tx-out');
    expect(outgoing).toHaveTextContent(/−150\.000\s*₫/);
    expect(outgoing).toHaveTextContent('<b>Lunch</b>');
    expect(outgoing).not.toHaveTextContent('Hoàn tất');

    const incoming = screen.getByRole('link', { name: /Nhận từ carol/ });
    expect(incoming).toHaveTextContent(/\+320\.000\s*₫/);
    expect(incoming).toHaveTextContent('Đang xử lý');
    expect(screen.getByRole('link', { name: /Nạp tiền.*\+1\.000\.000/ })).toBeInTheDocument();

    const transactionUrls = fetchSpy.mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.includes('/api/transactions'));
    expect(transactionUrls).toEqual(['http://localhost:8080/api/transactions?page=0&size=5']);
  });

  it('keeps the transactions visible when the balance fails, and retries the balance', async () => {
    const user = userEvent.setup();
    let isWalletDown = true;
    mockDashboardFetch(
      () => (isWalletDown ? createServerError() : createJsonResponse([WALLET])),
      () => createTransactionPage([TOP_UP]),
    );

    renderDashboard();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Hệ thống đang gặp sự cố.');
    expect(alert).not.toHaveTextContent('Raw backend message');
    expect(await screen.findByRole('link', { name: /1\.000\.000/ })).toBeInTheDocument();

    isWalletDown = false;
    await user.click(screen.getByRole('button', { name: 'Tải lại số dư' }));

    expect(await screen.findByText(EXACT_BALANCE)).toBeInTheDocument();
  });

  it('shows a locked wallet and an empty transaction list', async () => {
    mockDashboardFetch(
      () => createJsonResponse([{ ...WALLET, status: 'LOCKED' }]),
      () => createTransactionPage([]),
    );

    renderDashboard();

    expect(await screen.findByText('Đang bị khóa')).toBeInTheDocument();
    expect(await screen.findByText('Chưa có giao dịch nào.')).toBeInTheDocument();
  });
});
