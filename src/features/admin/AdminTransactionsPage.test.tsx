import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminTransactionItem } from '../../api/types';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from '../auth/AuthContext';
import { clearAccessToken } from '../auth/tokenStore';

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

const TRANSFER: AdminTransactionItem = {
  amount: '150000',
  createdAt: '2026-12-08T10:00:00Z',
  id: '550e8400-e29b-41d4-a716-446655440000',
  recipientId: 24,
  recipientUsername: 'bob',
  reference: 'TX9F2C41D07A6B3E58',
  senderId: 12,
  senderUsername: 'alice',
  status: 'COMPLETED',
  type: 'TRANSFER',
};

const TOP_UP: AdminTransactionItem = {
  ...TRANSFER,
  amount: '200000',
  id: '660e8400-e29b-41d4-a716-446655440111',
  recipientId: 12,
  recipientUsername: 'alice',
  reference: 'TXTOPUP000000001',
  senderId: null,
  senderUsername: null,
  type: 'TOP_UP',
};

function createTransactionPage(
  items: AdminTransactionItem[] = [TRANSFER, TOP_UP],
  page = 0,
  totalPages = 1,
) {
  return {
    items,
    page,
    size: 20,
    totalItems: items.length,
    totalPages,
  };
}

function mockAppFetch(
  role: 'ADMIN' | 'USER',
  transactionsResponse?: Response | ((url: URL) => Response),
) {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/auth/refresh' && method === 'POST') {
      return Promise.resolve(
        createJsonResponse({
          token: 'admin-transactions-token',
          username: 'alice',
          email: 'alice@example.com',
        }),
      );
    }
    if (url.pathname === '/api/auth/me' && method === 'GET') {
      return Promise.resolve(
        createJsonResponse({
          username: 'alice',
          email: 'alice@example.com',
          role,
        }),
      );
    }
    if (url.pathname === '/api/admin/transactions' && method === 'GET') {
      return Promise.resolve(
        typeof transactionsResponse === 'function'
          ? transactionsResponse(url)
          : (transactionsResponse ?? createJsonResponse(createTransactionPage())),
      );
    }
    throw new Error(`Unexpected request: ${url.toString()}`);
  });
  return fetchSpy;
}

