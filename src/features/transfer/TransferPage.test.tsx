import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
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

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(createJsonResponse([WALLET_FIXTURE]))
      .mockResolvedValueOnce(
        createJsonResponse({
          transactionId: '880e8400-e29b-41d4-a716-446655440888',
          reference: 'TX9F2C41D07A6B3E58',
          status: 'COMPLETED',
          amount: '150000',
          balanceAfter: '1350000',
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            ...WALLET_FIXTURE,
            balance: '1350000',
          },
        ]),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          transactionId: '880e8400-e29b-41d4-a716-446655440889',
          reference: 'TXSECOND0002',
          status: 'COMPLETED',
          amount: '50000',
          balanceAfter: '1300000',
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            ...WALLET_FIXTURE,
            balance: '1300000',
          },
        ]),
      );

    renderTransferRoute();

    const recipientInput = await screen.findByLabelText('Tên đăng nhập người nhận');
    const amountInput = screen.getByLabelText('Số tiền chuyển (VND)');
    const noteInput = screen.getByLabelText('Ghi chú (tùy chọn)');

    await user.type(recipientInput, 'bob');
    await user.type(amountInput, '150.000xyz');
    await user.type(noteInput, 'Lunch');

    expect(amountInput).toHaveValue('150000');
    expect(screen.getByTestId('transfer-amount-preview')).toHaveTextContent(/150\.000\s*₫/);

    await user.click(screen.getByRole('button', { name: 'Chuyển tiền' }));

    expect(await screen.findByText('Chuyển tiền thành công!')).toBeInTheDocument();
    expect(screen.getByText('TX9F2C41D07A6B3E58')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText(/1\.350\.000\s*₫/).length).toBeGreaterThanOrEqual(2);
    });

    expect(recipientInput).toHaveValue('');
    expect(amountInput).toHaveValue('');
    expect(noteInput).toHaveValue('');

    const [firstUrl, firstInit] = fetchSpy.mock.calls[2] as [string, RequestInit];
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
    await user.type(recipientInput, 'charlie');
    await user.type(amountInput, '50000');
    await user.click(screen.getByRole('button', { name: 'Chuyển tiền' }));

    expect(await screen.findByText('TXSECOND0002')).toBeInTheDocument();
    const [, secondInit] = fetchSpy.mock.calls[4] as [string, RequestInit];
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

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(createJsonResponse([WALLET_FIXTURE]))
      .mockReturnValueOnce(pendingTransfer)
      .mockResolvedValueOnce(
        createJsonResponse({
          transactionId: '880e8400-e29b-41d4-a716-446655440777',
          reference: 'TXRETRYOK',
          status: 'COMPLETED',
          amount: '100000',
          balanceAfter: '1400000',
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            ...WALLET_FIXTURE,
            balance: '1400000',
          },
        ]),
      );

    renderTransferRoute();

    await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
    await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '100000');
    await user.click(screen.getByRole('button', { name: 'Chuyển tiền' }));

    const pendingButton = screen.getByRole('button', { name: 'Đang chuyển tiền...' });
    expect(pendingButton).toBeDisabled();
    await user.click(pendingButton);

    expect(fetchSpy).toHaveBeenCalledTimes(3);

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
    await user.click(screen.getByRole('button', { name: 'Chuyển tiền' }));

    expect(await screen.findByText('TXRETRYOK')).toBeInTheDocument();

    const firstHeaders = (fetchSpy.mock.calls[2] as [string, RequestInit])[1].headers as Record<
      string,
      string
    >;
    const retryHeaders = (fetchSpy.mock.calls[3] as [string, RequestInit])[1].headers as Record<
      string,
      string
    >;
    expect(firstHeaders['Idempotency-Key']).toBe('aaaa1111-1111-4111-8111-111111111111');
    expect(retryHeaders['Idempotency-Key']).toBe('aaaa1111-1111-4111-8111-111111111111');
  });

  it('validates note length up to 200 characters client-side', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createRefreshSessionResponse())
      .mockResolvedValueOnce(createJsonResponse([WALLET_FIXTURE]));

    renderTransferRoute();

    await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
    await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '10000');
    await user.type(screen.getByLabelText('Ghi chú (tùy chọn)'), 'a'.repeat(201));
    await user.click(screen.getByRole('button', { name: 'Chuyển tiền' }));

    expect(screen.getByText('Ghi chú không được vượt quá 200 ký tự.')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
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
      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(createRefreshSessionResponse())
        .mockResolvedValueOnce(createJsonResponse([WALLET_FIXTURE]))
        .mockResolvedValueOnce(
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
        );

      renderTransferRoute();

      await user.type(await screen.findByLabelText('Tên đăng nhập người nhận'), 'bob');
      await user.type(screen.getByLabelText('Số tiền chuyển (VND)'), '50000');
      await user.click(screen.getByRole('button', { name: 'Chuyển tiền' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expectedVietnamese);
      expect(alert).not.toHaveTextContent(`Raw English error for ${code}`);
    },
  );
});
