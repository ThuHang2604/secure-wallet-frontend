import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminAuditItem } from '../../api/types';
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

const USER_LOCK_EVENT: AdminAuditItem = {
  action: 'USER_LOCK',
  actorId: 12,
  actorUsername: 'alice',
  createdAt: '2026-12-08T10:00:00Z',
  id: 501,
  outcome: 'SUCCESS',
  reason: 'Owner reported the device as stolen',
  requestId: 'req-user-lock',
  targetId: 24,
  targetUsername: 'bob',
  transactionReference: null,
};

const FAILED_LOGIN_EVENT: AdminAuditItem = {
  action: 'LOGIN',
  actorId: null,
  actorUsername: null,
  createdAt: '2026-12-08T10:01:00Z',
  id: 502,
  outcome: 'FAILURE',
  reason: null,
  requestId: 'req-failed-login',
  targetId: null,
  targetUsername: null,
  transactionReference: null,
};

function createAuditPage(
  items: AdminAuditItem[] = [USER_LOCK_EVENT, FAILED_LOGIN_EVENT],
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

function mockAppFetch(role: 'ADMIN' | 'USER', auditResponse?: Response | ((url: URL) => Response)) {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/auth/refresh' && method === 'POST') {
      return Promise.resolve(
        createJsonResponse({
          token: 'admin-audit-token',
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
    if (url.pathname === '/api/admin/audit-logs' && method === 'GET') {
      return Promise.resolve(
        typeof auditResponse === 'function'
          ? auditResponse(url)
          : (auditResponse ?? createJsonResponse(createAuditPage())),
      );
    }
    throw new Error(`Unexpected request: ${url.toString()}`);
  });
  return fetchSpy;
}

function renderApp(initialEntries: string[] = ['/admin/audit-logs']) {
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

function auditRequests(fetchSpy: ReturnType<typeof mockAppFetch>) {
  return fetchSpy.mock.calls.filter(
    ([url, init]) =>
      new URL(String(url)).pathname === '/api/admin/audit-logs' &&
      (init?.method ?? 'GET') === 'GET',
  );
}

describe('AdminAuditLogsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearAccessToken();
  });

  it('shows a successful user lock with actor, target, reason and Vietnamese label', async () => {
    mockAppFetch('ADMIN', createJsonResponse(createAuditPage([USER_LOCK_EVENT])));

    renderApp();

    const row = await screen.findByRole('row', { name: /Khóa tài khoản/ });
    expect(within(row).getByText('alice (#12)')).toBeInTheDocument();
    expect(within(row).getByText('bob (#24)')).toBeInTheDocument();
    expect(within(row).getByText('Owner reported the device as stolen')).toBeInTheDocument();
    expect(within(row).getByText('Thành công')).toHaveClass('status-badge-active');
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Thời gian',
      'Hành động',
      'Kết quả',
      'Người thực hiện',
      'Đối tượng',
      'Mã giao dịch',
      'Lý do',
      'Mã yêu cầu',
    ]);
  });

  it('shows a failed login with dashes for all nullable fields', async () => {
    mockAppFetch('ADMIN', createJsonResponse(createAuditPage([FAILED_LOGIN_EVENT])));

    renderApp();

    const row = await screen.findByRole('row', { name: /Đăng nhập/ });
    expect(within(row).getByText('Thất bại')).toHaveClass('status-badge-locked');
    expect(within(row).getAllByText('—')).toHaveLength(4);
  });

  it('renders an audit reason literally as text', async () => {
    const event = { ...USER_LOCK_EVENT, reason: '<b>bold</b>' };
    mockAppFetch('ADMIN', createJsonResponse(createAuditPage([event])));

    renderApp();

    const row = await screen.findByRole('row', { name: /Khóa tài khoản/ });
    expect(within(row).getByText('<b>bold</b>')).toBeInTheDocument();
    expect(row.querySelector('b')).toBeNull();
  });

  it('submits user id and action only on search and omits action for all', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN');

    renderApp();

    await screen.findByRole('row', { name: /Khóa tài khoản/ });
    await user.type(screen.getByLabelText('ID người dùng'), '12');
    await user.selectOptions(screen.getByLabelText('Hành động'), 'USER_LOCK');
    expect(auditRequests(fetchSpy)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    await waitFor(() => expect(auditRequests(fetchSpy)).toHaveLength(2));
    const filteredUrl = new URL(String(auditRequests(fetchSpy)[1][0]));
    expect(filteredUrl.searchParams.get('userId')).toBe('12');
    expect(filteredUrl.searchParams.get('action')).toBe('USER_LOCK');
    expect(filteredUrl.searchParams.get('page')).toBe('0');

    await user.clear(screen.getByLabelText('ID người dùng'));
    await user.selectOptions(screen.getByLabelText('Hành động'), 'ALL');
    expect(auditRequests(fetchSpy)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    await waitFor(() => expect(auditRequests(fetchSpy)).toHaveLength(3));
    const allUrl = new URL(String(auditRequests(fetchSpy)[2][0]));
    expect(allUrl.searchParams.get('userId')).toBeNull();
    expect(allUrl.searchParams.get('action')).toBeNull();
  });

  it('rejects an invalid user id without sending another request', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN');

    renderApp();

    await screen.findByRole('row', { name: /Khóa tài khoản/ });
    await user.type(screen.getByLabelText('ID người dùng'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ID người dùng phải là số nguyên dương.',
    );
    expect(auditRequests(fetchSpy)).toHaveLength(1);
  });

  it('requests page 1 while retaining submitted filters', async () => {
    const user = userEvent.setup();
    const fetchSpy = mockAppFetch('ADMIN', (url) =>
      createJsonResponse(
        createAuditPage([USER_LOCK_EVENT], Number(url.searchParams.get('page')), 2),
      ),
    );

    renderApp();

    await screen.findByText('Trang 1 / 2');
    await user.type(screen.getByLabelText('ID người dùng'), '24');
    await user.selectOptions(screen.getByLabelText('Hành động'), 'USER_LOCK');
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    await waitFor(() => expect(auditRequests(fetchSpy)).toHaveLength(2));
    await user.click(await screen.findByRole('button', { name: 'Trang sau' }));

    expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument();
    const pageOneUrl = new URL(String(auditRequests(fetchSpy)[2][0]));
    expect(pageOneUrl.searchParams.get('page')).toBe('1');
    expect(pageOneUrl.searchParams.get('userId')).toBe('24');
    expect(pageOneUrl.searchParams.get('action')).toBe('USER_LOCK');
  });

  it('shows the empty result message', async () => {
    mockAppFetch('ADMIN', createJsonResponse(createAuditPage([], 0, 0)));

    renderApp();

    expect(await screen.findByText('Không có sự kiện nào.')).toBeInTheDocument();
  });

  it('shows a mapped backend error and retries the request', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = new URL(String(input));
      const method = init?.method ?? 'GET';
      if (url.pathname === '/api/auth/refresh' && method === 'POST') {
        return Promise.resolve(
          createJsonResponse({
            token: 'admin-audit-token',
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
      if (url.pathname === '/api/admin/audit-logs' && method === 'GET') {
        return Promise.resolve(
          createJsonResponse(
            {
              timestamp: '2026-12-08T10:00:00Z',
              status: 400,
              code: 'BAD_REQUEST',
              message: 'Raw backend message',
              path: '/api/admin/audit-logs',
              requestId: 'req-admin-audit',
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

    await waitFor(() => expect(auditRequests(fetchSpy)).toHaveLength(2));
  });

  it('refuses USER access without requesting admin audit logs', async () => {
    const fetchSpy = mockAppFetch('USER');

    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn không có quyền truy cập trang này.',
    );
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/admin/'))).toBe(false);
  });
});
