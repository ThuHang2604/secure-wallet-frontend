import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminUserItem } from '../../api/types';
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

function createUserPage(items: AdminUserItem[] = [ADMIN_USER], page = 0, totalPages = 1) {
  return {
    items,
    page,
    size: 20,
    totalItems: items.length,
    totalPages,
  };
}

const ADMIN_USER: AdminUserItem = {
  active: true,
  createdAt: '2026-12-08T10:00:00Z',
  displayName: null,
  email: 'alice@example.com',
  id: 12,
  role: 'ADMIN',
  username: 'alice',
  walletId: '550e8400-e29b-41d4-a716-446655440000',
  walletStatus: null,
};

const USER_WITH_WALLET: AdminUserItem = {
  ...ADMIN_USER,
  active: true,
  email: 'bob@example.com',
  id: 21,
  role: 'USER',
  username: 'bob',
  walletId: '660e8400-e29b-41d4-a716-446655440111',
  walletStatus: 'ACTIVE',
};

const USER_WITHOUT_WALLET: AdminUserItem = {
  ...USER_WITH_WALLET,
  id: 22,
  walletId: null,
  walletStatus: null,
};

function mockAppFetch(
  role: 'ADMIN' | 'USER',
  adminResponse?: Response | ((url: URL) => Response),
  actionResponse?: (url: URL, init: RequestInit) => Response | Promise<Response>,
) {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/auth/refresh' && method === 'POST') {
      return Promise.resolve(
        createJsonResponse({
          token: 'admin-users-token',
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
    if (url.pathname === '/api/admin/users' && method === 'GET') {
      return Promise.resolve(
        typeof adminResponse === 'function'
          ? adminResponse(url)
          : (adminResponse ?? createJsonResponse(createUserPage())),
      );
    }
    if (
      method === 'POST' &&
      actionResponse &&
      /^\/api\/admin\/(?:users\/\d+|wallets\/[^/]+)\/(?:lock|unlock)$/.test(url.pathname)
    ) {
      return Promise.resolve(actionResponse(url, init ?? {}));
    }
    throw new Error(`Unexpected request: ${url.toString()}`);
  });
  return fetchSpy;
}

function renderApp(initialEntries: string[] = ['/admin/users']) {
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

function adminRequests(fetchSpy: ReturnType<typeof mockAppFetch>) {
  return fetchSpy.mock.calls.filter(
    ([url, init]) =>
      new URL(String(url)).pathname === '/api/admin/users' && (init?.method ?? 'GET') === 'GET',
  );
}

function adminActionRequests(fetchSpy: ReturnType<typeof mockAppFetch>) {
  return fetchSpy.mock.calls.filter(
    ([url, init]) =>
      new URL(String(url)).pathname.startsWith('/api/admin/') && init?.method === 'POST',
  );
}

describe('AdminUsersPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearAccessToken();
  });

  it('shows ADMIN rows, omits a null display name and renders a missing wallet as an em dash', async () => {
    mockAppFetch('ADMIN');

    renderApp();

    const row = await screen.findByRole('row', { name: /12 alice alice@example\.com/ });
    expect(within(row).getByText('ADMIN')).toHaveClass('role-pill');
    expect(within(row).getAllByText('—')).toHaveLength(1);
    expect(row).not.toHaveTextContent('null');
    expect(within(row).getByText('Hoạt động')).toHaveClass('status-badge-active');
  });

  it('requests page 1 when Trang sau is clicked', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN', (url) =>
      createJsonResponse(createUserPage([ADMIN_USER], Number(url.searchParams.get('page')), 2)),
    );

    renderApp();

    await screen.findByText('Trang 1 / 2');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();
    const requestUrl = String(adminRequests(fetchSpy)[1][0]);
    expect(new URL(requestUrl).searchParams.get('page')).toBe('1');
  });

  it('submits the trimmed URL-encoded search text without requesting on typing', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN');

    renderApp();

    await screen.findByRole('row', { name: /12 alice alice@example\.com/ });
    await user.type(screen.getByLabelText('Tên đăng nhập hoặc email'), ' alice smith@example.com ');
    expect(adminRequests(fetchSpy)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    expect(
      await screen.findByRole('row', { name: /12 alice alice@example\.com/ }),
    ).toBeInTheDocument();
    const requestUrl = String(adminRequests(fetchSpy)[1][0]);
    expect(requestUrl).toContain('query=alice+smith%40example.com');
    expect(new URL(requestUrl).searchParams.get('page')).toBe('0');
  });

  it('shows the empty result message', async () => {
    mockAppFetch('ADMIN', createJsonResponse(createUserPage([], 0, 0)));

    renderApp();

    expect(await screen.findByText('Không tìm thấy người dùng nào.')).toBeInTheDocument();
  });

  it('shows a mapped backend error and retries the request', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/api/auth/refresh')) {
        return Promise.resolve(
          createJsonResponse({
            token: 'admin-users-token',
            username: 'alice',
            email: 'alice@example.com',
          }),
        );
      }
      if (url.endsWith('/api/auth/me')) {
        return Promise.resolve(
          createJsonResponse({ username: 'alice', email: 'alice@example.com', role: 'ADMIN' }),
        );
      }
      if (url.includes('/api/admin/users?')) {
        return Promise.resolve(
          createJsonResponse(
            {
              timestamp: '2026-12-08T10:00:00Z',
              status: 400,
              code: 'BAD_REQUEST',
              message: 'Raw backend error',
              path: '/api/admin/users',
              requestId: 'req-admin-users',
            },
            400,
          ),
        );
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    renderApp();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không thể xử lý yêu cầu. Vui lòng kiểm tra lại thông tin.');
    expect(alert).not.toHaveTextContent('Raw backend error');
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    await waitFor(() => expect(adminRequests(fetchSpy)).toHaveLength(2));
  });

  it('refuses USER access without requesting admin users', async () => {
    const fetchSpy = mockAppFetch('USER');

    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn không có quyền truy cập trang này.',
    );
    expect(adminRequests(fetchSpy)).toHaveLength(0);
  });

  it.each(['/dashboard', '/wallet', '/transfer', '/history', '/history/tx-1'])(
    'sends ADMIN from %s to the user list without calling wallet endpoints',
    async (path) => {
      const fetchSpy = mockAppFetch('ADMIN');

      renderApp([path]);

      expect(
        await screen.findByRole('heading', { name: 'Quản lý người dùng' }),
      ).toBeInTheDocument();
      const walletRequests = fetchSpy.mock.calls.filter(([url]) =>
        /\/api\/(wallets|transactions|transfers)/.test(String(url)),
      );
      expect(walletRequests).toHaveLength(0);
    },
  );

  it.each([
    { role: 'ADMIN' as const, labels: ['Người dùng', 'Giao dịch', 'Nhật ký', 'Hồ sơ'] },
    {
      role: 'USER' as const,
      labels: ['Tổng quan', 'Ví của tôi', 'Chuyển tiền', 'Lịch sử', 'Hồ sơ'],
    },
  ])('shows only the menu items of role $role', async ({ role, labels }) => {
    mockAppFetch(role);

    renderApp(['/dashboard']);

    const nav = await screen.findByRole('navigation', { name: 'Điều hướng chính' });
    await within(nav).findByRole('link', { name: labels[0] });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(labels);
  });

  it('requires a reason and locks an account with the trimmed reason', async () => {
    const user = userEvent.setup();
    let listedUser = { ...USER_WITH_WALLET };
    const fetchSpy = mockAppFetch(
      'ADMIN',
      () => createJsonResponse(createUserPage([listedUser])),
      () => {
        listedUser = { ...listedUser, active: false };
        return new Response(null, { status: 204 });
      },
    );

    renderApp();

    const row = await screen.findByRole('row', { name: /21 bob bob@example\.com/ });
    await user.click(within(row).getByRole('button', { name: 'Khóa tài khoản' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));

    expect(await screen.findByText('Vui lòng nhập lý do.')).toBeInTheDocument();
    expect(adminActionRequests(fetchSpy)).toHaveLength(0);

    await user.type(screen.getByLabelText('Lý do'), '  Review requested  ');
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));

    expect(await screen.findByText('Đã khóa tài khoản bob.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Mở khóa tài khoản' })).toBeInTheDocument();
    expect(adminRequests(fetchSpy)).toHaveLength(2);
    const [actionUrl, actionInit] = adminActionRequests(fetchSpy)[0];
    expect(new URL(String(actionUrl)).pathname).toBe('/api/admin/users/21/lock');
    expect(actionInit?.method).toBe('POST');
    expect(JSON.parse(String(actionInit?.body))).toEqual({ reason: 'Review requested' });
  });

  it('unlocks a wallet using the wallet id endpoint', async () => {
    const user = userEvent.setup();
    let listedUser: AdminUserItem = { ...USER_WITH_WALLET, walletStatus: 'LOCKED' };
    const fetchSpy = mockAppFetch(
      'ADMIN',
      () => createJsonResponse(createUserPage([listedUser])),
      () => {
        listedUser = { ...listedUser, walletStatus: 'ACTIVE' };
        return new Response(null, { status: 204 });
      },
    );

    renderApp();

    const row = await screen.findByRole('row', { name: /21 bob bob@example\.com/ });
    await user.click(within(row).getByRole('button', { name: 'Mở khóa ví' }));
    expect(screen.getByRole('heading', { name: 'Mở khóa ví của bob' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Lý do'), 'Wallet review complete');
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));

    expect(await screen.findByText('Đã mở khóa ví của bob.')).toBeInTheDocument();
    const [actionUrl, actionInit] = adminActionRequests(fetchSpy)[0];
    expect(new URL(String(actionUrl)).pathname).toBe(
      `/api/admin/wallets/${USER_WITH_WALLET.walletId}/unlock`,
    );
    expect(actionInit?.method).toBe('POST');
  });

  it('shows no actions for ADMIN and no wallet action when a USER has no wallet', async () => {
    mockAppFetch('ADMIN', createJsonResponse(createUserPage([ADMIN_USER, USER_WITHOUT_WALLET])));

    renderApp();

    const adminRow = await screen.findByRole('row', { name: /12 alice alice@example\.com/ });
    const userRow = screen.getByRole('row', { name: /22 bob bob@example\.com/ });
    expect(within(adminRow).queryAllByRole('button')).toHaveLength(0);
    expect(within(userRow).getByRole('button', { name: 'Khóa tài khoản' })).toBeInTheDocument();
    expect(within(userRow).queryByRole('button', { name: /ví/ })).not.toBeInTheDocument();
  });

  it('maps STATE_UNCHANGED and refreshes the user list', async () => {
    const user = userEvent.setup();
    let listedUser = { ...USER_WITH_WALLET };
    const fetchSpy = mockAppFetch(
      'ADMIN',
      () => createJsonResponse(createUserPage([listedUser])),
      () => {
        listedUser = { ...listedUser, active: false };
        return createJsonResponse(
          {
            timestamp: '2026-12-08T10:00:00Z',
            status: 409,
            code: 'STATE_UNCHANGED',
            message: 'Raw backend state message',
            path: '/api/admin/users/21/lock',
            requestId: 'req-state-unchanged',
          },
          409,
        );
      },
    );

    renderApp();

    const row = await screen.findByRole('row', { name: /21 bob bob@example\.com/ });
    await user.click(within(row).getByRole('button', { name: 'Khóa tài khoản' }));
    await user.type(screen.getByLabelText('Lý do'), 'Review request');
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Tài khoản hoặc ví đã ở trạng thái này. Danh sách đã được tải lại.',
    );
    expect(alert).not.toHaveTextContent('Raw backend state message');
    expect(await screen.findByRole('button', { name: 'Mở khóa tài khoản' })).toBeInTheDocument();
    expect(adminRequests(fetchSpy)).toHaveLength(2);
  });

  it('disables the form and prevents a second submit while the action is pending', async () => {
    const user = userEvent.setup();
    let resolveAction!: (response: Response) => void;
    const pendingAction = new Promise<Response>((resolve) => {
      resolveAction = resolve;
    });
    let listedUser = { ...USER_WITH_WALLET };
    const fetchSpy = mockAppFetch(
      'ADMIN',
      () => createJsonResponse(createUserPage([listedUser])),
      () => {
        listedUser = { ...listedUser, active: false };
        return pendingAction;
      },
    );

    renderApp();

    const row = await screen.findByRole('row', { name: /21 bob bob@example\.com/ });
    await user.click(within(row).getByRole('button', { name: 'Khóa tài khoản' }));
    await user.type(screen.getByLabelText('Lý do'), 'Review request');
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));

    const pendingButton = screen.getByRole('button', { name: 'Đang xử lý...' });
    expect(pendingButton).toBeDisabled();
    expect(screen.getByLabelText('Lý do')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    const form = screen.getByLabelText('Lý do').closest('form');
    if (!(form instanceof HTMLFormElement)) {
      throw new Error('Expected the reason field to belong to a form.');
    }
    fireEvent.submit(form);
    expect(adminActionRequests(fetchSpy)).toHaveLength(1);

    resolveAction(new Response(null, { status: 204 }));
    expect(await screen.findByText('Đã khóa tài khoản bob.')).toBeInTheDocument();
  });

  it('closes the action form without sending a request when canceled', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN', createJsonResponse(createUserPage([USER_WITH_WALLET])));

    renderApp();

    const row = await screen.findByRole('row', { name: /21 bob bob@example\.com/ });
    await user.click(within(row).getByRole('button', { name: 'Khóa tài khoản' }));
    expect(screen.getByRole('heading', { name: 'Khóa tài khoản bob' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hủy' }));

    expect(screen.queryByRole('heading', { name: 'Khóa tài khoản bob' })).not.toBeInTheDocument();
    expect(adminActionRequests(fetchSpy)).toHaveLength(0);
  });
});
