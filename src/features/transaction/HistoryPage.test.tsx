import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from '../auth/AuthContext';
import { useAuth } from '../auth/auth-context';

function AuthenticatedBootstrap() {
  const { setAuthSession, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      setAuthSession({
        token: 'history-jwt-token',
        username: 'alice',
        email: 'alice@example.com',
      });
    }
  }, [isAuthenticated, setAuthSession]);

  return isAuthenticated ? <AppRoutes /> : null;
}

function renderHistoryRoute(initialEntries: string[] = ['/history']) {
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

type FetchResponseFactory = () => Response | Promise<Response>;
type FetchRoute = FetchResponseFactory | FetchResponseFactory[];

function mockAppFetch(routes: Record<string, FetchRoute>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/auth/refresh' && method === 'POST') {
      return Promise.resolve(
        createJsonResponse({
          token: 'history-jwt-token',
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
          role: 'USER',
        }),
      );
    }

    const route = routes[`${method} ${url.pathname}`];
    if (!route) {
      throw new Error(`Unexpected request: ${url.toString()}`);
    }
    const responseFactory = Array.isArray(route) ? route.shift() : route;
    if (!responseFactory) {
      throw new Error(`Unexpected extra request: ${url.toString()}`);
    }
    return Promise.resolve(responseFactory());
  });
}

function requestsFor(fetchSpy: ReturnType<typeof mockAppFetch>, method: string, pathname: string) {
  return fetchSpy.mock.calls.filter(
    ([input, init]) =>
      new URL(String(input)).pathname === pathname && (init?.method ?? 'GET') === method,
  );
}

const TRANSACTION_FIXTURE = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  amount: '150000',
  balanceAfter: '400000',
  counterpartyUsername: 'bob',
  createdAt: '2026-12-08T10:00:00Z',
  direction: 'IN',
  note: 'Lunch from Bob',
  reference: 'TX9F2C41D07A6B3E58',
  status: 'COMPLETED',
  type: 'TRANSFER',
};

function createTransactionPage(items = [TRANSACTION_FIXTURE], page = 0, totalPages = 1) {
  return {
    items,
    page,
    size: 20,
    totalItems: items.length,
    totalPages,
  };
}

describe('HistoryPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders transactions with formatted amount, direction, counterparty and plain-text note', async () => {
    const fetchSpy = mockAppFetch({
      'GET /api/transactions': () => createJsonResponse(createTransactionPage()),
    });

    renderHistoryRoute();

    const item = await screen.findByRole('link', { name: /Nhận từ bob/ });
    expect(item).toHaveAttribute('href', `/history/${TRANSACTION_FIXTURE.id}`);
    expect(within(item).getByText(/\+150\.000\s*₫/)).toHaveClass('transaction-incoming');
    expect(item).toHaveTextContent('Lunch from Bob');
    const transactionRequests = requestsFor(fetchSpy, 'GET', '/api/transactions');
    expect(transactionRequests).toHaveLength(1);
    expect(transactionRequests[0][0]).toBe('http://localhost:8080/api/transactions?page=0&size=20');
  });

  it('groups transactions under one heading per day, keeping their order', async () => {
    const createItem = (id: string, createdAt: string) => ({
      ...TRANSACTION_FIXTURE,
      id,
      createdAt,
      counterpartyUsername: id,
    });
    // Midday times stay on the same local day in the time zones used here and in CI.
    mockAppFetch({
      'GET /api/transactions': () =>
        createJsonResponse(
          createTransactionPage([
            createItem('newest', '2026-12-08T10:00:00Z'),
            createItem('middle', '2026-12-08T09:00:00Z'),
            createItem('oldest', '2026-12-07T10:00:00Z'),
          ]),
        ),
    });

    renderHistoryRoute();

    const lists = (await screen.findAllByRole('list')).map((list) =>
      within(list)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    );
    expect(lists).toEqual([['/history/newest', '/history/middle'], ['/history/oldest']]);
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings).toHaveLength(2);
    expect(headings[0]).toHaveTextContent(/8 tháng 12/);
    expect(headings[1]).toHaveTextContent(/7 tháng 12/);
  });

  it('updates the request when the type filter changes and restarts at page zero', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch({
      'GET /api/transactions': [
        () => createJsonResponse(createTransactionPage([], 1, 2)),
        () => createJsonResponse(createTransactionPage([], 0, 1)),
      ],
    });

    renderHistoryRoute();

    await screen.findByText('Chưa có giao dịch nào.');
    const filters = within(screen.getByRole('group', { name: 'Loại giao dịch' }));
    expect(filters.getByRole('button', { name: 'Tất cả' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(filters.getByRole('button', { name: 'Nạp tiền' }));
    expect(filters.getByRole('button', { name: 'Nạp tiền' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await screen.findByText('Chưa có giao dịch nào.');
    const transactionRequests = requestsFor(fetchSpy, 'GET', '/api/transactions');
    expect(transactionRequests).toHaveLength(2);
    expect(transactionRequests[1][0]).toBe(
      'http://localhost:8080/api/transactions?page=0&size=20&type=TOP_UP',
    );
  });

  it('requests the next server page and uses totalPages to disable paging controls', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch({
      'GET /api/transactions': [
        () => createJsonResponse(createTransactionPage([TRANSACTION_FIXTURE], 0, 2)),
        () =>
          createJsonResponse(
            createTransactionPage(
              [{ ...TRANSACTION_FIXTURE, id: '660e8400-e29b-41d4-a716-446655440111' }],
              1,
              2,
            ),
          ),
      ],
    });

    renderHistoryRoute();

    expect(await screen.findByText('Trang 1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    const transactionRequests = requestsFor(fetchSpy, 'GET', '/api/transactions');
    expect(transactionRequests).toHaveLength(2);
    expect(transactionRequests[1][0]).toBe('http://localhost:8080/api/transactions?page=1&size=20');
  });

  it('renders the transaction detail fields', async () => {
    mockAppFetch({
      [`GET /api/transactions/${TRANSACTION_FIXTURE.id}`]: () =>
        createJsonResponse(TRANSACTION_FIXTURE),
    });

    renderHistoryRoute([`/history/${TRANSACTION_FIXTURE.id}`]);

    expect(await screen.findByText('TX9F2C41D07A6B3E58')).toBeInTheDocument();
    expect(screen.getByText(/150\.000\s*₫/)).toBeInTheDocument();
    expect(screen.getByText('Lunch from Bob')).toBeInTheDocument();
    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.getByText('Tiền vào')).toBeInTheDocument();
  });

  it('shows the specific not-found message for an unknown transaction', async () => {
    mockAppFetch({
      [`GET /api/transactions/${TRANSACTION_FIXTURE.id}`]: () =>
        createJsonResponse(
          {
            timestamp: '2026-12-08T10:00:00Z',
            status: 404,
            code: 'NOT_FOUND',
            message: 'Raw backend not found message',
            path: `/api/transactions/${TRANSACTION_FIXTURE.id}`,
            requestId: 'req-transaction-not-found',
          },
          404,
        ),
    });

    renderHistoryRoute([`/history/${TRANSACTION_FIXTURE.id}`]);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không tìm thấy giao dịch');
    expect(alert).not.toHaveTextContent('Raw backend not found message');
  });
});