function renderApp(initialEntries: string[] = ['/admin/transactions']) {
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

function transactionRequests(fetchSpy: ReturnType<typeof mockAppFetch>) {
  return fetchSpy.mock.calls.filter(
    ([url, init]) =>
      new URL(String(url)).pathname === '/api/admin/transactions' &&
      (init?.method ?? 'GET') === 'GET',
  );
}

describe('AdminTransactionsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearAccessToken();
  });

  it('shows transfer details and a dash sender for top-ups', async () => {
    mockAppFetch('ADMIN');

    renderApp();

    const transferRow = await screen.findByRole('row', { name: /TX9F2C41D07A6B3E58/ });
    expect(within(transferRow).getByText('alice (#12)')).toBeInTheDocument();
    expect(within(transferRow).getByText('bob (#24)')).toBeInTheDocument();
    expect(within(transferRow).getByText(/150\.000\s*₫/)).toBeInTheDocument();
    expect(within(transferRow).getByText('Chuyển tiền')).toBeInTheDocument();
    expect(within(transferRow).getByText('Hoàn tất')).toBeInTheDocument();

    const topUpRow = screen.getByRole('row', { name: /TXTOPUP000000001/ });
    expect(within(topUpRow).getByText('—')).toBeInTheDocument();
    expect(within(topUpRow).getByText('Nạp tiền')).toBeInTheDocument();
  });

  it('submits trimmed filters on search and does not request while typing', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN');

    renderApp();

    await screen.findByRole('row', { name: /TX9F2C41D07A6B3E58/ });
    await user.type(screen.getByLabelText('Mã tham chiếu'), ' TXREF ');
    await user.type(screen.getByLabelText('ID người dùng'), ' 9007199254740992 ');
    expect(transactionRequests(fetchSpy)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    await waitFor(() => expect(transactionRequests(fetchSpy)).toHaveLength(2));
    const requestUrl = new URL(String(transactionRequests(fetchSpy)[1][0]));
    expect(requestUrl.searchParams.get('reference')).toBe('TXREF');
    expect(requestUrl.searchParams.get('userId')).toBe('9007199254740992');
    expect(requestUrl.searchParams.get('page')).toBe('0');
  });

  it.each(['abc', '0', '-1'])('rejects invalid user id %s without requesting', async (value) => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN');

    renderApp();

    await screen.findByRole('row', { name: /TX9F2C41D07A6B3E58/ });
    await user.type(screen.getByLabelText('ID người dùng'), value);
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ID người dùng phải là số nguyên dương.',
    );
    expect(transactionRequests(fetchSpy)).toHaveLength(1);
  });

  it('requests page 1 while retaining submitted filters', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN', (url) =>
      createJsonResponse(
        createTransactionPage([TRANSFER], Number(url.searchParams.get('page')), 2),
      ),
    );

    renderApp();

    await screen.findByText('Trang 1 / 2');
    await user.type(screen.getByLabelText('Mã tham chiếu'), 'TXREF');
    await user.type(screen.getByLabelText('ID người dùng'), '12');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    await screen.findByText('Trang 1 / 2');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();
    const pageOneUrl = new URL(String(transactionRequests(fetchSpy)[2][0]));
    expect(pageOneUrl.searchParams.get('page')).toBe('1');
    expect(pageOneUrl.searchParams.get('reference')).toBe('TXREF');
    expect(pageOneUrl.searchParams.get('userId')).toBe('12');
  });

  it('shows the empty result message', async () => {
    mockAppFetch('ADMIN', createJsonResponse(createTransactionPage([], 0, 0)));

    renderApp();

    expect(await screen.findByText('Không tìm thấy giao dịch nào.')).toBeInTheDocument();
  });

  it('shows a mapped backend error and retries the request', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = new URL(String(input));
      const method = init?.method ?? 'GET';
      if (url.pathname === '/api/auth/refresh' && method === 'POST') {
        return Promise.resolve(
          createJsonResponse({
            token: 'admin-transactions-token',
            username: 'alice',
            email: 'alice@example.com',
          }),
        );
      }
      if (url.pathname === '/api/auth/me' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse({ username: 'alice', email: 'alice@example.com', role: 'ADMIN' }),
        );
      }
      if (url.pathname === '/api/admin/transactions' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse(
            {
              timestamp: '2026-12-08T10:00:00Z',
              status: 400,
              code: 'BAD_REQUEST',
              message: 'Raw backend message',
              path: '/api/admin/transactions',
              requestId: 'req-admin-transactions',
            },
            400,
          ),
        );
      }
      throw new Error(`Unexpected request: ${url.toString()}`);
    });

    renderApp();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không thể xử lý yêu cầu. Vui lòng kiểm tra lại thông tin.');
    expect(alert).not.toHaveTextContent('Raw backend message');
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => expect(transactionRequests(fetchSpy)).toHaveLength(2));
  });

  it('refuses USER access without requesting admin transactions', async () => {
    const fetchSpy = mockAppFetch('USER');

    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn không có quyền truy cập trang này.',
    );
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/admin/'))).toBe(false);
  });

  it('navigates from the user list to transaction lookup using the main menu', async () => {
    const user = userEvent.setup();
    mockAppFetch('ADMIN');

    renderApp(['/admin/users']);

    const nav = await screen.findByRole('navigation', { name: 'Điều hướng chính' });
    expect(await within(nav).findByRole('link', { name: 'Người dùng' })).toHaveAttribute(
      'href',
      '/admin/users',
    );
    await user.click(within(nav).getByRole('link', { name: 'Giao dịch' }));

    expect(await screen.findByRole('heading', { name: 'Tra cứu giao dịch' })).toBeInTheDocument();
  });
});
