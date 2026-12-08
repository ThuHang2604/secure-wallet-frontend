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

function mockFetchResponses(...responses: Response[]) {
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  fetchSpy.mockResolvedValueOnce(
    createJsonResponse({
      token: 'history-jwt-token',
      username: 'alice',
      email: 'alice@example.com',
    }),
  );
  responses.forEach((response) => fetchSpy.mockResolvedValueOnce(response));
  return fetchSpy;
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

  it('renders transaction rows with formatted amount, direction, counterparty and plain-text note', async () => {
    const fetchSpy = mockFetchResponses(createJsonResponse(createTransactionPage()));

    renderHistoryRoute();

    const row = await screen.findByRole('row', { name: /bob.*Lunch from Bob.*Hoàn tất/ });
    expect(within(row).getByText('Chuyển tiền')).toBeInTheDocument();
    expect(within(row).getByText('+')).toHaveClass('transaction-incoming');
    expect(within(row).getByText(/150\.000\s*₫/)).toBeInTheDocument();
    expect(within(row).getByText('bob')).toBeInTheDocument();
    expect(within(row).getByText('Lunch from Bob')).toBeInTheDocument();
    expect(within(row).getByRole('link')).toHaveAttribute(
      'href',
      `/history/${TRANSACTION_FIXTURE.id}`,
    );
    const transactionRequests = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/api/transactions'),
    );
    expect(transactionRequests).toHaveLength(1);
    expect(transactionRequests[0][0]).toBe('http://localhost:8080/api/transactions?page=0&size=20');
  });

  it('updates the request when the type filter changes and restarts at page zero', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockFetchResponses(
      createJsonResponse(createTransactionPage([], 1, 2)),
      createJsonResponse(createTransactionPage([], 0, 1)),
    );

    renderHistoryRoute();

    await screen.findByText('Chưa có giao dịch nào.');
    await user.selectOptions(screen.getByLabelText('Loại giao dịch'), 'TOP_UP');

    await screen.findByText('Chưa có giao dịch nào.');
    const transactionRequests = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/api/transactions'),
    );
    expect(transactionRequests).toHaveLength(2);
    expect(transactionRequests[1][0]).toBe(
      'http://localhost:8080/api/transactions?page=0&size=20&type=TOP_UP',
    );
  });

  it('requests the next server page and uses totalPages to disable paging controls', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockFetchResponses(
      createJsonResponse(createTransactionPage([TRANSACTION_FIXTURE], 0, 2)),
      createJsonResponse(
        createTransactionPage(
          [{ ...TRANSACTION_FIXTURE, id: '660e8400-e29b-41d4-a716-446655440111' }],
          1,
          2,
        ),
      ),
    );

    renderHistoryRoute();

    expect(await screen.findByText('Trang 1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    const transactionRequests = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/api/transactions'),
    );
    expect(transactionRequests).toHaveLength(2);
    expect(transactionRequests[1][0]).toBe('http://localhost:8080/api/transactions?page=1&size=20');
  });

  it('renders the transaction detail fields', async () => {
    mockFetchResponses(createJsonResponse(TRANSACTION_FIXTURE));

    renderHistoryRoute([`/history/${TRANSACTION_FIXTURE.id}`]);

    expect(await screen.findByText('TX9F2C41D07A6B3E58')).toBeInTheDocument();
    expect(screen.getByText(/150\.000\s*₫/)).toBeInTheDocument();
    expect(screen.getByText('Lunch from Bob')).toBeInTheDocument();
    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.getByText(/\+\s*IN/)).toBeInTheDocument();
  });

  it('shows the specific not-found message for an unknown transaction', async () => {
    mockFetchResponses(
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
    );

    renderHistoryRoute([`/history/${TRANSACTION_FIXTURE.id}`]);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không tìm thấy giao dịch');
    expect(alert).not.toHaveTextContent('Raw backend not found message');
  });
});
