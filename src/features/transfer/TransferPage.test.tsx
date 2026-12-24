import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ErrorCode } from '../../api/types';
import { AppRoutes } from '../../routes/AppRoutes';
import { AuthProvider } from '../auth/AuthContext';
import { useAuth } from '../auth/auth-context';

function AuthenticatedBootstrap() {
  const { setAuthSession, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      setAuthSession({
        token: 'transfer-jwt-token',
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

function renderTransferRoute() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/transfer']}>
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
    token: 'transfer-jwt-token',
    username: 'alice',
    email: 'alice@example.com',
  });
}

type FetchResponseFactory = () => Response | Promise<Response>;
type FetchRoute = FetchResponseFactory | FetchResponseFactory[];

function mockAppFetch(routes: Record<string, FetchRoute>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/auth/refresh' && method === 'POST') {
      return Promise.resolve(createRefreshSessionResponse());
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

const WALLET_FIXTURE = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  balance: '1500000',
  currency: 'VND',
  status: 'ACTIVE',
};

describe('TransferPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('submits transfer successfully, formats VND while typing, shows reference & new balance, invalidates wallets, and rotates Idempotency-Key', async () => {
    const user = userEvent.setup();
    vi.spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('11111111-1111-4111-8111-111111111111')
      .mockReturnValueOnce('22222222-2222-4222-8222-222222222222')
      .mockReturnValueOnce('33333333-3333-4333-8333-333333333333');

    const fetchSpy = mockAppFetch({
      'GET /api/wallets': [
        () => createJsonResponse([WALLET_FIXTURE]),
        () =>
          createJsonResponse([
            {
              ...WALLET_FIXTURE,
              balance: '1350000',
            },
          ]),
        () =>
          createJsonResponse([
            {
              ...WALLET_FIXTURE,
              balance: '1300000',
            },
          ]),
      ],
      'POST /api/transfers': [
        () =>
          createJsonResponse({
            transactionId: '880e8400-e29b-41d4-a716-446655440888',
            reference: 'TX9F2C41D07A6B3E58',
            status: 'COMPLETED',
            amount: '150000',
            balanceAfter: '1350000',
          }),
        () =>
          createJsonResponse({
            transactionId: '880e8400-e29b-41d4-a716-446655440889',
            reference: 'TXSECOND0002',
            status: 'COMPLETED',
            amount: '50000',
            balanceAfter: '1300000',
          }),
      ],
    });

    renderTransferRoute();

    const recipientInput = await screen.findByLabelText('Tên đăng nhập người nhận');
    const amountInput = screen.getByLabelText('Số tiền chuyển (VND)');
    const noteInput = screen.getByLabelText('Ghi chú (tùy chọn)');

    await user.type(recipientInput, 'bob');
    await user.type(amountInput, '150.000xyz');
    await user.type(noteInput, 'Lunch');

    expect(amountInput).toHaveValue('150000');
    expect(screen.getByTestId('transfer-amount-preview')).toHaveTextContent(/150\.000\s*₫/);

    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }));

    expect(await screen.findByText('Chuyển tiền thành công!')).toBeInTheDocument();
    expect(screen.getByText('TX9F2C41D07A6B3E58')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText(/1\.350\.000\s*₫/).length).toBeGreaterThanOrEqual(2);
    });

    // The confirmation replaced the form, so these are new elements
    const emptyRecipientInput = screen.getByLabelText('Tên đăng nhập người nhận');
    const emptyAmountInput = screen.getByLabelText('Số tiền chuyển (VND)');
    expect(emptyRecipientInput).toHaveValue('');
    expect(emptyAmountInput).toHaveValue('');
    expect(screen.getByLabelText('Ghi chú (tùy chọn)')).toHaveValue('');

    const transferRequests = requestsFor(fetchSpy, 'POST', '/api/transfers');
    expect(transferRequests).toHaveLength(1);
    const [firstUrl, firstInit] = transferRequests[0] as [string, RequestInit];
    expect(firstUrl).toBe('http://localhost:8080/api/transfers');
    expect(firstInit.method).toBe('POST');
    expect(firstInit.body).toBe(
      JSON.stringify({
        fromWalletId: '550e8400-e29b-41d4-a716-446655440000',
        toUsername: 'bob',
        amount: '150000',
        note: 'Lunch',
      }),
    );
    expect((firstInit.headers as Record<string, string>)['Idempotency-Key']).toBe(
      '11111111-1111-4111-8111-111111111111',
    );

    // Next transfer after success uses a freshly generated Idempotency-Key
    await user.type(emptyRecipientInput, 'charlie');
    await user.type(emptyAmountInput, '50000');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }));

    expect(await screen.findByText('TXSECOND0002')).toBeInTheDocument();
    const secondTransferRequests = requestsFor(fetchSpy, 'POST', '/api/transfers');
    expect(secondTransferRequests).toHaveLength(2);
    const [, secondInit] = secondTransferRequests[1] as [string, RequestInit];
    expect((secondInit.headers as Record<string, string>)['Idempotency-Key']).toBe(
      '22222222-2222-4222-8222-222222222222',
    );
  });

  it('blocks double-submit while pending and reuses the same Idempotency-Key on retry after failure', async () => {
    const user = userEvent.setup();
    vi.spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('aaaa1111-1111-4111-8111-111111111111')
      .mockReturnValueOnce('bbbb2222-2222-4222-8222-222222222222');

    let resolvePendingTransfer!: (response: Response) => void;
    const pendingTransfer = new Promise<Response>((resolve) => {
      resolvePendingTransfer = resolve;
    });

    const fetchSpy = mockAppFetch({
      'GET /api/wallets': [
        () => createJsonResponse([WALLET_FIXTURE]),
        () =>
          createJsonResponse([
            {
              ...WALLET_FIXTURE,
              balance: '1400000',
            },
          ]),
      ],
      'POST /api/transfers': [
        () => pendingTransfer,
        () =>
          createJsonResponse({
            transactionId: '880e8400-e29b-41d4-a716-446655440777',
            reference: 'TXRETRYOK',
            status: 'COMPLETED',
            amount: '100000',
            balanceAfter: '1400000',
          }),
      ],
    });

    renderTransferRoute();

    await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
    await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '100000');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }));

    const pendingButton = screen.getByRole('button', { name: 'Đang chuyển tiền...' });
    expect(pendingButton).toBeDisabled();
    await user.click(pendingButton);

    expect(requestsFor(fetchSpy, 'POST', '/api/transfers')).toHaveLength(1);

    resolvePendingTransfer(
      createJsonResponse(
        {
          timestamp: '2026-12-08T11:05:00Z',
          status: 500,
          code: 'INTERNAL_ERROR',
          message: 'Upstream timeout raw message',
          path: '/api/transfers',
          requestId: 'req-transfer-retry',
        },
        500,
      ),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
    );

    // Retry same submission -> reuses exact same Idempotency-Key
    await user.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }));

    expect(await screen.findByText('TXRETRYOK')).toBeInTheDocument();

    const transferRequests = requestsFor(fetchSpy, 'POST', '/api/transfers');
    expect(transferRequests).toHaveLength(2);
    const firstHeaders = (transferRequests[0][1] as RequestInit).headers as Record<string, string>;
    const retryHeaders = (transferRequests[1][1] as RequestInit).headers as Record<string, string>;
    expect(firstHeaders['Idempotency-Key']).toBe('aaaa1111-1111-4111-8111-111111111111');
    expect(retryHeaders['Idempotency-Key']).toBe('aaaa1111-1111-4111-8111-111111111111');
  });

  it('sends nothing until the user confirms, and keeps the form values when going back', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch({
      'GET /api/wallets': () => createJsonResponse([WALLET_FIXTURE]),
      'POST /api/transfers': () =>
        createJsonResponse({
          transactionId: '880e8400-e29b-41d4-a716-446655440666',
          reference: 'TXCONFIRMED',
          status: 'COMPLETED',
          amount: '200000',
          balanceAfter: '1300000',
        }),
    });

    renderTransferRoute();

    await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), ' bob ');
    await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '100000');
    await user.type(screen.getByLabelText('Ghi chú (tùy chọn)'), 'Lunch');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));

    expect(screen.getByRole('heading', { name: 'Xác nhận chuyển tiền' })).toHaveFocus();
    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.getByText(/^100\.000\s*₫$/)).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quay lại chỉnh sửa' }));

    expect(requestsFor(fetchSpy, 'POST', '/api/transfers')).toHaveLength(0);
    const amountInput = screen.getByLabelText('Số tiền chuyển (VND)');
    expect(amountInput).toHaveValue('100000');
    expect(screen.getByLabelText('Ghi chú (tùy chọn)')).toHaveValue('Lunch');

    await user.clear(amountInput);
    await user.type(amountInput, '200000');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }));

    expect(await screen.findByText('TXCONFIRMED')).toBeInTheDocument();
    const transferRequests = requestsFor(fetchSpy, 'POST', '/api/transfers');
    expect(transferRequests).toHaveLength(1);
    expect(transferRequests[0][1]?.body).toBe(
      JSON.stringify({
        fromWalletId: WALLET_FIXTURE.id,
        toUsername: 'bob',
        amount: '200000',
        note: 'Lunch',
      }),
    );
  });

  it('ignores the second click of a double-click when it lands on the confirmation', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch({
      'GET /api/wallets': () => createJsonResponse([WALLET_FIXTURE]),
    });

    renderTransferRoute();

    await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
    await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '100000');
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }), { detail: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại chỉnh sửa' }), { detail: 2 });

    expect(requestsFor(fetchSpy, 'POST', '/api/transfers')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Xác nhận chuyển' })).toBeEnabled();
  });

  it('validates note length up to 200 characters client-side', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch({
      'GET /api/wallets': () => createJsonResponse([WALLET_FIXTURE]),
    });

    renderTransferRoute();

    await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
    await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '10000');
    await user.type(screen.getByLabelText('Ghi chú (tùy chọn)'), 'a'.repeat(201));
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));

    expect(screen.getByText('Ghi chú không được vượt quá 200 ký tự.')).toBeInTheDocument();
    expect(requestsFor(fetchSpy, 'GET', '/api/wallets')).toHaveLength(1);
    expect(requestsFor(fetchSpy, 'POST', '/api/transfers')).toHaveLength(0);
  });

  it.each<{
    code: ErrorCode;
    status: number;
    expectedVietnamese: string;
  }>([
    {
      code: 'INSUFFICIENT_FUNDS',
      status: 422,
      expectedVietnamese: 'Số dư ví không đủ để thực hiện giao dịch.',
    },
    {
      code: 'RECIPIENT_NOT_FOUND',
      status: 422,
      expectedVietnamese: 'Không tìm thấy người nhận với tên đăng nhập đã nhập.',
    },
    {
      code: 'SAME_WALLET',
      status: 422,
      expectedVietnamese: 'Không thể chuyển tiền cho chính ví của bạn.',
    },
    {
      code: 'LIMIT_EXCEEDED',
      status: 422,
      expectedVietnamese: 'Số tiền vượt quá hạn mức cho mỗi giao dịch.',
    },
    {
      code: 'DAILY_LIMIT_EXCEEDED',
      status: 422,
      expectedVietnamese: 'Số tiền vượt quá hạn mức giao dịch trong ngày.',
    },
    {
      code: 'WALLET_LOCKED',
      status: 422,
      expectedVietnamese: 'Ví liên quan hiện đang bị khóa, không thể thực hiện giao dịch.',
    },
    {
      code: 'IDEMPOTENCY_CONFLICT',
      status: 409,
      expectedVietnamese:
        'Mã giao dịch (Idempotency-Key) đã được dùng cho một yêu cầu khác. Vui lòng thử lại.',
    },
    {
      code: 'VALIDATION_ERROR',
      status: 400,
      expectedVietnamese:
        'Dữ liệu nhập vào chưa hợp lệ. Vui lòng kiểm tra lại các trường thông tin.',
    },
  ])(
    'displays mapped Vietnamese message for $code and never raw backend message',
    async ({ code, status, expectedVietnamese }) => {
      const user = userEvent.setup();
      mockAppFetch({
        'GET /api/wallets': () => createJsonResponse([WALLET_FIXTURE]),
        'POST /api/transfers': () =>
          createJsonResponse(
            {
              timestamp: '2026-12-08T11:10:00Z',
              status,
              code,
              message: `Raw English error for ${code}`,
              path: '/api/transfers',
              requestId: `req-${code}`,
            },
            status,
          ),
      });

      renderTransferRoute();

      await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
      await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '50000');
      await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));
      await user.click(screen.getByRole('button', { name: 'Xác nhận chuyển' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expectedVietnamese);
      expect(alert).not.toHaveTextContent(`Raw English error for ${code}`);
    },
  );
});
